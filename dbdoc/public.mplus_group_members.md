# public.mplus_group_members

## Description

Who is in each M+ group, and who asked to be (#1529): one row per group and character. The leader's own character is a member row. status is requested (asked to join, waiting), member, or declined (the leader said no; the raider sees it and may ask again). role is the role the character brings. Written only through the M+ group functions; read like mplus_groups.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| group_id | integer |  | false |  | [public.mplus_groups](public.mplus_groups.md) |  |
| player_id | integer |  | false |  | [public.players](public.players.md) |  |
| role | text |  | false |  |  |  |
| status | text |  | false |  |  |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| updated_at | timestamp with time zone | now() | false |  |  |  |
| remind_minutes | smallint |  | true |  |  | How many minutes before the run the bot DMs this raider (#1889); null is no reminder. Sent only while they are a member. |
| reminded_at | timestamp with time zone |  | true |  |  | When the bot took this reminder to send (#1889), so it goes out once. Back to null when Discord did not answer, and when a new reminder time is still to come. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| mplus_group_members_remind_minutes_check | CHECK | CHECK ((remind_minutes = ANY (ARRAY[15, 30, 60, 120]))) |
| mplus_group_members_role_check | CHECK | CHECK ((role = ANY (ARRAY['Tank'::text, 'Healer'::text, 'DPS'::text]))) |
| mplus_group_members_status_check | CHECK | CHECK ((status = ANY (ARRAY['requested'::text, 'member'::text, 'declined'::text]))) |
| mplus_group_members_player_id_fkey | FOREIGN KEY | FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE |
| mplus_group_members_group_id_fkey | FOREIGN KEY | FOREIGN KEY (group_id) REFERENCES mplus_groups(id) ON DELETE CASCADE |
| mplus_group_members_pkey | PRIMARY KEY | PRIMARY KEY (group_id, player_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| mplus_group_members_pkey | CREATE UNIQUE INDEX mplus_group_members_pkey ON public.mplus_group_members USING btree (group_id, player_id) |
| mplus_group_members_player_idx | CREATE INDEX mplus_group_members_player_idx ON public.mplus_group_members USING btree (player_id) |
| mplus_group_members_remind_idx | CREATE INDEX mplus_group_members_remind_idx ON public.mplus_group_members USING btree (group_id) WHERE ((remind_minutes IS NOT NULL) AND (reminded_at IS NULL)) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_mplus_group_members_updated_at | CREATE TRIGGER trg_mplus_group_members_updated_at BEFORE UPDATE ON public.mplus_group_members FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| trg_mplus_group_members_card_added | CREATE TRIGGER trg_mplus_group_members_card_added AFTER INSERT ON public.mplus_group_members FOR EACH ROW WHEN ((new.status = 'member'::text)) EXECUTE FUNCTION mplus_group_card_due() |
| trg_mplus_group_members_card_changed | CREATE TRIGGER trg_mplus_group_members_card_changed AFTER UPDATE ON public.mplus_group_members FOR EACH ROW WHEN ((((old.status = 'member'::text) OR (new.status = 'member'::text)) AND ((old.status IS DISTINCT FROM new.status) OR (old.role IS DISTINCT FROM new.role)))) EXECUTE FUNCTION mplus_group_card_due() |
| trg_mplus_group_members_card_removed | CREATE TRIGGER trg_mplus_group_members_card_removed AFTER DELETE ON public.mplus_group_members FOR EACH ROW WHEN ((old.status = 'member'::text)) EXECUTE FUNCTION mplus_group_card_due() |

## Relations

```mermaid
erDiagram

"public.mplus_group_members" }o--|| "public.mplus_groups" : "FOREIGN KEY (group_id) REFERENCES mplus_groups(id) ON DELETE CASCADE"
"public.mplus_group_members" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"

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
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
