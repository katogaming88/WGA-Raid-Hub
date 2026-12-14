-- #2021: one set of team switches, not two.
--
-- A team turns parts of the site off in team_settings.config.features (the
-- current site's Admin -> Features; a missing key reads as on). #2001 added
-- teams.attendance_and_loot for We Go Forever, which overlapped the Loot and
-- Attendance switches. This moves that team onto the switches, points the
-- attendance trigger at them and drops the column.
--
-- It also gives the guild its own BoE sales switch (guilds.boe_sales), since
-- BoE sales is a guild page in the new app, not a team one.

-- We Go Forever keeps loot and attendance off, now as switches. Every other
-- team has the column on, so nothing else changes.
update public.team_settings s
   set config = jsonb_set(
         s.config,
         '{features}',
         coalesce(s.config -> 'features', '{}'::jsonb) || '{"loot": false, "attendance": false}'::jsonb
       )
  from public.teams t
 where t.id = s.team_id
   and not t.attendance_and_loot;

-- With the Attendance switch off, no attendance row is written or changed for
-- the team, by any path, as before (deleting one still works). A row written before it was turned off
-- stays as it was, except that it may move to another character: an approved
-- main swap and add_signup_to_roster() carry a raider's nights over by
-- changing player_id alone. Immolation has old nights and the switch off, so
-- this is no longer only We Go Forever's case (the #2019 review's note).
create or replace function public.skip_attendance_when_off()
 returns trigger
 language plpgsql
 security definer
 set search_path = public
as $function$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'player_id') = (to_jsonb(old) - 'player_id') then
    return new;
  end if;
  if exists (
    select 1 from public.team_settings s
     where s.team_id = new.team_id and s.config -> 'features' -> 'attendance' = 'false'::jsonb
  ) then
    return null;
  end if;
  return new;
end;
$function$;

revoke all on function public.skip_attendance_when_off() from public, anon, authenticated;

alter table public.teams drop column attendance_and_loot;

-- The guild's BoE sales page, on unless the guild turns it off.
alter table public.guilds add column boe_sales boolean not null default true;

comment on column public.guilds.boe_sales is
  'Whether the guild uses the BoE sales page (#2021). Off hides it in the new app; saved by set_guild_boe_sales().';

-- Guild settings' BoE switch, for whoever holds Edit BoE payout settings on
-- the guild grid. No change, no write and no audit line.
create function public.set_guild_boe_sales(p_guild_id integer, p_on boolean)
 returns void
 language plpgsql
 security definer
 set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_was boolean;
begin
  if v_uid is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_guild_permission(p_guild_id, 'edit_boe_settings') then
    raise exception 'Not authorized';
  end if;
  if p_on is null then
    raise exception 'Say whether the guild uses BoE sales';
  end if;
  -- Locked, so two saves at once write one audit line, not two.
  select g.boe_sales into v_was from public.guilds g where g.id = p_guild_id for update;
  if v_was is null then
    raise exception 'Not authorized';
  end if;
  if p_on = v_was then
    return;
  end if;

  update public.guilds set boe_sales = p_on where id = p_guild_id;

  insert into public.audit_log (team_id, actor_id, action, target_type, target_id, detail)
  values (null, v_uid, case when p_on then 'BoE Sales On' else 'BoE Sales Off' end, 'guilds', p_guild_id, null);
end;
$function$;

revoke all on function public.set_guild_boe_sales(integer, boolean) from public, anon;
grant execute on function public.set_guild_boe_sales(integer, boolean) to authenticated;
