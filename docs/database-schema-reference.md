# Database Schema Reference

A full column-by-column breakdown of every table in the WGA Raid Hub database.
Includes notes on redundancies and why they exist.

> **Where truth lives:** for structure (columns, types, constraints, indexes,
> FKs, ER diagrams), the generated docs in [`dbdoc/`](../dbdoc/README.md) are
> canonical; they are regenerated from the migrations and CI fails when they
> drift. This file is canonical for semantics: what columns mean, why
> redundancies exist, and trigger behavior. RLS policies are documented in
> [RLS.md](RLS.md). Where a column table below disagrees with `dbdoc/`,
> `dbdoc/` is right; fixing the stale text here is welcome but this file is
> not machine-checked.

---

## Table of Contents

- [items](#items)
- [item_bosses](#item_bosses)
- [rclc_loot](#rclc_loot)
- [priority_order](#priority_order)
- [season_signups](#season_signups)
- [attendance](#attendance)
- [players](#players)
- [player_officer_notes](#player_officer_notes)
- [team_members](#team_members)
- [teams](#teams)
- [team_settings](#team_settings)
- [team_seasons](#team_seasons)
- [audit_log](#audit_log)
- [guild_grants](#guild_grants)
- [guild_ranks](#guild_ranks)
- [rank_permissions](#rank_permissions)
- [scoring](#scoring)
- [player_wcl_season_perf](#player_wcl_season_perf)
- [player_equipped_gear](#player_equipped_gear)
- [track_bonus_ids](#track_bonus_ids)
- [classes_specs](#classes_specs)
- [forever_raids](#forever_raids)
- [self_received_requests](#self_received_requests)
- [bis_requests](#bis_requests)
- [mplus_exclusion_requests](#mplus_exclusion_requests)
- [boe_items](#boe_items)
- [boe_listings](#boe_listings)
- [boe_managers](#boe_managers)
- [Triggers](#triggers)
- [Redundancies & Design Notes](#redundancies--design-notes)

---

## `items`

Master item catalog. Every loot piece the system knows about.

| Column           | Type | Purpose                                                                   |
| ---------------- | ---- | ------------------------------------------------------------------------- |
| `id`             | int4 | Internal PK used as FK everywhere else                                    |
| `wow_item_id`    | int4 | Blizzard's item ID (used for Wowhead links and tooltip lookups)           |
| `name`           | text | Display name of the item                                                  |
| `slot`           | text | Gear slot (e.g. "Head", "Trinket")                                        |
| `armor_type`     | text | Plate/Mail/Leather/Cloth -- used to filter BiS lists by class             |
| `sort_id`        | int4 | Controls display order within a slot                                      |
| `is_placeholder` | bool | Marks synthetic items added before real loot data exists (e.g. early PTR) |
| `icon`           | text | Wowhead icon name, for the item image                                     |
| `secondary_stats` | jsonb | Secondary stats from Wowhead (#560), shown as pills                       |
| `main_stats`     | jsonb | Main stats from Wowhead (#609)                                            |
| `weapon_subtype` | text | Weapon subtype (Staff, Dagger, ...) for weapons (#609)                    |
| `wcl_zone_id`    | int4 | The raid the item drops in, matching `raid_zones.wcl_zone_id`; scopes the item to a season (#535) |
| `is_ptr`         | bool | Fetched from a PTR zone page and not yet live (#561)                      |
| `is_boe`         | bool | A season BoE (#875): offered by the found form's picker and linked by `submit_boe_found`; kept out of every other view |
| `drops_myth_top` | bool | A Mythic kill drops it at the special Myth 9/6 step, above a regular Mythic version (#2086: The Coiled Altar and Ula'tek in Midnight Season 2). Only the 9/6 copy takes a raider off its Mythic priority list |
| `dungeon` | text | Dungeon items only: the dungeon it drops in (#2222) |
| `crafting_profession` | text | Crafted items only: the profession that makes it (#2222) |
| `wear_needs_profession` | bool | Crafted items only: whether the wearer needs that profession to equip it (#2222) |

---

## `item_bosses`

Maps each item to the boss(es) that drop it. Multi-row per item when the same item drops from multiple bosses.

| Column    | Type | Purpose                          |
| --------- | ---- | -------------------------------- |
| `item_id` | int4 | FK -> `items.id`                 |
| `boss`    | text | Boss name string (e.g. "Onyxia") |

---

## `rclc_loot`

Raw loot history imported from the RCLootCouncil addon export.

| Column       | Type        | Purpose                                                                                |
| ------------ | ----------- | -------------------------------------------------------------------------------------- |
| `id`         | int4        | PK                                                                                     |
| `team_id`    | int4        | FK -> `teams.id` -- denormalized for query filtering and RLS                           |
| `player_id`  | int4        | FK -> `players.id` -- the character the item was awarded to (historical fact; departed characters resolve to archived stub rows) |
| `item_id`    | int4        | FK -> `items.id`                                                                       |
| `track`      | text        | Item upgrade track, CHECK values Champion/Hero/Myth -- derived from the instance string's difficulty suffix on import (Normal -> Champion, Heroic -> Hero, Mythic -> Myth, decided on #343) |
| `season`     | text        | Season string (e.g. "MN1")                                                             |
| `awarded_at` | timestamptz | Timestamp of loot award                                                                |
| `rclc_id`    | text        | RCLootCouncil's own record ID -- primary deduplication key on re-import                |
| `dedupe_key` | text        | Composite hash (player + item + date) -- fallback deduplication when rclc_id is absent |
| `boss`       | text        | Boss the item dropped from at time of award (event-level record, not a lookup)         |

`from_mythic_kill(rclc_loot)` (#2098) is a computed column, read through the API as `rclc_loot.from_mythic_kill`: true when the award came on a raid night (its Eastern date, six hours back) the team killed the item's boss on Mythic and not on Heroic. On an item with `items.drops_myth_top`, it tells a 9/6 bonus roll from a regular one.

---

## `priority_order`

Ordered loot priority lists managed by officers -- who gets the next drop for a given item.

| Column       | Type | Purpose                                   |
| ------------ | ---- | ----------------------------------------- |
| `id`         | int4 | PK                                        |
| `team_id`    | int4 | FK -> `teams.id`                          |
| `season`     | text | Season this priority list applies to      |
| `item_id`    | int4 | FK -> `items.id`                          |
| `track`      | text | Item track this priority applies to, CHECK values Hero/Myth -- Champion loot never enters the priority system (first-weeks loot council, #343) |
| `rank`       | int4 | Ordinal position (1 = next in line)       |
| `player_id`  | int4        | FK -> `players.id` -- who is at this rank |
| `updated_at` | timestamptz | Auto-set on every UPDATE via trigger      |

---

## `season_signups`

Applications submitted by players (or prospective members) to join a raid team for a season. From #1465 the new app signs a person up with `declare_season_signup()`: one of their own saved characters, one signup per person per team per tier (signing up again replaces it), for a tier not yet started.

Lifecycle: `pending` -> `approved` -> `added` (or `rejected` at review). The "Pending Roster" from the old sheet is not a table: it is the set of rows with `status = 'approved'` and `approved_player_id` still NULL, exposed to the officer UI through the `pending_roster` view. No `players` row exists until an officer promotes the signup with `add_signup_to_roster(signup_id, is_trial, archive_player_id)`, which creates (or unarchives) the player, optionally archives a main-swap predecessor, brings the signer's membership back as a raider if it was archived (#1402), and sets `status = 'added'` plus `approved_player_id` in one transaction. The `season_signups_player_only_when_added` CHECK enforces that only `added` rows link to a player. See [database-decisions.md](database-decisions.md) for why this is a signup state rather than a flag on `players`. From #1467, closing signups does all of it at once: `preview_signup_promotion()` lists what would happen by name and `promote_season_signups()` puts every signup on the roster, archives the characters nobody signed up for that the officer left ticked (reason `no_signup`), and closes signups, in one transaction.

A new signup sets `officer_notice_pending`; a 9 PM Eastern job queues each team's marked signups as one Discord notice and clears it ([#1655](https://github.com/katogaming88/WGA-Raid-Hub/issues/1655)).

| Column                | Type        | Purpose                                                                          |
| --------------------- | ----------- | -------------------------------------------------------------------------------- |
| `id`                  | int4        | PK                                                                               |
| `team_id`             | int4        | FK -> `teams.id`                                                                 |
| `signup_name_realm`   | text        | Character name-realm as entered by the applicant (free text -- no player FK yet) |
| `class_spec_id`       | int4        | FK -> `classes_specs.id` -- the spec they are applying as                        |
| `off_specs`           | text        | Off-specs they can play                                                          |
| `main_swap`           | bool        | Whether they want to swap mains from last season                                 |
| `player_note`         | text        | Free-text note from the applicant                                                |
| `submitted_at`        | timestamptz | When the signup was submitted                                                    |
| `status`              | text        | Workflow state: pending/approved/rejected/added                                  |
| `swap_class_spec_id`  | int4        | FK -> `classes_specs.id` -- the new spec they would swap to                      |
| `season`              | text        | Which season this signup is for                                                  |
| `reviewed_at`         | timestamptz | When an officer acted on it                                                      |
| `reviewed_by`         | int4        | FK -> `team_members.id` (officer who reviewed)                                   |
| `signup_officer_note` | text        | Officer's internal note on the application                                       |
| `approved_player_id`  | int4        | FK -> `players.id` ON DELETE SET NULL -- the player row created when the signup is added to the roster (status `added`) |
| `updated_at`          | timestamptz | Auto-set on every UPDATE via trigger                                             |
| `swap_from_name_realm` | text       | The old character's name-realm for a verified-claim mainswap (`js/signup.js`'s `discordSession.nameRealm` when the typed name differs from the applicant's Discord claim); null for the free-typed "I'm switching mains" case, which has no claim backing it |
| `auth_user_id`        | uuid        | FK -> `auth.users.id` ON DELETE SET NULL -- the signer's account |
| `person_id`           | int4        | FK -> `people.id` ON DELETE SET NULL -- the signer (#1465); set by `declare_season_signup()`, null on rows the current site wrote |
| `character_id`        | int4        | FK -> `characters.id` ON DELETE SET NULL -- the saved character picked (#1465); `signup_name_realm` stays the name of record |
| `is_trial`            | bool        | Officer's Trial flag from the Projected Roster (#1342), applied when signups close (#1467); null until set |
| `is_backup_tank`      | bool        | Backup tank: the raider's answer on their signup (#1622) or the officer's box on the Projected Roster, whichever came last; applied when signups close |
| `is_backup_healer`    | bool        | Backup healer: the raider's answer on their signup (#1622) or the officer's box on the Projected Roster, whichever came last; applied when signups close |

---

## `attendance`

Per-player, per-raid-night attendance records.

| Column            | Type | Purpose                                                                       |
| ----------------- | ---- | ----------------------------------------------------------------------------- |
| `id`              | int4 | PK                                                                            |
| `team_id`         | int4 | FK -> `teams.id` -- denormalized for filtering and RLS                        |
| `player_id`       | int4 | FK -> `players.id`                                                            |
| `raid_date`       | date | Date of the raid night                                                        |
| `status`          | text | Present/Absent/Late/Bench/Excused                                             |
| `report_excluded` | bool | Whether this record is excluded from attendance reports (e.g. cancelled raid) |
| `report_id`       | text | External report identifier (Warcraft Logs report ID)                          |

A blank `status` with source `WCL (Late?)` or `WCL (Absent?)` is a night the sync flagged for an officer's look (#1845); `attendance_items_waiting()` counts them and the hourly run commits scores only at zero. People in the log who are not on the roster are in `attendance_log_names` (team, night, lower-case first name, report), listed but never holding the commit back. A row with source `Calendar (RSVP)` was filled in from a Calendar RSVP made before the raid started (#1846): Absent to Excused, Late to Late (with notice), Tentative to the team's `config.attendanceTentative` choice.

---

## `players`

The active raid roster. One row per character on a team.

| Column            | Type | Purpose                                              |
| ----------------- | ---- | ---------------------------------------------------- |
| `id`              | int4 | PK                                                   |
| `team_id`         | int4 | FK -> `teams.id`                                     |
| `name_realm`      | text | "CharName-RealmName" -- canonical character identity |
| `class_spec_id`   | int4 | FK -> `classes_specs.id`                             |
| `is_trial`        | bool | Whether they are on trial (affects loot and scoring) |
| `is_bench`        | bool | Bench player flag                                    |
| `nickname`        | text | Display name override shown in the UI                |
| `bis_link`        | text | URL to their external BiS list (Wowhead, etc.)       |
| `join_date`       | date | When they joined the roster                          |
| `m_plus_excluded`  | bool        | Whether they are excluded from M+ tracking                                      |
| `m_plus_note`      | text        | Reason for M+ exclusion                                                         |
| `team_member_id`   | int4        | FK -> `team_members.id` ON DELETE SET NULL -- links character to Discord account; many characters can share one team_member (the person layer) |
| `name_id`          | int4        | FK `(name_id, team_id)` -> `names (id, team_id)` -- the unclaimed Member carrying the character while nobody has claimed it (#1485). Exactly one of `team_member_id` and `name_id` is set on an active character; triggers make the Member and hand it over on a claim |
| `archived_at`      | timestamptz | Soft-delete timestamp. Null = active roster. Populated on character swap/removal; archived stubs (name only, no class/spec) represent departed characters kept for history FKs |
| `loot_only`        | bool        | True for an archived stub a loot import made for a character never on this roster ([#2196](https://github.com/katogaming88/WGA-Raid-Hub/issues/2196)). Left out of the Archived tab; cleared when the character joins or is linked to a member |
| `updated_at`       | timestamptz | Auto-set on every UPDATE via trigger                                             |

---

## `player_officer_notes`

Officer-only annotations on a roster slot (#925). One row per `players` row, created on first write.

These were columns on `players` until #925. That table then carried a `FOR SELECT USING (true)` policy whose roles were PUBLIC, plus a table-level SELECT grant to both `anon` and `authenticated` (until #1699 limited it to the guild's members), so the notes were readable with the publishable key from the JS bundle and by every signed-in raider. Officers and raiders share the `authenticated` role, so no column privilege could separate them, and a policy cannot hide a column, so the columns moved to a table with its own officer-scoped policy instead.

`m_plus_note` stayed on `players`: the public profile renders it beside the Excluded badge, so it is officer-written but not officer-only.

| Column                   | Type        | Purpose                                                                 |
| ------------------------ | ----------- | ----------------------------------------------------------------------- |
| `player_id`              | int4        | PK, FK -> `players.id` ON DELETE CASCADE                                 |
| `team_id`                | int4        | FK -> `teams.id`, guarded against `players.team_id` by trigger           |
| `officer_notes`          | text        | Private officer note, shown only on the officer dashboard                |
| `archived_reason`        | text        | Why the player was removed (#476), fixed vocabulary of six values        |
| `archived_reason_detail` | text        | Required freeform specifics behind that category                         |
| `updated_at`             | timestamptz | Auto-set on every UPDATE via trigger                                     |

Written two ways: the officer note is written directly from the Roster tab (an upsert, or an update in place when it is cleared, so a player with no row does not gain a blank one, #1133), and `archive_player()` writes the two archive columns alongside `players.archived_at` so a removal cannot record one without the other. The archive columns hold only the latest reason, which stays when the player is re-added (`restore_player()`, #1133); every reason written to them is also kept in `removal_reasons` (#1427), below.

---

## `discord_find_ticket`

Find my ticket, per Discord server ([#1542](https://github.com/katogaming88/WGA-Raid-Hub/issues/1542)): `server_id` (PK), `channel_id` (where its message goes), `message_id` (the message the bot posted, null until it has), `guild_id` (the guild whose team set it; only its teams change it), `updated_by` (who last picked the channel), `updated_at`. One message per server, since teams share one.

---

## `guild_discord_posts`

The Discord channel each of a guild's BoE posts goes to ([#1087](https://github.com/katogaming88/WGA-Raid-Hub/issues/1087)): `guild_id` and `kind` (`boe_found` or `boe_sold`; together the PK), `server_id`, `channel_id`, `updated_at`. No row means that post is off. Picked on Guild settings. Posts also stop while none of the guild's current teams uses the server (`guild_discord_post_channel()`).

---

## `recruit_applications`

Recruit records ([#1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539)): one per person per team per attempt, from the form (`source` `application`) or added by an officer for someone who came in through a Discord ticket (`added_by_officer`). One open (`closed_at` null) per person per team.

| Column | Purpose |
| ------ | ------- |
| `team_id`, `person_id` | The team and the applicant (null for an officer-added record with no Discord id) |
| `status` | `waiting_on_officers`, `waiting_on_applicant` (set from the last-message times by a trigger), `on_trial`, `joined`, `not_joining` (#1793), `declined`, `no_reply`, `withdrawn` |
| `character_id`, `name_realm`, `class_name`, `spec_name`, `other_specs`, `item_level`, `mplus_score`, `logs_best_average`, `logs_median_average`, `mythic_bosses_killed` | The character, and a copy of its numbers when sent (#1538 fills the ones this can't read) |
| `answers` | In form order, each with the question's label and wording as sent |
| `sent_by`, `recruiter_person_id`, `recruiter_code`, `sent_by_name` | `recruiter` (code and name kept), `friend` (the name as typed) or `nobody` |
| `time_zone` | From the applicant's browser, for reminders |
| `applicant_last_message_at`, `officers_last_message_at` | Written by the bot |
| `trial_starts_on`, `trial_ends_on` | Eastern calendar dates set by Start trial: today to today plus the team's `trial_days`; Extend trial adds `trial_days` to the end (#1793) |
| `trial_player_id` | The roster row Start trial put them on, which Joined and Not joining act on (#1793) |
| `trial_team_member_id` | The membership Start trial made or brought back, null when they were already on the team; Not joining ends only this one (#1793) |
| `discord_channel_id`, `discord_thread_id`, `discord_officer_message_id` | Whatever the team's Discord mode made, written by the bot |
| `ticket_closed_at`, `ticket_saved_at`, `ticket_deleted_at`, `ticket_save_failures` | The bot's progress closing the ticket once the record closes ([#1544](https://github.com/katogaming88/WGA-Raid-Hub/issues/1544)): locked with its closing message, the conversation saved, deleted after the team's delay (never before it saved), and how many sweeps in a row the save failed (the officers are told at 3). A reopen before the deletion clears the first two |
| `applied_at`, `closed_at` | `closed_at` is set exactly when the status is a closed one |

---

## `recruit_notes`

Notes on a recruit record ([#1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539)): `author_person_id`, `source` (`site` or `discord`), `body` (2,000). Never shown to the applicant.

---

## `recruit_events`

A recruit record's history ([#1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539)): `kind` (applied, added_by_officer, withdrawn, joined_discord, discord_join_failed ([#1540](https://github.com/katogaming88/WGA-Raid-Hub/issues/1540), reason in `detail`), ticket_opened, officer_replied, reminder_sent, trial_started, trial_extended, declined, joined, not_joining, closed, reopened, note_added), `actor_person_id`, `detail` (500), `created_at`.

---

## `recruit_messages`

A closed ticket's conversation, saved by the bot ([#1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539)): `discord_message_id`, `author_discord_id`, `author_name`, `body`, `attachments` (name and content type only; the files are not kept), `sent_at`, `in_officer_thread` (from the officer-only thread rather than the ticket, [#1544](https://github.com/katogaming88/WGA-Raid-Hub/issues/1544)).

---

## `recruit_reminders_sent`

Which recruiting reminders went out ([#1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539)): `reminder`, `due_for` (the message time or trial end it was for), `sent_at`. Unique per record, reminder and `due_for`.

---

## `removal_reasons`

Every reason a character or a membership was removed for (#1427), one row each, never updated or deleted. The notes row above keeps only the latest reason; this keeps all of them.

| Column           | Type        | Purpose                                                                                   |
| ---------------- | ----------- | ----------------------------------------------------------------------------------------- |
| `id`             | int8        | PK, identity                                                                              |
| `team_id`        | int4        | FK -> `teams.id` ON DELETE CASCADE, guarded against `players.team_id` by trigger          |
| `player_id`      | int4        | FK -> `players.id`, no delete action; the character removed, null on a membership's row  |
| `team_member_id` | int4        | FK -> `team_members.id`, no delete action; the membership ended, or the character's link |
| `removed_at`     | timestamptz | When they were removed: the character's `archived_at`, or `now()` for a membership       |
| `reason`         | text        | One of the six `player_officer_notes.archived_reason` accepts                             |
| `detail`         | text        | The freeform specifics                                                                    |
| `removed_by`     | int4        | FK -> `people.id` ON DELETE SET NULL; who removed them                                    |

A character's row is written by a trigger on `player_officer_notes` whenever a reason is written there for a character that has been removed; a membership's row by `archive_team_member()`. One row per removal, reason and detail: writing the same reason again adds nothing, and a correction stays under the same removal. Nobody writes the table directly, and a character or membership with a reason on record cannot be deleted on its own (revoking a role keeps such a membership as a raider).

---

## `welcome_back`

Whether the guild wants someone back after a removal ([#1500](https://github.com/katogaming88/WGA-Raid-Hub/issues/1500)). On the person, per guild, so it follows every character and team. A row exists only for someone marked No at least once.

| Column           | Type        | Purpose                                                                                     |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------- |
| `guild_id`       | int4        | PK (with `person_id`), FK -> `guilds.id` ON DELETE CASCADE                                   |
| `person_id`      | int4        | FK -> `people.id` ON DELETE CASCADE                                                          |
| `welcome_back`   | bool        | False while marked not welcome back; an officer flips it to true                            |
| `why_not`        | text        | The required reason given with the No, 1 to 1000 characters                                 |
| `marked_by`      | int4        | FK -> `people.id` ON DELETE SET NULL; who marked them                                        |
| `marked_at`      | timestamptz | When                                                                                         |
| `watch_note`     | text        | Optional watch-closely note left when flipping back to yes; shown to officers on the Roster |
| `welcomed_by`    | int4        | FK -> `people.id` ON DELETE SET NULL; who flipped it back                                    |
| `welcomed_at`    | timestamptz | When                                                                                         |
| `officer_record` | bool        | Held an officer role in the guild when marked No. Survives a flip; only a guild officer clears it |

Written only by `archive_team_member()`, `set_welcome_back()` and `clear_officer_record()`; read through `team_welcome_back()` (by membership on a team) and `guild_welcome_back()` (the guild-wide list). A No makes `restore_player()` refuse the Re-add.

---

## `team_members`

Links Discord/auth users to a team. The account-level membership layer, separate from the character roster.

| Column         | Type | Purpose                                                                       |
| -------------- | ---- | ----------------------------------------------------------------------------- |
| `id`           | int4 | PK                                                                            |
| `team_id`      | int4 | FK -> `teams.id`                                                              |
| `discord_id`   | text | Discord user snowflake -- used for auth and notifications                     |
| `auth_user_id` | uuid | FK -> `auth.users.id` (Supabase auth)                                         |
| `role`         | text | Team role: `raider`/`officer`/`team_leader` (CHECK constraint; since #294)     |
| `rank`         | text | Team rank (#1645): `owner` (one per team), `officer`, `assistant`, `raider`. Kept in step with `role` by trigger until cutover; `team_members_rank_matches_role` holds the pairs |
| `name_realm`   | text | The character this member considers their main (see note on redundancy below) |
| `updated_at`   | timestamptz | Auto-set on every UPDATE via trigger                                   |

---

## `teams`

Top-level tenant. One row per raid team.

| Column | Type | Purpose                            |
| ------ | ---- | ---------------------------------- |
| `id`   | int4 | PK                                 |
| `name` | text | Display name of the team           |
| `slug` | text | URL-safe identifier used in routes |
| `unlisted` | bool | Kept off the team lists of anyone not on the team and out of `also_on_teams()` and `earlier_characters()`; still opens by its address. Default false; Wrathless is unlisted (#1643) |
| `sort_order` | int4 | The team's place in its guild's lists (#2372). Null goes last, by `id` |
| `game` | text | `retail` or `forever` (WoW: Forever, #2001); only characters of the same game join. Default `retail` |
| `ruleset` | text | Forever only: the server ruleset its characters must be on (Normal, PvP, ...). Null means any (#2001) |
| `ingame_guild_name` | text | The in-game guild the team raids as when it is not the guild's own, such as We Go Forever (#2001) |
| `open_roster` | bool | Anyone in the team's guild adds themselves with `team_open_roster_join()`, and the guild's Admins act as its officers (#2001). Default false |

Guild officers of the team's guild add, rename, re-address, archive and unlist teams through `create_team()`, `update_team()`, `set_team_archived()` and `set_team_unlisted()` (#1643), and order them with `set_guild_team_order()` (#2372).

We Go Forever (`/t/forever`) is WGA's WoW: Forever team, made by a migration: Normal ruleset, open roster, attendance and loot off (#2001).

---

## `team_recruiting`

A team's recruiting settings, one row per team, made with the team ([#1535](https://github.com/katogaming88/WGA-Raid-Hub/issues/1535)). No direct access: officers use `team_recruiting_settings()` and `save_team_recruiting()` (team permission `edit_recruiting`), the apply pages `team_recruiting_page()`, the bot the service key. Every column's limit is a named check constraint; see `dbdoc/public.team_recruiting.md` for all 35 columns.

| Group | Columns |
| ----- | ------- |
| Recruiting | `taking_applications` (default off), `join_method` (`application` / `discord_ticket`), `ticket_link` (https, needed for `discord_ticket` while taking applications), `listed_on_guild_page` (default on) |
| About the team | `about` (Markdown, up to 2,000 characters) |
| How you raid | `schedule_note` (one line, 100), `extra_night` (`none` / `first_two_weeks` / `sometimes`), `raid_languages` (ordered, up to 5), `split_runs` (`none` / `early_season` / `weekly`), `alts_expected` (0-10 or null to hide), `ptr_testing` (`none` / `optional` / `expected`). Raid nights are `raid_schedule`'s |
| What you ask for | `min_item_level`, `attendance_percent`, `trial_days` (default 14), `logs_required`, `other_requirements` (one line, 200) |
| Exceptional players line | `exceptional_line_on`, `exceptional_line` |
| Discord | `discord_mode` (`ticket` / `officer_thread` / `officer_post` / `none`; `ticket` needs `add_to_server`), `officer_thread_with_ticket`, `add_to_server`, `ticket_category_id`, `visible_to_team_officers`, `visible_to_team_assistants`, `visible_to_guild_admins`, `visible_to_role_ids` (up to 25) |
| Timings (null = never) | `dm_reply_after_minutes` 120, `remind_after_hours` 48, `close_no_reply_after_hours` 120, `ping_officers_after_hours` 24, `ping_owner_after_hours` 72, `trial_end_notice_hours` 48, `delete_closed_after_hours` 24 |

---

## `team_recruiting_spots`

A team's open spots, in order ([#1535](https://github.com/katogaming88/WGA-Raid-Hub/issues/1535)). Replaced as a whole list by `set_team_recruiting_spots()`.

| Column          | Type | Purpose |
| --------------- | ---- | ------- |
| `id`            | int4 | PK |
| `team_id`       | int4 | FK -> `team_recruiting.team_id` |
| `role`          | text | `tank` / `healer` / `melee` / `ranged`; the spec's own when `class_spec_id` is set |
| `class_spec_id` | int4 | FK -> `classes_specs.id`; null for "Any <role>". One row per spec, one "Any" row per role |
| `priority`      | text | `high` / `medium` / `low` |
| `sort_order`    | int4 | Position on the list |

---

## `application_starter_questions`

The starter application questions, site-wide and the same for every guild ([#1536](https://github.com/katogaming88/WGA-Raid-Hub/issues/1536)), seeded by migration and never edited by a team. Read through `team_application_questions()` and `team_application_form()`.

| Column | Purpose |
| ------ | ------- |
| `key` | Fixed key: `about`, `why`, `other`, `experience`, `guild`, `goals`, `log`, `nights`, `voice`, `ui`, `computer`, `sent_by` |
| `group_name` | About them / Raiding background / Fitting the team / How they found you |
| `label` | Short name on the settings page |
| `prompt` | What applicants see; `{team}` and `{raid nights}` are filled by the page |
| `answer_type` | `short_text`, `paragraph`, `link`, `choice`, `yes_no`, `picture`, `recruiter` |
| `max_length`, `choices` | A limit for text answers; 2-10 options for `choice` |
| `default_on`, `default_required` | How a team starts |
| `sort_order` | The site's order |

---

## `team_application_starters`

What a team changed about a starter question ([#1536](https://github.com/katogaming88/WGA-Raid-Hub/issues/1536)): `team_id`, `starter_key`, `is_on`, `required`, `prompt` (the team's wording, 300, one line; null is the starter wording, [#1826](https://github.com/katogaming88/WGA-Raid-Hub/issues/1826)). A row only where it differs from the default; no row means the default.

---

## `team_application_questions`

A team's own application questions, in `sort_order` after the starters ([#1536](https://github.com/katogaming88/WGA-Raid-Hub/issues/1536)). `label` (40), `prompt` (300, one line), `answer_type` (as above, without `recruiter`), `max_length` (short text up to 200, paragraph up to 4,000), `choices`, `required`. Up to 20; ids stay fixed across saves. Written only by `save_team_application_questions()`.

---

## `team_attendance_shares`

How much each attendance mark counts on a team ([#1525](https://github.com/katogaming88/WGA-Raid-Hub/issues/1525)). One row per team, date and mark; each save is a full set of eight.

| Column           | Type         | Purpose                                                                 |
| ---------------- | ------------ | ----------------------------------------------------------------------- |
| `team_id`        | int4         | PK (with `effective_from`, `status`), FK -> `teams.id` ON DELETE CASCADE |
| `effective_from` | date         | When the set took effect, Eastern. The starting set is 2000-01-01       |
| `status`         | text         | One of the eight attendance marks                                       |
| `share`          | numeric(4,3) | 0 to 1                                                                  |

`team_settings.config.attendanceShares` says which set a night counts by: `recount` (the newest, the default) or `from_change` (the newest dated on or before the night). Read with `attendance_share()`.

---

## `team_settings`

Key-value config blob per team. One row per team.

| Column    | Type  | Purpose                                                                    |
| --------- | ----- | -------------------------------------------------------------------------- |
| `team_id` | int4  | PK + FK -> `teams.id`                                                      |
| `config`  | jsonb | Freeform settings (loot rules, scoring weights, display preferences, etc.) |
| `updated_at` | timestamptz | Auto-set on every UPDATE via trigger                            |

`config.features` holds the team's switches (#2021), one boolean per part of the site; a missing key is on. The new app reads `loot`, `attendance`, `bench`, `requests` and `mplus`; the current site also reads `priority`, `bis`, `scoring`, `fairness` and `boe`. With `attendance` false, no attendance row is written or changed for the team (the `attendance_skip_when_off` trigger), except a move to another character (`player_id` alone); deleting one still works. This replaced `teams.attendance_and_loot` (#2001).

The guild's own BoE sales page is switched by `guilds.boe_sales` (default true), saved by `set_guild_boe_sales()` for the guild permission `edit_boe_settings` (#2021). What a guild member pays for a BoE bought from the guild is `guilds.boe_member_rate_pct` (default 60, 1 to 100) of its auction house price, rounded down to the nearest 1,000g, saved by `set_boe_payout_settings()` (#1593).

---

## `team_seasons`

A team's two switches per tier (#939): whether raiders can sign up and whether they can edit their wishlist. One row per team and tier; no row means both closed. Written only by `set_team_season()`.

| Column          | Type        | Purpose                                                     |
| --------------- | ----------- | ----------------------------------------------------------- |
| `id`            | int8        | PK                                                          |
| `team_id`       | int4        | FK -> `teams.id`, cascades on delete                        |
| `season_code`   | text        | FK -> `seasons.code`; unique with `team_id`                 |
| `signups_open`  | bool        | Raiders can submit a season signup for this tier            |
| `wishlist_open` | bool        | Raiders can edit their wishlist for it; one per team (#2206) |
| `updated_at`    | timestamptz | Set by `set_team_season()` on every write                   |

---

## `audit_log`

Immutable event log of officer actions for accountability.

| Column        | Type        | Purpose                                                     |
| ------------- | ----------- | ----------------------------------------------------------- |
| `id`          | int4        | PK                                                          |
| `team_id`     | int4        | FK -> `teams.id`                                            |
| `actor_id`    | uuid        | FK -> `auth.users.id` -- who performed the action           |
| `action`      | text        | Action type string (e.g. "loot_awarded", "player_promoted") |
| `target_type` | text        | Entity type affected (e.g. "player", "item")                |
| `target_id`   | int4        | PK of the affected entity                                   |
| `detail`      | jsonb       | Before/after values or extra context for the action         |
| `created_at`  | timestamptz | When the action occurred                                    |

---

## `guild_grants`

The guild-wide grants: site admin, guild officer and BoE manager, one row per person per grant per guild ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 2). It replaced the `site_admins`, `guild_officers` and `boe_managers` tables, which remain as read-only views of it until cutover.

| Column       | Type        | Purpose                                                                 |
| ------------ | ----------- | ----------------------------------------------------------------------- |
| `id`         | int4        | PK                                                                      |
| `person_id`  | int4        | FK -> `people.id`. The account the grant applies to is the person's     |
| `guild_id`   | int4        | FK -> `guilds.id`. The guild the grant is for (#1324). A `site_admin` grant is site-wide and names the first guild, which nothing reads |
| `grant_type` | text        | `site_admin`, `guild_officer` or `boe_manager`                          |
| `created_at` | timestamptz | Row creation                                                            |

Unique on `(person_id, guild_id, grant_type)`. A site admin can grant to someone who has not signed in yet: the grant names their person, which is listed by Discord id, and `link_auth_user_to_member()` attaches the account to that person on first sign-in. Until then the person's `auth_user_id` is null, the grant is not active, and the `admin_list_*` functions return the null so the admin UI can say so. No team column on purpose: these grants apply on every team, and the BoE manager grant in particular because BoEs are guild property ([#766](https://github.com/katogaming88/WGA-Raid-Hub/issues/766)).

---

## `guild_recruiters`

A guild's recruiters and the codes in their apply links ([#1537](https://github.com/katogaming88/WGA-Raid-Hub/issues/1537)). No direct access: changed through `set_guild_recruiter()`, read through `guild_recruiter_list()`, `recruiter_for_code()` and `guild_active_recruiters()`.

| Column       | Type        | Purpose |
| ------------ | ----------- | ------- |
| `guild_id`   | int4        | PK (with `person_id`), FK -> `guilds.id` |
| `person_id`  | int4        | FK -> `people.id`. A recruiter need not be an officer |
| `code`       | text        | 8 random characters, unique site-wide and fixed once issued: the `?from=` in their links. Never their name |
| `active`     | bool        | Off: the code stops crediting new applications; the row and code stay |
| `created_at` | timestamptz | When they were first switched on |
| `updated_at` | timestamptz | Last switch |

---

## `guild_ranks`

A person's rank in a guild ([#1645](https://github.com/katogaming88/WGA-Raid-Hub/issues/1645), the roles of [#1517](https://github.com/katogaming88/WGA-Raid-Hub/issues/1517)). One row per person per guild; member is automatic for anyone on a team in the guild, so a member has a row only to hold one of the two switches.

| Column                  | Type        | Purpose                                                                 |
| ----------------------- | ----------- | ----------------------------------------------------------------------- |
| `guild_id`              | int4        | FK -> `guilds.id`                                                       |
| `person_id`             | int4        | FK -> `people.id`                                                       |
| `rank`                  | text        | `owner` (one per guild), `admin`, `team_lead` or `member`              |
| `created_at`            | timestamptz | Row creation                                                            |

Owner and admin hold a `guild_officer` grant in `guild_grants` and nobody else does, kept by trigger both ways until cutover. The two per-person switches #1517 planned ("See every team" and "Officer on every team") were dropped in #1647: reading every team is the guild grid's `view_every_team` (Admins by default), and no guild rank writes inside a team.

---

## `rank_permissions`

Every permission on the guild and team grids ([#1645](https://github.com/katogaming88/WGA-Raid-Hub/issues/1645)): `permission` (the key the checks ask for), `scope` (`guild` or `team`), `position` (its order on the grid) and `default_ranks` (the ranks a new guild or team starts with it on). `guild_rank_permissions` (`guild_id`, `rank`, `permission`) and `team_rank_permissions` (`team_id`, `rank`, `permission`) are each guild's and team's own grid, copied from the defaults when it is made: a row means that rank has that permission. Owners hold every permission and have no rows. `has_team_permission()` and `has_guild_permission()` answer from them.

---

## `scoring`

Cached computed scores per player per season. Denormalized for fast UI rendering -- all values are derivable from `attendance` and `rclc_loot`. Unique on `(player_id, season)` so history is preserved across seasons.

| Column              | Type    | Purpose                                                           |
| ------------------- | ------- | ----------------------------------------------------------------- |
| `id`                | int4    | PK                                                                |
| `player_id`         | int4    | FK -> `players.id`                                                |
| `team_id`           | int4    | FK -> `teams.id`; matches the player's team (#944)                |
| `season`            | text    | Season this score applies to (e.g. "MN1")                         |
| `recent_score`      | numeric | Score based on recent raid performance (recency-weighted)         |
| `trend_score`       | numeric | Score trajectory -- whether performance is improving or declining |
| `best_score`        | numeric | All-time or current-tier peak score                               |
| `performance_score` | numeric | Parse/performance component of overall score                      |
| `attendance_score`  | numeric | Attendance component of overall score                             |
| `attendance_pct`    | numeric     | Raw attendance percentage (separate from the weighted score)      |
| `updated_at`        | timestamptz | Auto-set on every UPDATE via trigger                              |

---

## `player_wcl_season_perf`

WCL character page performance averages per player per season. Written once at the start of a new season by officers triggering a fetch for all current roster players. Never mutated after the initial write. Used as the baseline for heroic priority generation.

| Column            | Type        | Purpose                                                              |
| ----------------- | ----------- | -------------------------------------------------------------------- |
| `id`              | int4        | PK                                                                   |
| `player_id`       | int4        | FK -> `players.id`                                                   |
| `team_id`         | int4        | FK -> `teams.id` (denormalized for RLS)                              |
| `season`          | text        | Season the data was pulled for (e.g. "MN1")                          |
| `best_perf_avg`   | numeric     | WCL character page best performance average                          |
| `median_perf_avg` | numeric     | WCL character page median performance average                        |
| `fetched_at`      | timestamptz | When the data was pulled from WCL                                    |

Unique on `(player_id, season)`.

---

## `player_equipped_gear`

Each roster character's equipped gear, one row per slot, as the Blizzard gear sync (`blizzard-gear-sync`) last saw it. Synced data: each run updates a character's row for every slot Blizzard returns, so nothing here is hand-entered and all of it can be rebuilt. It never deletes, so a slot emptied since (an off hand put away) keeps its last row. Read by `generate_priority_order()` (a raider already wearing the item, or the slot's lowest track worn) and shown as Equipped Gear on the profile.

| Column           | Type        | Purpose                                                                                                         |
| ---------------- | ----------- | --------------------------------------------------------------------------------------------------------------- |
| `id`             | int4        | PK                                                                                                              |
| `player_id`      | int4        | FK -> `players.id`                                                                                              |
| `team_id`        | int4        | FK -> `teams.id` (denormalized for RLS, checked against the player's team)                                      |
| `equipment_slot` | text        | Blizzard's slot key (`HEAD`, `FINGER_1`, `MAIN_HAND`...), not `items.slot`                                      |
| `wow_item_id`    | int4        | **Blizzard's** item id, the same numbers as `items.wow_item_id`, not `items.id` (`item_id` until #1094)         |
| `item_level`     | int4        | The equipped item's level                                                                                       |
| `track`          | text        | Upgrade track (Explorer...Myth), from `bonus_list` via `track_bonus_ids`, else the item level as a last resort  |
| `bonus_list`     | int4[]      | Blizzard's bonus ids for the item, kept raw so `track` can be worked out again without a re-sync               |
| `synced_at`      | timestamptz | When the sync wrote the row                                                                                     |

Unique on `(player_id, equipment_slot)`. To find the catalog item a row is wearing, join `items` on `items.wow_item_id = player_equipped_gear.wow_item_id`. Not every row matches: dungeon, crafted, delve and world gear the catalog does not hold matches nothing (169 of 1,463 rows on production, 2026-10-24).

---

## `track_bonus_ids`

Which gear upgrade track and step each Blizzard bonus id means (for example 12853 is Myth 5/6). Read-only reference data, added by hand per season in a migration: a new season appends its block, and older rows stay, since older gear keeps its original bonus ids.

| Column       | Type        | Purpose                                                                  |
| ------------ | ----------- | ------------------------------------------------------------------------ |
| `bonus_id`   | int4        | PK: Blizzard's bonus id                                                  |
| `track`      | text        | Explorer, Adventurer, Veteran, Champion, Hero or Myth                    |
| `rank`       | int2        | The upgrade step on that track                                           |
| `season`     | text        | FK -> `seasons.code`; which season the block came with (lookups ignore it) |
| `created_at` | timestamptz | When the row was added                                                   |

---

## `classes_specs`

Lookup table of every valid WoW class/spec combination.

| Column  | Type | Purpose                                                   |
| ------- | ---- | --------------------------------------------------------- |
| `id`    | int4 | PK                                                        |
| `class` | text | Class name (e.g. "Paladin")                               |
| `spec`  | text | Spec name (e.g. "Holy")                                   |
| `role`  | text | Tank/Heal/Melee/Ranged -- drives buff coverage and comp analysis |

---

## `forever_raids`

WoW: Forever's raids and their player counts (#2002), from the game's own Map table on wago.tools. The daily `forever-raids-sync` Edge Function adds new raids and renames known ones; nothing deletes a row, since nights point at them. A Forever team's night names one in `raid_schedule.forever_raid_id` or `raid_schedule_exceptions.forever_raid_id`, with `raid_size` set when an officer brings fewer than the raid takes (null is the raid's own size, never above it).

| Column        | Type        | Purpose                                         |
| ------------- | ----------- | ----------------------------------------------- |
| `id`          | int4        | PK, the game's map id (a sync matches on it)    |
| `name`        | text        | The raid's name in the game                     |
| `max_players` | int4        | The raid's player count, 1 to 40                |
| `updated_at`  | timestamptz | Last changed by the sync                        |

---

## `self_received_requests`

Player-submitted claims that they received a drop (self-reported loot tracking, pending officer approval). Inserts arrive only through `submit_self_received()`/`direct_mark_received()`, `discord_submit_self_received()` for `/raider received` (#1744; it and the site's function share `record_self_received()`), and the gear sync's trigger on `player_equipped_gear` (#1934: an equipped BiS wishlist item, approved, source `Gear sync`), and single-row deletes only through `delete_self_received_request()` (#756) -- the table has no INSERT or DELETE policy for any role. The two functions refuse a row while a `pending` or `approved` one exists for the same `player_id`, `self_item_id`, `slot` and `track` (#757; `submit_self_received()` also matches `myth_top`, #2086); a `rejected` row does not block. The gear sync's trigger skips an item with a `pending` or `approved` row at the same or a higher track, whatever its slot.

| Column         | Type        | Purpose                                              |
| -------------- | ----------- | ---------------------------------------------------- |
| `id`           | int4        | PK                                                   |
| `team_id`      | int4        | FK -> `teams.id` (denormalized)                      |
| `player_id`    | int4        | FK -> `players.id`                                   |
| `self_item_id` | int4        | FK -> `items.id` -- item they claim to have received |
| `submitted_at` | timestamptz | When they submitted the claim                        |
| `status`       | text        | CHECK values pending/approved/rejected               |
| `track`        | text        | Item track, CHECK values Champion/Hero/Myth -- split from the sheet's Source cell prefix (#322, renamed per #343) |
| `source`       | text        | Where the item came from (Bonus Roll, Great Vault, Crafted, ...) -- the other half of the Source split |
| `note`         | text        | Player note from the request form                    |
| `slot`         | text        | The slot row the raider reported the item for (#386); null on rows predating it |
| `myth_top`     | bool        | The Mythic copy is the 9/6 one (#2086), on an item with `items.drops_myth_top`; CHECK only with track Myth. Set by Mark Received's "Mythic 9/6" or by the gear sync for a copy worn at the season's Myth 9 item level |

---

## `bis_requests`

Player requests to change the link to their BiS list (officer-approval workflow).

| Column            | Type        | Purpose                                                  |
| ----------------- | ----------- | -------------------------------------------------------- |
| `id`              | int4        | PK                                                       |
| `team_id`         | int4        | FK -> `teams.id` (denormalized)                          |
| `player_id`       | int4        | FK -> `players.id`                                       |
| `submitted_at`    | timestamptz | When the request was made                                |
| `status`          | text        | Pending/approved/denied                                  |

---

## `mplus_exclusion_requests`

Season-long M+ exemption request queue. Players submit a request when they have no more meaningful gear upgrades available from M+. The durable exemption state lives on `players.m_plus_excluded`; this table is the intake workflow. No season column -- the table is wiped between seasons (by design, not a bug).

| Column          | Type        | Purpose                                                |
| --------------- | ----------- | ------------------------------------------------------ |
| `id`            | int4        | PK                                                     |
| `team_id`       | int4        | FK -> `teams.id` (denormalized)                        |
| `player_id`     | int4        | FK -> `players.id`                                     |
| `reason`        | text        | Player-provided reason                                 |
| `submitted_at`  | timestamptz | When it was submitted                                  |
| `status`        | text        | pending/approved/denied                                |
| `raiderio_url`  | text        | Raider.IO profile link for officer to verify key count |
| `officer_notes` | text        | Internal officer note on the decision                  |
| `updated_at`    | timestamptz | Auto-set on every UPDATE via trigger                   |

---

## `boe_items`

One row per found Bind-on-Equip, carrying the lifecycle (found -> listed -> sold -> paid, plus retired) and the money receipt once sold. Grant-only writes through the BoE RPCs; no direct INSERT ([#745](https://github.com/katogaming88/WGA-Raid-Hub/issues/745)).

| Column           | Type        | Purpose                                                                 |
| ---------------- | ----------- | ----------------------------------------------------------------------- |
| `id`             | int4        | PK                                                                      |
| `team_id`        | int4        | FK -> `teams.id`                                                        |
| `player_id`      | int4        | FK -> `players.id`, null when the finder is not resolved                |
| `finder_name`    | text        | Raw name-realm as submitted; kept even when `player_id` resolves        |
| `finder_discord_id` | text     | Discord id of the signed-in account that submitted the find, stamped by `submit_boe_found()`, or by `/boe found` from the Discord account that typed it (#1745); null for a signed-out submit, never client-supplied; backfilled from the player chain for the rows whose player reached a member (#889) |
| `item_id`        | int4        | FK -> `items.id`, opportunistic exact-name match (BoEs are mostly absent from the loot catalog) |
| `item_name`      | text        | The identity, since `item_id` is usually null                          |
| `track`          | text        | CHECK Champion/Hero/Myth, or null                                       |
| `upgrade_rank`   | text        | The tooltip's "2/6", CHECK N/N shape; with the track it is the identity of the item in the payout queue (#865). Null on rows imported from the sheets |
| `season`         | text        | The tier's code, referencing `seasons(code)`; `current_season()` at submit (#937) |
| `note`           | text        | Free-text note                                                          |
| `status`         | text        | CHECK found/listed/sold/paid/retired                                    |
| `found_at`       | timestamptz | When the find was submitted                                             |
| `sold_at`        | timestamptz | Set on sale                                                            |
| `payout_paid_at` | timestamptz | Set when the finder is paid                                            |
| `retired_at`     | timestamptz | Set on retire                                                          |
| `sale_price`     | int8        | What the buyer paid in gold: the gross auction house sale, or on a guild member sale `member_rate_pct` of `ah_price` rounded down to the nearest 1,000g, by constraint (#1593); present iff sold/paid |
| `sale_channel`   | text        | CHECK auction_house/guild_member, present iff sold/paid (#1593)        |
| `ah_price`       | int8        | On a guild member sale, what it would have sold for on the auction house, as the officer entered it; what they paid and the finder's cut are figured from it. Null otherwise (#1593) |
| `buyer_name`     | text        | On a guild member sale, who bought it, trimmed, at most 100 characters. Null otherwise (#1593) |
| `member_rate_pct` | int4       | On a guild member sale, the guild's rate (`guilds.boe_member_rate_pct`) when it was recorded. Null otherwise (#1593) |
| `finder_payout`  | int8        | The finder's cut, present iff sold/paid; never more than the sale net of the fee (#861); on a guild member sale figured on `ah_price` (#1593) |
| `guild_cut`      | int8        | `sale_price - ah_fee - finder_payout`, what the bank receives, present iff sold/paid (#861) |
| `ah_fee`         | int8        | The game's fixed 5% auction house fee on the sale, whole gold, present iff sold/paid, 0 on a guild member sale (#1593); `finder_payout + guild_cut + ah_fee = sale_price` by constraint (#861) |
| `payout_floor`   | int8        | Snapshot of the payout floor in force at sale                         |
| `payout_pivot`   | int8        | Snapshot of the payout pivot in force at sale                         |
| `payout_donated` | bool        | The finder's cut was, or is to be, kept by the guild (#862): the raider's intent at submit, the manager's decision at settle |
| `updated_at`     | timestamptz | Auto-set on every UPDATE via trigger                                  |
| `created_at`     | timestamptz | Row creation                                                          |

---

## `boe_listings`

One row per AH listing event, so relists keep their history instead of collapsing into a lifecycle column ([#745](https://github.com/katogaming88/WGA-Raid-Hub/issues/745)).

| Column        | Type        | Purpose                                    |
| ------------- | ----------- | ------------------------------------------ |
| `id`          | int4        | PK                                         |
| `team_id`     | int4        | FK -> `teams.id`, must match the item team |
| `boe_item_id` | int4        | FK -> `boe_items.id` (cascade)             |
| `listed_at`   | timestamptz | When it was listed                         |
| `price`       | int8        | Listing price in gold                      |
| `note`        | text        | Free-text note                             |
| `updated_at`  | timestamptz | Auto-set on every UPDATE via trigger       |
| `created_at`  | timestamptz | Row creation                               |

---

## `boe_managers`

Since [#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 2, a read-only view of the `boe_manager` rows in [`guild_grants`](#guild_grants), with the same columns the table had (`id`, `discord_id`, `auth_user_id`, `created_at`, plus `person_id`). The grant gates BoE money mutations ([#745](https://github.com/katogaming88/WGA-Raid-Hub/issues/745), reshaped guild-wide in [#766](https://github.com/katogaming88/WGA-Raid-Hub/issues/766)). `site_admins` and `guild_officers` are the same kind of view. All three are dropped at cutover.

---

## Triggers

Two shared trigger functions handle cross-cutting DB invariants.

### `set_updated_at()`

A `BEFORE UPDATE` trigger on each mutable table. Sets `updated_at = now()` automatically on every write so application code never has to pass it explicitly.

Tables: `players`, `season_signups`, `scoring`, `mplus_exclusion_requests`, `priority_order`, `team_members`, `team_settings`.

`updated_at` is nullable with no default, on purpose (#272): these tables have no separate created-at column, so the value stays NULL until the first real UPDATE. A row with a NULL `updated_at` is a fresh insert; a non-NULL one has actually been edited. Populating it at insert time would erase that distinction.

### `check_team_id_matches_player()`

A `BEFORE INSERT OR UPDATE` trigger on every table that carries a denormalized `team_id` alongside a `player_id` FK. Raises an exception if the two disagree -- i.e. if the row's `team_id` does not match `players.team_id` for the given `player_id`. Skips the check when `player_id` is null (allowed on `rclc_loot` after a player is deleted).

Tables: every table in `public` that carries `team_id` beside `player_id`, twenty as of #944 (`scoring` and `player_equipped_gear` gained the column then, and the three two-key tables without a trigger got one). The list is the trigger catalog itself: triggers on `check_team_id_matches_player()`, one per table, named `trg_<table>_team_id_check`.

---

## Redundancies & Design Notes

### 1. `rclc_loot.boss` vs `item_bosses.boss`

Both store a boss name as free text but serve different purposes. `item_bosses` is a curated static mapping of what boss an item _can_ drop from. `rclc_loot.boss` is the boss recorded _at the moment loot was awarded_ from the addon export -- it is event-level historical data. The loot row captures what actually happened; the item mapping captures current design knowledge. If `item_bosses` were always complete and accurate, `rclc_loot.boss` could theoretically be derived, but it's kept on the loot row for import fidelity.

### 2. `rclc_id` vs `dedupe_key` in `rclc_loot`

Both exist for deduplication on re-import but handle different failure modes. `rclc_id` is the addon's own ID -- reliable when present. `dedupe_key` is a composite hash (player + item + date) we control, acting as a fallback when `rclc_id` is absent or potentially unreliable. Having both makes re-imports robust against either field being malformed.

### 3. `team_id` denormalized across many tables

Every table that carries `player_id` also carries `team_id` (twenty tables as of #944) even though `player_id` already implies a team via `players.team_id`. This is intentional denormalization for two reasons: (1) it avoids joining through `players` on every query, and (2) it allows Supabase Row-Level Security policies to filter by team directly on these tables. The tradeoff is that `team_id` could drift out of sync with `players.team_id` if a player is transferred between teams. The `check_team_id_matches_player()` trigger guards against this on write.

### 4. `players.name_realm` vs `team_members.name_realm`

These look like the same field but represent different layers. `players.name_realm` is the roster character (the actual raider). `team_members.name_realm` is the character a Discord account has linked to themselves for identity purposes. A team member's linked character might not match any roster player (e.g. an officer managing from the bench, or a prospective applicant). They will often be the same string but are conceptually distinct.

`team_members.name_realm` is legacy in practice. It came from the #338 import bridge, is read only by `resolve_actor_name()`, and has drifted: two of the nine officer rows in production name a character other than the one the account has claimed. `admin_grant_team_role()` (#910) leaves it null, because setting it buys a nav label and costs a dead "View My Profile" button for any name that is not on the roster. Retiring it or backfilling it is open work.

### 5. `guild_grants` vs `team_members`

Both say what a person may do, but at different scopes. `team_members` is team-scoped membership with a role; `guild_grants` holds the grants that must work without joining through any team. Keeping them apart also stops a site admin from implicitly appearing as a member of every team. Both point at `people`; `team_members` still carries its own `discord_id` and `auth_user_id` until cutover.

### 6. `self_received_requests` vs `bis_requests` -- similar structure, different workflows

These two tables are structurally nearly identical (team_id, player_id, item FK, submitted_at, status) but model two distinct officer workflows:

- `self_received_requests`: "I received an item outside the guild's raids -- record it." The item FK points to `items`.
- `bis_requests`: "Please change the link for my BiS list." It carries the new link, not an item.

They are similar enough that they could be merged with a `type` discriminator, but keeping them separate gives each its own RLS, officer queue, and history without conditional logic.

### 7. `scoring` -- fully derived/cached data

Every column in `scoring` can be computed from `attendance` and `rclc_loot` using the scoring formula. The table exists purely as a write-through cache so leaderboard and roster pages avoid expensive aggregations on every load. The main risk is staleness: if attendance or loot records change without re-running the scoring job, these numbers will drift out of sync with reality.
