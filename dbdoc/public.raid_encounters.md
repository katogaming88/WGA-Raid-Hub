# public.raid_encounters

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('raid_encounters_id_seq'::regclass) | false | [public.players](public.players.md) [public.team_raid_progress](public.team_raid_progress.md) [public.boss_groups](public.boss_groups.md) [public.raid_night_bosses](public.raid_night_bosses.md) [public.team_raid_kills](public.team_raid_kills.md) [public.team_boss_order](public.team_boss_order.md) [public.team_boss_role_targets](public.team_boss_role_targets.md) [public.team_raid_fights](public.team_raid_fights.md) [public.boss_setups](public.boss_setups.md) |  |  |
| zone_id | integer |  | false |  | [public.raid_zones](public.raid_zones.md) |  |
| wcl_encounter_id | integer |  | false |  |  |  |
| name | text |  | false |  |  |  |
| sort_index | integer | 0 | false |  |  |  |
| cap | integer |  | true |  |  | A raider cap for this one boss, overriding the raid's own (20 Mythic, 25 mini raid via raid_zones.is_mini_raid). Null for every boss except a flex fight like Nymrissa Wavecaller or Kith'ix (#1244). Set by set_encounter_cap(); wcl-progression-sync's upsert never includes this column, so a sync run cannot clear it. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| raid_encounters_cap_check | CHECK | CHECK (((cap IS NULL) OR ((cap > 0) AND (cap <= 30)))) |
| raid_encounters_zone_id_fkey | FOREIGN KEY | FOREIGN KEY (zone_id) REFERENCES raid_zones(id) ON DELETE CASCADE |
| raid_encounters_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| raid_encounters_zone_id_wcl_encounter_id_key | UNIQUE | UNIQUE (zone_id, wcl_encounter_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| raid_encounters_pkey | CREATE UNIQUE INDEX raid_encounters_pkey ON public.raid_encounters USING btree (id) |
| raid_encounters_zone_id_wcl_encounter_id_key | CREATE UNIQUE INDEX raid_encounters_zone_id_wcl_encounter_id_key ON public.raid_encounters USING btree (zone_id, wcl_encounter_id) |

## Relations

```mermaid
erDiagram

"public.players" }o--o| "public.raid_encounters" : "FOREIGN KEY (bonus_roll_encounter_id) REFERENCES raid_encounters(id) ON DELETE SET NULL"
"public.team_raid_progress" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.raid_night_bosses" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_raid_kills" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_boss_order" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_boss_role_targets" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_raid_fights" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.boss_setups" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.raid_encounters" }o--|| "public.raid_zones" : "FOREIGN KEY (zone_id) REFERENCES raid_zones(id) ON DELETE CASCADE"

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
"public.team_raid_progress" {
  integer id
  integer team_id FK
  integer encounter_id FK
  date mythic_date
  date heroic_date
  integer mythic_pulls
  numeric_5_2_ mythic_best_pct
  text mythic_report_code
  integer mythic_fight_id
  timestamp_with_time_zone updated_at
  integer heroic_pulls
  numeric_5_2_ heroic_best_pct
  text heroic_report_code
  integer heroic_fight_id
}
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
"public.team_boss_order" {
  integer team_id FK
  integer encounter_id FK
  integer position
  timestamp_with_time_zone updated_at
}
"public.team_boss_role_targets" {
  integer team_id FK
  integer encounter_id FK
  integer tanks
  integer healers
  integer melee
  integer ranged
  timestamp_with_time_zone updated_at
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
"public.boss_setups" {
  integer encounter_id FK
  text role
  smallint raiders
  integer kills
  timestamp_with_time_zone updated_at
}
"public.raid_zones" {
  integer id
  integer wcl_zone_id
  text name
  text season FK
  boolean is_mini_raid
  integer sort_index
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
