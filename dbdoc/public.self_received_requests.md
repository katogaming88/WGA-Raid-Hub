# public.self_received_requests

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('self_received_requests_id_seq'::regclass) | false |  |  |  |
| team_id | integer |  | false |  | [public.teams](public.teams.md) |  |
| player_id | integer |  | true |  | [public.players](public.players.md) |  |
| self_item_id | integer |  | false |  | [public.items](public.items.md) |  |
| submitted_at | timestamp with time zone | now() | false |  |  |  |
| status | text | 'pending'::text | false |  |  |  |
| track | text |  | true |  |  |  |
| source | text |  | true |  |  |  |
| note | text |  | true |  |  |  |
| slot | text |  | true |  |  | The slot row the raider reported the item for (#386). Read by the duplicate guard (#757) and the profile's own-row matching. Null on rows predating #386. |
| updated_at | timestamp with time zone |  | true |  |  |  |
| officer_notes | text |  | true |  |  |  |
| myth_top | boolean | false | false |  |  | The Mythic copy received is the 9/6 one (#2086), on an item with items.drops_myth_top. False is the regular Mythic version. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| self_received_requests_myth_top_check | CHECK | CHECK (((NOT myth_top) OR (NOT (track IS DISTINCT FROM 'Myth'::text)))) |
| self_received_requests_status_check | CHECK | CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))) |
| self_received_requests_track_check | CHECK | CHECK ((track = ANY (ARRAY['Champion'::text, 'Hero'::text, 'Myth'::text]))) |
| self_received_requests_self_item_id_fkey | FOREIGN KEY | FOREIGN KEY (self_item_id) REFERENCES items(id) ON DELETE SET NULL |
| self_received_requests_player_id_fkey | FOREIGN KEY | FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL |
| self_received_requests_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| self_received_requests_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |

## Indexes

| Name | Definition | Comment |
| ---- | ---------- | ------- |
| self_received_requests_pkey | CREATE UNIQUE INDEX self_received_requests_pkey ON public.self_received_requests USING btree (id) |  |
| self_received_requests_approved_team_item_track_player_idx | CREATE INDEX self_received_requests_approved_team_item_track_player_idx ON public.self_received_requests USING btree (team_id, self_item_id, track, player_id) WHERE (status = 'approved'::text) | Covers the "already self-received this exact item on this track" probe in priority_order_live_first_prios and priority_order_stale_after_heroic. Partial on status = 'approved', the only status those views probe. Without it the first-prios view re-scans this table once per candidate row, which timed out for signed-in officers once the table passed ~150 rows. |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_self_received_requests_team_id_check | CREATE TRIGGER trg_self_received_requests_team_id_check BEFORE INSERT OR UPDATE ON public.self_received_requests FOR EACH ROW EXECUTE FUNCTION check_team_id_matches_player() |
| trg_self_received_requests_updated_at | CREATE TRIGGER trg_self_received_requests_updated_at BEFORE INSERT OR UPDATE ON public.self_received_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at() |

## Relations

```mermaid
erDiagram

"public.self_received_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.self_received_requests" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.self_received_requests" }o--|| "public.items" : "FOREIGN KEY (self_item_id) REFERENCES items(id) ON DELETE SET NULL"

"public.self_received_requests" {
  integer id
  integer team_id FK
  integer player_id FK
  integer self_item_id FK
  timestamp_with_time_zone submitted_at
  text status
  text track
  text source
  text note
  text slot
  timestamp_with_time_zone updated_at
  text officer_notes
  boolean myth_top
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
"public.items" {
  integer id
  integer wow_item_id
  text name
  text slot
  text armor_type
  integer sort_id
  boolean is_placeholder
  text icon
  jsonb secondary_stats
  integer wcl_zone_id
  boolean is_ptr
  jsonb main_stats
  text weapon_subtype
  boolean is_boe
  text source
  boolean drops_myth_top
  text expansion
  boolean has_effect
  boolean has_socket
  text dungeon
  text crafting_profession
  boolean wear_needs_profession
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
