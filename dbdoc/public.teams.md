# public.teams

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('teams_id_seq'::regclass) | false | [public.attendance](public.attendance.md) [public.audit_log](public.audit_log.md) [public.bis_requests](public.bis_requests.md) [public.rclc_loot](public.rclc_loot.md) [public.mplus_exclusion_requests](public.mplus_exclusion_requests.md) [public.player_wcl_season_perf](public.player_wcl_season_perf.md) [public.players](public.players.md) [public.priority_order](public.priority_order.md) [public.scoring](public.scoring.md) [public.season_signups](public.season_signups.md) [public.self_received_requests](public.self_received_requests.md) [public.team_members](public.team_members.md) [public.team_settings](public.team_settings.md) [public.streamers](public.streamers.md) [public.notifications](public.notifications.md) [public.team_raid_progress](public.team_raid_progress.md) [public.item_preferences](public.item_preferences.md) [public.boe_items](public.boe_items.md) [public.boe_listings](public.boe_listings.md) [public.priority_conflict_dismissals](public.priority_conflict_dismissals.md) [public.player_equipped_gear](public.player_equipped_gear.md) [public.priority_order_confirmed_empty](public.priority_order_confirmed_empty.md) [public.priority_stale_dismissals](public.priority_stale_dismissals.md) [public.raid_schedule](public.raid_schedule.md) [public.raid_schedule_exceptions](public.raid_schedule_exceptions.md) [public.raid_rsvps](public.raid_rsvps.md) [public.raid_rsvp_reminders_sent](public.raid_rsvp_reminders_sent.md) [public.raid_signup_sheets](public.raid_signup_sheets.md) [public.player_officer_notes](public.player_officer_notes.md) [public.team_discord_config](public.team_discord_config.md) [public.account_preferences](public.account_preferences.md) [public.retired_url_keys](public.retired_url_keys.md) [public.main_swap_requests](public.main_swap_requests.md) [public.boss_groups](public.boss_groups.md) [public.raid_night_bosses](public.raid_night_bosses.md) [public.team_lineup_settings](public.team_lineup_settings.md) [public.team_seasons](public.team_seasons.md) [public.team_invite_links](public.team_invite_links.md) [public.team_raid_kills](public.team_raid_kills.md) [public.team_schedule_settings](public.team_schedule_settings.md) [public.removal_reasons](public.removal_reasons.md) [public.names](public.names.md) [public.team_raid_reports](public.team_raid_reports.md) [public.team_rank_permissions](public.team_rank_permissions.md) [public.discord_post_queue](public.discord_post_queue.md) [public.team_lineup_posts](public.team_lineup_posts.md) [public.team_recruiting](public.team_recruiting.md) [public.attendance_log_names](public.attendance_log_names.md) [public.team_attendance_posts](public.team_attendance_posts.md) [public.raid_night_titles](public.raid_night_titles.md) [public.team_boss_order](public.team_boss_order.md) [public.team_boss_role_targets](public.team_boss_role_targets.md) [public.team_raider_order](public.team_raider_order.md) [public.character_sims](public.character_sims.md) [public.team_attendance_shares](public.team_attendance_shares.md) [public.mplus_groups](public.mplus_groups.md) [public.team_leave](public.team_leave.md) [public.team_viserio_keys](public.team_viserio_keys.md) [public.team_rare_items](public.team_rare_items.md) |  |  |
| name | text |  | false |  |  | The team's display name. Unique within its guild, ignoring case, so a guild cannot have two teams with the same name; other guilds may reuse it (#1226). |
| slug | text | new_url_code() | false |  |  | The team's URL key: the /t/\<key\> segment of an address, unique within its guild (#1114). The current site's ?team= parameter reads it too. |
| archived_at | timestamp with time zone |  | true |  |  |  |
| wcl_guild_id | integer |  | true |  |  |  |
| guild_id | integer |  | false |  | [public.guilds](public.guilds.md) |  |
| unlisted | boolean | false | false |  |  | Kept off the team switcher, the cold-landing picker and the guild's pages for anyone not on the team, and out of also_on_teams(); still opened by its address. Set by a guild officer of the team's guild through set_team_unlisted() (#1643). |
| team_plan | boolean | false | false |  |  | Whether the team is on the monthly team plan (#1259, #1935). Set only by a site admin through admin_set_team_plan() until billing exists. |
| game | text | 'retail'::text | false |  |  | Which game the team plays: retail or forever (WoW: Forever, #2001). Only characters of the same game join it. |
| ruleset | text |  | true |  |  | WoW: Forever only: the server ruleset its characters must be on (Normal, PvP, ...), since players group only within one. Null means any (#2001). |
| ingame_guild_name | text |  | true |  |  | The in-game guild the team raids as, when it is not the guild's own, such as We Go Forever (#2001). |
| open_roster | boolean | false | false |  |  | Anyone with a current membership in the team's guild, or a guild rank in it, adds themselves with team_open_roster_join(), no officer needed. The guild's Admins run the team as officers (#2001). |
| sort_order | integer |  | true |  |  | The team's place in its guild's lists (#2372), saved by set_guild_team_order(). Null goes last, by id. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| teams_game_check | CHECK | CHECK ((game = ANY (ARRAY['retail'::text, 'forever'::text]))) |
| teams_ruleset_check | CHECK | CHECK (((ruleset IS NULL) OR (game = 'forever'::text))) |
| teams_slug_format | CHECK | CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND ((length(slug) >= 2) AND (length(slug) <= 32)))) |
| teams_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| teams_guild_id_fkey | FOREIGN KEY | FOREIGN KEY (guild_id) REFERENCES guilds(id) |
| teams_guild_id_slug_key | UNIQUE | UNIQUE (guild_id, slug) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| teams_pkey | CREATE UNIQUE INDEX teams_pkey ON public.teams USING btree (id) |
| teams_guild_id_slug_key | CREATE UNIQUE INDEX teams_guild_id_slug_key ON public.teams USING btree (guild_id, slug) |
| teams_guild_id_lower_name_key | CREATE UNIQUE INDEX teams_guild_id_lower_name_key ON public.teams USING btree (guild_id, lower(name)) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| teams_retire_url_key | CREATE TRIGGER teams_retire_url_key AFTER UPDATE OF slug, guild_id ON public.teams FOR EACH ROW WHEN (((old.slug IS DISTINCT FROM new.slug) OR (old.guild_id IS DISTINCT FROM new.guild_id))) EXECUTE FUNCTION retire_team_url_key() |
| teams_seed_rank_permissions | CREATE TRIGGER teams_seed_rank_permissions AFTER INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION seed_rank_permissions() |
| teams_seed_team_recruiting | CREATE TRIGGER teams_seed_team_recruiting AFTER INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION seed_team_recruiting() |
| teams_seed_attendance_shares | CREATE TRIGGER teams_seed_attendance_shares AFTER INSERT ON public.teams FOR EACH ROW EXECUTE FUNCTION seed_team_attendance_shares() |

## Relations

```mermaid
erDiagram

"public.attendance" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.audit_log" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.bis_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.rclc_loot" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.mplus_exclusion_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_wcl_season_perf" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.players" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.scoring" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.season_signups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.self_received_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_members" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.streamers" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.notifications" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_progress" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.item_preferences" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boe_items" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boe_listings" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_conflict_dismissals" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_equipped_gear" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_order_confirmed_empty" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_stale_dismissals" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_schedule" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_schedule_exceptions" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_rsvps" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_rsvp_reminders_sent" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_signup_sheets" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_officer_notes" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_discord_config" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.account_preferences" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.retired_url_keys" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_night_bosses" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_lineup_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_seasons" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_invite_links" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_kills" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_schedule_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.removal_reasons" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.names" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_reports" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_rank_permissions" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.discord_post_queue" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_lineup_posts" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_recruiting" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.attendance_log_names" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_attendance_posts" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_night_titles" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_boss_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_boss_role_targets" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raider_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.character_sims" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_attendance_shares" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.mplus_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_leave" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_viserio_keys" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_rare_items" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.teams" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"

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
"public.attendance" {
  integer id
  integer team_id FK
  integer player_id FK
  date raid_date
  text status
  boolean report_excluded
  text report_id
  text source
  text report_title
  boolean excluded_for_alt
}
"public.audit_log" {
  integer id
  integer team_id FK
  uuid actor_id FK
  text action
  text target_type
  integer target_id
  jsonb detail
  timestamp_with_time_zone created_at
  boolean automatic
}
"public.bis_requests" {
  integer id
  integer team_id FK
  integer player_id FK
  timestamp_with_time_zone submitted_at
  text status
  text bis_link
  text player_note
  text officer_notes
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
"public.mplus_exclusion_requests" {
  integer id
  integer team_id FK
  integer player_id FK
  text reason
  timestamp_with_time_zone submitted_at
  text status
  text raiderio_url
  text officer_notes
  timestamp_with_time_zone updated_at
}
"public.player_wcl_season_perf" {
  integer id
  integer player_id FK
  integer team_id FK
  text season FK
  numeric best_perf_avg
  numeric median_perf_avg
  timestamp_with_time_zone fetched_at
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
"public.scoring" {
  integer id
  integer player_id FK
  numeric recent_score
  numeric trend_score
  numeric best_score
  numeric performance_score
  numeric attendance_score
  numeric attendance_pct
  text season FK
  timestamp_with_time_zone updated_at
  integer team_id FK
}
"public.season_signups" {
  integer id
  integer team_id FK
  text signup_name_realm
  integer class_spec_id FK
  text off_specs
  boolean main_swap
  text player_note
  timestamp_with_time_zone submitted_at
  text status
  integer swap_class_spec_id FK
  text season FK
  timestamp_with_time_zone reviewed_at
  integer reviewed_by FK
  text signup_officer_note
  integer approved_player_id FK
  timestamp_with_time_zone updated_at
  text swap_from_name_realm
  uuid auth_user_id FK
  integer person_id FK
  integer character_id FK
  boolean is_trial
  boolean is_backup_tank
  boolean is_backup_healer
  boolean officer_notice_pending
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
"public.team_settings" {
  integer team_id FK
  jsonb config
  timestamp_with_time_zone updated_at
  jsonb attendance_sync_last_run
}
"public.streamers" {
  integer id
  integer team_id FK
  integer player_id FK
  text twitch_channel
  text schedule_note
  boolean guild_wide_opt_out
  boolean is_live
  timestamp_with_time_zone last_checked_at
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone created_at
}
"public.notifications" {
  integer id
  integer team_id FK
  integer player_id FK
  text message
  boolean read
  timestamp_with_time_zone created_at
}
"public.team_raid_progress" {
  integer id
  integer team_id FK
  integer encounter_id FK
  date mythic_date
  date heroic_date
  integer mythic_pulls
  numeric_5_2_ mythic_best_pct
  text mythic_report_code
  integer mythic_fight_id
  timestamp_with_time_zone updated_at
  integer heroic_pulls
  numeric_5_2_ heroic_best_pct
  text heroic_report_code
  integer heroic_fight_id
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
"public.boe_listings" {
  integer id
  integer team_id FK
  integer boe_item_id FK
  timestamp_with_time_zone listed_at
  bigint price
  text note
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone created_at
}
"public.priority_conflict_dismissals" {
  integer id
  integer team_id FK
  integer player_id FK
  text season FK
  text boss
  text track
  uuid dismissed_by FK
  timestamp_with_time_zone dismissed_at
}
"public.player_equipped_gear" {
  integer id
  integer player_id FK
  text equipment_slot
  integer wow_item_id
  integer item_level
  text track
  timestamp_with_time_zone synced_at
  integer__ bonus_list
  integer team_id FK
  integer enchantment_id
  integer__ gem_wow_item_ids
  boolean embellished
  boolean crafted
  smallint upgrade_rank
  smallint upgrade_max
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
"public.raid_schedule" {
  integer id
  integer team_id FK
  integer weekday
  time_without_time_zone start_time
  text timezone
  integer duration_minutes
  boolean active
  boolean is_optional
  timestamp_with_time_zone created_at
  text difficulty
  text title
  integer forever_raid_id FK
  integer raid_size
}
"public.raid_schedule_exceptions" {
  integer id
  integer team_id FK
  date raid_date
  text exception_type
  time_without_time_zone start_time
  integer duration_minutes
  boolean is_optional
  text note
  integer created_by FK
  timestamp_with_time_zone created_at
  text difficulty
  integer forever_raid_id FK
  integer raid_size
}
"public.raid_rsvps" {
  integer id
  integer team_id FK
  integer player_id FK
  date raid_date
  text status
  text note
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.raid_rsvp_reminders_sent" {
  integer id
  integer team_id FK
  integer player_id FK
  date raid_date
  text checkpoint
  timestamp_with_time_zone sent_at
}
"public.raid_signup_sheets" {
  integer id
  integer team_id FK
  date raid_date
  text channel_id
  text message_id
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone finished_at
}
"public.player_officer_notes" {
  integer player_id FK
  integer team_id FK
  text officer_notes
  text archived_reason
  text archived_reason_detail
  timestamp_with_time_zone updated_at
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
"public.account_preferences" {
  bigint id
  uuid auth_user_id FK
  integer team_id FK
  text key
  jsonb value
  timestamp_with_time_zone set_at
}
"public.retired_url_keys" {
  bigint id
  integer guild_id FK
  integer team_id FK
  text url_key
  timestamp_with_time_zone retired_at
}
"public.main_swap_requests" {
  integer id
  integer team_id FK
  integer person_id FK
  integer from_player_id FK
  integer character_id FK
  text name_realm
  integer class_spec_id FK
  text note
  text status
  timestamp_with_time_zone requested_at
  timestamp_with_time_zone reviewed_at
  integer reviewed_by FK
  text officer_note
  integer approved_player_id FK
}
"public.boss_groups" {
  integer id
  integer team_id FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  integer character_id FK
  integer class_spec_id FK
  text plan
}
"public.raid_night_bosses" {
  integer id
  integer team_id FK
  date raid_date
  integer encounter_id FK
  integer position
  boolean skipped
  timestamp_with_time_zone confirmed_at
  integer confirmed_by FK
  timestamp_with_time_zone created_at
  integer skipped_for_kill_id FK
  text plan
  timestamp_with_time_zone order_saved_at
}
"public.team_lineup_settings" {
  integer team_id FK
  integer tanks_wanted
  integer healers_wanted
  timestamp_with_time_zone updated_at
}
"public.team_seasons" {
  bigint id
  integer team_id FK
  text season_code FK
  boolean signups_open
  boolean wishlist_open
  timestamp_with_time_zone updated_at
}
"public.team_invite_links" {
  integer team_id FK
  text code
  timestamp_with_time_zone expires_at
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone created_at
}
"public.team_raid_kills" {
  integer id
  integer team_id FK
  integer encounter_id FK
  text difficulty
  text report_code FK
  integer fight_id
  date raid_date
  timestamp_with_time_zone report_started_at
  timestamp_with_time_zone created_at
}
"public.team_schedule_settings" {
  integer team_id FK
  text default_difficulty
  timestamp_with_time_zone updated_at
}
"public.removal_reasons" {
  bigint id
  integer team_id FK
  integer player_id FK
  integer team_member_id FK
  timestamp_with_time_zone removed_at
  text reason
  text detail
  integer removed_by FK
}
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
"public.team_raid_reports" {
  integer team_id FK
  text report_code
  text title
  timestamp_with_time_zone started_at
  date raid_date
  integer wcl_zone_id
  integer boss_pulls
  integer boss_kills
  text kind
  text kind_override
  integer kind_override_by FK
  timestamp_with_time_zone kind_override_at
  text effective_kind
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
  timestamp_with_time_zone missing_since
}
"public.team_rank_permissions" {
  integer team_id FK
  text rank
  text permission FK
  text scope FK
}
"public.discord_post_queue" {
  bigint id
  integer team_id FK
  text kind
  text action
  jsonb payload
  text status
  integer attempts
  timestamp_with_time_zone next_try_at
  timestamp_with_time_zone claimed_at
  timestamp_with_time_zone posted_at
  text last_error
  timestamp_with_time_zone created_at
}
"public.team_lineup_posts" {
  integer team_id FK
  date week_of
  text channel_id
  text message_id
  text content_key
  timestamp_with_time_zone posted_at
  timestamp_with_time_zone finished_at
  timestamp_with_time_zone covers_until
}
"public.team_recruiting" {
  integer team_id FK
  boolean taking_applications
  text join_method
  text ticket_link
  boolean listed_on_guild_page
  text about
  text schedule_note
  text extra_night
  text__ raid_languages
  text split_runs
  integer alts_expected
  text ptr_testing
  integer min_item_level
  integer attendance_percent
  integer trial_days
  boolean logs_required
  text other_requirements
  boolean exceptional_line_on
  text exceptional_line
  text discord_mode
  boolean officer_thread_with_ticket
  boolean add_to_server
  text ticket_category_id
  boolean visible_to_team_officers
  boolean visible_to_team_assistants
  boolean visible_to_guild_admins
  text__ visible_to_role_ids
  integer dm_reply_after_minutes
  integer remind_after_hours
  integer close_no_reply_after_hours
  integer ping_officers_after_hours
  integer ping_owner_after_hours
  integer trial_end_notice_hours
  integer delete_closed_after_hours
  timestamp_with_time_zone updated_at
}
"public.attendance_log_names" {
  integer team_id FK
  date raid_date
  text character_name
  text report_id
  timestamp_with_time_zone seen_at
}
"public.team_attendance_posts" {
  integer team_id FK
  date raid_date
  text channel_id
  text message_id
  text content_key
  timestamp_with_time_zone posted_at
}
"public.raid_night_titles" {
  integer team_id FK
  date raid_date
  text title
  timestamp_with_time_zone updated_at
}
"public.team_boss_order" {
  integer team_id FK
  integer encounter_id FK
  integer position
  timestamp_with_time_zone updated_at
}
"public.team_boss_role_targets" {
  integer team_id FK
  integer encounter_id FK
  integer tanks
  integer healers
  integer melee
  integer ranged
  timestamp_with_time_zone updated_at
}
"public.team_raider_order" {
  integer team_id FK
  integer player_id FK
  text role
  integer position
  timestamp_with_time_zone updated_at
}
"public.character_sims" {
  bigint id
  integer team_id FK
  integer player_id FK
  text difficulty
  text source
  text report_id
  timestamp_with_time_zone simmed_at
  text fight_style
  integer target_count
  integer added_by FK
  timestamp_with_time_zone added_at
  integer class_spec_id FK
  integer fight_length
  numeric_6_2_ gear_item_level
}
"public.team_attendance_shares" {
  integer team_id FK
  date effective_from
  text status
  numeric_4_3_ share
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
"public.team_leave" {
  integer id
  integer team_id FK
  integer team_member_id FK
  date starts_on
  date ends_on
  text reason
  integer set_by FK
  timestamp_with_time_zone updated_at
}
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
"public.team_rare_items" {
  integer team_id FK
  text season FK
  integer item_id FK
  boolean rare
  integer set_by FK
  timestamp_with_time_zone set_at
}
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
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
