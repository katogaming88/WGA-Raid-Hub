# public.team_viserio_keys

## Description

A team's Viserio API key and group (#1514). The key is the Viserio group's secret: it is kept encrypted in Vault (key_secret_id), with its last four characters in key_hint. Only the service role (the viserio Edge Function) reads or writes this table, through save_team_viserio_key() and viserio_connection(). The site reads team_viserio_settings().

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| team_id | integer |  | false | [public.viserio_member_links](public.viserio_member_links.md) [public.viserio_roster_queue](public.viserio_roster_queue.md) [public.viserio_lineup_setups](public.viserio_lineup_setups.md) | [public.teams](public.teams.md) |  |
| key_secret_id | uuid |  | false |  |  |  |
| key_hint | text |  | false |  |  |  |
| group_id | text |  | false |  |  |  |
| group_name | text |  | false |  |  |  |
| added_by | integer |  | true |  | [public.people](public.people.md) |  |
| added_at | timestamp with time zone | now() | false |  |  |  |
| last_sent_at | timestamp with time zone |  | true |  |  |  |
| last_error | text |  | true |  |  |  |
| last_error_at | timestamp with time zone |  | true |  |  |  |
| blocked_until | timestamp with time zone |  | true |  |  | Viserio asked us to wait (429 with Retry-After): no call to its group before this time (#1514). |
| sending_until | timestamp with time zone |  | true |  |  | A send holds the team until this time, so two sends never overlap; a send that dies frees it after 5 minutes (#1514). send_claim is that send's id: only it frees the hold. |
| send_claim | uuid |  | true |  |  |  |
| lineup_setups | text | 'night'::text | false |  |  | Where Send to Viserio puts a raid night's lineup in the newest Viserio week plan (#1514): 'night' is one setup per raid night, 'difficulty' one per difficulty. A key replaced for the same team keeps it. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| team_viserio_keys_group_id_check | CHECK | CHECK ((group_id ~ '^[0-9a-f]{24}$'::text)) |
| team_viserio_keys_key_hint_check | CHECK | CHECK ((char_length(key_hint) = 4)) |
| team_viserio_keys_lineup_setups_check | CHECK | CHECK ((lineup_setups = ANY (ARRAY['night'::text, 'difficulty'::text]))) |
| team_viserio_keys_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| team_viserio_keys_added_by_fkey | FOREIGN KEY | FOREIGN KEY (added_by) REFERENCES people(id) ON DELETE SET NULL |
| team_viserio_keys_pkey | PRIMARY KEY | PRIMARY KEY (team_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| team_viserio_keys_pkey | CREATE UNIQUE INDEX team_viserio_keys_pkey ON public.team_viserio_keys USING btree (team_id) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_team_viserio_keys_delete_secret | CREATE TRIGGER trg_team_viserio_keys_delete_secret AFTER DELETE ON public.team_viserio_keys FOR EACH ROW EXECUTE FUNCTION delete_team_viserio_secret() |

## Relations

```mermaid
erDiagram

"public.team_viserio_keys" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.viserio_member_links" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.viserio_roster_queue" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.viserio_lineup_setups" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.team_viserio_keys" }o--o| "public.people" : "FOREIGN KEY (added_by) REFERENCES people(id) ON DELETE SET NULL"

"public.team_viserio_keys" {
  integer team_id FK
  uuid key_secret_id
  text key_hint
  text group_id
  text group_name
  integer added_by FK
  timestamp_with_time_zone added_at
  timestamp_with_time_zone last_sent_at
  text last_error
  timestamp_with_time_zone last_error_at
  timestamp_with_time_zone blocked_until
  timestamp_with_time_zone sending_until
  uuid send_claim
  text lineup_setups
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
  boolean attendance_and_loot
}
"public.viserio_member_links" {
  integer team_id FK
  integer team_member_id FK
  text viserio_member_id
  text viserio_name
  text matched_by
  timestamp_with_time_zone fetched_at
}
"public.viserio_roster_queue" {
  integer team_id FK
  integer team_member_id
  text viserio_member_id
  timestamp_with_time_zone fetched_at
  text__ removed_characters
  timestamp_with_time_zone queued_at
}
"public.viserio_lineup_setups" {
  integer team_id FK
  text setup_id
  timestamp_with_time_zone fetched_at
}
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
