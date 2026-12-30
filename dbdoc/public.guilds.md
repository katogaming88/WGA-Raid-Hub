# public.guilds

## Description

One row per guild. url_key is the /g/<key> segment of an address: readable for WGA, a random code for any other guild (#1100, #1114).

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer |  | false | [public.teams](public.teams.md) [public.retired_url_keys](public.retired_url_keys.md) [public.guild_grants](public.guild_grants.md) [public.guild_rank_permissions](public.guild_rank_permissions.md) [public.guild_ranks](public.guild_ranks.md) [public.guild_recruiters](public.guild_recruiters.md) [public.discord_find_ticket](public.discord_find_ticket.md) [public.welcome_back](public.welcome_back.md) [public.guild_discord_posts](public.guild_discord_posts.md) |  |  |
| name | text |  | false |  |  | The guild's display name. A label only: guilds are identified by url_key and id, so two guilds may share a name (#1226). |
| url_key | text | new_url_code() | false |  |  |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| region | text |  | true |  |  | Battle.net region, lower case (us, eu, kr, tw). With realm, builds the guild's Raider.IO and Armory links (#1102). |
| realm | text |  | true |  |  | Home realm as the game spells it (Tichondrius). Null when not set; the links are then left out (#1102). |
| officer_bios | jsonb | '[]'::jsonb | false |  |  | The guild officers' bio cards, in display order (#1647, from site_settings). A card with a personId is that person's own: edit_own_bio lets them change it. Written only by set_guild_officer_bios(). |
| boe_payout_floor | bigint | 20000 | false |  |  | BoE finder payout floor in gold (#745, per guild since #1647). Written only by set_boe_payout_settings(); each sale snapshots it. |
| boe_payout_pivot | bigint | 100000 | false |  |  | BoE sale price at which the payout starts rising above the floor, in gold (#745, per guild since #1647). Written only by set_boe_payout_settings(); each sale snapshots it. |
| boe_sales | boolean | true | false |  |  | Whether the guild uses the BoE sales page (#2021). Off hides it in the new app; saved by set_guild_boe_sales(). |
| boe_member_rate_pct | integer | 60 | false |  |  | What a guild member pays for a BoE bought from the guild, as a whole percent of its auction house price, rounded down to the nearest 1,000g (#1593). Written only by set_boe_payout_settings(); boe_record_sale applies it and copies it onto each guild member sale. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| guilds_boe_member_rate_pct_range | CHECK | CHECK (((boe_member_rate_pct >= 1) AND (boe_member_rate_pct <= 100))) |
| guilds_boe_payout_floor_nonneg | CHECK | CHECK ((boe_payout_floor >= 0)) |
| guilds_boe_payout_pivot_positive | CHECK | CHECK ((boe_payout_pivot > 0)) |
| guilds_realm_not_blank | CHECK | CHECK ((length(btrim(realm)) > 0)) |
| guilds_region_format | CHECK | CHECK ((region = ANY (ARRAY['us'::text, 'eu'::text, 'kr'::text, 'tw'::text]))) |
| guilds_url_key_format | CHECK | CHECK (((url_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND ((length(url_key) >= 2) AND (length(url_key) <= 32)))) |
| guilds_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| guilds_url_key_key | UNIQUE | UNIQUE (url_key) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| guilds_pkey | CREATE UNIQUE INDEX guilds_pkey ON public.guilds USING btree (id) |
| guilds_url_key_key | CREATE UNIQUE INDEX guilds_url_key_key ON public.guilds USING btree (url_key) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| guilds_retire_url_key | CREATE TRIGGER guilds_retire_url_key AFTER UPDATE OF url_key ON public.guilds FOR EACH ROW WHEN ((old.url_key IS DISTINCT FROM new.url_key)) EXECUTE FUNCTION retire_guild_url_key() |
| guilds_seed_rank_permissions | CREATE TRIGGER guilds_seed_rank_permissions AFTER INSERT ON public.guilds FOR EACH ROW EXECUTE FUNCTION seed_rank_permissions() |

## Relations

```mermaid
erDiagram

"public.teams" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.retired_url_keys" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_grants" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.guild_rank_permissions" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_ranks" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.guild_recruiters" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.discord_find_ticket" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.welcome_back" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_discord_posts" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"

"public.guilds" {
  integer id
  text name
  text url_key
  timestamp_with_time_zone created_at
  text region
  text realm
  jsonb officer_bios
  bigint boe_payout_floor
  bigint boe_payout_pivot
  boolean boe_sales
  integer boe_member_rate_pct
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
"public.retired_url_keys" {
  bigint id
  integer guild_id FK
  integer team_id FK
  text url_key
  timestamp_with_time_zone retired_at
}
"public.guild_grants" {
  integer id
  integer person_id FK
  integer guild_id FK
  text grant_type
  timestamp_with_time_zone created_at
  text staff_rank
}
"public.guild_rank_permissions" {
  integer guild_id FK
  text rank
  text permission FK
  text scope FK
}
"public.guild_ranks" {
  integer guild_id FK
  integer person_id FK
  text rank
  timestamp_with_time_zone created_at
}
"public.guild_recruiters" {
  integer guild_id FK
  integer person_id FK
  text code
  boolean active
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.discord_find_ticket" {
  text server_id
  text channel_id
  text message_id
  integer guild_id FK
  integer updated_by FK
  timestamp_with_time_zone updated_at
}
"public.welcome_back" {
  integer guild_id FK
  integer person_id FK
  boolean welcome_back
  text why_not
  integer marked_by FK
  timestamp_with_time_zone marked_at
  text watch_note
  integer welcomed_by FK
  timestamp_with_time_zone welcomed_at
  boolean officer_record
}
"public.guild_discord_posts" {
  integer guild_id FK
  text kind
  text server_id
  text channel_id
  timestamp_with_time_zone updated_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
