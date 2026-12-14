-- Function public.viserio_connection: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_connection(p_team_id integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('api_key', s.decrypted_secret, 'group_id', k.group_id, 'blocked_until', k.blocked_until,
                            'sending', coalesce(k.sending_until > now(), false))
    from team_viserio_keys k
    join vault.decrypted_secrets s on s.id = k.key_secret_id
   where k.team_id = p_team_id;
$function$;
