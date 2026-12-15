-- Function public.queue_signup_digests: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.queue_signup_digests()
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  -- A notice that failed all its tries: its signups go out again tonight.
  with failed as (
    update discord_post_queue
       set status = 'skipped'
     where action = 'signup' and status = 'failed' and payload ? 'signups'
    returning payload
  )
  update season_signups s
     set officer_notice_pending = true
    from failed f, jsonb_array_elements(f.payload -> 'signups') e
   where s.id = (e ->> 'id')::integer;

  with taken as (
    update season_signups
       set officer_notice_pending = false
     where officer_notice_pending
    returning *
  ),
  listed as (
    select t.team_id,
           (row_number() over (partition by t.team_id order by t.submitted_at, t.id) - 1) as n,
           jsonb_build_object(
             'id', t.id,
             'charName', coalesce(nullif(btrim(t.signup_name_realm), ''), '(no name)'),
             'className', cs.class,
             'mainSpec', cs.spec,
             'role', cs.role,
             'offSpecs', t.off_specs,
             'backupTank', t.is_backup_tank,
             'backupHealer', t.is_backup_healer,
             'mainSwap', t.main_swap,
             'swapFromNameRealm', t.swap_from_name_realm,
             'notes', t.player_note,
             'discord', coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
             'submittedAt', t.submitted_at
           ) as item
      from taken t
      join classes_specs cs on cs.id = coalesce(t.class_spec_id, t.swap_class_spec_id)
      left join auth.users u on u.id = t.auth_user_id
  )
  select queue_discord_post(l.team_id, 'officer_requests', 'signup',
                            jsonb_build_object('signups', jsonb_agg(l.item order by l.n)))
    from listed l
   group by l.team_id, l.n / 20;
$function$;
