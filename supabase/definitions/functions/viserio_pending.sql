-- Function public.viserio_pending: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.viserio_pending(p_team_id integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'team_member_id', q.team_member_id,
           'queued_at', q.queued_at,
           'viserio_member_id', coalesce(l.viserio_member_id, q.viserio_member_id),
           'matched_by', l.matched_by,
           'on_roster', m.id is not null and m.archived_at is null,
           'name', case when m.id is not null then team_member_name(p_team_id, m.id) end,
           'rank', m.rank,
           'trial', coalesce(c.trial, false),
           'role', c.role,
           'characters', coalesce(c.characters, '[]'::jsonb),
           'removed_characters', coalesce(to_jsonb(q.removed_characters), '[]'::jsonb),
           -- Archived characters, only for finding an archived Member in
           -- Viserio to take them off; never sent.
           'former_characters', coalesce(c.former, '[]'::jsonb)
         ) order by q.queued_at), '[]'::jsonb)
    from viserio_roster_queue q
    left join team_members m on m.id = q.team_member_id and m.team_id = q.team_id
    left join viserio_member_links l on l.team_id = q.team_id and l.team_member_id = q.team_member_id
    -- The Member's raiding characters, oldest first: the first is their main.
    left join lateral (
      select jsonb_agg(p.name_realm order by p.id) filter (where p.archived_at is null) as characters,
             jsonb_agg(p.name_realm order by p.id) filter (where p.archived_at is not null) as former,
             coalesce(bool_or(p.is_trial) filter (where p.archived_at is null), false) as trial,
             (array_agg(cs.role order by p.id) filter (where p.archived_at is null))[1] as role
        from players p
        left join classes_specs cs on cs.id = p.class_spec_id
       where p.team_id = q.team_id and p.team_member_id = q.team_member_id
    ) c on true
   where q.team_id = p_team_id;
$function$;
