# public.team_discord_config

## Description

A team's Discord server, quiet hours and the old bot's channel and ping role ids (#991, #1712). Read and changed by the team's officers through team_discord_settings() and the set_team_discord_* functions; the old bot reads it with the service key. Each kind of post is in team_discord_posts, each signup sheet in team_discord_signup_sheets.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| team_id | integer |  | false | [public.team_discord_posts](public.team_discord_posts.md) [public.team_discord_signup_sheets](public.team_discord_signup_sheets.md) | [public.teams](public.teams.md) |  |
| guild_id | text |  | false |  |  |  |
| officer_channel_id | text |  | true |  |  |  |
| attendance_channel_id | text |  | true |  |  |  |
| signup_channel_id | text |  | true |  |  |  |
| mplus_ping_role_id | text |  | true |  |  |  |
| roster_ping_role_id | text |  | true |  |  |  |
| rsvp_ping_role_id | text |  | true |  |  |  |
| apps_script_url | text |  | true |  |  |  |
| roster_script_url | text |  | true |  |  |  |
| created_at | timestamp with time zone | now() | false |  |  |  |
| updated_at | timestamp with time zone | now() | false |  |  |  |
| old_bot | boolean | false | false |  |  | The old bot on the VM serves this team (#1712): it reads only rows with this on. On for the teams it served when #1712 shipped; off for any team that picks its server later. Goes with the old bot at #960. |
| quiet_hours_start | time without time zone |  | true |  |  | When quiet hours start, in quiet_hours_timezone (#1712). Posts made in quiet hours are held until they end. Empty with the end and the time zone for off. |
| quiet_hours_end | time without time zone |  | true |  |  | When quiet hours end, in quiet_hours_timezone (#1712). Earlier than the start when they run past midnight. |
| quiet_hours_timezone | text |  | true |  |  | The time zone quiet hours are in, an IANA name such as America/New_York (#1712). |
| after_raid | text | 'finish'::text | false |  |  | What the bot does with a raid night's signup sheet and the weekly lineup post once the raid has passed (#1825): finish (edit it to say so, without its dropdown and buttons) or delete. Set by set_team_discord_after_raid(). |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| team_discord_config_after_raid_check | CHECK | CHECK ((after_raid = ANY (ARRAY['finish'::text, 'delete'::text]))) |
| team_discord_config_quiet_hours | CHECK | CHECK ((((quiet_hours_start IS NULL) AND (quiet_hours_end IS NULL) AND (quiet_hours_timezone IS NULL)) OR ((quiet_hours_start IS NOT NULL) AND (quiet_hours_end IS NOT NULL) AND (quiet_hours_timezone IS NOT NULL) AND (quiet_hours_start <> quiet_hours_end)))) |
| team_discord_config_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| team_discord_config_pkey | PRIMARY KEY | PRIMARY KEY (team_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| team_discord_config_pkey | CREATE UNIQUE INDEX team_discord_config_pkey ON public.team_discord_config USING btree (team_id) |

## Relations

```mermaid
erDiagram

"public.team_discord_config" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_discord_posts" }o--|| "public.team_discord_config" : "FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE"
"public.team_discord_signup_sheets" }o--|| "public.team_discord_config" : "FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE"

"public.team_discord_config" {
  integer team_id FK
  text guild_id
  text officer_channel_id
  text attendance_channel_id
  text signup_channel_id
  text mplus_ping_role_id
  text roster_ping_role_id
  text rsvp_ping_role_id
  text apps_script_url
  text roster_script_url
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
  boolean old_bot
  time_without_time_zone quiet_hours_start
  time_without_time_zone quiet_hours_end
  text quiet_hours_timezone
  text after_raid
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
"public.team_discord_posts" {
  integer team_id FK
  text kind
  text channel_id
  text ping_role_id
  timestamp_with_time_zone last_posted_at
  timestamp_with_time_zone updated_at
  smallint post_weekday
  time_without_time_zone post_time
  text post_timezone
  text rsvp_when
  time_without_time_zone rsvp_time
  text rsvp_timezone
  integer rsvp_hours
  smallint__ post_weekdays
  date post_done_on
}
"public.team_discord_signup_sheets" {
  integer id
  integer team_id FK
  text channel_id
  integer__ raid_days
  integer keep_raids_posted
  integer hours_before
  text ping_role_id
  timestamp_with_time_zone last_posted_at
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
