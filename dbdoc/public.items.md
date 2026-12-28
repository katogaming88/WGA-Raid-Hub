# public.items

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('items_id_seq'::regclass) | false | [public.item_bosses](public.item_bosses.md) [public.rclc_loot](public.rclc_loot.md) [public.priority_order](public.priority_order.md) [public.self_received_requests](public.self_received_requests.md) [public.item_preferences](public.item_preferences.md) [public.tier_token_map](public.tier_token_map.md) [public.boe_items](public.boe_items.md) [public.priority_order_confirmed_empty](public.priority_order_confirmed_empty.md) [public.priority_stale_dismissals](public.priority_stale_dismissals.md) [public.item_seasons](public.item_seasons.md) [public.signup_item_preferences](public.signup_item_preferences.md) [public.team_rare_items](public.team_rare_items.md) |  |  |
| wow_item_id | integer |  | true |  |  |  |
| name | text |  | false |  |  |  |
| slot | text |  | false |  |  |  |
| armor_type | text |  | true |  |  |  |
| sort_id | integer |  | true |  |  |  |
| is_placeholder | boolean | false | false |  |  |  |
| icon | text |  | true |  |  |  |
| secondary_stats | jsonb |  | true |  |  |  |
| wcl_zone_id | integer |  | true |  |  |  |
| is_ptr | boolean | false | false |  |  |  |
| main_stats | jsonb |  | true |  |  |  |
| weapon_subtype | text |  | true |  |  |  |
| is_boe | boolean | false | false |  |  |  |
| source | text | 'raid'::text | false |  |  | Where the item comes from: raid, dungeon (an M+ pool) or crafted. Only raid items are ranked or exported to RCLootCouncil (#1166). |
| drops_myth_top | boolean | false | false |  |  | True when a Mythic kill drops this item at the special Myth 9/6 step and a lower, regular Mythic version exists (#2086). Set by migration with the season catalog. |
| expansion | text |  | true |  |  | Crafted items only (#1335): the expansion it belongs to, so it is offered in every season of that expansion. Dungeon items are linked per season in item_seasons. |
| has_effect | boolean |  | true |  |  | Whether a raid weapon, armor piece, ring or neck has an Equip or Use effect on its Wowhead tooltip (#2231), not counting a raid's own damage-taken line, read by scripts/fetch-item-effects.js. Null when not read: trinkets and tier tokens are never read, and other items until a season's catalog is. The Priority page suggests an item with one as rare. |
| has_socket | boolean |  | true |  |  | Whether the item's Wowhead tooltip shows a socket (#2231), read with has_effect. On a ring or neck that is the extra socket a rare one drops with, and the Priority page suggests it as rare. |
| dungeon | text |  | true |  |  | Dungeon items only (#2222): the dungeon it drops in, such as Iron Docks. Null until read. |
| crafting_profession | text |  | true |  |  | Crafted items only (#2222): the profession that makes it, such as Engineering. Null until read. |
| wear_needs_profession | boolean |  | true |  |  | Crafted items only (#2222): whether the wearer needs crafting_profession to equip it, from the item's Wowhead tooltip. Null exactly when crafting_profession is. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| items_armor_type_check | CHECK | CHECK ((armor_type = ANY (ARRAY['Plate'::text, 'Mail'::text, 'Leather'::text, 'Cloth'::text]))) |
| items_dungeon_source_only | CHECK | CHECK (((dungeon IS NULL) OR (source = 'dungeon'::text))) |
| items_expansion_crafted_only | CHECK | CHECK (((source = 'crafted'::text) = (expansion IS NOT NULL))) |
| items_profession_crafted_only | CHECK | CHECK ((((crafting_profession IS NULL) = (wear_needs_profession IS NULL)) AND ((crafting_profession IS NULL) OR (source = 'crafted'::text)))) |
| items_source_check | CHECK | CHECK ((source = ANY (ARRAY['raid'::text, 'dungeon'::text, 'crafted'::text]))) |
| items_pkey | PRIMARY KEY | PRIMARY KEY (id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| items_pkey | CREATE UNIQUE INDEX items_pkey ON public.items USING btree (id) |
| items_lower_name_key | CREATE UNIQUE INDEX items_lower_name_key ON public.items USING btree (lower(name)) |
| items_wow_item_id_key | CREATE UNIQUE INDEX items_wow_item_id_key ON public.items USING btree (wow_item_id) WHERE (wow_item_id IS NOT NULL) |

## Relations

```mermaid
erDiagram

"public.item_bosses" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.rclc_loot" }o--o| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.priority_order" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id)"
"public.self_received_requests" }o--|| "public.items" : "FOREIGN KEY (self_item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.item_preferences" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.tier_token_map" }o--|| "public.items" : "FOREIGN KEY (resolved_item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.tier_token_map" }o--|| "public.items" : "FOREIGN KEY (token_item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.boe_items" }o--o| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.priority_order_confirmed_empty" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.priority_stale_dismissals" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.item_seasons" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.signup_item_preferences" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.team_rare_items" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"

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
"public.item_bosses" {
  integer item_id FK
  text boss
}
"public.rclc_loot" {
  integer id
  integer team_id FK
  integer player_id FK
  integer item_id FK
  text track
  text season FK
  timestamp_with_time_zone awarded_at
  text rclc_id
  text dedupe_key
  text boss
  text response
}
"public.priority_order" {
  integer id
  integer team_id FK
  text season FK
  integer item_id FK
  text track
  integer rank
  integer player_id FK
  timestamp_with_time_zone updated_at
}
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
"public.item_preferences" {
  integer id
  integer team_id FK
  integer player_id FK
  integer item_id FK
  text status
  text note
  text slot
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone created_at
  text season FK
  boolean synced_bis
}
"public.tier_token_map" {
  integer id
  integer token_item_id FK
  text class
  integer resolved_item_id FK
  timestamp_with_time_zone created_at
  text season FK
}
"public.boe_items" {
  integer id
  integer team_id FK
  integer player_id FK
  text finder_name
  integer item_id FK
  text item_name
  text track
  text season FK
  text note
  text status
  timestamp_with_time_zone found_at
  timestamp_with_time_zone sold_at
  timestamp_with_time_zone payout_paid_at
  timestamp_with_time_zone retired_at
  bigint sale_price
  bigint finder_payout
  bigint guild_cut
  bigint payout_floor
  bigint payout_pivot
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone created_at
  boolean payout_donated
  text upgrade_rank
  bigint ah_fee
  text finder_discord_id
  timestamp_with_time_zone found_posted_at
  text sale_channel
  bigint ah_price
  text buyer_name
  integer member_rate_pct
}
"public.priority_order_confirmed_empty" {
  integer team_id FK
  text season FK
  integer item_id FK
  text track
  timestamp_with_time_zone marked_at
}
"public.priority_stale_dismissals" {
  integer id
  integer team_id FK
  integer player_id FK
  text season FK
  integer item_id FK
  uuid dismissed_by FK
  timestamp_with_time_zone dismissed_at
}
"public.item_seasons" {
  integer item_id FK
  text season FK
}
"public.signup_item_preferences" {
  integer id
  integer signup_id FK
  integer item_id FK
  text status
  text slot
  text note
  boolean synced_bis
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.team_rare_items" {
  integer team_id FK
  text season FK
  integer item_id FK
  boolean rare
  integer set_by FK
  timestamp_with_time_zone set_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
