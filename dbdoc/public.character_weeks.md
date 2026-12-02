# public.character_weeks

## Description

The roster audit's weekly row (#1635, #1261): one per character (name_realm_key, as on players and characters) per week (week_of, the reset Tuesday). Each sync updates the current week's row; older weeks stay as last written. Each part carries when it was last written. Read by the character's teams and owner; written only by the syncs.

## Columns

| Name | Type | Default | Nullable | Extra Definition | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | ---------------- | -------- | ------- | ------- |
| name_realm | text |  | false |  |  |  |  |
| name_realm_key | text |  | false | GENERATED ALWAYS AS lower(replace(name_realm, ' '::text, ''::text)) STORED |  |  |  |
| week_of | date |  | false |  |  |  | The reset Tuesday the week starts on. |
| raid_kills | jsonb | '[]'::jsonb | false |  |  |  | Bosses killed this week: [{"encounter_id": 2888, "instance_id": 1320, "difficulty": "mythic"}, ...], Blizzard journal ids. instance_id from #1637 on. |
| raids_at | timestamp with time zone |  | true |  |  |  |  |
| mplus_runs | jsonb | '[]'::jsonb | false |  |  |  |  |
| mplus_rating | numeric(6,1) |  | true |  |  |  |  |
| mplus_at | timestamp with time zone |  | true |  |  |  |  |
| delves | jsonb | '{}'::jsonb | false |  |  |  |  |
| delves_at | timestamp with time zone |  | true |  |  |  |  |
| crests | jsonb | '{}'::jsonb | false |  |  |  | Crests earned this season by track (season_crests.track), from the character statistics season_crests.statistic_id names. |
| crests_at | timestamp with time zone |  | true |  |  |  |  |
| vault | jsonb | '{}'::jsonb | false |  |  |  | The Great Vault worked out from this row (#1637, season_vault()): per row (raid, dungeon, world) its three slots. World is null unless both this week's and the week before's delves were read; Raid is null while a kill lacks its instance_id. |
| vault_at | timestamp with time zone |  | true |  |  |  |  |
| missing_enchants | smallint |  | true |  |  |  | Gear counts at the week's last gear sync (#1634): enchantable slots without a current-expansion enchant, empty sockets, whether an epic gem is worn, embellishments and sparks used. |
| empty_sockets | smallint |  | true |  |  |  |  |
| epic_gem | boolean |  | true |  |  |  |  |
| embellishments | smallint |  | true |  |  |  |  |
| sparks_used | smallint |  | true |  |  |  |  |
| gear_at | timestamp with time zone |  | true |  |  |  |  |
| item_level | smallint |  | true |  |  |  | The equipped item level at the week's last read (#1639). |
| best_item_level | smallint |  | true |  |  |  | The highest item_level the character has had in any week (#1639), kept by character_weeks_keep_best_item_level() on every write; never goes down within a season and starts over with the next. |
| game_vault | jsonb |  | true |  |  |  | The Great Vault as the game offered it (#1440): {seen_at, relayed, uploaded_by, data}, data the addon's record (slots, items offered, the pick or currency). Filed under the week the game showed it: the items offered after a reset were earned the week before, so they set the previous week's vault, which is worked out, when present. |
| game_crests | jsonb |  | true |  |  |  | Crests on hand per track, from the game (#1440): {seen_at, relayed, uploaded_by, data}, data the addon's list of {track, id, quantity, totalEarned}. |
| game_upgrade_caps | jsonb |  | true |  |  |  | Per slot, the item level the cheaper upgrade cost reaches (#1440): {seen_at, relayed, uploaded_by, data}, data {slot: {character, account}}. |
| game_sparks | jsonb |  | true |  |  |  | Unused sparks in bags and bank (#1440): {seen_at, relayed, uploaded_by, data}, data a count. |
| game_bonus_rolls | jsonb |  | true |  |  |  | The season's bonus rolls (#1440): {seen_at, relayed, uploaded_by, data}, data {season, rolls: [{boss, bossID, difficultyID, instance, instanceID, promptSpec, kind, link, quantity, specID, time}]}. seen_at is the newest roll. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| character_weeks_best_item_level_check | CHECK | CHECK ((best_item_level > 0)) |
| character_weeks_crests_check | CHECK | CHECK ((jsonb_typeof(crests) = 'object'::text)) |
| character_weeks_delves_check | CHECK | CHECK ((jsonb_typeof(delves) = 'object'::text)) |
| character_weeks_embellishments_check | CHECK | CHECK ((embellishments >= 0)) |
| character_weeks_empty_sockets_check | CHECK | CHECK ((empty_sockets >= 0)) |
| character_weeks_item_level_check | CHECK | CHECK ((item_level > 0)) |
| character_weeks_missing_enchants_check | CHECK | CHECK ((missing_enchants >= 0)) |
| character_weeks_mplus_rating_check | CHECK | CHECK ((mplus_rating >= (0)::numeric)) |
| character_weeks_mplus_runs_check | CHECK | CHECK ((jsonb_typeof(mplus_runs) = 'array'::text)) |
| character_weeks_name_realm_check | CHECK | CHECK ((name_realm ~ '\S'::text)) |
| character_weeks_raid_kills_check | CHECK | CHECK ((jsonb_typeof(raid_kills) = 'array'::text)) |
| character_weeks_sparks_used_check | CHECK | CHECK ((sparks_used >= 0)) |
| character_weeks_vault_check | CHECK | CHECK ((jsonb_typeof(vault) = 'object'::text)) |
| character_weeks_week_of_check | CHECK | CHECK ((EXTRACT(isodow FROM week_of) = (2)::numeric)) |
| character_weeks_pkey | PRIMARY KEY | PRIMARY KEY (name_realm_key, week_of) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| character_weeks_pkey | CREATE UNIQUE INDEX character_weeks_pkey ON public.character_weeks USING btree (name_realm_key, week_of) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| character_weeks_fill_vault | CREATE TRIGGER character_weeks_fill_vault BEFORE INSERT OR UPDATE ON public.character_weeks FOR EACH ROW EXECUTE FUNCTION character_weeks_fill_vault() |
| character_weeks_keep_best_item_level | CREATE TRIGGER character_weeks_keep_best_item_level BEFORE INSERT OR UPDATE ON public.character_weeks FOR EACH ROW EXECUTE FUNCTION character_weeks_keep_best_item_level() |

## Relations

```mermaid
erDiagram


"public.character_weeks" {
  text name_realm
  text name_realm_key
  date week_of
  jsonb raid_kills
  timestamp_with_time_zone raids_at
  jsonb mplus_runs
  numeric_6_1_ mplus_rating
  timestamp_with_time_zone mplus_at
  jsonb delves
  timestamp_with_time_zone delves_at
  jsonb crests
  timestamp_with_time_zone crests_at
  jsonb vault
  timestamp_with_time_zone vault_at
  smallint missing_enchants
  smallint empty_sockets
  boolean epic_gem
  smallint embellishments
  smallint sparks_used
  timestamp_with_time_zone gear_at
  smallint item_level
  smallint best_item_level
  jsonb game_vault
  jsonb game_crests
  jsonb game_upgrade_caps
  jsonb game_sparks
  jsonb game_bonus_rolls
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
