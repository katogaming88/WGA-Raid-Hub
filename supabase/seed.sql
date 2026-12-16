-- Local/CI test fixtures. Applied automatically by `supabase db reset`
-- (config.toml [db.seed]). Never pushed to the cloud: `db push` only runs
-- migrations.
--
-- Identities used by tests/rls/. The UUIDs are what the harness puts in
-- request.jwt.claims to impersonate each person; they must stay in sync
-- with tests/rls/helpers.js.
--
--   ...0001  officer on team 1          phoenix-officer
--   ...0002  team leader on team 1      phoenix-leader
--   ...0003  raider on team 1           phoenix-raider
--   ...0004  site admin (no team role)  admin
--   ...0005  officer on team 2          hellfire-officer
--   ...0006  a season_signups.auth_user_id owner, no team_members/players row
--            (get_own_signup()/update_own_signup() never touch those tables)
--                                       signup-owner
--   ...0007  guild officer (#607): a plain raider on team 1, no officer/
--            team_leader role anywhere, but granted guild_officers -- models
--            a Guild Master raiding on one team with no team-leadership role
--                                       guild-officer
--   ...0008  officer on team 3          immolation-officer
--   ...0009  team leader on team 3      immolation-leader
--   ...0010  raider on team 3           immolation-raider
--   ...0011  officer on team 4          wrathless-officer
--   ...0012  team leader on team 4      wrathless-leader
--   ...0013  raider on team 4           wrathless-raider
--   ...0014  BoE manager, no team row   boe-manager
--   ...0015  team leader on team 2      hellfire-leader
--   ...0016  raider on team 2           hellfire-raider
--   ...0017  officer on We Go Forever   forever-officer
--   ...0018  team leader on it          forever-leader
--   ...0019  raider on it               forever-raider
--
-- The persona names follow the scheme a restored snapshot mints from the
-- teams table (scripts/dev/snapshot-personas.js, #1065): <slug>-officer,
-- <slug>-leader, <slug>-raider, and the guild-wide grants by name. Team 1 is
-- Phoenix and team 2 Hellfire Rollers here as in production, so
-- phoenix-officer means the same person after a reset and after a snapshot.
-- tests/rls/seed-personas.test.js holds the seed to it.

-- The auth side of those identities (#1053). Until this they were bare ids,
-- which is all tests/rls needs (it impersonates through request.jwt.claims
-- inside a rolled-back transaction and never authenticates). A browser cannot
-- do that, so signing in to the local site needs rows the auth service will
-- issue a magic link against: `npm run dev:login -- phoenix-officer`.
--
-- Three details are load bearing:
--   * provider_id must equal the team or grant row's discord_id below, because
--     link_auth_user_to_member() keys on that. A mismatch signs in fine and
--     then sees nothing, which reads as broken policies.
--   * the four token columns are '' rather than null. GoTrue scans them into
--     plain strings, so a null is a 500 on sign-in; the other four token
--     columns already default to ''.
--   * @wga.local is never a real inbox, and the local stack mails nothing
--     anyway (Mailpit catches it).
--
-- ...0006 gets no persona name in the login script because it stands for
-- somebody with a signup and no roster row, so it has no grant row to link to.
-- `npm run dev:login -- --discord-id <id>` reaches any identity, seeded or not.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select
  '00000000-0000-0000-0000-000000000000',
  p.id::uuid,
  'authenticated',
  'authenticated',
  p.email,
  '',
  now(),
  '', '', '', '',
  '{"provider":"discord","providers":["discord"]}'::jsonb,
  jsonb_build_object('provider_id', p.provider_id, 'full_name', p.full_name),
  now(),
  now()
from (values
  ('00000000-0000-0000-0000-000000000001', 'phoenix-officer@wga.local',  'discord-officer-1',      'Phoenix Officer'),
  ('00000000-0000-0000-0000-000000000002', 'phoenix-leader@wga.local',   'discord-leader-1',       'Phoenix Leader'),
  ('00000000-0000-0000-0000-000000000003', 'phoenix-raider@wga.local',   'discord-raider-1',       'Phoenix Raider'),
  ('00000000-0000-0000-0000-000000000004', 'admin@wga.local',            'discord-site-admin',     'Admin'),
  ('00000000-0000-0000-0000-000000000005', 'hellfire-officer@wga.local', 'discord-officer-2',      'Hellfire Officer'),
  ('00000000-0000-0000-0000-000000000006', 'signup-owner@wga.local',     'discord-signup-owner',   'Signup Owner'),
  ('00000000-0000-0000-0000-000000000007', 'guild-officer@wga.local',    'discord-guildofficer-1', 'Guild Officer'),
  ('00000000-0000-0000-0000-000000000008', 'immolation-officer@wga.local', 'discord-officer-3',     'Immolation Officer'),
  ('00000000-0000-0000-0000-000000000009', 'immolation-leader@wga.local',  'discord-leader-3',      'Immolation Leader'),
  ('00000000-0000-0000-0000-000000000010', 'immolation-raider@wga.local',  'discord-raider-3',      'Immolation Raider'),
  ('00000000-0000-0000-0000-000000000011', 'wrathless-officer@wga.local',  'discord-officer-4',     'Wrathless Officer'),
  ('00000000-0000-0000-0000-000000000012', 'wrathless-leader@wga.local',   'discord-leader-4',      'Wrathless Leader'),
  ('00000000-0000-0000-0000-000000000013', 'wrathless-raider@wga.local',   'discord-raider-4',      'Wrathless Raider'),
  ('00000000-0000-0000-0000-000000000014', 'boe-manager@wga.local',        'discord-boe-manager',   'BoE Manager'),
  ('00000000-0000-0000-0000-000000000015', 'hellfire-leader@wga.local',    'discord-leader-2',      'Hellfire Leader'),
  ('00000000-0000-0000-0000-000000000016', 'hellfire-raider@wga.local',    'discord-raider-2',      'Hellfire Raider'),
  ('00000000-0000-0000-0000-000000000017', 'forever-officer@wga.local',    'discord-officer-forever', 'Forever Officer'),
  ('00000000-0000-0000-0000-000000000018', 'forever-leader@wga.local',     'discord-leader-forever',  'Forever Leader'),
  ('00000000-0000-0000-0000-000000000019', 'forever-raider@wga.local',     'discord-raider-forever',  'Forever Raider')
) as p(id, email, provider_id, full_name);

-- One identity row each, and it is a Discord one, because since #1135 this is
-- where identity comes from: current_discord_id() and the grant link trigger
-- both read auth.identities, so a persona with an email identity resolves to
-- nobody. Production looks exactly like this, one discord identity per account
-- and no email identity anywhere.
--
-- It does not cost the local login. `npm run dev:login` signs a persona in with
-- an admin magic link, which GoTrue looks up by auth.users.email, and verifying
-- one against a discord-only account adds no email identity (checked on the
-- pinned local stack, 2026-09-13).
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select
  u.raw_user_meta_data ->> 'provider_id',
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'provider_id', u.raw_user_meta_data ->> 'provider_id'),
  'discord',
  now(),
  now(),
  now()
from auth.users u;

-- Production's teams, less Wrathless (id 4), which a migration creates on
-- every stack (20260826220829_wrathless_team.sql). Immolation was created in
-- production by hand, so it is seeded here to keep the seeded teams table the
-- same shape as production's (#1065).
-- The guild row itself is also made by a migration (20260913180002_guild_url_keys.sql).
insert into public.teams (id, name, slug, guild_id) values
  (1, 'Team Phoenix', 'phoenix', (select id from public.guilds where url_key = 'wga')),
  (2, 'Hellfire Rollers', 'hellfire', (select id from public.guilds where url_key = 'wga')),
  (3, 'Immolation', 'immolation', (select id from public.guilds where url_key = 'wga'));

-- The season every seeded stamp below carries (#932). Since the foreign keys
-- on the fourteen season columns, a stamp has to name a seasons row; this one
-- is 'seed-season' as both code and name so the seeded rows keep the value
-- the tests know, distinct from any real tier. Its window sits before the
-- first tier, since tiers cannot overlap and only the migration's MID2 is
-- open-ended. A test that stamps its own season inserts its own row inside
-- its transaction (tests/rls/helpers.js seedSeason).
insert into public.seasons (code, display_name, starts_at, ends_at) values
  ('seed-season', 'seed-season', '2026-01-01', '2026-01-31');

insert into public.team_members (id, team_id, discord_id, auth_user_id, role, name_realm) values
  (1, 1, 'discord-officer-1', '00000000-0000-0000-0000-000000000001', 'officer', 'Seedofficer-Illidan'),
  (2, 1, 'discord-leader-1',  '00000000-0000-0000-0000-000000000002', 'team_leader', 'Seedleader-Illidan'),
  (3, 1, 'discord-raider-1',  '00000000-0000-0000-0000-000000000003', 'raider',  'Seedraider-Illidan'),
  (4, 2, 'discord-officer-2', '00000000-0000-0000-0000-000000000005', 'officer', 'Seedofficertwo-Illidan'),
  (5, 1, 'discord-guildofficer-1', '00000000-0000-0000-0000-000000000007', 'raider', 'Seedguildofficer-Illidan'),
  (6, 3, 'discord-officer-3', '00000000-0000-0000-0000-000000000008', 'officer', 'Seedimmolationofficer-Illidan'),
  (7, 3, 'discord-leader-3',  '00000000-0000-0000-0000-000000000009', 'team_leader', 'Seedimmolationleader-Illidan'),
  (8, 3, 'discord-raider-3',  '00000000-0000-0000-0000-000000000010', 'raider',  'Seedimmolationraider-Illidan'),
  (9, 4, 'discord-officer-4', '00000000-0000-0000-0000-000000000011', 'officer', 'Seedwrathlessofficer-Illidan'),
  (10, 4, 'discord-leader-4', '00000000-0000-0000-0000-000000000012', 'team_leader', 'Seedwrathlessleader-Illidan'),
  (11, 4, 'discord-raider-4', '00000000-0000-0000-0000-000000000013', 'raider',  'Seedwrathlessraider-Illidan'),
  (12, 2, 'discord-leader-2',  '00000000-0000-0000-0000-000000000015', 'team_leader', 'Seedhellfireleader-Illidan'),
  (13, 2, 'discord-raider-2',  '00000000-0000-0000-0000-000000000016', 'raider',  'Seedhellfireraider-Illidan');

-- We Go Forever's three (#2001). A migration makes the team, so its id comes
-- from the sequence; looked up by its key.
insert into public.team_members (id, team_id, discord_id, auth_user_id, role, name_realm)
select m.id, (select id from public.teams where slug = 'forever'), m.discord_id, m.auth_user_id::uuid, m.role, m.name_realm
from (values
  (14, 'discord-officer-forever', '00000000-0000-0000-0000-000000000017', 'officer', 'Seedforeverofficer Lothian'),
  (15, 'discord-leader-forever',  '00000000-0000-0000-0000-000000000018', 'team_leader', 'Seedforeverleader Lothian'),
  (16, 'discord-raider-forever',  '00000000-0000-0000-0000-000000000019', 'raider', 'Seedforeverraider Lothian')
) as m(id, discord_id, auth_user_id, role, name_realm);

-- Guild-wide grants (#942): one guild_grants row per person per grant. The
-- identity rows above already made each person, so the lookup finds them.
insert into public.guild_grants (person_id, guild_id, grant_type, staff_rank)
select public.person_for_discord_id(g.discord_id), (select id from public.guilds where url_key = 'wga'), g.grant_type, g.staff_rank
from (values
  ('discord-site-admin', 'site_admin', 'owner'),
  ('discord-guildofficer-1', 'guild_officer', null)
) as g(discord_id, grant_type, staff_rank);

-- The guild's Owner (#1648): a team leader, as Kat is on production.
-- Immolation's, whom no test leans on as an ungranted leader. The Owner gets
-- the guild_officer grant through guild_ranks_keep_grant. The site admin
-- stays Staff alone, unlike Rex, so the tests keep a Staff with no guild rank.
insert into public.guild_ranks (guild_id, person_id, rank)
values ((select id from public.guilds where url_key = 'wga'), public.person_for_discord_id('discord-leader-3'), 'owner');

insert into public.classes_specs (id, class, spec, role) values
  (1, 'Mage', 'Frost', 'Ranged');

-- Item 3 is the seed's one BoE (#875): submit_boe_found links a find to a
-- flagged row only, and the picker suites want one to offer. Unscoped (no
-- wcl_zone_id), like the other two, so it shows for every season.
insert into public.items (id, wow_item_id, name, slot, armor_type, is_boe) values
  (1, 100001, 'Seed Test Staff', 'Two-Hand', null, false),
  (2, 100002, 'Seed Test Robe', 'Chest', 'Cloth', false),
  (3, 100003, 'Seed Test BoE Belt', 'Waist', 'Leather', true);

insert into public.players (id, team_id, name_realm, class_spec_id) values
  (1, 1, 'Seedraider-Illidan', 1),
  (2, 1, 'Seedplayertwo-Illidan', 1),
  (3, 2, 'Seedhellfire-Illidan', 1),
  (4, 3, 'Seedimmolationraider-Illidan', 1),
  (5, 4, 'Seedwrathlessraider-Illidan', 1),
  (6, 2, 'Seedhellfireraider-Illidan', 1);

-- One row per gated table so the harness can prove invisibility to the
-- wrong roles and visibility plus UPDATE reach to the right ones.

insert into public.audit_log (id, team_id, actor_id, action) values
  (1, 1, '00000000-0000-0000-0000-000000000001', 'seed_test_action');

insert into public.bis_requests (id, team_id, player_id, bis_link, status) values
  (1, 1, 1, 'https://example.com/seed-bis-link', 'pending');

insert into public.mplus_exclusion_requests (id, team_id, player_id, reason, status) values
  (1, 1, 1, 'seed test reason', 'pending');

-- #925: player 1 carries the note so the gated-table matrix has a row to
-- prove invisible to anon and raiders. Player 2 is left without one, so the
-- write assertions have a free primary key to insert against.
insert into public.player_officer_notes (player_id, team_id, officer_notes) values
  (1, 1, 'seed officer note');

-- Signup 1 exercises the gated-table matrix; 2 and 3 are approved so the
-- pending_roster view and add_signup_to_roster() have rows to work with.
insert into public.season_signups (id, team_id, signup_name_realm, class_spec_id, season, status) values
  (1, 1, 'Seedsignup-Illidan', 1, 'seed-season', 'pending'),
  (2, 1, 'Seedapproved-Illidan', 1, 'seed-season', 'approved'),
  (3, 2, 'Seedapprovedtwo-Illidan', 1, 'seed-season', 'approved');

insert into public.self_received_requests (id, team_id, player_id, self_item_id, status) values
  (1, 1, 1, 2, 'pending');

-- Corrections fixtures (#756): an approved and a rejected row on team 1 plus
-- an approved row on team 2, so delete_self_received_request() and the
-- revert-to-pending UPDATE path have per-role targets.
insert into public.self_received_requests (id, team_id, player_id, self_item_id, status, track, source, slot) values
  (2, 1, 1, 1, 'approved', 'Hero', 'M+', null),
  (3, 1, 2, 2, 'rejected', 'Champion', 'Great Vault', null),
  (4, 2, 3, 1, 'approved', 'Myth', 'Crafted', null);

-- BoE tracker (#745): item 1 is found and owned by (unlinked) player 1 so
-- own-row read tests can link and see it; item 2 is sold with an unresolved
-- finder and a split satisfying the policy formula (150000 -> 30000 / 112500
-- with a 7500 auction house fee at floor 20000 / pivot 100000, #861), sold
-- on the auction house (#1593); listing 1 hangs off the sold item. The
-- manager grant goes to the team-1 officer's Discord id; the team-1 leader
-- stays ungranted to prove grant-only writes. The grant is guild-wide (#766),
-- so it authorizes that person on every team, not just team 1.
insert into public.boe_items (id, team_id, player_id, finder_name, item_id, item_name, track, season, status, found_at) values
  (1, 1, 1, 'Seedraider-Illidan', 1, 'Seed Test Staff', 'Hero', 'seed-season', 'found', '2026-01-02T00:00:00Z');

insert into public.boe_items (id, team_id, player_id, finder_name, item_id, item_name, track, season, status,
    found_at, sold_at, sale_price, finder_payout, guild_cut, ah_fee, payout_floor, payout_pivot, sale_channel) values
  (2, 1, null, 'Oldfinder-Illidan', null, 'Seed Sold Sash', 'Myth', 'seed-season', 'sold',
    '2026-01-01T00:00:00Z', '2026-01-03T00:00:00Z', 150000, 30000, 112500, 7500, 20000, 100000, 'auction_house');

insert into public.boe_listings (id, team_id, boe_item_id, price, listed_at) values
  (1, 1, 2, 160000, '2026-01-02T12:00:00Z');

-- Two grants. Row 1 is the BoE suite's manager (#753): it acts as OFFICER_T1
-- for the manager-only paths and contrasts it with the ungranted team-1 leader
-- and team-2 officer, so that row is test convenience. Row 2 is the persona
-- (#1065): only this grant and no team row, the guild banker who is not a
-- site admin, which is what the grant exists for since a site admin already
-- passes every BoE gate.
insert into public.guild_grants (person_id, guild_id, grant_type)
select public.person_for_discord_id(g.discord_id), (select id from public.guilds where url_key = 'wga'), 'boe_manager'
from (values ('discord-officer-1'), ('discord-boe-manager')) as g(discord_id);

-- Rows for public-read tables the matrix test asserts are visible.

insert into public.attendance (id, team_id, player_id, raid_date, status) values
  (1, 1, 1, '2026-01-01', 'Present');

insert into public.scoring (id, player_id, team_id, season) values
  (1, 1, 1, 'seed-season');

insert into public.priority_order (id, team_id, season, item_id, track, rank, player_id) values
  (1, 1, 'seed-season', 1, 'Myth', 1, 1);

insert into public.rclc_loot (id, team_id, player_id, item_id, track, season) values
  (1, 1, 1, 1, 'Myth', 'seed-season');

insert into public.player_wcl_season_perf (player_id, team_id, season) values
  (1, 1, 'seed-season');

-- No season key (#934): the tier a team takes signups for is its team_seasons
-- row, and the seed carries none (#939: no row means closed), so a case that
-- needs the switch on opens it.
insert into public.team_settings (team_id, config) values
  (1, '{}'),
  (2, '{}'),
  (3, '{}');

insert into public.item_bosses (item_id, boss) values
  (1, 'Seed Test Boss');

-- Serial sequences must move past the explicit ids above or the first
-- INSERT a test makes collides on the primary key.
select setval('public.teams_id_seq', 10);
select setval('public.team_members_id_seq', 20); -- eleven seeded rows, so 10 would collide
select setval('public.classes_specs_id_seq', 10);
select setval('public.items_id_seq', 10);
select setval('public.players_id_seq', 10);
select setval('public.audit_log_id_seq', 10);
select setval('public.bis_requests_id_seq', 10);
select setval('public.mplus_exclusion_requests_id_seq', 10);
select setval('public.signups_id_seq', 10);
select setval('public.self_received_requests_id_seq', 10);
select setval('public.attendance_id_seq', 10);
select setval('public.scoring_id_seq', 10);
select setval('public.priority_order_id_seq', 10);
select setval('public.loot_id_seq', 10);
select setval('public.boe_items_id_seq', 10);
select setval('public.boe_listings_id_seq', 10);

-- Keep this stack off production (#1055).
--
-- Four migrations schedule pg_cron jobs whose command carries the production
-- functions URL, and a reset recreates them, so without this a developer
-- machine and every CI stack call production on a schedule. They are refused
-- 401 because the local Vault holds no secret, which is a property of the
-- Vault and not of the stack being sealed.
--
-- Deactivating rather than rewriting the URL: the command is what the
-- migration wrote, and it has to stay that way, because it is production's
-- schedule and nothing compares the two. This file runs on local and CI
-- resets only; `db push` never runs it, so production is untouched.
--
-- To run one on purpose for a session: select cron.alter_job(<jobid>, active := true);
select cron.alter_job(jobid, active := false) from cron.job;
