# public.classes_specs

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('classes_specs_id_seq'::regclass) | false | [public.players](public.players.md) [public.season_signups](public.season_signups.md) [public.main_swap_requests](public.main_swap_requests.md) [public.boss_groups](public.boss_groups.md) [public.raid_night_lineups](public.raid_night_lineups.md) [public.team_recruiting_spots](public.team_recruiting_spots.md) [public.character_sims](public.character_sims.md) |  |  |
| class | text |  | false |  |  |  |
| spec | text |  | false |  |  |  |
| role | text |  | true |  |  |  |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| classes_specs_role_check | CHECK | CHECK ((role = ANY (ARRAY['Tank'::text, 'Heal'::text, 'Melee'::text, 'Ranged'::text]))) |
| classes_specs_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| unique_spec_key | UNIQUE | UNIQUE (class, spec) |
| classes_specs_class_spec_key | UNIQUE | UNIQUE (class, spec) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| classes_specs_pkey | CREATE UNIQUE INDEX classes_specs_pkey ON public.classes_specs USING btree (id) |
| unique_spec_key | CREATE UNIQUE INDEX unique_spec_key ON public.classes_specs USING btree (class, spec) |
| classes_specs_class_spec_key | CREATE UNIQUE INDEX classes_specs_class_spec_key ON public.classes_specs USING btree (class, spec) |

## Relations

```mermaid
erDiagram

"public.players" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.season_signups" }o--o| "public.classes_specs" : "FOREIGN KEY (swap_class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.season_signups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.main_swap_requests" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.boss_groups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.raid_night_lineups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.team_recruiting_spots" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.character_sims" }o--|| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"

"public.classes_specs" {
  integer id
  text class
  text spec
  text role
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
"public.season_signups" {
  integer id
  integer team_id FK
  text signup_name_realm
  integer class_spec_id FK
  text off_specs
  boolean main_swap
  text player_note
  timestamp_with_time_zone submitted_at
  text status
  integer swap_class_spec_id FK
  text season FK
  timestamp_with_time_zone reviewed_at
  integer reviewed_by FK
  text signup_officer_note
  integer approved_player_id FK
  timestamp_with_time_zone updated_at
  text swap_from_name_realm
  uuid auth_user_id FK
  integer person_id FK
  integer character_id FK
  boolean is_trial
  boolean is_backup_tank
  boolean is_backup_healer
  boolean officer_notice_pending
}
"public.main_swap_requests" {
  integer id
  integer team_id FK
  integer person_id FK
  integer from_player_id FK
  integer character_id FK
  text name_realm
  integer class_spec_id FK
  text note
  text status
  timestamp_with_time_zone requested_at
  timestamp_with_time_zone reviewed_at
  integer reviewed_by FK
  text officer_note
  integer approved_player_id FK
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
"public.team_recruiting_spots" {
  integer id
  integer team_id FK
  text role
  integer class_spec_id FK
  text priority
  integer sort_order
}
"public.character_sims" {
  bigint id
  integer team_id FK
  integer player_id FK
  text difficulty
  text source
  text report_id
  timestamp_with_time_zone simmed_at
  text fight_style
  integer target_count
  integer added_by FK
  timestamp_with_time_zone added_at
  integer class_spec_id FK
  integer fight_length
  numeric_6_2_ gear_item_level
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
