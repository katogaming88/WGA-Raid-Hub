# public.raid_night_lineups

## Description

The plan for one raid night (#1216): one row per raider in for one boss. Filled from boss_groups ahead of the night, then edited through set_raid_night_lineup(). Kept after the night, so it still says who was planned in.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer |  | false |  |  |  |
| team_id | integer |  | false |  | [public.raid_night_bosses](public.raid_night_bosses.md) |  |
| raid_date | date |  | false |  | [public.raid_night_bosses](public.raid_night_bosses.md) |  |
| encounter_id | integer |  | false |  | [public.raid_night_bosses](public.raid_night_bosses.md) |  |
| player_id | integer |  | false |  | [public.players](public.players.md) |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| character_id | integer |  | true |  | [public.characters](public.characters.md) | The alt the raider plays on this boss (#1580); null = their roster character. |
| class_spec_id | integer |  | true |  | [public.classes_specs](public.classes_specs.md) | The spec the raider plays on this boss (#1580); null = the character's usual spec. |
| plan | text | 'mythic'::text | false |  | [public.raid_night_bosses](public.raid_night_bosses.md) | The half of the night this place is in (#1688), matching its raid_night_bosses row. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| raid_night_lineups_plan_check | CHECK | CHECK ((plan = ANY (ARRAY['heroic'::text, 'mythic'::text]))) |
| raid_night_lineups_class_spec_id_fkey | FOREIGN KEY | FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) |
| raid_night_lineups_player_id_fkey | FOREIGN KEY | FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE |
| raid_night_lineups_character_id_fkey | FOREIGN KEY | FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL |
| raid_night_lineups_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| raid_night_lineups_night_boss_fkey | FOREIGN KEY | FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE |
| raid_night_lineups_team_date_encounter_plan_player_key | UNIQUE | UNIQUE (team_id, raid_date, encounter_id, plan, player_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| raid_night_lineups_pkey | CREATE UNIQUE INDEX raid_night_lineups_pkey ON public.raid_night_lineups USING btree (id) |
| raid_night_lineups_player_id_idx | CREATE INDEX raid_night_lineups_player_id_idx ON public.raid_night_lineups USING btree (player_id) |
| raid_night_lineups_character_id_idx | CREATE INDEX raid_night_lineups_character_id_idx ON public.raid_night_lineups USING btree (character_id) WHERE (character_id IS NOT NULL) |
| raid_night_lineups_team_date_encounter_plan_player_key | CREATE UNIQUE INDEX raid_night_lineups_team_date_encounter_plan_player_key ON public.raid_night_lineups USING btree (team_id, raid_date, encounter_id, plan, player_id) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_raid_night_lineups_team_id_check | CREATE TRIGGER trg_raid_night_lineups_team_id_check BEFORE INSERT OR UPDATE ON public.raid_night_lineups FOR EACH ROW EXECUTE FUNCTION check_team_id_matches_player() |

## Relations

```mermaid
erDiagram

"public.raid_night_lineups" }o--|| "public.raid_night_bosses" : "FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE"
"public.raid_night_lineups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_night_lineups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.raid_night_lineups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"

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
"public.players" {
  integer id
  integer team_id FK
  text name_realm
  integer class_spec_id FK
  boolean is_trial
  boolean is_bench
  text nickname
  text bis_link
  date join_date
  boolean m_plus_excluded
  text m_plus_note
  integer team_member_id FK
  timestamp_with_time_zone archived_at
  timestamp_with_time_zone updated_at
  boolean bis_allowed
  boolean is_backup_tank
  boolean is_backup_healer
  boolean wishlist_allowed
  integer tier_pieces_equipped
  timestamp_with_time_zone tier_pieces_synced_at
  integer bonus_roll_encounter_id FK
  timestamp_with_time_zone bis_link_updated_at
  text url_code
  text name_realm_key
  integer name_id FK
  boolean loot_only
}
"public.characters" {
  integer id
  integer person_id FK
  bigint blizzard_id
  text name
  text realm
  text realm_slug
  text name_realm
  text name_realm_key
  text class_name
  text spec_name
  integer level
  integer item_level
  timestamp_with_time_zone saved_at
  text game
  text surname
  text ruleset
}
"public.classes_specs" {
  integer id
  text class
  text spec
  text role
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
