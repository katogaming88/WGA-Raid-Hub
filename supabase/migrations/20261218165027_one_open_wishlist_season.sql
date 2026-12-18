-- #2206: a team has wishlist editing open for one season at a time, and a
-- raider's individual unlock (players.wishlist_allowed) means the live season
-- only, and only while no season is open.

-- A trigger, because the unlock is set by a plain update on players as well as
-- by functions. It looks whenever a row would hold an unlock, a move to
-- another team included. Before the data below, so an unlock saved during the
-- deploy waits for it rather than surviving the clearing.
create function public.wishlist_unlock_needs_closed_seasons()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_season text;
begin
  -- Saving an unlock that is already on changes nothing, and waiting for the
  -- team here, with the character's row held, could deadlock with
  -- set_team_season().
  if tg_op = 'UPDATE' then
    if old.wishlist_allowed and old.team_id = new.team_id then
      return new;
    end if;
  end if;

  perform 1 from public.teams where id = new.team_id for share;

  select s.display_name into v_season
    from public.team_seasons ts
    join public.seasons s on s.code = ts.season_code
   where ts.team_id = new.team_id and ts.wishlist_open;
  if found then
    raise exception 'This team''s wishlists are open for %, so one raider can''t be unlocked on their own', v_season;
  end if;
  return new;
end;
$$;

revoke all on function public.wishlist_unlock_needs_closed_seasons() from public, anon, authenticated;

create trigger players_wishlist_unlock_needs_closed_seasons
  before insert or update of wishlist_allowed, team_id on public.players
  for each row
  when (new.wishlist_allowed)
  execute function public.wishlist_unlock_needs_closed_seasons();

-- The data, before the unique index it has to satisfy. Where two seasons are open
-- the newest stays: one with no start date yet is after every dated one.
with ranked as (
  select ts.id,
         row_number() over (partition by ts.team_id order by s.starts_at desc nulls first, s.position desc) as place
    from public.team_seasons ts
    join public.seasons s on s.code = ts.season_code
   where ts.wishlist_open
), closed as (
  update public.team_seasons ts
     set wishlist_open = false, updated_at = now()
    from ranked r
   where r.id = ts.id and r.place > 1
  returning ts.id, ts.team_id, ts.season_code
)
insert into public.audit_log (team_id, action, target_type, target_id, detail)
select team_id, 'Wishlist Editing Closed', 'team_seasons', id, jsonb_build_object('season', season_code)
  from closed;

with cleared as (
  update public.players p
     set wishlist_allowed = false
    from public.team_seasons ts
   where ts.team_id = p.team_id and ts.wishlist_open and p.wishlist_allowed
  returning p.team_id, p.name_realm, ts.season_code
)
insert into public.audit_log (team_id, action, target_type, detail)
select team_id, 'Wishlist Unlocks Cleared', 'players',
       jsonb_build_object('season', season_code, 'raiders', string_agg(name_realm, ', ' order by name_realm))
  from cleared
 group by team_id, season_code;

create unique index team_seasons_one_wishlist_open on public.team_seasons (team_id) where wishlist_open;

comment on column public.team_seasons.wishlist_open is
  'Raiders can edit their wishlist for this season. One season per team at a time (#2206); set_team_season() closes the other.';
comment on column public.players.wishlist_allowed is
  'An officer let this raider edit their wishlist for the live season while the team has no season open (#2206). Cleared when a season opens.';

