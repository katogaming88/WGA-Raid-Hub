# public.raid_night_bosses

## Description

The bosses on one raid night's list for a team (#1216), in pull order. skipped keeps a boss the team is not pulling that night on the list. confirmed_at and confirmed_by say an officer saved that boss's lineup for the night; until then it follows the boss's standing group. No rows for a night means it is not planned yet.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer |  | false |  |  |  |
| team_id | integer |  | false | [public.raid_night_lineups](public.raid_night_lineups.md) [public.raid_night_participation](public.raid_night_participation.md) | [public.teams](public.teams.md) |  |
| raid_date | date |  | false | [public.raid_night_lineups](public.raid_night_lineups.md) [public.raid_night_participation](public.raid_night_participation.md) |  |  |
| encounter_id | integer |  | false | [public.raid_night_lineups](public.raid_night_lineups.md) [public.raid_night_participation](public.raid_night_participation.md) | [public.raid_encounters](public.raid_encounters.md) |  |
| position | integer |  | false |  |  |  |
| skipped | boolean | false | false |  |  |  |
| confirmed_at | timestamp with time zone |  | true |  |  | When an officer last saved this boss's lineup for the night. Null while the lineup is the automatic copy of the standing group. |
| confirmed_by | integer |  | true |  | [public.people](public.people.md) |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| skipped_for_kill_id | integer |  | true |  | [public.team_raid_kills](public.team_raid_kills.md) | The kill that took this boss off the night (#1246): the team killed it earlier in the lockout at the night's difficulty. Null when an officer skipped it, and when it is not skipped. |
| plan | text | 'mythic'::text | false | [public.raid_night_lineups](public.raid_night_lineups.md) [public.raid_night_participation](public.raid_night_participation.md) |  | Which half of the night this boss is on (#1688): heroic or mythic. A Heroic into Mythic night lists each boss once per half. |
| order_saved_at | timestamp with time zone |  | true |  |  | When an officer last saved this night's own pull order (#2058). A night with it set keeps its order when the team's order changes. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| raid_night_bosses_kill_only_when_skipped | CHECK | CHECK ((skipped OR (skipped_for_kill_id IS NULL))) |
| raid_night_bosses_plan_check | CHECK | CHECK ((plan = ANY (ARRAY['heroic'::text, 'mythic'::text]))) |
| raid_night_bosses_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| raid_night_bosses_encounter_id_fkey | FOREIGN KEY | FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE |
| raid_night_bosses_confirmed_by_fkey | FOREIGN KEY | FOREIGN KEY (confirmed_by) REFERENCES people(id) ON DELETE SET NULL |
| raid_night_bosses_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| raid_night_bosses_skipped_for_kill_id_fkey | FOREIGN KEY | FOREIGN KEY (skipped_for_kill_id) REFERENCES team_raid_kills(id) ON DELETE SET NULL |
| raid_night_bosses_team_date_encounter_plan_key | UNIQUE | UNIQUE (team_id, raid_date, encounter_id, plan) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| raid_night_bosses_pkey | CREATE UNIQUE INDEX raid_night_bosses_pkey ON public.raid_night_bosses USING btree (id) |
| raid_night_bosses_encounter_id_idx | CREATE INDEX raid_night_bosses_encounter_id_idx ON public.raid_night_bosses USING btree (encounter_id) |
| raid_night_bosses_confirmed_by_idx | CREATE INDEX raid_night_bosses_confirmed_by_idx ON public.raid_night_bosses USING btree (confirmed_by) |
| raid_night_bosses_skipped_for_kill_id_idx | CREATE INDEX raid_night_bosses_skipped_for_kill_id_idx ON public.raid_night_bosses USING btree (skipped_for_kill_id) |
| raid_night_bosses_team_date_encounter_plan_key | CREATE UNIQUE INDEX raid_night_bosses_team_date_encounter_plan_key ON public.raid_night_bosses USING btree (team_id, raid_date, encounter_id, plan) |

## Relations

```mermaid
erDiagram

"public.raid_night_bosses" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_night_lineups" }o--|| "public.raid_night_bosses" : "FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE"
"public.raid_night_participation" }o--|| "public.raid_night_bosses" : "FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE"
"public.raid_night_bosses" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.raid_night_bosses" }o--o| "public.people" : "FOREIGN KEY (confirmed_by) REFERENCES people(id) ON DELETE SET NULL"
"public.raid_night_bosses" }o--o| "public.team_raid_kills" : "FOREIGN KEY (skipped_for_kill_id) REFERENCES team_raid_kills(id) ON DELETE SET NULL"

"public.raid_night_bosses" {
  integer id
  integer team_id FK
  date raid_date
  integer encounter_id FK
  integer position
  boolean skipped
  timestamp_with_time_zone confirmed_at
  integer confirmed_by FK
  timestamp_with_time_zone created_at
  integer skipped_for_kill_id FK
  text plan
  timestamp_with_time_zone order_saved_at
}
"public.teams" {
  integer id
  text name
  text slug
  timestamp_with_time_zone archived_at
  integer wcl_guild_id
  integer guild_id FK
  boolean unlisted
  boolean team_plan
  text game
  text ruleset
  text ingame_guild_name
  boolean open_roster
  boolean attendance_and_loot
}
"public.raid_night_lineups" {
  integer id
  integer team_id FK
  date raid_date FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  integer character_id FK
  integer class_spec_id FK
  text plan FK
}
"public.raid_night_participation" {
  integer id
  integer team_id FK
  date raid_date FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  text plan FK
}
"public.raid_encounters" {
  integer id
  integer zone_id FK
  integer wcl_encounter_id
  text name
  integer sort_index
  integer cap
}
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
"public.team_raid_kills" {
  integer id
  integer team_id FK
  integer encounter_id FK
  text difficulty
  text report_code FK
  integer fight_id
  date raid_date
  timestamp_with_time_zone report_started_at
  timestamp_with_time_zone created_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
