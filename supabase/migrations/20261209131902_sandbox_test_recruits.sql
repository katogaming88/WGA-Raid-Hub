-- #2065: the Sandbox gets three made-up recruits, so Recruiting there is not
-- empty for the guild test and the video tours (#1697, #2055).
--
-- One at each stage an officer walks a recruit through: waiting on the
-- officers, on trial, and joined. Each is a record with no person, as an
-- officer-added record with no Discord id is, and a name ending "test" on the
-- made-up realm Sandbox, so none can be mistaken for a real applicant or match
-- a real character. A note on each says it is a test.
--
-- The spare Discord account for trying the ticket steps is NOT here: the repo
-- is public, so Kat links her id to the first recruit by hand afterwards (the
-- statement is in docs/database-decisions.md, with a placeholder).
--
-- Only We Go Again's Sandbox (team keys repeat across guilds). Nothing is added where there is no Sandbox team with a recruiting row (the
-- local seed, CI), and a second run adds nothing: a recruit is skipped when a
-- record with its name is already on the team. Taking them off later is
-- another migration (or Declined, then removed).

with recruits (name_realm, class_name, spec_name, status, item_level, mplus, logs, bosses, applied, trial, closed) as (
  values
    ('Testrecruit-Sandbox', 'Mage', 'Frost', 'waiting_on_officers', 332, 2450.0, 78.5, 8,
       now() - interval '2 days', null::int, null::int),
    ('Trialtest-Sandbox', 'Priest', 'Holy', 'on_trial', 335, 2610.5, 84.0, 9,
       now() - interval '4 days', 14, null),
    ('Joinedtest-Sandbox', 'Rogue', 'Assassination', 'joined', 338, 2750.0, 91.2, 9,
       now() - interval '30 days', 14, 12)
),
made as (
  insert into public.recruit_applications
    (team_id, source, status, name_realm, class_name, spec_name, item_level, mplus_score,
     logs_best_average, mythic_bosses_killed, answers, time_zone, applied_at,
     applicant_last_message_at, trial_starts_on, trial_ends_on, closed_at)
  select r.team_id, 'application', v.status, v.name_realm, v.class_name, v.spec_name, v.item_level, v.mplus,
         v.logs, v.bosses,
         jsonb_build_array(
           jsonb_build_object('key', 'about', 'label', 'A line about themselves',
             'prompt', 'Tell the team about yourself.', 'answer_type', 'short_text',
             'answer', 'A made-up test recruit for trying the Recruiting pages.'),
           jsonb_build_object('key', 'why', 'label', 'Why this team',
             'prompt', 'What made you want to raid with this team?', 'answer_type', 'paragraph',
             'answer', 'Nothing here is a real person. Open this recruit to try a trial, a note or a reply.')
         ),
         'America/New_York', v.applied, v.applied,
         case when v.trial is not null then (v.applied + interval '1 day')::date end,
         case when v.trial is not null then (v.applied + interval '1 day')::date + v.trial end,
         case when v.status = 'joined' then now() - make_interval(days => v.closed) end
    from public.teams t
    join public.guilds g on g.id = t.guild_id and g.url_key = 'wga'
    join public.team_recruiting r on r.team_id = t.id
   cross join recruits v
   where t.slug = 'sandbox'
     and not exists (
       select 1 from public.recruit_applications a where a.team_id = t.id and a.name_realm = v.name_realm
     )
  returning id, status, applied_at, closed_at, trial_starts_on
),
events as (
  insert into public.recruit_events (application_id, kind, created_at)
  select id, 'applied', applied_at from made
  union all
  select id, 'trial_started', trial_starts_on::timestamptz from made where trial_starts_on is not null
  union all
  select id, 'joined', closed_at from made where status = 'joined'
)
insert into public.recruit_notes (application_id, source, body)
select id, 'site', 'A made-up test recruit on the Sandbox. Safe to try anything on.' from made;
