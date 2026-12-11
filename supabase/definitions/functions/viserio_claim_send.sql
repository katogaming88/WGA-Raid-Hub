-- Function public.viserio_claim_send: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_claim_send(p_team_id integer)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with claimed as (
    update team_viserio_keys k
       set sending_until = now() + interval '5 minutes',
           send_claim = gen_random_uuid()
     where k.team_id = p_team_id
       and (k.sending_until is null or k.sending_until < now())
       and (k.blocked_until is null or k.blocked_until <= now())
    returning k.send_claim
  )
  select send_claim from claimed;
$function$;
