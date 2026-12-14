-- Function public.team_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.team_welcome_back(p_team_id integer)
 RETURNS TABLE(team_member_id integer, welcome_back boolean, why_not text, marked_by text, marked_at timestamp with time zone, watch_note text, officer_record boolean)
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
  select m.id, w.welcome_back, w.why_not,
         case when w.marked_by is null then null else public.guild_person_name(v_guild_id, w.marked_by) end,
         w.marked_at, w.watch_note, w.officer_record
    from public.team_members m
    join public.welcome_back w on w.person_id = m.person_id and w.guild_id = v_guild_id
   where m.team_id = p_team_id;
end;
$function$;
