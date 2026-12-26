-- Function public.mplus_group_card_due: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.mplus_group_card_due()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_table_name = 'mplus_groups' then
    update mplus_group_posts set refresh_at = now() where group_id = old.id;
  elsif tg_op = 'INSERT' then
    update mplus_group_posts set refresh_at = now() where group_id = new.group_id;
  else
    update mplus_group_posts set refresh_at = now() where group_id = old.group_id;
  end if;
  return null;
end;
$function$;
