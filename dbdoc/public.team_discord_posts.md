# public.team_discord_posts

## Description

One row per kind of post the bot makes for a team (#1712, #921): its channel, an optional ping role and when it last posted. No channel (or no row) means that kind is off. Changed only through set_team_discord_post(); the posting function reads it with the service key.

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| team_id | integer |  | false |  | [public.team_discord_config](public.team_discord_config.md) |  |
| kind | text |  | false |  |  |  |
| channel_id | text |  | true |  |  |  |
| ping_role_id | text |  | true |  |  |  |
| last_posted_at | timestamp with time zone |  | true |  |  |  |
| updated_at | timestamp with time zone | now() | false |  |  |  |
| post_weekday | smallint |  | true |  |  | For the weekly lineup only (#1709): the day it posts, 0 is Sunday, in post_timezone. |
| post_time | time without time zone |  | true |  |  | For the weekly lineup (#1709) and the sims reminder (#1891): the time they post, in post_timezone. |
| post_timezone | text |  | true |  |  | For the weekly lineup (#1709) and the sims reminder (#1891): the time zone their days and time are in. |
| rsvp_when | text |  | true |  |  | For RSVP changes only (#1710): daily or before_raid for a batched post, empty for one post per change. |
| rsvp_time | time without time zone |  | true |  |  | For rsvp_when = daily: the time of day the post goes out, in rsvp_timezone. |
| rsvp_timezone | text |  | true |  |  | For rsvp_when = daily: the time zone rsvp_time is in. |
| rsvp_hours | integer |  | true |  |  | For rsvp_when = before_raid: how many hours before each raid night the post goes out. |
| post_weekdays | smallint[] |  | true |  |  | For the sims reminder only (#1891): the days it posts on, 0 is Sunday, in post_timezone. |
| post_done_on | date |  | true |  |  | For the sims reminder only (#1891): the last posting day dealt with, in post_timezone, whether it posted or nobody needed a sim. The bot takes a day by moving this on before it posts, so a day posts once at most. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| team_discord_posts_check | CHECK | CHECK (((channel_id IS NOT NULL) OR (ping_role_id IS NULL))) |
| team_discord_posts_check1 | CHECK | CHECK (((post_done_on IS NULL) OR (kind = 'sims_reminder'::text))) |
| team_discord_posts_kind_check | CHECK | CHECK ((kind = ANY (ARRAY['officer_requests'::text, 'mplus_requests'::text, 'rsvp_changes'::text, 'weekly_lineup'::text, 'sims_reminder'::text, 'mplus_groups'::text]))) |
| team_discord_posts_post_weekday_check | CHECK | CHECK (((post_weekday >= 0) AND (post_weekday <= 6))) |
| team_discord_posts_post_weekdays_check | CHECK | CHECK ((((cardinality(post_weekdays) >= 1) AND (cardinality(post_weekdays) <= 7)) AND (post_weekdays <@ ARRAY[(0)::smallint, (1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint]) AND (array_position(post_weekdays, NULL::smallint) IS NULL))) |
| team_discord_posts_rsvp_hours_check | CHECK | CHECK (((rsvp_hours >= 1) AND (rsvp_hours <= 168))) |
| team_discord_posts_rsvp_timing_check | CHECK | CHECK (<br />CASE<br />    WHEN ((kind <> 'rsvp_changes'::text) OR (rsvp_when IS NULL)) THEN (num_nonnulls(rsvp_when, rsvp_time, rsvp_timezone, rsvp_hours) = 0)<br />    WHEN (rsvp_when = 'daily'::text) THEN ((rsvp_time IS NOT NULL) AND (rsvp_timezone IS NOT NULL) AND (rsvp_hours IS NULL))<br />    ELSE ((rsvp_hours IS NOT NULL) AND (rsvp_time IS NULL) AND (rsvp_timezone IS NULL))<br />END) |
| team_discord_posts_rsvp_when_check | CHECK | CHECK ((rsvp_when = ANY (ARRAY['daily'::text, 'before_raid'::text]))) |
| team_discord_posts_schedule_check | CHECK | CHECK (<br />CASE<br />    WHEN ((kind = 'weekly_lineup'::text) AND (channel_id IS NOT NULL)) THEN ((num_nonnulls(post_weekday, post_time, post_timezone) = 3) AND (post_weekdays IS NULL))<br />    WHEN ((kind = 'sims_reminder'::text) AND (channel_id IS NOT NULL)) THEN ((num_nonnulls(post_weekdays, post_time, post_timezone) = 3) AND (post_weekday IS NULL))<br />    ELSE (num_nonnulls(post_weekday, post_weekdays, post_time, post_timezone) = 0)<br />END) |
| team_discord_posts_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE |
| team_discord_posts_pkey | PRIMARY KEY | PRIMARY KEY (team_id, kind) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| team_discord_posts_pkey | CREATE UNIQUE INDEX team_discord_posts_pkey ON public.team_discord_posts USING btree (team_id, kind) |

## Relations

```mermaid
erDiagram

"public.team_discord_posts" }o--|| "public.team_discord_config" : "FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE"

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
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
