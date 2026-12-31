# public.players

## Columns

| Name | Type | Default | Nullable | Extra Definition | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | ---------------- | -------- | ------- | ------- |
| id | integer | nextval('players_id_seq'::regclass) | false |  | [public.attendance](public.attendance.md) [public.bis_requests](public.bis_requests.md) [public.rclc_loot](public.rclc_loot.md) [public.mplus_exclusion_requests](public.mplus_exclusion_requests.md) [public.player_wcl_season_perf](public.player_wcl_season_perf.md) [public.priority_order](public.priority_order.md) [public.scoring](public.scoring.md) [public.season_signups](public.season_signups.md) [public.self_received_requests](public.self_received_requests.md) [public.streamers](public.streamers.md) [public.notifications](public.notifications.md) [public.item_preferences](public.item_preferences.md) [public.boe_items](public.boe_items.md) [public.priority_conflict_dismissals](public.priority_conflict_dismissals.md) [public.player_equipped_gear](public.player_equipped_gear.md) [public.priority_stale_dismissals](public.priority_stale_dismissals.md) [public.raid_rsvps](public.raid_rsvps.md) [public.raid_rsvp_reminders_sent](public.raid_rsvp_reminders_sent.md) [public.player_officer_notes](public.player_officer_notes.md) [public.main_swap_requests](public.main_swap_requests.md) [public.boss_groups](public.boss_groups.md) [public.raid_night_lineups](public.raid_night_lineups.md) [public.raid_night_participation](public.raid_night_participation.md) [public.removal_reasons](public.removal_reasons.md) [public.recruit_applications](public.recruit_applications.md) [public.team_raider_order](public.team_raider_order.md) [public.character_sims](public.character_sims.md) [public.mplus_groups](public.mplus_groups.md) [public.mplus_group_members](public.mplus_group_members.md) |  |  |
| team_id | integer |  | false |  |  | [public.teams](public.teams.md) [public.names](public.names.md) |  |
| name_realm | text |  | false |  |  |  |  |
| class_spec_id | integer |  | true |  |  | [public.classes_specs](public.classes_specs.md) |  |
| is_trial | boolean | false | false |  |  |  |  |
| is_bench | boolean | false | false |  |  |  |  |
| nickname | text |  | true |  |  |  |  |
| bis_link | text |  | true |  |  |  |  |
| join_date | date |  | true |  |  |  |  |
| m_plus_excluded | boolean | false | false |  |  |  |  |
| m_plus_note | text |  | true |  |  |  |  |
| team_member_id | integer |  | true |  |  | [public.team_members](public.team_members.md) |  |
| archived_at | timestamp with time zone |  | true |  |  |  | Set when the character leaves the roster: archive_player() (the Roster tab's Remove, with a reason), Archive Member (archive_team_member()), a main swap's old character (add_signup_to_roster(), review_main_swap_request()) or the season-start job. Cleared when an officer brings it back (restore_player(), add_signup_to_roster(), an approved main swap onto it in review_main_swap_request()), when an officer removes the claim it came with after its person swapped mains from it (names_hand_back_characters(), #2346), or its owner rejoins through the invite link (team_invite_link_join()). Also set on insert for a placeholder row: import_rclc_loot() and the import scripts add a character already removed for a loot name that matches nobody on the roster. A direct change from the site is refused (players_archived_at_through_functions, #1434). |
| updated_at | timestamp with time zone |  | true |  |  |  |  |
| bis_allowed | boolean | false | false |  |  |  |  |
| is_backup_tank | boolean | false | false |  |  |  |  |
| is_backup_healer | boolean | false | false |  |  |  |  |
| wishlist_allowed | boolean | false | false |  |  |  | An officer let this raider edit their wishlist for the live season while the team has no season open (#2206). Cleared when a season opens. |
| tier_pieces_equipped | integer |  | true |  |  |  |  |
| tier_pieces_synced_at | timestamp with time zone |  | true |  |  |  |  |
| bonus_roll_encounter_id | integer |  | true |  |  | [public.raid_encounters](public.raid_encounters.md) |  |
| bis_link_updated_at | timestamp with time zone |  | true |  |  |  |  |
| url_code | text | new_url_code() | false |  |  |  | The player's code in an address (/players/\<code\>, #1114). Random, unique site-wide, and fixed once issued so shared links keep working. |
| name_realm_key | text |  | true | GENERATED ALWAYS AS lower(replace(name_realm, ' '::text, ''::text)) STORED |  |  | name_realm in lower case with spaces removed, so "Fxd-Area 52" and "fxd-Area52" are one character (#941). Unique per team. |
| name_id | integer |  | true |  |  | [public.names](public.names.md) | The unclaimed Member (bare names row) carrying this character while nobody has claimed it (#1485). Set by players_unclaimed_get_member, which makes the Member when an active character has neither a membership nor a Member; cleared once team_member_id is set. Claiming or being assigned the Member hands its characters to that membership (names_hand_over_characters); claiming the character hands over the Member (players_claim_takes_member). |
| loot_only | boolean | false | false |  |  |  | True for a row import_rclc_loot() made so a loot name keeps a name, for a character never on this roster (#2196). The Archived tab leaves it out; loot history still shows it. Set only when the row is made; players_loot_only_ends clears it when the character joins the roster or is linked to a member, and it stays off if they are archived later. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| players_active_character_has_member | CHECK | CHECK (((archived_at IS NOT NULL) OR (team_member_id IS NOT NULL) OR (name_id IS NOT NULL))) |
| players_loot_only_is_archived | CHECK | CHECK (((NOT loot_only) OR (archived_at IS NOT NULL))) |
| players_member_or_name | CHECK | CHECK (((team_member_id IS NULL) OR (name_id IS NULL))) |
| players_tier_pieces_equipped_range | CHECK | CHECK (((tier_pieces_equipped IS NULL) OR ((tier_pieces_equipped >= 0) AND (tier_pieces_equipped <= 5)))) |
| players_url_code_format | CHECK | CHECK ((url_code ~ '^[a-z0-9]{8}$'::text)) |
| players_class_spec_id_fkey | FOREIGN KEY | FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE |
| players_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| players_team_id_name_realm_key | UNIQUE | UNIQUE (team_id, name_realm) |
| players_team_member_id_fkey | FOREIGN KEY | FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE SET NULL |
| players_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| players_bonus_roll_encounter_id_fkey | FOREIGN KEY | FOREIGN KEY (bonus_roll_encounter_id) REFERENCES raid_encounters(id) ON DELETE SET NULL |
| players_url_code_key | UNIQUE | UNIQUE (url_code) |
| players_name_id_fkey | FOREIGN KEY | FOREIGN KEY (name_id, team_id) REFERENCES names(id, team_id) ON DELETE SET NULL (name_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| players_pkey | CREATE UNIQUE INDEX players_pkey ON public.players USING btree (id) |
| players_team_id_name_realm_key | CREATE UNIQUE INDEX players_team_id_name_realm_key ON public.players USING btree (team_id, name_realm) |
| players_url_code_key | CREATE UNIQUE INDEX players_url_code_key ON public.players USING btree (url_code) |
| players_team_id_name_realm_key_key | CREATE UNIQUE INDEX players_team_id_name_realm_key_key ON public.players USING btree (team_id, name_realm_key) |
| players_team_member_id_idx | CREATE INDEX players_team_member_id_idx ON public.players USING btree (team_member_id) |
| players_name_id_idx | CREATE INDEX players_name_id_idx ON public.players USING btree (name_id) WHERE (name_id IS NOT NULL) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_players_updated_at | CREATE TRIGGER trg_players_updated_at BEFORE UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| trg_players_restrict_self_update | CREATE TRIGGER trg_players_restrict_self_update BEFORE UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION restrict_players_self_update_to_bonus_roll() |
| trg_players_bis_link_updated_at | CREATE TRIGGER trg_players_bis_link_updated_at BEFORE UPDATE OF bis_link ON public.players FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| players_clear_no_character_dismissal | CREATE TRIGGER players_clear_no_character_dismissal AFTER INSERT OR UPDATE OF team_member_id ON public.players FOR EACH ROW WHEN ((new.team_member_id IS NOT NULL)) EXECUTE FUNCTION clear_no_character_dismissal_on_link() |
| players_keep_url_code | CREATE TRIGGER players_keep_url_code BEFORE UPDATE OF url_code ON public.players FOR EACH ROW EXECUTE FUNCTION keep_player_url_code() |
| players_drop_live_priority_on_archive | CREATE TRIGGER players_drop_live_priority_on_archive AFTER UPDATE OF archived_at ON public.players FOR EACH ROW WHEN (((old.archived_at IS NULL) AND (new.archived_at IS NOT NULL))) EXECUTE FUNCTION drop_archived_player_live_priority() |
| players_cancel_waiting_main_swaps_on_archive | CREATE TRIGGER players_cancel_waiting_main_swaps_on_archive AFTER UPDATE OF archived_at ON public.players FOR EACH ROW WHEN (((old.archived_at IS NULL) AND (new.archived_at IS NOT NULL))) EXECUTE FUNCTION cancel_waiting_main_swaps_on_archive() |
| players_archived_at_through_functions | CREATE TRIGGER players_archived_at_through_functions BEFORE UPDATE OF archived_at ON public.players FOR EACH ROW EXECUTE FUNCTION players_archived_at_through_functions() |
| players_clear_lineup_alts | CREATE TRIGGER players_clear_lineup_alts AFTER UPDATE OF team_member_id ON public.players FOR EACH ROW EXECUTE FUNCTION clear_lineup_alts_for_player() |
| trg_players_viserio | CREATE TRIGGER trg_players_viserio AFTER INSERT OR DELETE OR UPDATE OF name_realm, class_spec_id, team_member_id, nickname, is_trial, archived_at ON public.players FOR EACH ROW EXECUTE FUNCTION queue_viserio_roster_change() |
| players_unclaimed_get_member | CREATE TRIGGER players_unclaimed_get_member BEFORE INSERT OR UPDATE ON public.players FOR EACH ROW EXECUTE FUNCTION players_unclaimed_get_member() |
| players_claim_takes_member | CREATE TRIGGER players_claim_takes_member AFTER UPDATE OF team_member_id ON public.players FOR EACH ROW WHEN (((old.team_member_id IS NULL) AND (new.team_member_id IS NOT NULL) AND (old.name_id IS NOT NULL) AND (new.team_id = old.team_id))) EXECUTE FUNCTION players_claim_takes_member() |
| players_archive_drops_member | CREATE TRIGGER players_archive_drops_member AFTER UPDATE OF archived_at ON public.players FOR EACH ROW WHEN (((old.archived_at IS NULL) AND (new.archived_at IS NOT NULL) AND (new.name_id IS NOT NULL))) EXECUTE FUNCTION players_archive_drops_member() |
| players_loot_only_ends | CREATE TRIGGER players_loot_only_ends BEFORE UPDATE ON public.players FOR EACH ROW WHEN ((old.loot_only OR new.loot_only)) EXECUTE FUNCTION players_loot_only_ends() |
| players_member_gets_name | CREATE TRIGGER players_member_gets_name AFTER INSERT OR UPDATE OF team_member_id, archived_at, team_id ON public.players FOR EACH ROW WHEN (((new.team_member_id IS NOT NULL) AND (new.archived_at IS NULL))) EXECUTE FUNCTION players_member_gets_name() |
| players_wishlist_unlock_needs_closed_seasons | CREATE TRIGGER players_wishlist_unlock_needs_closed_seasons BEFORE INSERT OR UPDATE OF wishlist_allowed, team_id ON public.players FOR EACH ROW WHEN (new.wishlist_allowed) EXECUTE FUNCTION wishlist_unlock_needs_closed_seasons() |

## Relations

```mermaid
erDiagram

"public.attendance" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.bis_requests" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.rclc_loot" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.mplus_exclusion_requests" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.player_wcl_season_perf" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.priority_order" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.scoring" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.season_signups" }o--o| "public.players" : "FOREIGN KEY (approved_player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.self_received_requests" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.streamers" |o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.notifications" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.item_preferences" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.boe_items" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.priority_conflict_dismissals" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.player_equipped_gear" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.priority_stale_dismissals" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.raid_rsvps" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_rsvp_reminders_sent" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.player_officer_notes" |o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--o| "public.players" : "FOREIGN KEY (approved_player_id) REFERENCES players(id)"
"public.main_swap_requests" }o--|| "public.players" : "FOREIGN KEY (from_player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_night_lineups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_night_participation" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.removal_reasons" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id)"
"public.recruit_applications" }o--o| "public.players" : "FOREIGN KEY (trial_player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.team_raider_order" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.character_sims" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.mplus_groups" }o--|| "public.players" : "FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.mplus_group_members" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.players" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.players" }o--|| "public.names" : "FOREIGN KEY (name_id, team_id) REFERENCES names(id, team_id) ON DELETE SET NULL (name_id)"
"public.players" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.players" }o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.players" }o--o| "public.raid_encounters" : "FOREIGN KEY (bonus_roll_encounter_id) REFERENCES raid_encounters(id) ON DELETE SET NULL"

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
"public.priority_stale_dismissals" {
  integer id
  integer team_id FK
  integer player_id FK
  text season FK
  integer item_id FK
  uuid dismissed_by FK
  timestamp_with_time_zone dismissed_at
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
"public.player_officer_notes" {
  integer player_id FK
  integer team_id FK
  text officer_notes
  text archived_reason
  text archived_reason_detail
  timestamp_with_time_zone updated_at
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
"public.raid_night_lineups" {
  integer id
  integer team_id FK
  date raid_date FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  integer character_id FK
  integer class_spec_id FK
  text plan FK
}
"public.raid_night_participation" {
  integer id
  integer team_id FK
  date raid_date FK
  integer encounter_id FK
  integer player_id FK
  timestamp_with_time_zone created_at
  text plan FK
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
"public.recruit_applications" {
  integer id
  integer team_id FK
  integer person_id FK
  text source
  text status
  integer character_id FK
  text name_realm
  text class_name
  text spec_name
  text__ other_specs
  integer item_level
  numeric_6_1_ mplus_score
  numeric_4_1_ logs_best_average
  numeric_4_1_ logs_median_average
  integer mythic_bosses_killed
  jsonb answers
  text sent_by
  integer recruiter_person_id FK
  text recruiter_code
  text sent_by_name
  text time_zone
  timestamp_with_time_zone applicant_last_message_at
  timestamp_with_time_zone officers_last_message_at
  date trial_starts_on
  date trial_ends_on
  text discord_channel_id
  text discord_thread_id
  text discord_officer_message_id
  timestamp_with_time_zone applied_at
  timestamp_with_time_zone closed_at
  integer trial_player_id FK
  integer trial_team_member_id FK
  timestamp_with_time_zone ticket_closed_at
  timestamp_with_time_zone ticket_saved_at
  timestamp_with_time_zone ticket_deleted_at
  integer ticket_save_failures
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
"public.classes_specs" {
  integer id
  text class
  text spec
  text role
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
"public.raid_encounters" {
  integer id
  integer zone_id FK
  integer wcl_encounter_id
  text name
  integer sort_index
  integer cap
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
