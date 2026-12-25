-- Function public.claim_mplus_reminders: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.claim_mplus_reminders(p_limit integer DEFAULT 25)
 RETURNS TABLE(group_id integer, player_id integer, discord_id text, path text, starts_at timestamp with time zone, dungeon text, key_min integer, key_max integer, members text[], claimed_at timestamp with time zone)
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  with due as (
    select m.group_id, m.player_id, pe.discord_id
    from mplus_group_members m
    join mplus_groups g on g.id = m.group_id
    join players p on p.id = m.player_id and p.archived_at is null
    join team_members tm on tm.id = p.team_member_id and tm.archived_at is null
    join people pe on pe.id = tm.person_id and pe.discord_id is not null
    where m.status = 'member'
      and m.remind_minutes is not null
      and m.reminded_at is null
      and g.starts_at > now()
      and g.starts_at - make_interval(mins => m.remind_minutes) <= now()
      and not exists (
        select 1 from team_settings ts
        where ts.team_id = g.team_id and ts.config->'features'->>'mplus' = 'false'
      )
    order by g.starts_at, m.group_id, m.player_id
    limit p_limit
    for update of m skip locked
  ), taken as (
    update mplus_group_members m
    set reminded_at = now()
    from due
    where m.group_id = due.group_id and m.player_id = due.player_id
    returning m.group_id, m.player_id, due.discord_id, m.reminded_at
  )
  select t.group_id, t.player_id, t.discord_id, mplus_group_path(g.team_id, g.id), g.starts_at, d.name,
         g.key_min::integer, g.key_max::integer,
         array(
           select coalesce(nullif(btrim(p.nickname), ''), split_part(p.name_realm, '-', 1)) || ' (' || o.role || ')'
           from mplus_group_members o
           join players p on p.id = o.player_id
           where o.group_id = g.id and o.status = 'member' and p.archived_at is null
           order by o.player_id <> g.leader_player_id, o.created_at, o.player_id
         ),
         t.reminded_at
  from taken t
  join mplus_groups g on g.id = t.group_id
  left join mplus_dungeons d on d.dungeon_id = g.dungeon_id;
$function$;
