-- Function public.link_auth_user_to_member: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.link_auth_user_to_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_listed integer;
  v_own integer;
  v_own_rank text;
  v_owned integer[];
begin
  select id into v_own from people where auth_user_id = new.user_id;

  -- Only a Discord identity attaches a person listed by Discord id.
  if new.provider is distinct from 'discord' then
    if v_own is null then
      insert into people (auth_user_id) values (new.user_id) on conflict do nothing;
    end if;
    return new;
  end if;

  select id into v_listed from people where discord_id = new.provider_id;

  if v_listed is null and v_own is null then
    insert into people (auth_user_id, discord_id) values (new.user_id, new.provider_id);
  elsif v_listed is null then
    update people set discord_id = new.provider_id where id = v_own and discord_id is null;
  elsif v_own is null then
    update people set auth_user_id = new.user_id where id = v_listed and auth_user_id is null;
  elsif v_listed <> v_own then
    -- Hold the Battle.net person still, so an invite accepted at this moment either
    -- lands before the sweep below or fails on the person being gone.
    perform 1 from people where id = v_own for update;

    -- The Battle.net person held the Owner rank: the person kept takes it.
    -- Guild ranks first: a guild Owner's officer grant moves only once the Owner row has.
    -- Both hold a rank in the same guild and the Battle.net one is its Owner:
    -- the person kept becomes the Owner.
    select coalesce(array_agg(o.guild_id), '{}') into v_owned
      from guild_ranks o
     where o.person_id = v_own and o.rank = 'owner'
       and exists (select 1 from guild_ranks l where l.person_id = v_listed and l.guild_id = o.guild_id);
    delete from guild_ranks o
     where o.person_id = v_own
       and exists (select 1 from guild_ranks l where l.person_id = v_listed and l.guild_id = o.guild_id);
    update guild_ranks set rank = 'owner' where person_id = v_listed and guild_id = any (v_owned);
    update guild_ranks set person_id = v_listed where person_id = v_own;

    select coalesce(staff_rank, 'admin') into v_own_rank
      from guild_grants where person_id = v_own and grant_type = 'site_admin';
    delete from guild_grants o
     where o.person_id = v_own
       and exists (select 1 from guild_grants l
                    where l.person_id = v_listed and l.guild_id = o.guild_id and l.grant_type = o.grant_type);
    -- Both held Staff: the person kept keeps the higher rank, so linking never demotes anyone.
    update guild_grants set staff_rank = v_own_rank
     where person_id = v_listed and grant_type = 'site_admin' and v_own_rank is not null
       and array_position(array['owner', 'admin', 'moderator', 'support'], coalesce(staff_rank, 'admin'))
         > array_position(array['owner', 'admin', 'moderator', 'support'], v_own_rank);
    update guild_grants set person_id = v_listed where person_id = v_own;

    update main_swap_requests set reviewed_by = v_listed where reviewed_by = v_own;
    update staff_invites set made_by = v_listed where made_by = v_own;
    update staff_invites set accepted_by = v_listed where accepted_by = v_own;
    update staff_invites set decided_by = v_listed where decided_by = v_own;

    delete from people where id = v_own;
    update people set auth_user_id = new.user_id where id = v_listed and auth_user_id is null;
  end if;

  return new;
end;
$function$;
