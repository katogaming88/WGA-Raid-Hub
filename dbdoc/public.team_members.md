# public.team_members

## Columns

| Name | Type | Default | Nullable | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | -------- | ------- | ------- |
| id | integer | nextval('team_members_id_seq'::regclass) | false | [public.players](public.players.md) [public.season_signups](public.season_signups.md) [public.raid_schedule_exceptions](public.raid_schedule_exceptions.md) [public.removal_reasons](public.removal_reasons.md) [public.names](public.names.md) [public.recruit_applications](public.recruit_applications.md) [public.team_leave](public.team_leave.md) [public.viserio_member_links](public.viserio_member_links.md) |  |  |
| team_id | integer |  | false |  | [public.teams](public.teams.md) |  |
| discord_id | text |  | false |  |  |  |
| auth_user_id | uuid |  | true |  |  |  |
| role | text |  | false |  |  |  |
| name_realm | text |  | true |  |  |  |
| updated_at | timestamp with time zone |  | true |  |  |  |
| person_id | integer |  | false |  | [public.people](public.people.md) |  |
| archived_at | timestamp with time zone |  | true |  |  | Set when an officer archives this membership (archive_team_member, #1355) for someone who left -- never deleted, so the account's history keeps pointing at something. Cleared when they are brought back: team_invite_link_join(); restore_team_member(), as a raider, when an officer adds their season signup (#1402) or re-adds one of their characters on the Roster tab (restore_player(), #1133); or admin_grant_team_role(), with the role it grants, when the team leader or a site admin grants them one (#1403). Nothing changes it any other way: a direct update of the column is refused (team_members_archived_at_through_functions). Every "what is this person on this team" predicate (my_team_role, my_officer_team_ids, my_leader_team_ids, is_any_team_officer, is_team_leader_anywhere) skips an archived row, and so does every "what does this person own there" read (is_own_player, my_active_player_ids, and the own-character lookups in request_main_swap, set_own_rsvp and submit_self_received, #1401), and admin_revoke_team_role() refuses one (#1403); my_player_ids() and earlier_characters() still read it, since that is the history. |
| rank | text |  | false |  |  | Team rank (#1645): owner (one per team), officer, assistant or raider. Kept in step with role until the old roles are dropped at cutover, both ways, by team_members_keep_rank_and_role: setting one sets the other. team_members_rank_matches_role holds the pairs. |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| team_members_rank_matches_role | CHECK | CHECK ((((rank = 'owner'::text) AND (role = 'team_leader'::text)) OR ((rank = 'officer'::text) AND (role = ANY (ARRAY['officer'::text, 'team_leader'::text]))) OR ((rank = ANY (ARRAY['assistant'::text, 'raider'::text])) AND (role = 'raider'::text)))) |
| team_members_role_check | CHECK | CHECK ((role = ANY (ARRAY['raider'::text, 'officer'::text, 'team_leader'::text]))) |
| team_members_auth_user_id_fkey | FOREIGN KEY | FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL |
| team_members_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| team_members_team_id_discord_id_key | UNIQUE | UNIQUE (team_id, discord_id) |
| team_members_team_id_fkey | FOREIGN KEY | FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE |
| team_members_person_id_fkey | FOREIGN KEY | FOREIGN KEY (person_id) REFERENCES people(id) |
| team_members_team_id_person_id_key | UNIQUE | UNIQUE (team_id, person_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| team_members_pkey | CREATE UNIQUE INDEX team_members_pkey ON public.team_members USING btree (id) |
| team_members_team_id_discord_id_key | CREATE UNIQUE INDEX team_members_team_id_discord_id_key ON public.team_members USING btree (team_id, discord_id) |
| team_members_team_id_person_id_key | CREATE UNIQUE INDEX team_members_team_id_person_id_key ON public.team_members USING btree (team_id, person_id) |
| team_members_person_id_idx | CREATE INDEX team_members_person_id_idx ON public.team_members USING btree (person_id) |
| team_members_one_owner | CREATE UNIQUE INDEX team_members_one_owner ON public.team_members USING btree (team_id) WHERE ((rank = 'owner'::text) AND (archived_at IS NULL)) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| trg_team_members_updated_at | CREATE TRIGGER trg_team_members_updated_at BEFORE UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION set_updated_at() |
| team_members_set_person | CREATE TRIGGER team_members_set_person BEFORE INSERT OR UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION set_person_from_discord_id() |
| team_members_archived_at_through_functions | CREATE TRIGGER team_members_archived_at_through_functions BEFORE UPDATE OF archived_at ON public.team_members FOR EACH ROW EXECUTE FUNCTION team_members_archived_at_through_functions() |
| team_members_keep_rank_and_role | CREATE TRIGGER team_members_keep_rank_and_role BEFORE INSERT OR UPDATE OF role, rank, archived_at, team_id ON public.team_members FOR EACH ROW EXECUTE FUNCTION team_members_keep_rank_and_role() |
| team_members_guard_rank | CREATE TRIGGER team_members_guard_rank BEFORE INSERT OR UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION team_members_guard_rank() |
| team_members_pass_ownership | CREATE TRIGGER team_members_pass_ownership AFTER DELETE OR UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION team_members_pass_ownership() |
| team_members_recruiters_off_on_leaving | CREATE TRIGGER team_members_recruiters_off_on_leaving AFTER DELETE OR UPDATE OF archived_at, person_id, team_id ON public.team_members FOR EACH ROW EXECUTE FUNCTION recruiters_off_on_leaving() |
| trg_team_members_viserio_delete | CREATE TRIGGER trg_team_members_viserio_delete BEFORE DELETE ON public.team_members FOR EACH ROW EXECUTE FUNCTION queue_viserio_roster_change() |
| trg_team_members_viserio | CREATE TRIGGER trg_team_members_viserio AFTER INSERT OR UPDATE OF person_id, role, rank, archived_at ON public.team_members FOR EACH ROW EXECUTE FUNCTION queue_viserio_roster_change() |

## Relations

```mermaid
erDiagram

"public.players" }o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.season_signups" }o--o| "public.team_members" : "FOREIGN KEY (reviewed_by) REFERENCES team_members(id) ON DELETE SET NULL"
"public.raid_schedule_exceptions" }o--o| "public.team_members" : "FOREIGN KEY (created_by) REFERENCES team_members(id) ON DELETE SET NULL"
"public.removal_reasons" }o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id)"
"public.names" }o--o| "public.team_members" : "FOREIGN KEY (claim_removed_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.names" |o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.recruit_applications" }o--o| "public.team_members" : "FOREIGN KEY (trial_team_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.team_leave" |o--|| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.viserio_member_links" }o--|| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.team_members" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_members" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id)"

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
"public.viserio_member_links" {
  integer team_id FK
  integer team_member_id FK
  text viserio_member_id
  text viserio_name
  text matched_by
  timestamp_with_time_zone fetched_at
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
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
