-- Function public.give_member_name: current definition, generated from the database.
-- Do not edit: change it with a migration, then run `npm run db:definitions` (#1107).
-- execute (site roles): none

CREATE OR REPLACE FUNCTION public.give_member_name(p_team_member_id integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_team_id integer;
  v_name_realm text;
  v_label text;
  v_tries integer := 0;
begin
  loop
    select tm.team_id, p.name_realm, nullif(btrim(p.nickname), '')
      into v_team_id, v_name_realm, v_label
      from public.team_members tm
      join public.players p
        on p.team_member_id = tm.id and p.team_id = tm.team_id and p.archived_at is null
     where tm.id = p_team_member_id
       and tm.archived_at is null
       and not exists (select 1 from public.names n where n.team_member_id = tm.id)
     -- The main: the character the membership names, else the earliest joined.
     order by (p.name_realm_key = lower(replace(tm.name_realm, ' ', ''))) desc nulls last,
              p.join_date nulls last, p.id
     limit 1;
    if not found then
      return;
    end if;

    if v_label is null or exists (
      select 1 from public.names n where n.team_id = v_team_id and lower(btrim(n.label)) = lower(v_label)
    ) then
      v_label := public.free_name_label(v_team_id, v_name_realm);
    end if;

    -- Two people can land on one label at once, and one person can get two
    -- characters at once. The second waits on the first, then looks again: at
    -- another label, or at nothing left to do.
    begin
      insert into public.names (team_id, label, team_member_id)
      values (v_team_id, v_label, p_team_member_id);
      return;
    exception when unique_violation then
      v_tries := v_tries + 1;
      if v_tries >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$function$;
