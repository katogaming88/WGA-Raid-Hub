# public.mplus_groups

## Description

A Mythic+ group a raider started (#1529): when, which dungeon (null is Any), the key level or range, the places still wanted by role, the armor type preferred and a note. Belongs to one team. Written only through create_mplus_group() and delete_mplus_group(); read by the team's raiders and officers and a site admin. Past groups are kept; the page lists only those not yet started.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('mplus_groups_id_seq'::regclass) | false | [public.mplus_group_members](public.mplus_group_members.md) |  |  |
| team_id | integer |  | false |  | [public.teams](public.teams.md) |  |
| leader_player_id | integer |  | false |  | [public.players](public.players.md) | The character that started the group. The raider who owns it is the leader: accepts, declines, adds and removes. |
| starts_at | timestamp with time zone |  | false |  |  |  |
| dungeon_id | integer |  | true |  | [public.mplus_dungeons](public.mplus_dungeons.md) | The dungeon, or null for Any. |
| key_min | smallint |  | false |  |  |  |
| key_max | smallint |  | true |  |  | The top of a key range, or null for one key level (key_min). |
| need_tank | smallint | 0 | false |  |  | Places the leader still wants a tank in, beside themselves and anyone they added at the start; need_healer and need_dps likewise, at most 4 in all. A member who takes one counts it off on the page; nothing here is rewritten. |
| need_healer | smallint | 0 | false |  |  |  |
| need_dps | smallint | 0 | false |  |  |  |
| armor_type | text |  | true |  |  |  |
| note | text |  | true |  |  |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| updated_at | timestamp with time zone | now() | false |  |  |  |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| mplus_groups_armor_type_check | CHECK | CHECK ((armor_type = ANY (ARRAY['Plate'::text, 'Mail'::text, 'Leather'::text, 'Cloth'::text]))) |
| mplus_groups_key_max_check | CHECK | CHECK (((key_max IS NULL) OR ((key_max >= 2) AND (key_max <= 40)))) |
| mplus_groups_key_min_check | CHECK | CHECK (((key_min >= 2) AND (key_min <= 40))) |
| mplus_groups_key_range | CHECK | CHECK (((key_max IS NULL) OR (key_max >= key_min))) |
| mplus_groups_need_dps_check | CHECK | CHECK ((need_dps >= 0)) |
| mplus_groups_need_healer_check | CHECK | CHECK ((need_healer >= 0)) |
| mplus_groups_need_tank_check | CHECK | CHECK ((need_tank >= 0)) |
| mplus_groups_needs_fit | CHECK | CHECK ((((need_tank + need_healer) + need_dps) <= 4)) |
| mplus_groups_note_check | CHECK | CHECK (((note IS NULL) OR (char_length(note) <= 200))) |
| mplus_groups_leader_player_id_fkey | FOREIGN KEY | FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE |
| mplus_groups_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| mplus_groups_dungeon_id_fkey | FOREIGN KEY | FOREIGN KEY (dungeon_id) REFERENCES mplus_dungeons(dungeon_id) |
| mplus_groups_pkey | PRIMARY KEY | PRIMARY KEY (id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| mplus_groups_pkey | CREATE UNIQUE INDEX mplus_groups_pkey ON public.mplus_groups USING btree (id) |
| mplus_groups_team_starts_idx | CREATE INDEX mplus_groups_team_starts_idx ON public.mplus_groups USING btree (team_id, starts_at) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_mplus_groups_updated_at | CREATE TRIGGER trg_mplus_groups_updated_at BEFORE UPDATE ON public.mplus_groups FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| trg_mplus_groups_card_removed | CREATE TRIGGER trg_mplus_groups_card_removed AFTER DELETE ON public.mplus_groups FOR EACH ROW EXECUTE FUNCTION mplus_group_card_due() |

## Relations

```mermaid
erDiagram

"public.mplus_group_members" }o--|| "public.mplus_groups" : "FOREIGN KEY (group_id) REFERENCES mplus_groups(id) ON DELETE CASCADE"
"public.mplus_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.mplus_groups" }o--|| "public.players" : "FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.mplus_groups" }o--o| "public.mplus_dungeons" : "FOREIGN KEY (dungeon_id) REFERENCES mplus_dungeons(dungeon_id)"

"public.mplus_groups" {
  integer id
  integer team_id FK
  integer leader_player_id FK
  timestamp_with_time_zone starts_at
  integer dungeon_id FK
  smallint key_min
  smallint key_max
  smallint need_tank
  smallint need_healer
  smallint need_dps
  text armor_type
  text note
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.mplus_group_members" {
  integer group_id FK
  integer player_id FK
  text role
  text status
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
  smallint remind_minutes
  timestamp_with_time_zone reminded_at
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
"public.mplus_dungeons" {
  integer dungeon_id
  text name
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
