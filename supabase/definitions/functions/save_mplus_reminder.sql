-- Function public.save_mplus_reminder: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.save_mplus_reminder(p_person_id integer, p_group_id integer, p_player_id integer, p_minutes integer)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_starts_at timestamp with time zone;
begin
  if not person_owns_player(p_person_id, p_player_id) then
    raise exception 'Not authorized';
  end if;
  if p_minutes is not null and p_minutes not in (15, 30, 60, 120) then
    raise exception 'Choose a reminder 15 minutes, 30 minutes, 1 hour or 2 hours before.';
  end if;
  select g.starts_at into v_starts_at from mplus_groups g where g.id = p_group_id;
  if v_starts_at <= now() then
    raise exception 'This group has already started.';
  end if;

  -- One already sent goes again only when the new time is still to come.
  update mplus_group_members m
  set remind_minutes = p_minutes,
      reminded_at = case when v_starts_at - make_interval(mins => p_minutes) > now() then null else m.reminded_at end,
      updated_at = now()
  where m.group_id = p_group_id and m.player_id = p_player_id and m.status in ('requested', 'member');
  if not found then
    raise exception 'This character is not in the group.';
  end if;
end;
$function$;