-- Opening a season closes the one that was open and clears the team's
-- individual unlocks, in the same transaction.
create or replace function public.set_team_season(
  p_team_id integer,
  p_season_code text,
  p_signups_open boolean default null,
  p_wishlist_open boolean default null
)
returns public.team_seasons
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.team_seasons;
  v_closed public.team_seasons;
  v_raiders text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if not (p_team_id = any (public.my_leader_team_ids()) or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  if not exists (select 1 from public.seasons where code = p_season_code) then
    raise exception '% is not a season this site knows', p_season_code;
  end if;

  if p_wishlist_open then
    -- Two seasons opened at once, or a raider unlocked in the same moment
    -- (wishlist_unlock_needs_closed_seasons()), wait for each other here.
    perform 1 from public.teams where id = p_team_id for no key update;

    -- Characters before team_seasons, the order promote_season_signups() and
    -- close_started_season_signups() lock them in.
    with cleared as (
      update public.players
         set wishlist_allowed = false
       where team_id = p_team_id and wishlist_allowed
      returning name_realm
    )
    select string_agg(name_realm, ', ' order by name_realm) into v_raiders from cleared;

    update public.team_seasons
       set wishlist_open = false, updated_at = now()
     where team_id = p_team_id and wishlist_open and season_code <> p_season_code
    returning * into v_closed;
  end if;

  insert into public.team_seasons (team_id, season_code, signups_open, wishlist_open)
  values (p_team_id, p_season_code, coalesce(p_signups_open, false), coalesce(p_wishlist_open, false))
  on conflict (team_id, season_code) do update
    set signups_open = coalesce(p_signups_open, team_seasons.signups_open),
        wishlist_open = coalesce(p_wishlist_open, team_seasons.wishlist_open),
        updated_at = now()
  returning * into v_row;

  if p_signups_open is not null then
    perform public.write_audit_log(
      p_team_id,
      case when p_signups_open then 'Signups Opened' else 'Signups Closed' end,
      'team_seasons',
      v_row.id::integer,
      jsonb_build_object('season', p_season_code)
    );
  end if;

  if v_closed.id is not null then
    perform public.write_audit_log(
      p_team_id,
      'Wishlist Editing Closed',
      'team_seasons',
      v_closed.id::integer,
      jsonb_build_object('season', v_closed.season_code)
    );
  end if;

  if p_wishlist_open is not null then
    perform public.write_audit_log(
      p_team_id,
      case when p_wishlist_open then 'Wishlist Editing Opened' else 'Wishlist Editing Closed' end,
      'team_seasons',
      v_row.id::integer,
      jsonb_build_object('season', p_season_code)
    );
  end if;

  if v_raiders is not null then
    perform public.write_audit_log(
      p_team_id,
      'Wishlist Unlocks Cleared',
      'players',
      null,
      jsonb_build_object('season', p_season_code, 'raiders', v_raiders)
    );
  end if;

  return v_row;
end;
$$;

create or replace function public.restrict_item_preferences_to_open_wishlist()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_row public.item_preferences;
begin
  if current_user = 'authenticated' then
    -- An update is checked on both sides, so a row can neither be edited in
    -- a closed season nor moved into one; once when neither side moves.
    foreach v_row in array case
        when tg_op = 'INSERT' then array[new]
        when tg_op = 'DELETE' then array[old]
        when (new.player_id, new.team_id, new.season) is not distinct from (old.player_id, old.team_id, old.season)
          then array[old]
        else array[old, new]
      end
    loop
      if public.is_own_player(v_row.player_id) then
        -- The Team Owner's lock, from the team's grid (#1653).
        if not public.has_team_permission(v_row.team_id, 'edit_own_wishlist') then
          raise exception 'your rank cannot edit its wishlist on this team';
        end if;
        if not exists (
             select 1 from public.team_seasons ts
             where ts.team_id = v_row.team_id and ts.season_code = v_row.season and ts.wishlist_open
           )
           -- One raider's unlock: the live season, while the team has none open.
           and not (
             (v_row.season = public.current_season()) is true
             and exists (
               select 1 from public.players p
               where p.id = v_row.player_id and p.wishlist_allowed
             )
             and not exists (
               select 1 from public.team_seasons ts
               where ts.team_id = v_row.team_id and ts.wishlist_open
             )
           )
        then
          raise exception 'wishlist editing is not open for that season on this team';
        end if;
      end if;
    end loop;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end $$;
