# public.names

## Description

A team roster row's display label (#1355), independent of team_members: bare (team_member_id null, officer-created), or claimed once linked to a real membership. Claiming, assigning and unclaiming update this row; a raider's first claim on a team also creates their membership (claim_name), and nothing merges memberships. A names row outlives its membership being archived.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer |  | false | [public.players](public.players.md) |  |  |
| team_id | integer |  | false | [public.players](public.players.md) | [public.teams](public.teams.md) |  |
| label | text |  | false |  |  | The display name shown until claimed. Survives Remove claim (the label goes back to bare) and the membership being archived -- unique per team, case- and whitespace-insensitive, since claiming is picking one off a list. |
| team_member_id | integer |  | true |  | [public.team_members](public.team_members.md) | Null for a bare, unclaimed Name. Set by self-service claim (claim_name) or an officer's direct assign/remove-claim table write. Unique: one Name per membership. |
| role | text |  | true |  |  | The raid role (Tank/Heal/Melee/Ranged) an officer expects this bare Name to fill, so it can sit on the roster under that tab before it has a character. Meaningless once claimed -- a claimed row's role comes from its character's class_spec_id instead, never from here. |
| created_at | timestamp with time zone | now() | false |  |  |  |
| claimed_player_ids | integer[] |  | true |  |  | The characters that came with the current claim (#2346), so Remove claim knows which to hand back. Null on an unclaimed Member, on one made for its holder, and on one claimed before this column existed. |
| claim_removed_member_id | integer |  | true |  | [public.team_members](public.team_members.md) | The membership whose claim on this Member an officer last removed (#2346). The app tells that person while they hold no Member on the team. At most one row per membership. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| names_label_check | CHECK | CHECK ((btrim(label) <> ''::text)) |
| names_role_check | CHECK | CHECK ((role = ANY (ARRAY['Tank'::text, 'Heal'::text, 'Melee'::text, 'Ranged'::text]))) |
| names_claim_removed_member_id_fkey | FOREIGN KEY | FOREIGN KEY (claim_removed_member_id) REFERENCES team_members(id) ON DELETE SET NULL |
| names_team_member_id_fkey | FOREIGN KEY | FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE |
| names_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| names_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| names_team_member_id_key | UNIQUE | UNIQUE (team_member_id) |
| names_id_team_id_key | UNIQUE | UNIQUE (id, team_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| names_pkey | CREATE UNIQUE INDEX names_pkey ON public.names USING btree (id) |
| names_team_member_id_key | CREATE UNIQUE INDEX names_team_member_id_key ON public.names USING btree (team_member_id) |
| names_team_id_label_key | CREATE UNIQUE INDEX names_team_id_label_key ON public.names USING btree (team_id, lower(btrim(label))) |
| names_id_team_id_key | CREATE UNIQUE INDEX names_id_team_id_key ON public.names USING btree (id, team_id) |
| names_claim_removed_member_id_idx | CREATE INDEX names_claim_removed_member_id_idx ON public.names USING btree (claim_removed_member_id) WHERE (claim_removed_member_id IS NOT NULL) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| names_check_team_member_same_team | CREATE TRIGGER names_check_team_member_same_team BEFORE INSERT OR UPDATE ON public.names FOR EACH ROW EXECUTE FUNCTION names_team_member_same_team() |
| trg_names_viserio | CREATE TRIGGER trg_names_viserio AFTER INSERT OR DELETE OR UPDATE OF label, team_member_id ON public.names FOR EACH ROW EXECUTE FUNCTION queue_viserio_roster_change() |
| names_hand_over_characters | CREATE TRIGGER names_hand_over_characters AFTER UPDATE OF team_member_id ON public.names FOR EACH ROW WHEN (((old.team_member_id IS NULL) AND (new.team_member_id IS NOT NULL))) EXECUTE FUNCTION names_hand_over_characters() |
| names_keep_carrying_member | CREATE TRIGGER names_keep_carrying_member BEFORE DELETE ON public.names FOR EACH ROW EXECUTE FUNCTION names_keep_carrying_member() |
| names_hand_back_characters | CREATE TRIGGER names_hand_back_characters AFTER UPDATE OF team_member_id ON public.names FOR EACH ROW WHEN (((old.team_member_id IS NOT NULL) AND (new.team_member_id IS NULL))) EXECUTE FUNCTION names_hand_back_characters() |

## Relations

```mermaid
erDiagram

"public.players" }o--|| "public.names" : "FOREIGN KEY (name_id, team_id) REFERENCES names(id, team_id) ON DELETE SET NULL (name_id)"
"public.names" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.names" |o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.names" }o--o| "public.team_members" : "FOREIGN KEY (claim_removed_member_id) REFERENCES team_members(id) ON DELETE SET NULL"

"public.names" {
  integer id
  integer team_id FK
  text label
  integer team_member_id FK
  text role
  timestamp_with_time_zone created_at
  integer__ claimed_player_ids
  integer claim_removed_member_id FK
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
"public.team_members" {
  integer id
  integer team_id FK
  text discord_id
  uuid auth_user_id FK
  text role
  text name_realm
  timestamp_with_time_zone updated_at
  integer person_id FK
  timestamp_with_time_zone archived_at
  text rank
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
