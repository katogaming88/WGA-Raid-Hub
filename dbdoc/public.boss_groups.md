# public.boss_groups

## Description

The standing group per boss for a team (#1216): one row per raider in the group that kills that boss. A new raid night is filled from these. Written only through set_boss_group().

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer |  | false |  |  |  |
| team_id | integer |  | false |  | [public.teams](public.teams.md) |  |
| encounter_id | integer |  | false |  | [public.raid_encounters](public.raid_encounters.md) |  |
| player_id | integer |  | false |  | [public.players](public.players.md) |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| character_id | integer |  | true |  | [public.characters](public.characters.md) | The alt the raider usually plays on this boss (#1580); null = their roster character. |
| class_spec_id | integer |  | true |  | [public.classes_specs](public.classes_specs.md) | The spec the raider usually plays on this boss (#1580); null = the character's usual spec. |
| plan | text | 'mythic'::text | false |  |  | Which plan this group belongs to (#1688): heroic (Normal and Heroic nights) or mythic. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| boss_groups_plan_check | CHECK | CHECK ((plan = ANY (ARRAY['heroic'::text, 'mythic'::text]))) |
| boss_groups_class_spec_id_fkey | FOREIGN KEY | FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) |
| boss_groups_player_id_fkey | FOREIGN KEY | FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE |
| boss_groups_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| boss_groups_encounter_id_fkey | FOREIGN KEY | FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE |
| boss_groups_character_id_fkey | FOREIGN KEY | FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL |
| boss_groups_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| boss_groups_team_encounter_plan_player_key | UNIQUE | UNIQUE (team_id, encounter_id, plan, player_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| boss_groups_pkey | CREATE UNIQUE INDEX boss_groups_pkey ON public.boss_groups USING btree (id) |
| boss_groups_encounter_id_idx | CREATE INDEX boss_groups_encounter_id_idx ON public.boss_groups USING btree (encounter_id) |
| boss_groups_player_id_idx | CREATE INDEX boss_groups_player_id_idx ON public.boss_groups USING btree (player_id) |
| boss_groups_character_id_idx | CREATE INDEX boss_groups_character_id_idx ON public.boss_groups USING btree (character_id) WHERE (character_id IS NOT NULL) |
| boss_groups_team_encounter_plan_player_key | CREATE UNIQUE INDEX boss_groups_team_encounter_plan_player_key ON public.boss_groups USING btree (team_id, encounter_id, plan, player_id) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_boss_groups_team_id_check | CREATE TRIGGER trg_boss_groups_team_id_check BEFORE INSERT OR UPDATE ON public.boss_groups FOR EACH ROW EXECUTE FUNCTION check_team_id_matches_player() |

## Relations

```mermaid
erDiagram

"public.boss_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.boss_groups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.boss_groups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"

"public.boss_groups" {
  integer id
  integer team_id FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  integer character_id FK
  integer class_spec_id FK
  text plan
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
  integer sort_order
}
"public.raid_encounters" {
  integer id
  integer zone_id FK
  integer wcl_encounter_id
  text name
  integer sort_index
  integer cap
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
