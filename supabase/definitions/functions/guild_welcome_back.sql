-- Function public.guild_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.guild_welcome_back(p_team_id integer)
 RETURNS TABLE(name text, teams text, welcome_back boolean, why_not text, marked_by text, marked_at timestamp with time zone, watch_note text, officer_record boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_guild_id integer;
begin
  select t.guild_id into v_guild_id from public.teams t where t.id = p_team_id;
  if v_guild_id is null then
    raise exception 'Team % not found', p_team_id;
  end if;
  if not (public.has_team_permission(p_team_id, 'edit_roster')
          or public.has_guild_permission(v_guild_id, 'view_every_team')
          or public.has_guild_permission(v_guild_id, 'change_team_owner')
          or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;

  return query
  select
    (select public.team_member_name(m.team_id, m.id)
       from public.team_members m
       join public.teams t on t.id = m.team_id
      where m.person_id = w.person_id and t.guild_id = v_guild_id
      order by m.archived_at is null desc, m.archived_at desc, m.id desc
      limit 1),
    (select string_agg(distinct t.name, ', ' order by t.name)
       from public.team_members m
       join public.teams t on t.id = m.team_id
      where m.person_id = w.person_id and t.guild_id = v_guild_id),
    w.welcome_back, w.why_not,
    case when w.marked_by is null then null else public.guild_person_name(v_guild_id, w.marked_by) end,
    w.marked_at, w.watch_note, w.officer_record
    from public.welcome_back w
   where w.guild_id = v_guild_id
   order by w.welcome_back, w.marked_at desc;
end;
$function$;
