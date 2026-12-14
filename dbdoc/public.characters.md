# public.characters

## Description

Characters a person chose to show from their Battle.net account (#942 step 5, #1162). Written only by save_battlenet_characters() from the battlenet-characters Edge Function. A character here is an alt unless the same name_realm_key is a roster row linked to the person.

## Columns

| Name | Type | Default | Nullable | Extra Definition | Children | Parents | Comment |
| ---- | ---- | ------- | -------- | ---------------- | -------- | ------- | ------- |
| id | integer |  | false |  | [public.season_signups](public.season_signups.md) [public.main_swap_requests](public.main_swap_requests.md) [public.boss_groups](public.boss_groups.md) [public.raid_night_lineups](public.raid_night_lineups.md) [public.recruit_applications](public.recruit_applications.md) |  |  |
| person_id | integer |  | false |  |  | [public.people](public.people.md) |  |
| blizzard_id | bigint |  | false |  |  |  |  |
| name | text |  | false |  |  |  |  |
| realm | text |  | true |  |  |  |  |
| realm_slug | text |  | true |  |  |  |  |
| name_realm | text |  | true | GENERATED ALWAYS AS <br />CASE game<br />    WHEN 'forever'::text THEN ((name \|\| ' '::text) \|\| surname)<br />    ELSE ((name \|\| '-'::text) \|\| realm)<br />END STORED |  |  |  |
| name_realm_key | text |  | true | GENERATED ALWAYS AS lower(replace(<br />CASE game<br />    WHEN 'forever'::text THEN ((name \|\| ' '::text) \|\| surname)<br />    ELSE ((name \|\| '-'::text) \|\| realm)<br />END, ' '::text, ''::text)) STORED |  |  |  |
| class_name | text |  | true |  |  |  |  |
| spec_name | text |  | true |  |  |  |  |
| level | integer |  | true |  |  |  |  |
| item_level | integer |  | true |  |  |  |  |
| saved_at | timestamp with time zone | now() | false |  |  |  |  |
| game | text | 'retail'::text | false |  |  |  | Which game the character is in: retail or forever (WoW: Forever, #2000). Battle.net numbers each game's characters separately, so blizzard_id is unique per game. |
| surname | text |  | true |  |  |  | WoW: Forever only: the surname that stands in for a realm ("Katorri Lothian"). |
| ruleset | text |  | true |  |  |  | WoW: Forever only: the server ruleset Battle.net names (Normal, PvP, Roleplay, Roleplay PvP). |

## Constraints

| Name | Type | Definition |
| ---- | ---- | ---------- |
| characters_game_check | CHECK | CHECK ((game = ANY (ARRAY['retail'::text, 'forever'::text]))) |
| characters_game_fields_check | CHECK | CHECK (<br />CASE game<br />    WHEN 'retail'::text THEN ((realm IS NOT NULL) AND (realm_slug IS NOT NULL) AND (surname IS NULL) AND (ruleset IS NULL))<br />    ELSE ((realm IS NULL) AND (realm_slug IS NULL) AND (surname IS NOT NULL))<br />END) |
| characters_person_id_fkey | FOREIGN KEY | FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE |
| characters_pkey | PRIMARY KEY | PRIMARY KEY (id) |
| characters_game_blizzard_id_key | UNIQUE | UNIQUE (game, blizzard_id) |

## Indexes

| Name | Definition |
| ---- | ---------- |
| characters_pkey | CREATE UNIQUE INDEX characters_pkey ON public.characters USING btree (id) |
| characters_person_id_idx | CREATE INDEX characters_person_id_idx ON public.characters USING btree (person_id) |
| characters_game_blizzard_id_key | CREATE UNIQUE INDEX characters_game_blizzard_id_key ON public.characters USING btree (game, blizzard_id) |

## Triggers

| Name | Definition |
| ---- | ---------- |
| characters_clear_lineup_picks | CREATE TRIGGER characters_clear_lineup_picks BEFORE DELETE ON public.characters FOR EACH ROW EXECUTE FUNCTION clear_lineup_picks_for_character() |
| characters_clear_lineup_picks_on_new_owner | CREATE TRIGGER characters_clear_lineup_picks_on_new_owner AFTER UPDATE OF person_id ON public.characters FOR EACH ROW EXECUTE FUNCTION clear_lineup_picks_for_character() |

## Relations

```mermaid
erDiagram

"public.season_signups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.main_swap_requests" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.boss_groups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.raid_night_lineups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.recruit_applications" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.characters" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"

"public.characters" {
  integer id
  integer person_id FK
  bigint blizzard_id
  text name
  text realm
  text realm_slug
  text name_realm
  text name_realm_key
  text class_name
  text spec_name
  integer level
  integer item_level
  timestamp_with_time_zone saved_at
  text game
  text surname
  text ruleset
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
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
