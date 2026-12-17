# public.team_raid_reports

## Description

Every Warcraft Logs report the progression sync reads for a team (#1469), one row per team and report, rewritten on every run and never deleted. kind is the title rule's verdict, kind_override an officer's choice, effective_kind the one that counts. Written by wcl-progression-sync, which never writes the override columns; set_report_kind() is the only writer of those (#1472).

## Columns

| Name | Type | Default | Nullable | Extra Definition | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | ---------------- | -------- | ------- | ------- |
| team_id | integer |  | false |  | [public.team_raid_kills](public.team_raid_kills.md) [public.team_raid_fights](public.team_raid_fights.md) | [public.teams](public.teams.md) |  |
| report_code | text |  | false |  | [public.team_raid_kills](public.team_raid_kills.md) [public.team_raid_fights](public.team_raid_fights.md) |  |  |
| title | text |  | true |  |  |  | The title as Warcraft Logs returns it; null when it has none. A report uploaded with no title gets a default one there, such as the raid's name. |
| started_at | timestamp with time zone |  | false |  |  |  |  |
| raid_date | date |  | false |  |  |  | The report's raid night: its start in Eastern time, a start before 6 a.m. counting as the night before, as on team_raid_kills and attendance. |
| wcl_zone_id | integer |  | true |  |  |  | The zone Warcraft Logs tags the report with, null when it has none. Not a key to raid_zones: a report can be of a raid no team lists. |
| boss_pulls | integer | 0 | false |  |  |  | Heroic and Mythic fights in the report on the bosses of the raids the team lists, as the progression card counts them; counted again on every run that reads the report, against the list as it is then. |
| boss_kills | integer | 0 | false |  |  |  | The kills among boss_pulls. |
| kind | text |  | false |  |  |  | The title rule's verdict: alt when the title has "Alt" as its own word, main otherwise. Rewritten on every run that reads the report, so a report renamed on Warcraft Logs moves on the next one. |
| kind_override | text |  | true |  |  |  | An officer's choice of main or alt (#1472), which the sync never writes; null leaves the verdict standing. |
| kind_override_by | integer |  | true |  |  | [public.people](public.people.md) | The person who set kind_override. |
| kind_override_at | timestamp with time zone |  | true |  |  |  | When kind_override was set; set exactly when it is. |
| effective_kind | text |  | true | GENERATED ALWAYS AS COALESCE(kind_override, kind) STORED |  |  | kind_override when set, else kind: whether the report counts as the team's raid. |
| created_at | timestamp with time zone | now() | false |  |  |  |  |
| updated_at | timestamp with time zone | now() | false |  |  |  | The last run that read the report: each run rewrites every report it reads, changed or not. |
| missing_since | timestamp with time zone |  | true |  |  |  | When the sync first read the report's window and Warcraft Logs did not return it (#1470): deleted, or made private. Null while it comes back. Its fights stay and still count on the progression card (#1938). |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| team_raid_reports_kind_check | CHECK | CHECK ((kind = ANY (ARRAY['main'::text, 'alt'::text]))) |
| team_raid_reports_kind_override_check | CHECK | CHECK ((kind_override = ANY (ARRAY['main'::text, 'alt'::text]))) |
| team_raid_reports_override_has_time | CHECK | CHECK (((kind_override IS NULL) = (kind_override_at IS NULL))) |
| team_raid_reports_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| team_raid_reports_kind_override_by_fkey | FOREIGN KEY | FOREIGN KEY (kind_override_by) REFERENCES people(id) ON DELETE SET NULL |
| team_raid_reports_pkey | PRIMARY KEY | PRIMARY KEY (team_id, report_code) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| team_raid_reports_pkey | CREATE UNIQUE INDEX team_raid_reports_pkey ON public.team_raid_reports USING btree (team_id, report_code) |
| team_raid_reports_team_date_idx | CREATE INDEX team_raid_reports_team_date_idx ON public.team_raid_reports USING btree (team_id, raid_date DESC) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_team_raid_reports_updated_at | CREATE TRIGGER trg_team_raid_reports_updated_at BEFORE UPDATE ON public.team_raid_reports FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| alt_report_attendance | CREATE TRIGGER alt_report_attendance AFTER UPDATE OF kind_override ON public.team_raid_reports FOR EACH ROW WHEN ((old.effective_kind IS DISTINCT FROM new.effective_kind)) EXECUTE FUNCTION alt_report_attendance() |

## Relations

```mermaid
erDiagram

"public.team_raid_reports" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_kills" }o--|| "public.team_raid_reports" : "FOREIGN KEY (team_id, report_code) REFERENCES team_raid_reports(team_id, report_code) ON DELETE CASCADE"
"public.team_raid_fights" }o--|| "public.team_raid_reports" : "FOREIGN KEY (team_id, report_code) REFERENCES team_raid_reports(team_id, report_code) ON DELETE CASCADE"
"public.team_raid_reports" }o--o| "public.people" : "FOREIGN KEY (kind_override_by) REFERENCES people(id) ON DELETE SET NULL"

"public.team_raid_reports" {
  integer team_id FK
  text report_code
  text title
  timestamp_with_time_zone started_at
  date raid_date
  integer wcl_zone_id
  integer boss_pulls
  integer boss_kills
  text kind
  text kind_override
  integer kind_override_by FK
  timestamp_with_time_zone kind_override_at
  text effective_kind
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone missing_since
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
"public.team_raid_fights" {
  integer team_id FK
  text report_code FK
  integer fight_id
  integer encounter_id FK
  text difficulty
  boolean kill
  numeric_5_2_ boss_percentage
  numeric_5_2_ fight_percentage
  timestamp_with_time_zone started_at
  timestamp_with_time_zone ended_at
  integer last_phase
  boolean last_phase_is_intermission
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
