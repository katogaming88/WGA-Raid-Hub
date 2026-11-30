-- Function public.mark_not_welcome_back: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): authenticated

CREATE OR REPLACE FUNCTION public.mark_not_welcome_back(p_team_id integer, p_team_member_id integer, p_why_not text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.has_team_permission(p_team_id, 'edit_roster') or public.is_site_admin()) then
    raise exception 'Not authorized';
  end if;
  perform public.record_not_welcome_back(p_team_id, p_team_member_id, p_why_not);
end;
$function$;
