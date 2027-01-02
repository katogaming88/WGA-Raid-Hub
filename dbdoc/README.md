# postgres

## Tables

| Name | Columns | Comment | Type |
| ---- | ------- | ------- | ---- |
| [public.attendance](public.attendance.md) | 10 |  | BASE TABLE |
| [public.audit_log](public.audit_log.md) | 9 |  | BASE TABLE |
| [public.bis_requests](public.bis_requests.md) | 8 |  | BASE TABLE |
| [public.classes_specs](public.classes_specs.md) | 4 |  | BASE TABLE |
| [public.item_bosses](public.item_bosses.md) | 2 |  | BASE TABLE |
| [public.items](public.items.md) | 22 |  | BASE TABLE |
| [public.rclc_loot](public.rclc_loot.md) | 11 |  | BASE TABLE |
| [public.mplus_exclusion_requests](public.mplus_exclusion_requests.md) | 9 |  | BASE TABLE |
| [public.player_wcl_season_perf](public.player_wcl_season_perf.md) | 7 |  | BASE TABLE |
| [public.players](public.players.md) | 26 |  | BASE TABLE |
| [public.priority_order](public.priority_order.md) | 8 |  | BASE TABLE |
| [public.scoring](public.scoring.md) | 11 |  | BASE TABLE |
| [public.season_signups](public.season_signups.md) | 24 |  | BASE TABLE |
| [public.self_received_requests](public.self_received_requests.md) | 13 |  | BASE TABLE |
| [public.team_members](public.team_members.md) | 10 |  | BASE TABLE |
| [public.team_settings](public.team_settings.md) | 4 |  | BASE TABLE |
| [public.teams](public.teams.md) | 13 |  | BASE TABLE |
| [public.pending_roster](public.pending_roster.md) | 15 |  | VIEW |
| [public.rnlsi](public.rnlsi.md) | 6 |  | VIEW |
| [public.bis_demand_vs_awards](public.bis_demand_vs_awards.md) | 7 |  | VIEW |
| [public.priority_order_stale_entries](public.priority_order_stale_entries.md) | 10 |  | VIEW |
| [public.priority_order_gaps](public.priority_order_gaps.md) | 4 |  | VIEW |
| [public.season_loot_pace](public.season_loot_pace.md) | 6 |  | VIEW |
| [public.streamers](public.streamers.md) | 10 |  | BASE TABLE |
| [public.notifications](public.notifications.md) | 6 |  | BASE TABLE |
| [public.raid_zones](public.raid_zones.md) | 6 |  | BASE TABLE |
| [public.raid_encounters](public.raid_encounters.md) | 6 |  | BASE TABLE |
| [public.team_raid_progress](public.team_raid_progress.md) | 14 | Per team and boss, the first kill on each difficulty, the pull count and the best attempt so far (#285, #629), rebuilt by rebuild_team_raid_progress() from the fights of the team's main reports in team_raid_fights (#1470). Every kill, by week, is in team_raid_kills. | BASE TABLE |
| [public.priority_order_live_first_prios](public.priority_order_live_first_prios.md) | 9 |  | VIEW |
| [public.priority_order_first_prio_counts](public.priority_order_first_prio_counts.md) | 5 |  | VIEW |
| [public.priority_order_same_boss_conflicts](public.priority_order_same_boss_conflicts.md) | 10 |  | VIEW |
| [public.priority_order_stale_after_heroic](public.priority_order_stale_after_heroic.md) | 7 |  | VIEW |
| [public.item_preferences](public.item_preferences.md) | 11 |  | BASE TABLE |
| [public.site_settings](public.site_settings.md) | 7 |  | BASE TABLE |
| [public.incoming_roster](public.incoming_roster.md) | 8 |  | VIEW |
| [public.tier_token_map](public.tier_token_map.md) | 6 |  | BASE TABLE |
| [public.boe_items](public.boe_items.md) | 30 |  | BASE TABLE |
| [public.boe_listings](public.boe_listings.md) | 8 |  | BASE TABLE |
| [public.priority_conflict_dismissals](public.priority_conflict_dismissals.md) | 8 | Officer-acknowledged Priority List same-boss conflicts (a player holding #1 on 2+ items behind one boss+track kill), so buildPriorityConflictsBannerHtml() (js/tabs/tab-priority.js) stops re-flagging a reviewed one. | BASE TABLE |
| [public.player_equipped_gear](public.player_equipped_gear.md) | 15 | One row per player per physical gear slot (Blizzard API slot keys: HEAD, FINGER_1, FINGER_2, ...), synced from the Blizzard Character Equipment Summary endpoint. Feeds generate_priority_order()'s equipped-item-level fairness factor. | BASE TABLE |
| [public.priority_order_confirmed_empty](public.priority_order_confirmed_empty.md) | 5 | Marks a team/season/item/track priority list as deliberately saved empty (no one wants the item) -- keeps it out of the Unmanaged Items list without a placeholder priority_order row. Cleared automatically the next time that item/track is saved with a non-empty roster. | BASE TABLE |
| [public.priority_stale_dismissals](public.priority_stale_dismissals.md) | 7 | Officer-acknowledged "stale-after-Heroic" Priority List conflicts (a Mythic #1 who already has the Heroic version of the same item), so buildPriorityConflictsBannerHtml() (js/tabs/tab-priority.js) stops re-flagging a reviewed one. Sibling to priority_conflict_dismissals, kept separate since this is keyed by player+item rather than player+boss+track. | BASE TABLE |
| [public.raid_schedule](public.raid_schedule.md) | 13 | The raid calendar's officer-owned recurring weekly rule (#892, part of #640): one row per weekday/time this team normally raids. is_optional flags a night with no automatic default-Present (#895) -- every non-bench roster player must explicitly RSVP. Raid nights are computed on the fly from this table plus raid_schedule_exceptions (js/calendar.js, computeRaidNights()), not materialized as rows. | BASE TABLE |
| [public.raid_schedule_exceptions](public.raid_schedule_exceptions.md) | 13 | One-off cancellation or addition on top of raid_schedule's recurring rule (#892) -- exception_type distinguishes skipping a normally-scheduled night from adding an extra one. is_optional only applies to an 'added' row. | BASE TABLE |
| [public.raid_rsvps](public.raid_rsvps.md) | 8 | A raider's self-declared override for one raid night (#893, part of #640) -- absence of a row means the computed default (Present, or Bench via players.is_bench) applies. Forward-looking intent only, never synced into public.attendance. Written only through set_own_rsvp() or officer_set_rsvp() (SECURITY DEFINER); no direct INSERT/UPDATE/DELETE grant for anyone. | BASE TABLE |
| [public.raid_rsvp_reminders_sent](public.raid_rsvp_reminders_sent.md) | 6 | Dedup log for the optional-night DM reminder sweep (#895, part of #640) -- records that a 24h/2h reminder was already sent for a player/raid_date/checkpoint so the cron sweep does not re-DM on every tick. Insert-only, written solely by the optional-rsvp-reminders Edge Function via the service role. Not the source of truth for whether a player has responded -- that is raid_rsvps. | BASE TABLE |
| [public.raid_signup_sheets](public.raid_signup_sheets.md) | 7 | Which Discord message holds each team's signup sheet for a raid night (#900): one edited-in-place embed per team and raid_date. Written and read only by the service role, through claim_raid_signup_sheet(), by discord-bot-webhook and discord-interactions since #960 (the bot process before). No read use case for an officer or end user. Mirrors raid_rsvp_reminders_sent's locked-down shape (#895). | BASE TABLE |
| [public.player_officer_notes](public.player_officer_notes.md) | 6 | Officer-only annotations on a roster slot (#925): the private officer note, and why a player was removed plus the freeform specifics (#476). One row per players row, created on first write. These lived on players until #925, where the table's public read policy and its table-level anon grant made them readable with the publishable key and by every signed-in raider. m_plus_note stayed on players because the public profile renders it. archived_reason keeps the fixed vocabulary its old CHECK constraint carried. | BASE TABLE |
| [public.team_discord_config](public.team_discord_config.md) | 17 | A team's Discord server, quiet hours and the old bot's channel and ping role ids (#991, #1712). Read and changed by the team's officers through team_discord_settings() and the set_team_discord_* functions; the old bot reads it with the service key. Each kind of post is in team_discord_posts, each signup sheet in team_discord_signup_sheets. | BASE TABLE |
| [public.track_bonus_ids](public.track_bonus_ids.md) | 5 | Maps a WoW item bonus ID to its gear upgrade track and rank (e.g. 12853 -> Myth 5/6). Read by blizzard-gear-sync when syncing equipped gear, and the intended future home of the constants currently inlined in import_rclc_loot(). Seeded by hand per tier -- append the new block, never edit or delete old rows, since older gear keeps its original bonus IDs. | BASE TABLE |
| [public.account_preferences](public.account_preferences.md) | 6 | Per-account preferences, one row per (account, team, key); team_id is null for guild-wide keys. The account_preferences_known_key CHECK lists every allowed key. Replaced no_character_dismissals (#940). | BASE TABLE |
| [public.guilds](public.guilds.md) | 11 | One row per guild. url_key is the /g/<key> segment of an address: readable for WGA, a random code for any other guild (#1100, #1114). | BASE TABLE |
| [public.retired_url_keys](public.retired_url_keys.md) | 5 | Keys a guild (team_id null) or team used to have, so old addresses still resolve. Written only by the key-change triggers on guilds and teams (#1114). guild_id is the guild the key lived under. | BASE TABLE |
| [public.people](public.people.md) | 4 | One row per human (#942). auth_user_id is their sign-in account, null for a Discord id listed on a grant before its owner signed in. discord_id is null for an account with no Discord linked. Grant tables point here through person_id. | BASE TABLE |
| [public.seasons](public.seasons.md) | 7 | One row per raid tier (#932). code is the short form every season column references (MID2); display_name is what officers see and type (Midnight Season 2), and nothing keys to it since #936. A tier is added by a migration that closes the outgoing row and inserts the new one. | BASE TABLE |
| [public.guild_grants](public.guild_grants.md) | 6 | Guild-wide grants, one row per person per grant per guild (#942). Replaced site_admins, guild_officers and boe_managers, which remain as read-only views until cutover. | BASE TABLE |
| [public.site_admins](public.site_admins.md) | 5 | Read-only view of guild_grants (#942), dropped at cutover (#1105). | VIEW |
| [public.guild_officers](public.guild_officers.md) | 5 | Read-only view of guild_grants (#942), dropped at cutover (#1105). | VIEW |
| [public.boe_managers](public.boe_managers.md) | 5 | Read-only view of guild_grants (#942), dropped at cutover (#1105). | VIEW |
| [public.characters](public.characters.md) | 16 | Characters a person chose to show from their Battle.net account (#942 step 5, #1162). Written only by save_battlenet_characters() from the battlenet-characters Edge Function. A character here is an alt unless the same name_realm_key is a roster row linked to the person. | BASE TABLE |
| [public.main_swap_requests](public.main_swap_requests.md) | 14 | A raider's request to make one of their alts their roster character, outside a signup window (#631, #942 step 5c). Written only by request_main_swap(), cancel_main_swap_request() and review_main_swap_request(), and by the trigger that closes a waiting swap when its character leaves the roster (cancel_waiting_main_swaps_on_archive, #1428). name_realm and class_spec_id are what they asked for, kept here so the request still reads right after the character row changes. | BASE TABLE |
| [public.boss_groups](public.boss_groups.md) | 8 | The standing group per boss for a team (#1216): one row per raider in the group that kills that boss. A new raid night is filled from these. Written only through set_boss_group(). | BASE TABLE |
| [public.raid_night_bosses](public.raid_night_bosses.md) | 12 | The bosses on one raid night's list for a team (#1216), in pull order. skipped keeps a boss the team is not pulling that night on the list. confirmed_at and confirmed_by say an officer saved that boss's lineup for the night; until then it follows the boss's standing group. No rows for a night means it is not planned yet. | BASE TABLE |
| [public.raid_night_lineups](public.raid_night_lineups.md) | 9 | The plan for one raid night (#1216): one row per raider in for one boss. Filled from boss_groups ahead of the night, then edited through set_raid_night_lineup(). Kept after the night, so it still says who was planned in. | BASE TABLE |
| [public.team_lineup_settings](public.team_lineup_settings.md) | 4 | A team's own tanks-wanted and healers-wanted counts for the boss lineup's "Needs a look" check (#1244), defaulting to 2 and 4 when a team has no row. Written only by set_lineup_role_targets(). | BASE TABLE |
| [public.team_seasons](public.team_seasons.md) | 6 | A team's two switches per tier (#939): whether raiders can sign up and whether they can edit their wishlist. No row means both closed. Written only by set_team_season(). | BASE TABLE |
| [public.team_invite_links](public.team_invite_links.md) | 5 | One active invite code per team (#1264). Resetting overwrites the row, so the old code stops resolving immediately. | BASE TABLE |
| [public.item_seasons](public.item_seasons.md) | 2 | The seasons a dungeon or crafted item is offered in (#1166). A raid item has no row: its season comes from raid_zones. Filled by scripts/dungeon-items-sql.js, never by a client. | BASE TABLE |
| [public.raid_night_participation](public.raid_night_participation.md) | 7 | Who was actually in for a real pull of one boss on one raid night (#1242), one row per raider present. Written only by record_raid_night_participation(), called from the attendance sync once a night has a lineup (raid_night_bosses). Compare against raid_night_lineups for planned-vs-actual. | BASE TABLE |
| [public.season_track_floors](public.season_track_floors.md) | 4 | The lowest item level of each gear upgrade track in a tier (#1267). blizzard-gear-sync grades equipped gear that carries no track bonus id against the current tier's floors, highest track first. Added by the migration that adds the tier. | BASE TABLE |
| [public.team_raid_kills](public.team_raid_kills.md) | 9 | Every Heroic and Mythic boss kill in a team's Warcraft Logs reports (#1246), alt runs included, one row per fight, dated by the report's raid night. Written only by wcl-progression-sync. Its readers count main reports only (team_raid_reports.effective_kind, #1471). Each insert takes the bosses the team's main reports killed off the team's later nights that lockout (skip_killed_bosses()). | BASE TABLE |
| [public.team_raid_kills_this_week](public.team_raid_kills_this_week.md) | 7 | Each boss a team has killed in its main reports (team_raid_reports.effective_kind, #1471) since this week's Tuesday reset, once per difficulty, with its first kill of the week (#1246). | VIEW |
| [public.team_schedule_settings](public.team_schedule_settings.md) | 3 | A team's own schedule settings (#1246): the raid difficulty every weekly or added night follows unless it sets its own. No row, or a null, means not set. Written by the officers who write raid_schedule. | BASE TABLE |
| [public.removal_reasons](public.removal_reasons.md) | 8 | Every reason a character or a membership was removed for (#1427), never updated or deleted. A character's row comes from a trigger on player_officer_notes, a membership's from archive_team_member(). The notes row still holds the latest reason; this holds all of them. | BASE TABLE |
| [public.names](public.names.md) | 8 | A team roster row's display label (#1355), independent of team_members: bare (team_member_id null, officer-created), or claimed once linked to a real membership. Claiming, assigning and unclaiming update this row; a raider's first claim on a team also creates their membership (claim_name), and nothing merges memberships. A names row outlives its membership being archived. | BASE TABLE |
| [public.team_raid_reports](public.team_raid_reports.md) | 16 | Every Warcraft Logs report the progression sync reads for a team (#1469), one row per team and report, rewritten on every run and never deleted. kind is the title rule's verdict, kind_override an officer's choice, effective_kind the one that counts. Written by wcl-progression-sync, which never writes the override columns; set_report_kind() is the only writer of those (#1472). | BASE TABLE |
| [public.signup_item_preferences](public.signup_item_preferences.md) | 9 |  | BASE TABLE |
| [public.rank_permissions](public.rank_permissions.md) | 4 | Every permission on the guild and team grids, with the ranks that have it in a new guild or team (#1517, #1645). Owners hold every permission and are not listed. | BASE TABLE |
| [public.guild_rank_permissions](public.guild_rank_permissions.md) | 4 | Each guild's grid: a row means that guild rank has that permission there (#1645). Filled from rank_permissions.default_ranks when the guild is made; the Owner changes it later. | BASE TABLE |
| [public.team_rank_permissions](public.team_rank_permissions.md) | 4 | Each team's grid: a row means that team rank has that permission there (#1645). Filled from rank_permissions.default_ranks when the team is made; the Team Owner changes it later. | BASE TABLE |
| [public.guild_ranks](public.guild_ranks.md) | 4 | A person's rank in a guild (#1645): owner (one per guild), admin, team_lead or member. Member is automatic for anyone on a team in the guild, so a row is only needed for the other three. Owner and admin are kept in step with a guild_officer grant until cutover, both ways. | BASE TABLE |
| [public.team_discord_posts](public.team_discord_posts.md) | 15 | One row per kind of post the bot makes for a team (#1712, #921): its channel, an optional ping role and when it last posted. No channel (or no row) means that kind is off. Changed only through set_team_discord_post(); the posting function reads it with the service key. | BASE TABLE |
| [public.team_discord_signup_sheets](public.team_discord_signup_sheets.md) | 10 | A team's signup sheets in Discord (#1712): the channel, its raid days (raid_schedule's weekday, 0 = Sunday, each day on one sheet of a team at most), and either keep_raids_posted (1 to 4) or hours_before each raid. Changed only through save_team_discord_signup_sheet() and remove_team_discord_signup_sheet(). | BASE TABLE |
| [public.discord_server_access](public.discord_server_access.md) | 3 | Discord servers a person and the bot were both found in, and when (#1712). Written with the service key by the function that reads Discord (#994); set_team_discord_server() takes only a server verified for the caller in the last hour. | BASE TABLE |
| [public.discord_post_queue](public.discord_post_queue.md) | 12 | Every Discord notice the bot posts to a team's channels, queued by the write behind it and posted by discord-bot-webhook's drain every minute (#962). Added only through queue_discord_post(), taken only through claim_discord_posts(). Service role only. | BASE TABLE |
| [public.discord_nudges_sent](public.discord_nudges_sent.md) | 3 | When the bot last DMed each Discord user about each thing it chases: a missing wishlist, BiS link or BiS pick (/officer nudge-missing, #998) or a season signup (/officer missing-signups, #990). One row per Discord id and category, overwritten on each DM, so the 24-hour cooldown holds across every team. Written by discord-interactions with the service role, after the DM was sent. | BASE TABLE |
| [public.team_lineup_posts](public.team_lineup_posts.md) | 8 | The weekly boss lineup message posted for each team and week (#1709). week_of is the date the post was due, in the team's lineup time zone; content_key is what the message shows. No message: the week posted, then its lineup was emptied and the message taken down. Written by discord-bot-webhook with the service role; later runs edit this message when the lineup changes. | BASE TABLE |
| [public.team_recruiting](public.team_recruiting.md) | 35 | A team's recruiting settings, one row per team, made with the team (#1535): whether it takes applications and how people join, the apply page's text, what it asks of applicants, and what the bot does in Discord when someone applies. Read and changed by the team's officers through team_recruiting_settings() and save_team_recruiting(); the apply pages read it through team_recruiting_page(); the bot reads it with the service key. | BASE TABLE |
| [public.team_recruiting_spots](public.team_recruiting_spots.md) | 6 | A team's open spots (#1535), one row each, in sort_order. A spec, or no spec for Any tank, Any healer, Any melee or Any ranged. role matches the spec's. Replaced as a list through set_team_recruiting_spots(). | BASE TABLE |
| [public.guild_recruiters](public.guild_recruiters.md) | 6 | A guild's recruiters (#1537): one row per person per guild, with the code in their apply links (?from=<code>) and whether they are switched on. Switched off keeps the row and its code. Changed only through set_guild_recruiter(); read through guild_recruiter_list(), recruiter_for_code() and guild_active_recruiters(). | BASE TABLE |
| [public.application_starter_questions](public.application_starter_questions.md) | 10 | The starter application questions (#1536), site-wide and the same for every guild, seeded by migration. A team switches each on or off, marks it required and can reword it (team_application_starters); answer type, choices and group stay as here. {team} and {raid nights} in prompt are filled by the page. | BASE TABLE |
| [public.team_application_starters](public.team_application_starters.md) | 5 | What a team changed about a starter question (#1536, #1826): a row only where is_on, required or the wording differs from the starter's. No row: the default. Saved through save_team_application_questions(). | BASE TABLE |
| [public.team_application_questions](public.team_application_questions.md) | 9 | A team's own application questions (#1536), in sort_order after the starter questions. Up to 20. short_text takes a max_length up to 200, paragraph up to 4,000; choice takes 2 to 10 choices. Saved through save_team_application_questions(), which keeps each question's id. | BASE TABLE |
| [public.recruit_applications](public.recruit_applications.md) | 36 | Recruit records (#1539): one per person per team per attempt, sent from the form (source application) or added by an officer for a ticket-only applicant (added_by_officer). The character columns are a copy taken when sent. One open (closed_at null) per person per team. Read and written through functions; the bot writes the Discord ids and last-message times with the service key. | BASE TABLE |
| [public.recruit_notes](public.recruit_notes.md) | 6 | Notes on a recruit record (#1539), from Raid Hub (site) or a Discord button (discord). Never shown to the applicant; the recruiter who sent the person sees only their own. | BASE TABLE |
| [public.recruit_events](public.recruit_events.md) | 6 | A recruit record's history (#1539), for its What's happened list: who did what, when, and a short detail (a decline or extension reason, which reminder). The functions and the bot write it. | BASE TABLE |
| [public.recruit_messages](public.recruit_messages.md) | 9 | A closed ticket's conversation (#1539), saved by the bot before the channel is deleted. attachments is a list of {name, content_type}: the files themselves are not kept, since Discord's links expire. | BASE TABLE |
| [public.recruit_reminders_sent](public.recruit_reminders_sent.md) | 5 | Which recruiting reminders the bot sent (#1539, #1543), the shape of raid_rsvp_reminders_sent. due_for is the message time or trial end the reminder was for, so a new message starts a new round and a repeat sweep sends nothing twice. | BASE TABLE |
| [public.discord_find_ticket](public.discord_find_ticket.md) | 6 | Find my ticket (#1542): per Discord server, the channel its message goes in and the message the bot posted, so the bot edits or removes that one. Read and written by the discord-settings Edge Function for whoever may edit recruiting for a team in the server. Service role only. | BASE TABLE |
| [public.season_enchant_slots](public.season_enchant_slots.md) | 3 | The slots that take an enchant in a season (#1633), in player_equipped_gear's slot names. counts_from: the day a slot added mid-season starts counting (null: the whole season). OFF_HAND counts only when the item is a weapon. Added by migration. | BASE TABLE |
| [public.season_enchants](public.season_enchants.md) | 6 | The enchants that count in a season (#1633), by Blizzard's enchantment id. top_rank: the higher rank. tertiary: speed, leech or avoidance only, which the Lenient rule takes at any rank. An enchant not listed (an older expansion's) counts as none. Added by migration. | BASE TABLE |
| [public.season_gems](public.season_gems.md) | 5 | The gems that count in a season (#1633), by Blizzard's item id (wow_item_id, not items.id). top_rank: the best there is, the higher crafting rank of a Flawless gem or an Eversong Diamond (never a Heliotrope, the weaker PvP gem). epic: an epic gem, which the audit checks for. A gem not listed counts as none. Added by migration. | BASE TABLE |
| [public.season_crests](public.season_crests.md) | 10 | Each upgrade crest in a season (#1633). A capped crest's cap grows by weekly_increase every week from first_week (a reset Tuesday), so a missed week carries over; uncapped_sources never count toward it; from caps_lifted_on (Blizzard usually lifts every cap in the x.x.5 patch) it has none. statistic_id: the character statistic Blizzard counts the season's earned crests in (the profile API has no currency read); currency_id: the in-game currency, for the addon. Read through season_crest_cap(). Added by migration. | BASE TABLE |
| [public.character_weeks](public.character_weeks.md) | 27 | The roster audit's weekly row (#1635, #1261): one per character (name_realm_key, as on players and characters) per week (week_of, the reset Tuesday). Each sync updates the current week's row; older weeks stay as last written. Each part carries when it was last written. Read by the character's teams and owner; written only by the syncs. | BASE TABLE |
| [public.season_track_steps](public.season_track_steps.md) | 4 | Each upgrade step's item level in a season (#1637), e.g. MID2 Hero 4 = 315. Myth 9 is the special step the last Mythic bosses drop. Added by migration. | BASE TABLE |
| [public.season_vault_slots](public.season_vault_slots.md) | 4 | How many runs fill each Great Vault slot in a season (#1637): raid bosses, keys, or delves. Added by migration. | BASE TABLE |
| [public.season_vault_rewards](public.season_vault_rewards.md) | 7 | What a run offers in the Great Vault in a season (#1637). Raid: by kill difficulty, and encounter_id (Blizzard journal id) for a boss with its own reward. Dungeon: a key from from_level up. World: a delve from tier from_level up. Added by migration. | BASE TABLE |
| [public.season_vault_raids](public.season_vault_raids.md) | 3 | The raids whose kills fill Raid vault slots in a season (#1637), by Blizzard journal instance id. Added by migration. | BASE TABLE |
| [public.season_raid_bosses](public.season_raid_bosses.md) | 5 | The bosses of each season's counted raids (#1641), by Blizzard journal encounter id, in the game's order. Added by migration per season. | BASE TABLE |
| [public.mplus_dungeons](public.mplus_dungeons.md) | 2 | Mythic+ dungeon names by the dungeon id the profile API uses, Blizzard's MapChallengeMode id (#1641). Every dungeon, not a season's pool. | BASE TABLE |
| [public.attendance_log_names](public.attendance_log_names.md) | 5 | Characters in a team's Warcraft Logs raid night who matched nobody on the roster (#1845). Written by wcl-sync; first name only, lower case, as the sync matches names. Informational: never holds back the attendance commit. | BASE TABLE |
| [public.team_attendance_posts](public.team_attendance_posts.md) | 6 | The officer-channel message wcl-sync's hourly run posted for each team and raid night with attendance items (#1847). content_key is what the message lists ('all set' once every item has a status). Written by wcl-sync with the service role; later runs edit this message as items are set. | BASE TABLE |
| [public.raid_night_titles](public.raid_night_titles.md) | 4 | A title for one raid date (#1478): "Rename this night" on the night's page. It covers every night on that date and wins over raid_schedule.title; the next week goes back to the weekly title. Written by the officers who write raid_schedule. | BASE TABLE |
| [public.news_posts](public.news_posts.md) | 14 | News posts (#1523), site-wide. published_at null: a draft, which only Staff (is_site_admin()) read. Written by Staff on the site (#1230); the news.json entries were copied in by this table's migration. | BASE TABLE |
| [public.team_boss_order](public.team_boss_order.md) | 4 | The order a team pulls its bosses in (#1679), saved from the Default lineup tab (#2058). New raid nights fill in this order; a boss with no row fills after, in the game's order. Written and read only by the lineup functions. | BASE TABLE |
| [public.team_boss_role_targets](public.team_boss_role_targets.md) | 7 | What one boss needs for a team (#1682): tanks, healers, melee and ranged counts for the boss lineup's checks. A null tanks or healers uses the team's target (team_lineup_settings); a null melee or ranged means no target. A boss with no row uses the team's targets. Written only by set_boss_role_targets(). | BASE TABLE |
| [public.team_raider_order](public.team_raider_order.md) | 5 | The order a team lists its raiders in within a role section of Boss Lineup (#1683); role is the section the raider was placed in, and position counts from 1 within it. A raider with no row lists after the placed ones, A-Z. Written only by set_lineup_raider_order(). | BASE TABLE |
| [public.character_sims](public.character_sims.md) | 14 | A raider's latest droptimizer sim per difficulty, spec and setup (#1443, #1916, #1888): Raidbots or QE Live, written by save_character_sim(). | BASE TABLE |
| [public.character_sim_results](public.character_sim_results.md) | 10 | Each result in a sim (#1443): the item, the slot simmed into (Raidbots only), its item level and the gain in percent (and DPS for Raidbots). | BASE TABLE |
| [public.team_raid_fights](public.team_raid_fights.md) | 14 | Every Heroic and Mythic boss pull the progression sync reads for a team (#1470), alt runs included, one row per team, report and fight. Read by the team (its raiders, view_reports and attendance permissions) and site admins; the public reads the team's own raids' pulls through team_raid_pulls() (#1496). Written only by wcl-progression-sync. | BASE TABLE |
| [public.welcome_back](public.welcome_back.md) | 10 |  | BASE TABLE |
| [public.team_attendance_shares](public.team_attendance_shares.md) | 4 |  | BASE TABLE |
| [public.season_mplus_dungeons](public.season_mplus_dungeons.md) | 2 | The Mythic+ dungeons in each season's pool (#1529), one row per season and dungeon. The group form offers these and Any. Never edited by a team: added to by the migration that adds a season. | BASE TABLE |
| [public.mplus_groups](public.mplus_groups.md) | 14 | A Mythic+ group a raider started (#1529): when, which dungeon (null is Any), the key level or range, the places still wanted by role, the armor type preferred and a note. Belongs to one team. Written only through create_mplus_group() and delete_mplus_group(); read by the team's raiders and officers and a site admin. Past groups are kept; the page lists only those not yet started. | BASE TABLE |
| [public.mplus_group_members](public.mplus_group_members.md) | 8 | Who is in each M+ group, and who asked to be (#1529): one row per group and character. The leader's own character is a member row. status is requested (asked to join, waiting), member, or declined (the leader said no; the raider sees it and may ask again). role is the role the character brings. Written only through the M+ group functions; read like mplus_groups. | BASE TABLE |
| [public.boss_setups](public.boss_setups.md) | 5 | For each Mythic boss, how many of the 1,000 fastest public kills on Warcraft Logs brought each number of tanks, healers, melee and ranged (#1935). One row per boss, role and count. Written once a day by wcl-sync on the service role, which replaces a boss's rows only when Warcraft Logs returned kills for it. Read through team_boss_setups(), for teams on the team plan. | BASE TABLE |
| [public.team_leave](public.team_leave.md) | 8 | A raider's current or coming leave on a team (#1860): Extended Leave from starts_on to ends_on (null: until it is ended), with the reason they gave. One row per membership. Raid nights in range fill in as Extended Leave. Written only by set_team_leave() and end_team_leave(). | BASE TABLE |
| [public.sync_link_codes](public.sync_link_codes.md) | 8 | One-time codes from the Sync app's link page (#1452): a hash of the code, the account that approved it, and the PKCE-style challenge it is bound to. Expire in 5 minutes and work once. Only the database's own functions touch it. | BASE TABLE |
| [public.sync_devices](public.sync_devices.md) | 8 | Linked Sync apps (#1452): whose account each acts for, a hash of its device key, when it was linked and last used, and when it was unlinked. An unlinked device's key is refused. Read through my_sync_devices(); only the database's own functions write it. | BASE TABLE |
| [public.forever_raids](public.forever_raids.md) | 4 | WoW: Forever raids and their player counts, from the game's Map table on wago.tools (#2002). Written by the forever-raids-sync Edge Function; never deleted, since nights point at them. | BASE TABLE |
| [public.team_viserio_keys](public.team_viserio_keys.md) | 14 | A team's Viserio API key and group (#1514). The key is the Viserio group's secret: it is kept encrypted in Vault (key_secret_id), with its last four characters in key_hint. Only the service role (the viserio Edge Function) reads or writes this table, through save_team_viserio_key() and viserio_connection(). The site reads team_viserio_settings(). | BASE TABLE |
| [public.viserio_member_links](public.viserio_member_links.md) | 6 | Which Viserio roster member each Member is (#1514). matched_by: character (same character on both), officer (picked by hand), added (we added them to Viserio). fetched_at is when Viserio last confirmed it; a daily job removes links past 29 days, so none is kept 30, per Viserio's API terms. | BASE TABLE |
| [public.viserio_roster_queue](public.viserio_roster_queue.md) | 6 | Members whose roster entry changed and has not reached Viserio yet (#1514). viserio_member_id is kept for a Member removed outright, whose link goes with them, with the link's fetched_at: the daily job clears an id before it is 30 days old. removed_characters is the name-realm of each character such a Member had, our own data, so the removal can still find them in Viserio's roster after the id is cleared. No team_members foreign key, for the same reason. | BASE TABLE |
| [public.viserio_lineup_setups](public.viserio_lineup_setups.md) | 3 | Viserio setups that Send to Viserio made for a team (#1514); only these are overwritten by a send. fetched_at is when a send last saw the setup in Viserio; the daily remove-stale-viserio-links job removes rows past 29 days, per Viserio's API terms. | BASE TABLE |
| [public.staff_invites](public.staff_invites.md) | 11 | One-time links that bring a person into Staff (#1520). open: made, not used. waiting: opened and accepted, with no powers until an Owner or Admin approves. The code is stored as a sha256 hash. | BASE TABLE |
| [public.guild_discord_posts](public.guild_discord_posts.md) | 5 | The Discord channel each of a guild's own posts goes to (#1087): boe_found and boe_sold. No row means that post is off. Read through guild_discord_settings() and changed through set_guild_discord_post(); the BoE posting functions read it through guild_discord_post_channel(). | BASE TABLE |
| [public.team_rare_items](public.team_rare_items.md) | 6 | An officer's call on whether an item is rare for a team and season (#2231): rare items are built first by Build every order. rare = true tags it, rare = false turns down the suggestion from items.has_effect; no row leaves the suggestion standing. Written from the Priority page by officers who manage loot. | BASE TABLE |
| [public.discord_dm_checks](public.discord_dm_checks.md) | 3 | Whether the bot's last direct message to a Discord account got through (#1889): false when Discord refused it because the person does not take messages from server members. One row per account, written by the Edge Functions with the service role. A raider reads their own through my_discord_dm_state(). | BASE TABLE |
| [public.mplus_group_posts](public.mplus_group_posts.md) | 4 | The Discord message that is an M+ group's card (#2304), one row per posted group, written by the Edge Functions with the service role. group_id is not a foreign key on purpose: the row outlives a deleted group until the bot has removed its message. | BASE TABLE |

## Stored procedures and functions

| Name | ReturnType | Arguments | Type |
| ---- | ------- | ------- | ---- |
| public.check_team_id_matches_player | trigger |  | FUNCTION |
| public.is_site_admin | bool |  | FUNCTION |
| public.link_auth_user_to_member | trigger |  | FUNCTION |
| public.my_team_role | text | p_team_id integer | FUNCTION |
| public.rls_auto_enable | event_trigger |  | FUNCTION |
| public.set_updated_at | trigger |  | FUNCTION |
| public.claim_character | record | p_team_id integer, p_name_realm text | FUNCTION |
| public.write_audit_log | int4 | p_team_id integer, p_action text, p_target_type text DEFAULT NULL::text, p_target_id integer DEFAULT NULL::integer, p_detail jsonb DEFAULT NULL::jsonb | FUNCTION |
| public.resolve_actor_name | text | p_actor_id uuid, p_team_id integer | FUNCTION |
| public.import_rclc_loot | jsonb | p_team_id integer, p_season text, p_rows jsonb | FUNCTION |
| public.resolve_discord_display_name | text | p_actor_id uuid, p_team_id integer | FUNCTION |
| public.save_priority_order | int4 | p_team_id integer, p_season text, p_item_id integer, p_track text, p_player_ids jsonb | FUNCTION |
| public.danger_clear_bis_requests | int4 | p_team_id integer | FUNCTION |
| public.danger_clear_season_signups | int4 | p_team_id integer | FUNCTION |
| public.danger_clear_pending_roster | int4 | p_team_id integer | FUNCTION |
| public.danger_clear_mplus_exclusion_requests | int4 | p_team_id integer | FUNCTION |
| public.danger_clear_self_received_requests | int4 | p_team_id integer | FUNCTION |
| public.is_own_player | bool | p_player_id integer | FUNCTION |
| public.notify_player | int4 | p_player_id integer, p_message text | FUNCTION |
| public.submit_bis_link | int4 | p_team_id integer, p_name_realm text, p_bis_link text, p_player_note text DEFAULT NULL::text | FUNCTION |
| public.submit_mplus_exclusion | int4 | p_team_id integer, p_name_realm text, p_raiderio_url text DEFAULT NULL::text, p_reason text DEFAULT NULL::text | FUNCTION |
| public.admin_update_team | void | p_team_id integer, p_name text, p_slug text | FUNCTION |
| public.admin_set_team_archived | void | p_team_id integer, p_archived boolean | FUNCTION |
| public.admin_set_maintenance_mode | void | p_enabled boolean, p_message text DEFAULT NULL::text | FUNCTION |
| public.direct_mark_received | int4 | p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text | FUNCTION |
| public.flag_bis_list_changed | int4 | p_team_id integer, p_name_realm text, p_player_note text DEFAULT NULL::text | FUNCTION |
| public.update_own_signup | int4 | p_signup_id integer, p_name_realm text, p_class text, p_spec text, p_off_specs text DEFAULT ''::text, p_main_swap boolean DEFAULT false, p_player_note text DEFAULT NULL::text, p_swap_from_name_realm text DEFAULT NULL::text | FUNCTION |
| public.add_signup_to_roster | int4 | p_signup_id integer, p_is_trial boolean DEFAULT true, p_archive_player_id integer DEFAULT NULL::integer, p_is_backup_tank boolean DEFAULT false, p_is_backup_healer boolean DEFAULT false | FUNCTION |
| public.set_team_setting | jsonb | p_team_id integer, p_updates jsonb, p_skip_audit boolean DEFAULT false | FUNCTION |
| public.is_guild_officer | bool |  | FUNCTION |
| public.check_priority_order_drift | record | p_team_id integer, p_season text | FUNCTION |
| public.restrict_players_self_update_to_bonus_roll | trigger |  | FUNCTION |
| public.restrict_item_preferences_officer_update_to_note_clear | trigger |  | FUNCTION |
| public.check_team_id_matches_boe_item | trigger |  | FUNCTION |
| public.check_boe_status_transition | trigger |  | FUNCTION |
| public.boe_record_listing | void | p_id integer, p_price bigint, p_listed_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_note text DEFAULT NULL::text | FUNCTION |
| public.boe_retire | void | p_id integer, p_note text DEFAULT NULL::text | FUNCTION |
| public.boe_revert | text | p_id integer | FUNCTION |
| public.delete_self_received_request | void | p_id integer | FUNCTION |
| public.is_boe_manager | bool |  | FUNCTION |
| public.is_any_team_officer | bool |  | FUNCTION |
| public.is_team_leader_anywhere | bool |  | FUNCTION |
| public.set_team_officer_bios | jsonb | p_team_id integer, p_bios jsonb | FUNCTION |
| public.build_rclc_export | jsonb | p_team_id integer, p_season text, p_track text | FUNCTION |
| public.boe_mark_paid | void | p_id integer, p_paid_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_donated boolean DEFAULT false | FUNCTION |
| public.submit_boe_found | int4 | p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_donate boolean DEFAULT false, p_upgrade_rank text DEFAULT NULL::text | FUNCTION |
| public.set_own_rsvp | void | p_team_id integer, p_raid_date date, p_status text, p_note text DEFAULT NULL::text | FUNCTION |
| public.can_settle_boe | bool | p_team_id integer | FUNCTION |
| public.current_discord_id | text |  | FUNCTION |
| public.admin_grant_team_role | uuid | p_team_id integer, p_discord_id text, p_role text | FUNCTION |
| public.admin_revoke_team_role | void | p_team_id integer, p_discord_id text | FUNCTION |
| public.is_optional_raid_night | bool | p_team_id integer, p_raid_date date | FUNCTION |
| public.claim_raid_signup_sheet | text | p_team_id integer, p_raid_date date, p_channel_id text | FUNCTION |
| public.resolve_boe_finder_discord_id | text | p_boe_id integer | FUNCTION |
| public.archive_player | timestamptz | p_player_id integer, p_reason text, p_detail text | FUNCTION |
| public.officer_set_rsvp | void | p_team_id integer, p_player_id integer, p_raid_date date, p_status text, p_note text | FUNCTION |
| public.app_version | jsonb |  | FUNCTION |
| public.touch_account_preference_set_at | trigger |  | FUNCTION |
| public.clear_no_character_dismissal_on_link | trigger |  | FUNCTION |
| public.new_url_code | text |  | FUNCTION |
| public.keep_player_url_code | trigger |  | FUNCTION |
| public.retire_guild_url_key | trigger |  | FUNCTION |
| public.retire_team_url_key | trigger |  | FUNCTION |
| public.resolve_address | record | p_guild_key text, p_team_key text DEFAULT NULL::text, p_player_code text DEFAULT NULL::text | FUNCTION |
| public.resolve_person | jsonb | p_discord_id text | FUNCTION |
| public.my_officer_team_ids | _int4 |  | FUNCTION |
| public.my_leader_team_ids | _int4 |  | FUNCTION |
| public.my_active_player_ids | _int4 |  | FUNCTION |
| public.auth_user_for_discord_id | uuid | p_discord_id text | FUNCTION |
| public.team_battlenet_connections | int4 | p_team_id integer | FUNCTION |
| public.person_for_discord_id | int4 | p_discord_id text | FUNCTION |
| public.set_person_from_discord_id | trigger |  | FUNCTION |
| public.delete_empty_person | trigger |  | FUNCTION |
| public.only_guild_id | int4 |  | FUNCTION |
| public.my_person_id | int4 |  | FUNCTION |
| public.copy_person_account_to_members | trigger |  | FUNCTION |
| public.my_player_ids | _int4 |  | FUNCTION |
| public.battlenet_account_id | text | p_auth_user_id uuid | FUNCTION |
| public.link_battlenet_roster_characters | record | p_person_id integer, p_characters jsonb | FUNCTION |
| public.save_battlenet_characters | characters | p_person_id integer, p_characters jsonb | FUNCTION |
| public.earlier_characters | record | p_team_id integer | FUNCTION |
| public.request_main_swap | int4 | p_team_id integer, p_character_id integer, p_class_spec_id integer, p_note text DEFAULT NULL::text | FUNCTION |
| public.cancel_main_swap_request | void | p_request_id integer | FUNCTION |
| public.review_main_swap_request | int4 | p_request_id integer, p_approve boolean, p_note text DEFAULT NULL::text | FUNCTION |
| public.team_rsvp_answers | record | p_team_id integer, p_from date, p_to date | FUNCTION |
| public.check_lineup_players | void | p_team_id integer, p_player_ids integer[] | FUNCTION |
| public.same_player_set | bool | a integer[], b integer[] | FUNCTION |
| public.raid_today | date |  | FUNCTION |
| public.fill_raid_night | int4 | p_team_id integer, p_raid_date date | FUNCTION |
| public.fill_upcoming_raid_nights | int4 |  | FUNCTION |
| public.plan_raid_night | int4 | p_team_id integer, p_raid_date date | FUNCTION |
| public.set_encounter_cap | void | p_encounter_id integer, p_cap integer DEFAULT NULL::integer | FUNCTION |
| public.set_lineup_role_targets | void | p_team_id integer, p_tanks integer, p_healers integer | FUNCTION |
| public.current_season | text | p_on date DEFAULT ((now() AT TIME ZONE 'America/New_York'::text))::date | FUNCTION |
| public.set_team_season | team_seasons | p_team_id integer, p_season_code text, p_signups_open boolean DEFAULT NULL::boolean, p_wishlist_open boolean DEFAULT NULL::boolean | FUNCTION |
| public.submit_season_signup | int4 | p_team_id integer, p_name_realm text, p_class text, p_spec text, p_off_specs text DEFAULT ''::text, p_main_swap boolean DEFAULT false, p_player_note text DEFAULT NULL::text, p_swap_from_name_realm text DEFAULT NULL::text, p_season text DEFAULT NULL::text | FUNCTION |
| public.close_season | jsonb | p_team_id integer, p_season text, p_roster_snapshot jsonb | FUNCTION |
| public.team_season_start | date | p_team_id integer, p_season text DEFAULT current_season() | FUNCTION |
| public.format_boe_gold | text | n bigint | FUNCTION |
| public.boe_edit_item | void | p_id integer, p_item_name text, p_track text, p_note text, p_item_id integer, p_upgrade_rank text | FUNCTION |
| public.team_invite_link_reset | team_invite_links | p_team_id integer, p_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone | FUNCTION |
| public.team_invite_link_resolve | record | p_code text | FUNCTION |
| public.team_invite_link_revoke | void | p_team_id integer | FUNCTION |
| public.team_invite_link_join | text | p_code text, p_blizzard_id bigint | FUNCTION |
| public.guild_creation_open | bool |  | FUNCTION |
| public.admin_set_guild_creation_open | void | p_open boolean | FUNCTION |
| public.create_guild | record | p_name text, p_region text, p_realm text, p_team_name text DEFAULT NULL::text | FUNCTION |
| public.restrict_item_preferences_to_open_wishlist | trigger |  | FUNCTION |
| public.also_on_teams | record | p_team_id integer | FUNCTION |
| public.wishlist_setup_status | record | p_team_id integer | FUNCTION |
| public.drop_archived_player_live_priority | trigger |  | FUNCTION |
| public.lockout_week_start | date | p_raid_date date | FUNCTION |
| public.lockout_start_at | date | p_at timestamp with time zone | FUNCTION |
| public.raid_night_info | record | p_team_id integer, p_raid_date date | FUNCTION |
| public.team_members_archived_at_through_functions | trigger |  | FUNCTION |
| public.restore_team_member | bool | p_team_id integer, p_team_member_id integer | FUNCTION |
| public.check_removal_reason_membership_team | trigger |  | FUNCTION |
| public.record_removal_reason | trigger |  | FUNCTION |
| public.cancel_waiting_main_swaps_on_archive | trigger |  | FUNCTION |
| public.restore_player | bool | p_player_id integer, p_name_realm text DEFAULT NULL::text, p_nickname text DEFAULT NULL::text, p_class_spec_id integer DEFAULT NULL::integer, p_is_trial boolean DEFAULT NULL::boolean, p_join_date date DEFAULT NULL::date | FUNCTION |
| public.names_team_member_same_team | trigger |  | FUNCTION |
| public.claim_name | void | p_team_id integer, p_name_id integer | FUNCTION |
| public.kills_before_night | team_raid_kills | p_team_id integer, p_encounter_id integer, p_raid_date date, p_difficulty text | FUNCTION |
| public.log_killed_boss_skips | void | p_boss_ids integer[] | FUNCTION |
| public.skip_killed_bosses | trigger |  | FUNCTION |
| public.hold_team_member | void | p_team_member_id integer | FUNCTION |
| public.set_loot_responses | jsonb | p_team_id integer, p_responses jsonb | FUNCTION |
| public.loot_response_counts_as | text | p_team_id integer, p_response text | FUNCTION |
| public.signup_promotion_plan | jsonb | p_team_id integer, p_season text | FUNCTION |
| public.preview_signup_promotion | jsonb | p_team_id integer, p_season text | FUNCTION |
| public.promote_season_signups | void | p_team_id integer, p_season text, p_expected text, p_archive_player_ids integer[] DEFAULT '{}'::integer[] | FUNCTION |
| public.my_wishlist_signup_ids | _int4 |  | FUNCTION |
| public.signup_wishlist_open | bool | p_signup_id integer | FUNCTION |
| public.restrict_signup_item_preferences_to_open_wishlist | trigger |  | FUNCTION |
| public.carry_signup_wishlist | trigger |  | FUNCTION |
| public.close_started_season_signups | int4 |  | FUNCTION |
| public.declare_season_signup | int4 | p_team_id integer, p_season text, p_character_id integer, p_class_spec_id integer, p_off_specs text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_backup_tank boolean DEFAULT false, p_backup_healer boolean DEFAULT false | FUNCTION |
| public.get_own_signup | record | p_team_id integer, p_season text DEFAULT NULL::text | FUNCTION |
| public.create_team | record | p_guild_id integer, p_name text | FUNCTION |
| public.update_team | void | p_team_id integer, p_name text, p_key text | FUNCTION |
| public.set_team_archived | void | p_team_id integer, p_archived boolean | FUNCTION |
| public.set_team_unlisted | void | p_team_id integer, p_unlisted boolean | FUNCTION |
| public.create_own_name | int4 | p_team_id integer, p_label text | FUNCTION |
| public.team_unnamed_members | record | p_team_id integer | FUNCTION |
| public.players_archived_at_through_functions | trigger |  | FUNCTION |
| public.add_own_character | int4 | p_team_id integer, p_character_id integer, p_class_spec_id integer | FUNCTION |
| public.my_guild_officer_team_ids | _int4 |  | FUNCTION |
| public.admin_grant | int4 | p_grant_type text, p_discord_id text, p_label text, p_guild_id integer | FUNCTION |
| public.admin_revoke | void | p_grant_type text, p_discord_id text, p_label text, p_guild_id integer | FUNCTION |
| public.admin_list_grants | record | p_grant_type text | FUNCTION |
| public.admin_grant_site_admin | int4 | p_discord_id text | FUNCTION |
| public.admin_grant_guild_officer | int4 | p_discord_id text, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.admin_grant_boe_manager | int4 | p_discord_id text, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.admin_revoke_site_admin | void | p_discord_id text | FUNCTION |
| public.admin_revoke_guild_officer | void | p_discord_id text, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.admin_revoke_boe_manager | void | p_discord_id text, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.admin_list_site_admins | record |  | FUNCTION |
| public.admin_list_guild_officers | record |  | FUNCTION |
| public.admin_list_boe_managers | record |  | FUNCTION |
| public.admin_create_team | int4 | p_name text, p_slug text, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.seed_rank_permissions | trigger |  | FUNCTION |
| public.team_members_keep_rank_and_role | trigger |  | FUNCTION |
| public.team_members_guard_rank | trigger |  | FUNCTION |
| public.guild_ranks_keep_grant | trigger |  | FUNCTION |
| public.guild_grants_keep_rank | trigger |  | FUNCTION |
| public.has_team_permission | bool | p_team_id integer, p_permission text | FUNCTION |
| public.has_guild_permission | bool | p_guild_id integer, p_permission text | FUNCTION |
| public.my_permission_team_ids | _int4 | p_permission text | FUNCTION |
| public.team_members_pass_ownership | trigger |  | FUNCTION |
| public.my_guild_permission_team_ids | _int4 | p_permission text | FUNCTION |
| public.set_guild_officer_bios | jsonb | p_bios jsonb, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.my_permissions | jsonb | p_team_id integer DEFAULT NULL::integer, p_guild_id integer DEFAULT NULL::integer | FUNCTION |
| public.set_guild_rank | void | p_guild_id integer, p_person_id integer, p_rank text | FUNCTION |
| public.transfer_guild_ownership | void | p_guild_id integer, p_person_id integer | FUNCTION |
| public.team_discord_settings | jsonb | p_team_id integer | FUNCTION |
| public.set_team_discord_server | void | p_team_id integer, p_server_id text | FUNCTION |
| public.set_team_discord_post | void | p_team_id integer, p_kind text, p_channel_id text, p_ping_role_id text | FUNCTION |
| public.save_team_discord_signup_sheet | int4 | p_team_id integer, p_sheet_id integer, p_channel_id text, p_raid_days integer[], p_keep_raids_posted integer, p_hours_before integer, p_ping_role_id text | FUNCTION |
| public.remove_team_discord_signup_sheet | void | p_team_id integer, p_sheet_id integer | FUNCTION |
| public.set_team_discord_quiet_hours | void | p_team_id integer, p_start time without time zone, p_end time without time zone, p_timezone text | FUNCTION |
| public.queue_discord_post | void | p_team_id integer, p_kind text, p_action text, p_payload jsonb | FUNCTION |
| public.claim_discord_posts | record | p_limit integer DEFAULT 25 | FUNCTION |
| public.discord_set_rsvp | void | p_discord_id text, p_team_id integer, p_raid_date date, p_status text, p_note text DEFAULT NULL::text | FUNCTION |
| public.set_own_missing_spec | void | p_player_id integer, p_class_spec_id integer | FUNCTION |
| public.set_team_weekly_lineup_post | void | p_team_id integer, p_channel_id text, p_ping_role_id text, p_weekday integer, p_time time without time zone, p_timezone text | FUNCTION |
| public.set_team_rsvp_post | void | p_team_id integer, p_channel_id text, p_ping_role_id text, p_when text, p_time time without time zone, p_timezone text, p_hours integer | FUNCTION |
| public.team_discord_activity | jsonb | p_team_id integer, p_limit integer DEFAULT 50 | FUNCTION |
| public.team_member_name | text | p_team_id integer, p_team_member_id integer | FUNCTION |
| public.set_team_rank | void | p_team_id integer, p_team_member_id integer, p_rank text | FUNCTION |
| public.change_team_owner | void | p_team_id integer, p_team_member_id integer | FUNCTION |
| public.set_guild_rank_permissions | void | p_guild_id integer, p_changes jsonb | FUNCTION |
| public.set_team_rank_permissions | void | p_team_id integer, p_changes jsonb | FUNCTION |
| public.signup_wishlist_rank_locked | bool | p_signup_id integer | FUNCTION |
| public.text_items_match | bool | p_items text[], p_pattern text | FUNCTION |
| public.seed_team_recruiting | trigger |  | FUNCTION |
| public.team_recruiting_spot_list | jsonb | p_team_id integer | FUNCTION |
| public.team_recruiting_settings | jsonb | p_team_id integer | FUNCTION |
| public.save_team_recruiting | void | p_team_id integer, p_changes jsonb | FUNCTION |
| public.set_team_recruiting_spots | void | p_team_id integer, p_spots jsonb | FUNCTION |
| public.team_recruiting_page | jsonb | p_guild_key text, p_team_key text DEFAULT NULL::text | FUNCTION |
| public.guild_person_name | text | p_guild_id integer, p_person_id integer | FUNCTION |
| public.guild_person_public_name | text | p_guild_id integer, p_person_id integer | FUNCTION |
| public.in_guild | bool | p_guild_id integer, p_person_id integer | FUNCTION |
| public.set_guild_recruiter | text | p_guild_id integer, p_person_id integer, p_on boolean | FUNCTION |
| public.guild_recruiter_list | record | p_guild_id integer | FUNCTION |
| public.recruiter_for_code | jsonb | p_guild_key text, p_code text | FUNCTION |
| public.guild_active_recruiters | record | p_guild_key text | FUNCTION |
| public.recruiters_off_on_leaving | trigger |  | FUNCTION |
| public.team_application_question_list | jsonb | p_team_id integer | FUNCTION |
| public.team_application_questions | jsonb | p_team_id integer | FUNCTION |
| public.save_team_application_questions | void | p_team_id integer, p_starters jsonb, p_questions jsonb | FUNCTION |
| public.team_application_form | jsonb | p_team_id integer | FUNCTION |
| public.application_picture_team | int4 | p_name text | FUNCTION |
| public.team_takes_applications | bool | p_team_id integer | FUNCTION |
| public.recruit_applications_whose_turn | trigger |  | FUNCTION |
| public.recruit_access | text | p_team_id integer | FUNCTION |
| public.recruit_log | void | p_team_id integer, p_actor integer, p_action text, p_application_id integer, p_detail jsonb | FUNCTION |
| public.recruit_lock | recruit_applications | p_application_id integer, p_actor integer | FUNCTION |
| public.recruit_add_note | int4 | p_application_id integer, p_actor integer, p_source text, p_body text | FUNCTION |
| public.recruit_close | void | p_application_id integer, p_actor integer, p_status text, p_reason text | FUNCTION |
| public.recruit_reopen | void | p_application_id integer, p_actor integer | FUNCTION |
| public.withdraw_application | void | p_application_id integer | FUNCTION |
| public.my_applications | jsonb |  | FUNCTION |
| public.add_recruit | int4 | p_team_id integer, p_name_realm text, p_discord_id text | FUNCTION |
| public.team_recruits | jsonb | p_team_id integer | FUNCTION |
| public.recruit_record | jsonb | p_application_id integer | FUNCTION |
| public.my_recruits | jsonb |  | FUNCTION |
| public.add_recruit_note | int4 | p_application_id integer, p_body text | FUNCTION |
| public.close_recruit | void | p_application_id integer, p_status text, p_reason text | FUNCTION |
| public.reopen_recruit | void | p_application_id integer | FUNCTION |
| public.bot_actor | int4 | p_discord_id text | FUNCTION |
| public.recruit_actor_access | text | p_team_id integer, p_person_id integer | FUNCTION |
| public.bot_check | void | p_application_id integer, p_actor integer, p_note boolean | FUNCTION |
| public.bot_add_recruit_note | int4 | p_application_id integer, p_actor_discord_id text, p_body text | FUNCTION |
| public.bot_close_recruit | void | p_application_id integer, p_actor_discord_id text, p_status text, p_reason text | FUNCTION |
| public.bot_reopen_recruit | void | p_application_id integer, p_actor_discord_id text | FUNCTION |
| public.recruit_reason_words | text | p_reason text | FUNCTION |
| public.recruit_trial_start | int4 | p_application_id integer, p_actor integer | FUNCTION |
| public.recruit_trial_extend | date | p_application_id integer, p_actor integer, p_reason text | FUNCTION |
| public.recruit_trial_joined | void | p_application_id integer, p_actor integer | FUNCTION |
| public.recruit_trial_not_joining | void | p_application_id integer, p_actor integer, p_reason text, p_detail text | FUNCTION |
| public.recruit_trial_site_actor | int4 | p_application_id integer | FUNCTION |
| public.recruit_trial_bot_actor | int4 | p_application_id integer, p_actor_discord_id text | FUNCTION |
| public.start_recruit_trial | int4 | p_application_id integer | FUNCTION |
| public.extend_recruit_trial | date | p_application_id integer, p_reason text | FUNCTION |
| public.mark_recruit_joined | void | p_application_id integer | FUNCTION |
| public.mark_recruit_not_joining | void | p_application_id integer, p_reason text, p_detail text | FUNCTION |
| public.bot_start_recruit_trial | int4 | p_application_id integer, p_actor_discord_id text | FUNCTION |
| public.bot_extend_recruit_trial | date | p_application_id integer, p_actor_discord_id text, p_reason text | FUNCTION |
| public.bot_mark_recruit_joined | void | p_application_id integer, p_actor_discord_id text | FUNCTION |
| public.bot_mark_recruit_not_joining | void | p_application_id integer, p_actor_discord_id text, p_reason text, p_detail text | FUNCTION |
| public.bot_close_no_reply | bool | p_application_id integer | FUNCTION |
| public.send_application | int4 | p_team_id integer, p_character_id integer, p_answers jsonb, p_recruiter_code text, p_friend_name text, p_time_zone text, p_other_specs text[] DEFAULT '{}'::text[] | FUNCTION |
| public.team_ticket_viewers | record | p_team_id integer | FUNCTION |
| public.my_recruiter_code | text | p_guild_id integer | FUNCTION |
| public.season_enchant_slots_on | text | p_season text, p_day date | FUNCTION |
| public.season_crest_cap | int4 | p_season text, p_track text, p_week date | FUNCTION |
| public.my_audit_character_keys | _text |  | FUNCTION |
| public.season_vault | jsonb | p_season text, p_raid_kills jsonb, p_mplus_runs jsonb, p_delves jsonb | FUNCTION |
| public.character_weeks_fill_vault | trigger |  | FUNCTION |
| public.set_team_audit_rules | jsonb | p_team_id integer, p_enchant_check text, p_vault_rule jsonb | FUNCTION |
| public.character_weeks_keep_best_item_level | trigger |  | FUNCTION |
| public.attendance_items_waiting | int4 | p_team_id integer | FUNCTION |
| public.commit_attendance_scores | jsonb | p_team_id integer | FUNCTION |
| public.keep_officer_attendance | trigger |  | FUNCTION |
| public.attendance_rsvps_before_start | record | p_team_id integer, p_dates date[] | FUNCTION |
| public.set_team_attendance_tentative | jsonb | p_team_id integer, p_status text | FUNCTION |
| public.team_member_accounts | record | p_team_id integer | FUNCTION |
| public.set_team_discord_after_raid | void | p_team_id integer, p_after_raid text | FUNCTION |
| public.clear_lineup_picks_for_character | trigger |  | FUNCTION |
| public.clear_lineup_alts_for_player | trigger |  | FUNCTION |
| public.lineup_picks_norm | record | p_team_id integer, p_picks jsonb | FUNCTION |
| public.check_lineup_picks | void | p_team_id integer, p_player_ids integer[], p_picks jsonb | FUNCTION |
| public.same_lineup_picks | bool | a jsonb, b jsonb | FUNCTION |
| public.set_boss_role_targets | void | p_team_id integer, p_encounter_id integer, p_tanks integer DEFAULT NULL::integer, p_healers integer DEFAULT NULL::integer, p_melee integer DEFAULT NULL::integer, p_ranged integer DEFAULT NULL::integer | FUNCTION |
| public.set_lineup_raider_order | void | p_team_id integer, p_role text, p_player_ids integer[] | FUNCTION |
| public.raid_night_plans | _text | p_team_id integer, p_raid_date date | FUNCTION |
| public.set_boss_group | int4 | p_team_id integer, p_encounter_id integer, p_player_ids integer[], p_expected_player_ids integer[] DEFAULT NULL::integer[], p_picks jsonb DEFAULT NULL::jsonb, p_expected_picks jsonb DEFAULT NULL::jsonb, p_plan text DEFAULT 'mythic'::text | FUNCTION |
| public.set_raid_night_lineup | int4 | p_team_id integer, p_raid_date date, p_encounter_id integer, p_player_ids integer[], p_expected_player_ids integer[] DEFAULT NULL::integer[], p_picks jsonb DEFAULT NULL::jsonb, p_expected_picks jsonb DEFAULT NULL::jsonb, p_plan text DEFAULT 'mythic'::text | FUNCTION |
| public.set_raid_night_boss_skipped | void | p_team_id integer, p_raid_date date, p_encounter_id integer, p_skipped boolean, p_plan text DEFAULT 'mythic'::text | FUNCTION |
| public.record_raid_night_participation | int4 | p_team_id integer, p_raid_date date, p_encounter_id integer, p_player_ids integer[], p_plan text DEFAULT 'mythic'::text | FUNCTION |
| public.loot_history_open | bool | p_team_id integer | FUNCTION |
| public.my_loot_import_team_ids | _int4 |  | FUNCTION |
| public.team_loot_history | record | p_team_id integer | FUNCTION |
| public.rclc_loot_team_id_fixed | trigger |  | FUNCTION |
| public.upload_rclc_loot | jsonb | p_team_id integer, p_season text, p_rows jsonb | FUNCTION |
| public.sim_setup_label | text | p_fight_style text, p_target_count integer, p_fight_length integer | FUNCTION |
| public.save_character_sim | int4 | p_player_id integer, p_difficulty text, p_class_spec_id integer, p_source text, p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text, p_target_count integer, p_fight_length integer, p_results jsonb | FUNCTION |
| public.delete_character_sim | void | p_sim_id bigint | FUNCTION |
| public.rebuild_team_raid_progress | void | p_team_id integer | FUNCTION |
| public.skip_bosses_for_kills | void | p_kill_ids integer[] | FUNCTION |
| public.set_report_kind | void | p_team_id integer, p_report_code text, p_kind text | FUNCTION |
| public.team_main_pulls | team_raid_fights | p_team_id integer, p_encounter_id integer DEFAULT NULL::integer | FUNCTION |
| public.team_raid_pulls | record | p_team_id integer, p_encounter_id integer | FUNCTION |
| public.loot_award_counts_as | text | p_team_id integer, p_response text | FUNCTION |
| public.raid_night_from_groups | jsonb | p_team_id integer, p_raid_date date, p_plan text | FUNCTION |
| public.record_not_welcome_back | void | p_team_id integer, p_team_member_id integer, p_why_not text | FUNCTION |
| public.archive_team_member | void | p_team_id integer, p_team_member_id integer, p_reason text, p_detail text, p_welcome_back boolean DEFAULT true, p_why_not text DEFAULT NULL::text | FUNCTION |
| public.team_welcome_back | record | p_team_id integer | FUNCTION |
| public.set_welcome_back | void | p_team_id integer, p_team_member_id integer, p_watch_note text DEFAULT NULL::text | FUNCTION |
| public.clear_officer_record | void | p_team_id integer, p_team_member_id integer | FUNCTION |
| public.guild_welcome_back | record | p_team_id integer | FUNCTION |
| public.mark_not_welcome_back | void | p_team_id integer, p_team_member_id integer, p_why_not text | FUNCTION |
| public.seed_team_attendance_shares | trigger |  | FUNCTION |
| public.attendance_share | numeric | p_team_id integer, p_status text, p_raid_date date | FUNCTION |
| public.set_team_attendance_shares | void | p_team_id integer, p_shares jsonb, p_mode text | FUNCTION |
| public.rsvp_answer_off | bool | p_team_id integer, p_status text | FUNCTION |
| public.set_team_rsvp_off | jsonb | p_team_id integer, p_off text[] | FUNCTION |
| public.answer_mplus_request | void | p_group_id integer, p_player_id integer, p_accept boolean | FUNCTION |
| public.add_mplus_member | void | p_group_id integer, p_player_id integer, p_role text | FUNCTION |
| public.remove_mplus_member | void | p_group_id integer, p_player_id integer | FUNCTION |
| public.delete_mplus_group | void | p_group_id integer | FUNCTION |
| public.admin_set_team_plan | void | p_team_id integer, p_on boolean | FUNCTION |
| public.replace_boss_setups | void | p_encounter_id integer, p_rows jsonb | FUNCTION |
| public.team_boss_setups | jsonb | p_team_id integer | FUNCTION |
| public.set_team_leave | void | p_team_member_id integer, p_starts_on date, p_ends_on date, p_reason text | FUNCTION |
| public.end_team_leave | void | p_team_member_id integer | FUNCTION |
| public.save_team_leave | void | p_team_member_id integer, p_starts_on date, p_ends_on date, p_reason text, p_actor_person integer, p_actor_uid uuid, p_manager boolean | FUNCTION |
| public.stop_team_leave | void | p_team_member_id integer, p_actor_person integer, p_actor_uid uuid, p_manager boolean | FUNCTION |
| public.discord_set_leave | void | p_discord_id text, p_team_id integer, p_starts_on date, p_ends_on date, p_reason text | FUNCTION |
| public.discord_end_leave | void | p_discord_id text, p_team_id integer | FUNCTION |
| public.build_rclc_sync_export | jsonb | p_team_id integer, p_season text | FUNCTION |
| public.game_part_newer | jsonb | p_old jsonb, p_new jsonb | FUNCTION |
| public.upload_game_data | jsonb | p_person_id integer, p_data jsonb | FUNCTION |
| public.create_sync_link_code | text | p_challenge text, p_device_name text, p_device_system text | FUNCTION |
| public.redeem_sync_link_code | jsonb | p_code text, p_verifier text | FUNCTION |
| public.sync_device_access | jsonb | p_key text | FUNCTION |
| public.my_sync_devices | record |  | FUNCTION |
| public.unlink_sync_device | void | p_device_id bigint | FUNCTION |
| public.sync_export | jsonb | p_person_id integer, p_team_id integer | FUNCTION |
| public.sync_upload_loot | jsonb | p_person_id integer, p_team_id integer, p_rows jsonb | FUNCTION |
| public.mark_equipped_bis_received | trigger |  | FUNCTION |
| public.team_open_roster_join | text | p_team_id integer, p_blizzard_id bigint | FUNCTION |
| public.skip_attendance_when_off | trigger |  | FUNCTION |
| public.check_forever_raid_night | trigger |  | FUNCTION |
| public.set_raid_night_boss_order | void | p_team_id integer, p_raid_date date, p_encounter_ids integer[], p_expected_ids integer[], p_plan text DEFAULT 'mythic'::text | FUNCTION |
| public.team_pull_order | _int4 | p_team_id integer | FUNCTION |
| public.set_team_boss_order | void | p_team_id integer, p_encounter_ids integer[], p_expected_ids integer[] | FUNCTION |
| public.submit_self_received | record | p_team_id integer, p_name_realm text, p_item_name text, p_track text DEFAULT NULL::text, p_source text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text, p_myth_top boolean DEFAULT false | FUNCTION |
| public.from_mythic_kill | bool | l rclc_loot | FUNCTION |
| public.my_recruiter_teams | jsonb | p_guild_id integer | FUNCTION |
| public.guild_members | record | p_guild_id integer | FUNCTION |
| public.team_member_ranks | record | p_team_id integer | FUNCTION |
| public.remove_expired_invite_links | int4 |  | FUNCTION |
| public.save_team_viserio_key | void | p_team_id integer, p_api_key text, p_group_id text, p_group_name text, p_added_by integer | FUNCTION |
| public.delete_team_viserio_secret | trigger |  | FUNCTION |
| public.queue_viserio_roster_change | trigger |  | FUNCTION |
| public.team_viserio_settings | jsonb | p_team_id integer | FUNCTION |
| public.viserio_connection | jsonb | p_team_id integer | FUNCTION |
| public.viserio_claim_send | uuid | p_team_id integer | FUNCTION |
| public.viserio_finish_send | void | p_team_id integer, p_claim uuid, p_error text, p_blocked_until timestamp with time zone | FUNCTION |
| public.viserio_block | void | p_team_id integer, p_until timestamp with time zone | FUNCTION |
| public.viserio_replace_key | bool | p_team_id integer, p_api_key text, p_group_id text, p_group_name text, p_added_by integer | FUNCTION |
| public.viserio_pending | jsonb | p_team_id integer | FUNCTION |
| public.viserio_queue_team | void | p_team_id integer | FUNCTION |
| public.set_viserio_lineup_setups | void | p_team_id integer, p_setups text | FUNCTION |
| public.team_sends_lineups_to_viserio | bool | p_team_id integer | FUNCTION |
| public.free_name_label | text | p_team_id integer, p_name_realm text | FUNCTION |
| public.players_unclaimed_get_member | trigger |  | FUNCTION |
| public.players_claim_takes_member | trigger |  | FUNCTION |
| public.names_hand_over_characters | trigger |  | FUNCTION |
| public.players_archive_drops_member | trigger |  | FUNCTION |
| public.names_keep_carrying_member | trigger |  | FUNCTION |
| public.set_guild_boe_sales | void | p_guild_id integer, p_on boolean | FUNCTION |
| public.set_boe_payout_settings | void | p_floor bigint, p_pivot bigint, p_guild_id integer DEFAULT NULL::integer, p_member_rate_pct integer DEFAULT NULL::integer | FUNCTION |
| public.queue_signup_digests | void |  | FUNCTION |
| public.staff_rank | text |  | FUNCTION |
| public.is_staff | bool |  | FUNCTION |
| public.staff_make_invite | text | p_rank text | FUNCTION |
| public.staff_accept_invite | text | p_code text | FUNCTION |
| public.staff_list | record |  | FUNCTION |
| public.staff_approve | void | p_invite_id integer | FUNCTION |
| public.staff_turn_down | void | p_invite_id integer | FUNCTION |
| public.staff_remove | void | p_person_id integer | FUNCTION |
| public.guild_grants_guard_staff | trigger |  | FUNCTION |
| public.guild_discord_settings | jsonb | p_guild_id integer | FUNCTION |
| public.set_guild_discord_post | void | p_guild_id integer, p_kind text, p_server_id text, p_channel_id text | FUNCTION |
| public.guild_discord_post_channel | record | p_guild_id integer, p_kind text | FUNCTION |
| public.attendance_alt_exclusion | trigger |  | FUNCTION |
| public.alt_report_attendance | trigger |  | FUNCTION |
| public.boe_record_sale | record | p_id integer, p_sale_price bigint, p_sold_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_buyer_name text DEFAULT NULL::text, p_from_id integer DEFAULT NULL::integer | FUNCTION |
| public.players_loot_only_ends | trigger |  | FUNCTION |
| public.give_member_name | void | p_team_member_id integer | FUNCTION |
| public.players_member_gets_name | trigger |  | FUNCTION |
| public.wishlist_unlock_needs_closed_seasons | trigger |  | FUNCTION |
| public.generate_priority_order | record | p_team_id integer, p_season text, p_item_id integer, p_track text, p_sim_gains jsonb DEFAULT NULL::jsonb | FUNCTION |
| public.set_rare_item | void | p_team_id integer, p_season text, p_item_id integer, p_rare boolean | FUNCTION |
| public.build_rclc_sim_gains | jsonb | p_team_id integer, p_season text, p_track text | FUNCTION |
| public.record_self_received | record | p_team_id integer, p_name_realm text, p_item_name text, p_track text, p_source text, p_note text, p_slot text, p_myth_top boolean, p_person_id integer, p_actor_uid uuid | FUNCTION |
| public.discord_character | int4 | p_discord_id text, p_team_id integer | FUNCTION |
| public.self_received_choices | record | p_player_id integer | FUNCTION |
| public.discord_received_items | record | p_discord_id text, p_team_id integer, p_search text DEFAULT NULL::text | FUNCTION |
| public.discord_submit_self_received | record | p_discord_id text, p_team_id integer, p_item text, p_track text, p_source text, p_note text DEFAULT NULL::text, p_slot text DEFAULT NULL::text, p_myth_top boolean DEFAULT false | FUNCTION |
| public.record_boe_found | int4 | p_team_id integer, p_player_id integer, p_name_realm text, p_item_name text, p_track text, p_note text, p_donate boolean, p_upgrade_rank text, p_finder_discord_id text | FUNCTION |
| public.boe_season_items | text |  | FUNCTION |
| public.discord_boe_characters | record | p_discord_id text, p_team_id integer | FUNCTION |
| public.discord_submit_boe_found | record | p_discord_id text, p_team_id integer, p_item text, p_track text, p_upgrade_rank text, p_character text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_donate boolean DEFAULT false | FUNCTION |
| public.record_character_sim | int4 | p_player_id integer, p_difficulty text, p_class_spec_id integer, p_source text, p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text, p_target_count integer, p_fight_length integer, p_results jsonb, p_person_id integer, p_actor_uid uuid | FUNCTION |
| public.discord_save_sims | int4 | p_discord_id text, p_team_id integer, p_player_id integer, p_class_spec_id integer, p_source text, p_report_id text, p_character_name text, p_character_realm text, p_simmed_at timestamp with time zone, p_fight_style text, p_target_count integer, p_fight_length integer, p_sims jsonb | FUNCTION |
| public.set_team_sims_reminder | void | p_team_id integer, p_channel_id text, p_weekdays integer[], p_time time without time zone, p_timezone text | FUNCTION |
| public.my_discord_dm_state | text |  | FUNCTION |
| public.person_owns_player | bool | p_person_id integer, p_player_id integer | FUNCTION |
| public.start_mplus_group | int4 | p_person_id integer, p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer | FUNCTION |
| public.mplus_group_path | text | p_team_id integer, p_group_id integer | FUNCTION |
| public.ask_mplus_join | void | p_person_id integer, p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer | FUNCTION |
| public.save_mplus_reminder | void | p_person_id integer, p_group_id integer, p_player_id integer, p_minutes integer | FUNCTION |
| public.create_mplus_group | int4 | p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer DEFAULT NULL::integer | FUNCTION |
| public.request_mplus_join | void | p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer DEFAULT NULL::integer | FUNCTION |
| public.set_mplus_reminder | void | p_group_id integer, p_player_id integer, p_minutes integer | FUNCTION |
| public.discord_start_mplus_group | int4 | p_discord_id text, p_player_id integer, p_role text, p_starts_at timestamp with time zone, p_dungeon_id integer, p_key_min integer, p_key_max integer, p_need_tank integer, p_need_healer integer, p_need_dps integer, p_armor_type text, p_note text, p_remind_minutes integer | FUNCTION |
| public.discord_request_mplus_join | void | p_discord_id text, p_group_id integer, p_player_id integer, p_role text, p_remind_minutes integer | FUNCTION |
| public.discord_set_mplus_reminder | void | p_discord_id text, p_group_id integer, p_player_id integer, p_minutes integer | FUNCTION |
| public.claim_mplus_reminders | record | p_limit integer DEFAULT 25 | FUNCTION |
| public.mplus_group_card_due | trigger |  | FUNCTION |
| public.names_hand_back_characters | trigger |  | FUNCTION |
| public.guild_public_name | record | p_guild_key text | FUNCTION |
| public.player_priority_places | record | p_player_id integer, p_season text | FUNCTION |
| public.set_guild_team_order | void | p_guild_id integer, p_team_ids integer[] | FUNCTION |
| public.my_guild_ids | _int4 |  | FUNCTION |
| public.my_guild_team_ids | _int4 |  | FUNCTION |
| public.person_guild_ids | _int4 | p_person_id integer | FUNCTION |

## Enums

| Name | Values |
| ---- | ------- |
| auth.aal_level | aal1, aal2, aal3 |
| auth.code_challenge_method | plain, s256 |
| auth.factor_status | unverified, verified |
| auth.factor_type | phone, totp, webauthn |
| auth.oauth_authorization_status | approved, denied, expired, pending |
| auth.oauth_client_type | confidential, public |
| auth.oauth_registration_type | dynamic, manual |
| auth.oauth_response_type | code |
| auth.one_time_token_type | confirmation_token, email_change_token_current, email_change_token_new, phone_change_token, reauthentication_token, recovery_token |
| net.request_status | ERROR, PENDING, SUCCESS |
| realtime.action | DELETE, ERROR, INSERT, TRUNCATE, UPDATE |
| realtime.equality_op | eq, gt, gte, ilike, imatch, in, is, isdistinct, like, lt, lte, match, neq |
| storage.buckettype | ANALYTICS, STANDARD, VECTOR |

## Relations

```mermaid
erDiagram

"public.attendance" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.attendance" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.audit_log" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.bis_requests" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.bis_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.item_bosses" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.rclc_loot" }o--o| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.rclc_loot" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.rclc_loot" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.rclc_loot" }o--o| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.mplus_exclusion_requests" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.mplus_exclusion_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_wcl_season_perf" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.player_wcl_season_perf" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_wcl_season_perf" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.players" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.players" }o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.players" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.players" }o--o| "public.raid_encounters" : "FOREIGN KEY (bonus_roll_encounter_id) REFERENCES raid_encounters(id) ON DELETE SET NULL"
"public.players" }o--|| "public.names" : "FOREIGN KEY (name_id, team_id) REFERENCES names(id, team_id) ON DELETE SET NULL (name_id)"
"public.priority_order" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id)"
"public.priority_order" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.priority_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_order" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.scoring" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.scoring" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.scoring" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_signups" }o--o| "public.classes_specs" : "FOREIGN KEY (swap_class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.season_signups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.season_signups" }o--o| "public.players" : "FOREIGN KEY (approved_player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.season_signups" }o--o| "public.team_members" : "FOREIGN KEY (reviewed_by) REFERENCES team_members(id) ON DELETE SET NULL"
"public.season_signups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.season_signups" }o--o| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL"
"public.season_signups" }o--o| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_signups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.self_received_requests" }o--|| "public.items" : "FOREIGN KEY (self_item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.self_received_requests" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.self_received_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_members" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_members" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id)"
"public.team_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.teams" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.streamers" |o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.streamers" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.notifications" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.notifications" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_zones" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.raid_encounters" }o--|| "public.raid_zones" : "FOREIGN KEY (zone_id) REFERENCES raid_zones(id) ON DELETE CASCADE"
"public.team_raid_progress" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_progress" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.item_preferences" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.item_preferences" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.item_preferences" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.item_preferences" }o--o| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.tier_token_map" }o--|| "public.items" : "FOREIGN KEY (resolved_item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.tier_token_map" }o--|| "public.items" : "FOREIGN KEY (token_item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.tier_token_map" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.boe_items" }o--o| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE SET NULL"
"public.boe_items" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.boe_items" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boe_items" }o--o| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.boe_listings" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boe_listings" }o--|| "public.boe_items" : "FOREIGN KEY (boe_item_id) REFERENCES boe_items(id) ON DELETE CASCADE"
"public.priority_conflict_dismissals" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.priority_conflict_dismissals" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_conflict_dismissals" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.player_equipped_gear" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.player_equipped_gear" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_order_confirmed_empty" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.priority_order_confirmed_empty" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_order_confirmed_empty" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.priority_stale_dismissals" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.priority_stale_dismissals" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.priority_stale_dismissals" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.priority_stale_dismissals" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.raid_schedule" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_schedule" }o--o| "public.forever_raids" : "FOREIGN KEY (forever_raid_id) REFERENCES forever_raids(id)"
"public.raid_schedule_exceptions" }o--o| "public.team_members" : "FOREIGN KEY (created_by) REFERENCES team_members(id) ON DELETE SET NULL"
"public.raid_schedule_exceptions" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_schedule_exceptions" }o--o| "public.forever_raids" : "FOREIGN KEY (forever_raid_id) REFERENCES forever_raids(id)"
"public.raid_rsvps" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_rsvps" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_rsvp_reminders_sent" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_rsvp_reminders_sent" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_signup_sheets" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.player_officer_notes" |o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.player_officer_notes" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_discord_config" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.track_bonus_ids" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.account_preferences" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.retired_url_keys" }o--o| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.retired_url_keys" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_grants" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.guild_grants" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id)"
"public.characters" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id) ON UPDATE CASCADE"
"public.main_swap_requests" }o--o| "public.players" : "FOREIGN KEY (approved_player_id) REFERENCES players(id)"
"public.main_swap_requests" }o--|| "public.players" : "FOREIGN KEY (from_player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.main_swap_requests" }o--o| "public.people" : "FOREIGN KEY (reviewed_by) REFERENCES people(id)"
"public.main_swap_requests" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.boss_groups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.boss_groups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.boss_groups" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.boss_groups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.raid_night_bosses" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_night_bosses" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.raid_night_bosses" }o--o| "public.people" : "FOREIGN KEY (confirmed_by) REFERENCES people(id) ON DELETE SET NULL"
"public.raid_night_bosses" }o--o| "public.team_raid_kills" : "FOREIGN KEY (skipped_for_kill_id) REFERENCES team_raid_kills(id) ON DELETE SET NULL"
"public.raid_night_lineups" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.raid_night_lineups" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_night_lineups" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.raid_night_lineups" }o--|| "public.raid_night_bosses" : "FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE"
"public.team_lineup_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_seasons" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_seasons" }o--|| "public.seasons" : "FOREIGN KEY (season_code) REFERENCES seasons(code)"
"public.team_invite_links" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.item_seasons" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.item_seasons" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.raid_night_participation" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.raid_night_participation" }o--|| "public.raid_night_bosses" : "FOREIGN KEY (team_id, raid_date, encounter_id, plan) REFERENCES raid_night_bosses(team_id, raid_date, encounter_id, plan) ON DELETE CASCADE"
"public.season_track_floors" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.team_raid_kills" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_kills" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_raid_kills" }o--|| "public.team_raid_reports" : "FOREIGN KEY (team_id, report_code) REFERENCES team_raid_reports(team_id, report_code) ON DELETE CASCADE"
"public.team_schedule_settings" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.removal_reasons" }o--o| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id)"
"public.removal_reasons" }o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id)"
"public.removal_reasons" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.removal_reasons" }o--o| "public.people" : "FOREIGN KEY (removed_by) REFERENCES people(id) ON DELETE SET NULL"
"public.names" }o--o| "public.team_members" : "FOREIGN KEY (claim_removed_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.names" |o--o| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.names" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_reports" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_raid_reports" }o--o| "public.people" : "FOREIGN KEY (kind_override_by) REFERENCES people(id) ON DELETE SET NULL"
"public.signup_item_preferences" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.signup_item_preferences" }o--|| "public.season_signups" : "FOREIGN KEY (signup_id) REFERENCES season_signups(id) ON DELETE CASCADE"
"public.guild_rank_permissions" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_rank_permissions" }o--|| "public.rank_permissions" : "FOREIGN KEY (permission, scope) REFERENCES rank_permissions(permission, scope)"
"public.team_rank_permissions" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_rank_permissions" }o--|| "public.rank_permissions" : "FOREIGN KEY (permission, scope) REFERENCES rank_permissions(permission, scope)"
"public.guild_ranks" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id)"
"public.guild_ranks" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id)"
"public.team_discord_posts" }o--|| "public.team_discord_config" : "FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE"
"public.team_discord_signup_sheets" }o--|| "public.team_discord_config" : "FOREIGN KEY (team_id) REFERENCES team_discord_config(team_id) ON DELETE CASCADE"
"public.discord_server_access" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.discord_post_queue" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_lineup_posts" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_recruiting" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_recruiting_spots" }o--o| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.team_recruiting_spots" }o--|| "public.team_recruiting" : "FOREIGN KEY (team_id) REFERENCES team_recruiting(team_id) ON DELETE CASCADE"
"public.guild_recruiters" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.guild_recruiters" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.team_application_starters" }o--|| "public.team_recruiting" : "FOREIGN KEY (team_id) REFERENCES team_recruiting(team_id) ON DELETE CASCADE"
"public.team_application_starters" }o--|| "public.application_starter_questions" : "FOREIGN KEY (starter_key) REFERENCES application_starter_questions(key) ON DELETE CASCADE"
"public.team_application_questions" }o--|| "public.team_recruiting" : "FOREIGN KEY (team_id) REFERENCES team_recruiting(team_id) ON DELETE CASCADE"
"public.recruit_applications" }o--o| "public.players" : "FOREIGN KEY (trial_player_id) REFERENCES players(id) ON DELETE SET NULL"
"public.recruit_applications" }o--o| "public.team_members" : "FOREIGN KEY (trial_team_member_id) REFERENCES team_members(id) ON DELETE SET NULL"
"public.recruit_applications" }o--o| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE SET NULL"
"public.recruit_applications" }o--o| "public.people" : "FOREIGN KEY (recruiter_person_id) REFERENCES people(id) ON DELETE SET NULL"
"public.recruit_applications" }o--o| "public.characters" : "FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE SET NULL"
"public.recruit_applications" }o--|| "public.team_recruiting" : "FOREIGN KEY (team_id) REFERENCES team_recruiting(team_id) ON DELETE CASCADE"
"public.recruit_notes" }o--o| "public.people" : "FOREIGN KEY (author_person_id) REFERENCES people(id) ON DELETE SET NULL"
"public.recruit_notes" }o--|| "public.recruit_applications" : "FOREIGN KEY (application_id) REFERENCES recruit_applications(id) ON DELETE CASCADE"
"public.recruit_events" }o--o| "public.people" : "FOREIGN KEY (actor_person_id) REFERENCES people(id) ON DELETE SET NULL"
"public.recruit_events" }o--|| "public.recruit_applications" : "FOREIGN KEY (application_id) REFERENCES recruit_applications(id) ON DELETE CASCADE"
"public.recruit_messages" }o--|| "public.recruit_applications" : "FOREIGN KEY (application_id) REFERENCES recruit_applications(id) ON DELETE CASCADE"
"public.recruit_reminders_sent" }o--|| "public.recruit_applications" : "FOREIGN KEY (application_id) REFERENCES recruit_applications(id) ON DELETE CASCADE"
"public.discord_find_ticket" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.discord_find_ticket" }o--o| "public.people" : "FOREIGN KEY (updated_by) REFERENCES people(id) ON DELETE SET NULL"
"public.season_enchant_slots" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_enchants" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_gems" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_crests" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_track_steps" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_vault_slots" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_vault_rewards" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_vault_rewards" }o--|| "public.season_track_steps" : "FOREIGN KEY (season, track, rank) REFERENCES season_track_steps(season, track, rank)"
"public.season_vault_raids" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_raid_bosses" }o--|| "public.season_vault_raids" : "FOREIGN KEY (season, instance_id) REFERENCES season_vault_raids(season, instance_id)"
"public.attendance_log_names" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_attendance_posts" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.raid_night_titles" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.news_posts" }o--o| "public.people" : "FOREIGN KEY (written_by) REFERENCES people(id) ON DELETE SET NULL"
"public.team_boss_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_boss_order" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_boss_role_targets" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_boss_role_targets" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_raider_order" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.team_raider_order" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.character_sims" }o--|| "public.classes_specs" : "FOREIGN KEY (class_spec_id) REFERENCES classes_specs(id)"
"public.character_sims" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.character_sims" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.character_sims" }o--o| "public.people" : "FOREIGN KEY (added_by) REFERENCES people(id) ON DELETE SET NULL"
"public.character_sim_results" }o--|| "public.character_sims" : "FOREIGN KEY (sim_id) REFERENCES character_sims(id) ON DELETE CASCADE"
"public.team_raid_fights" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_raid_fights" }o--|| "public.team_raid_reports" : "FOREIGN KEY (team_id, report_code) REFERENCES team_raid_reports(team_id, report_code) ON DELETE CASCADE"
"public.welcome_back" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.welcome_back" }o--o| "public.people" : "FOREIGN KEY (marked_by) REFERENCES people(id) ON DELETE SET NULL"
"public.welcome_back" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.welcome_back" }o--o| "public.people" : "FOREIGN KEY (welcomed_by) REFERENCES people(id) ON DELETE SET NULL"
"public.team_attendance_shares" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.season_mplus_dungeons" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"
"public.season_mplus_dungeons" }o--|| "public.mplus_dungeons" : "FOREIGN KEY (dungeon_id) REFERENCES mplus_dungeons(dungeon_id)"
"public.mplus_groups" }o--|| "public.players" : "FOREIGN KEY (leader_player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.mplus_groups" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.mplus_groups" }o--o| "public.mplus_dungeons" : "FOREIGN KEY (dungeon_id) REFERENCES mplus_dungeons(dungeon_id)"
"public.mplus_group_members" }o--|| "public.players" : "FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE"
"public.mplus_group_members" }o--|| "public.mplus_groups" : "FOREIGN KEY (group_id) REFERENCES mplus_groups(id) ON DELETE CASCADE"
"public.boss_setups" }o--|| "public.raid_encounters" : "FOREIGN KEY (encounter_id) REFERENCES raid_encounters(id) ON DELETE CASCADE"
"public.team_leave" |o--|| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.team_leave" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_leave" }o--o| "public.people" : "FOREIGN KEY (set_by) REFERENCES people(id) ON DELETE SET NULL"
"public.sync_link_codes" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.sync_devices" }o--|| "public.people" : "FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE"
"public.team_viserio_keys" |o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_viserio_keys" }o--o| "public.people" : "FOREIGN KEY (added_by) REFERENCES people(id) ON DELETE SET NULL"
"public.viserio_member_links" }o--|| "public.team_members" : "FOREIGN KEY (team_member_id) REFERENCES team_members(id) ON DELETE CASCADE"
"public.viserio_member_links" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.viserio_roster_queue" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.viserio_lineup_setups" }o--|| "public.team_viserio_keys" : "FOREIGN KEY (team_id) REFERENCES team_viserio_keys(team_id) ON DELETE CASCADE"
"public.staff_invites" }o--o| "public.people" : "FOREIGN KEY (accepted_by) REFERENCES people(id) ON DELETE SET NULL"
"public.staff_invites" }o--o| "public.people" : "FOREIGN KEY (decided_by) REFERENCES people(id) ON DELETE SET NULL"
"public.staff_invites" }o--o| "public.people" : "FOREIGN KEY (made_by) REFERENCES people(id) ON DELETE SET NULL"
"public.guild_discord_posts" }o--|| "public.guilds" : "FOREIGN KEY (guild_id) REFERENCES guilds(id) ON DELETE CASCADE"
"public.team_rare_items" }o--|| "public.items" : "FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE"
"public.team_rare_items" }o--|| "public.teams" : "FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE"
"public.team_rare_items" }o--o| "public.people" : "FOREIGN KEY (set_by) REFERENCES people(id) ON DELETE SET NULL"
"public.team_rare_items" }o--|| "public.seasons" : "FOREIGN KEY (season) REFERENCES seasons(code)"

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
"public.classes_specs" {
  integer id
  text class
  text spec
  text role
}
"public.item_bosses" {
  integer item_id FK
  text boss
}
"public.items" {
  integer id
  integer wow_item_id
  text name
  text slot
  text armor_type
  integer sort_id
  boolean is_placeholder
  text icon
  jsonb secondary_stats
  integer wcl_zone_id
  boolean is_ptr
  jsonb main_stats
  text weapon_subtype
  boolean is_boe
  text source
  boolean drops_myth_top
  text expansion
  boolean has_effect
  boolean has_socket
  text dungeon
  text crafting_profession
  boolean wear_needs_profession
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
"public.pending_roster" {
  integer signup_id
  integer team_id
  text season
  text signup_name_realm
  integer class_spec_id
  text class
  text spec
  text role
  text off_specs
  boolean main_swap
  text player_note
  text signup_officer_note
  timestamp_with_time_zone reviewed_at
  integer reviewed_by
  text swap_from_name_realm
}
"public.rnlsi" {
  integer player_id
  integer team_id
  text name_realm
  text role
  timestamp_with_time_zone last_award_at
  bigint raid_nights_since_last_item
}
"public.bis_demand_vs_awards" {
  integer team_id
  integer item_id
  text item_name
  text slot
  bigint demand_count
  text season
  bigint awarded_count
}
"public.priority_order_stale_entries" {
  integer priority_order_id
  integer team_id
  text season
  integer item_id
  text item_name
  text track
  integer rank
  integer player_id
  text name_realm
  timestamp_with_time_zone archived_at
}
"public.priority_order_gaps" {
  integer team_id
  text season
  integer player_id
  text name_realm
}
"public.season_loot_pace" {
  integer team_id
  text season
  integer season_week
  text track
  text slot
  bigint items_awarded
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
"public.raid_zones" {
  integer id
  integer wcl_zone_id
  text name
  text season FK
  boolean is_mini_raid
  integer sort_index
}
"public.raid_encounters" {
  integer id
  integer zone_id FK
  integer wcl_encounter_id
  text name
  integer sort_index
  integer cap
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
"public.priority_order_live_first_prios" {
  integer priority_order_id
  integer team_id
  text season
  integer item_id
  text item_name
  text track
  integer player_id
  text name_realm
  text boss
}
"public.priority_order_first_prio_counts" {
  integer team_id
  text season
  integer player_id
  text name_realm
  bigint first_prio_count
}
"public.priority_order_same_boss_conflicts" {
  integer team_id
  text season
  text track
  text boss
  integer player_id
  text name_realm
  integer item_id
  text item_name
  integer other_item_id
  text other_item_name
}
"public.priority_order_stale_after_heroic" {
  integer priority_order_id
  integer team_id
  text season
  integer item_id
  text item_name
  integer player_id
  text name_realm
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
"public.site_settings" {
  integer id
  boolean maintenance_mode
  text maintenance_message
  timestamp_with_time_zone updated_at
  jsonb gear_sync_last_cron_run
  jsonb gear_sync_last_officer_run
  boolean guild_creation_open
}
"public.incoming_roster" {
  integer signup_id
  integer team_id
  text signup_name_realm
  text class
  text spec
  text role
  text swap_from_name_realm
  text status
}
"public.tier_token_map" {
  integer id
  integer token_item_id FK
  text class
  integer resolved_item_id FK
  timestamp_with_time_zone created_at
  text season FK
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
"public.track_bonus_ids" {
  integer bonus_id
  text track
  smallint rank
  text season FK
  timestamp_with_time_zone created_at
}
"public.account_preferences" {
  bigint id
  uuid auth_user_id FK
  integer team_id FK
  text key
  jsonb value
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
"public.retired_url_keys" {
  bigint id
  integer guild_id FK
  integer team_id FK
  text url_key
  timestamp_with_time_zone retired_at
}
"public.people" {
  integer id
  uuid auth_user_id FK
  text discord_id
  timestamp_with_time_zone created_at
}
"public.seasons" {
  text code
  text display_name
  date starts_at
  date ends_at
  timestamp_with_time_zone created_at
  integer position
  text expansion
}
"public.guild_grants" {
  integer id
  integer person_id FK
  integer guild_id FK
  text grant_type
  timestamp_with_time_zone created_at
  text staff_rank
}
"public.site_admins" {
  integer id
  text discord_id
  uuid auth_user_id
  integer person_id
  timestamp_with_time_zone created_at
}
"public.guild_officers" {
  integer id
  text discord_id
  uuid auth_user_id
  integer person_id
  timestamp_with_time_zone created_at
}
"public.boe_managers" {
  integer id
  text discord_id
  uuid auth_user_id
  integer person_id
  timestamp_with_time_zone created_at
}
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
"public.item_seasons" {
  integer item_id FK
  text season FK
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
"public.season_track_floors" {
  text season FK
  text track
  integer item_level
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
"public.team_raid_kills_this_week" {
  integer team_id
  integer encounter_id
  text encounter_name
  text difficulty
  date raid_date
  text report_code
  integer fight_id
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
"public.signup_item_preferences" {
  integer id
  integer signup_id FK
  integer item_id FK
  text status
  text slot
  text note
  boolean synced_bis
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.rank_permissions" {
  text permission
  text scope
  integer position
  text__ default_ranks
}
"public.guild_rank_permissions" {
  integer guild_id FK
  text rank
  text permission FK
  text scope FK
}
"public.team_rank_permissions" {
  integer team_id FK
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
"public.discord_server_access" {
  integer person_id FK
  text server_id
  timestamp_with_time_zone verified_at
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
"public.discord_nudges_sent" {
  text discord_id
  text category
  timestamp_with_time_zone sent_at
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
"public.team_recruiting_spots" {
  integer id
  integer team_id FK
  text role
  integer class_spec_id FK
  text priority
  integer sort_order
}
"public.guild_recruiters" {
  integer guild_id FK
  integer person_id FK
  text code
  boolean active
  timestamp_with_time_zone created_at
  timestamp_with_time_zone updated_at
}
"public.application_starter_questions" {
  text key
  text group_name
  text label
  text prompt
  text answer_type
  integer max_length
  text__ choices
  boolean default_on
  boolean default_required
  integer sort_order
}
"public.team_application_starters" {
  integer team_id FK
  text starter_key FK
  boolean is_on
  boolean required
  text prompt
}
"public.team_application_questions" {
  integer id
  integer team_id FK
  text label
  text prompt
  text answer_type
  integer max_length
  text__ choices
  boolean required
  integer sort_order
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
"public.recruit_notes" {
  integer id
  integer application_id FK
  integer author_person_id FK
  text source
  text body
  timestamp_with_time_zone created_at
}
"public.recruit_events" {
  integer id
  integer application_id FK
  text kind
  integer actor_person_id FK
  text detail
  timestamp_with_time_zone created_at
}
"public.recruit_messages" {
  integer id
  integer application_id FK
  text discord_message_id
  text author_discord_id
  text author_name
  text body
  jsonb attachments
  timestamp_with_time_zone sent_at
  boolean in_officer_thread
}
"public.recruit_reminders_sent" {
  integer id
  integer application_id FK
  text reminder
  timestamp_with_time_zone due_for
  timestamp_with_time_zone sent_at
}
"public.discord_find_ticket" {
  text server_id
  text channel_id
  text message_id
  integer guild_id FK
  integer updated_by FK
  timestamp_with_time_zone updated_at
}
"public.season_enchant_slots" {
  text season FK
  text slot
  date counts_from
}
"public.season_enchants" {
  text season FK
  integer enchantment_id
  text name
  text slot
  boolean top_rank
  boolean tertiary
}
"public.season_gems" {
  text season FK
  integer wow_item_id
  text name
  boolean top_rank
  boolean epic
}
"public.season_crests" {
  text season FK
  text track
  text name
  integer statistic_id
  integer currency_id
  boolean capped
  date first_week
  integer weekly_increase
  text__ uncapped_sources
  date caps_lifted_on
}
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
"public.season_track_steps" {
  text season FK
  text track
  smallint rank
  smallint item_level
}
"public.season_vault_slots" {
  text season FK
  text vault_row
  smallint slot
  smallint needs
}
"public.season_vault_rewards" {
  text season FK
  text vault_row
  text difficulty
  integer encounter_id
  smallint from_level
  text track FK
  smallint rank FK
}
"public.season_vault_raids" {
  text season FK
  integer instance_id
  text name
}
"public.season_raid_bosses" {
  text season FK
  integer instance_id FK
  integer encounter_id
  text name
  smallint sort_order
}
"public.mplus_dungeons" {
  integer dungeon_id
  text name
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
"public.news_posts" {
  integer id
  text slug
  text title
  text category
  text summary
  text body
  text cover_path
  text cover_caption
  text version
  boolean pinned
  timestamp_with_time_zone published_at
  integer written_by FK
  timestamp_with_time_zone created_at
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
"public.character_sim_results" {
  bigint id
  bigint sim_id FK
  integer wow_item_id
  text item_name
  text slot
  integer item_level
  numeric pct_gain
  numeric dps_gain
  integer encounter_id
  integer catalyst_from
}
"public.team_raid_fights" {
  integer team_id FK
  text report_code FK
  integer fight_id
  integer encounter_id FK
  text difficulty
  boolean kill
  numeric_5_2_ boss_percentage
  numeric_5_2_ fight_percentage
  timestamp_with_time_zone started_at
  timestamp_with_time_zone ended_at
  integer last_phase
  boolean last_phase_is_intermission
  timestamp_with_time_zone created_at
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
"public.team_attendance_shares" {
  integer team_id FK
  date effective_from
  text status
  numeric_4_3_ share
}
"public.season_mplus_dungeons" {
  text season FK
  integer dungeon_id FK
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
"public.boss_setups" {
  integer encounter_id FK
  text role
  smallint raiders
  integer kills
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
"public.sync_link_codes" {
  bytea code_hash
  integer person_id FK
  text challenge
  text device_name
  text device_system
  timestamp_with_time_zone created_at
  timestamp_with_time_zone expires_at
  timestamp_with_time_zone used_at
}
"public.sync_devices" {
  bigint id
  integer person_id FK
  text name
  text system
  bytea key_hash
  timestamp_with_time_zone linked_at
  timestamp_with_time_zone last_used_at
  timestamp_with_time_zone unlinked_at
}
"public.forever_raids" {
  integer id
  text name
  integer max_players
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
"public.staff_invites" {
  integer id
  text code_hash
  text rank
  integer made_by FK
  timestamp_with_time_zone expires_at
  text status
  integer accepted_by FK
  timestamp_with_time_zone accepted_at
  integer decided_by FK
  timestamp_with_time_zone decided_at
  timestamp_with_time_zone created_at
}
"public.guild_discord_posts" {
  integer guild_id FK
  text kind
  text server_id
  text channel_id
  timestamp_with_time_zone updated_at
}
"public.team_rare_items" {
  integer team_id FK
  text season FK
  integer item_id FK
  boolean rare
  integer set_by FK
  timestamp_with_time_zone set_at
}
"public.discord_dm_checks" {
  text discord_id
  boolean can_dm
  timestamp_with_time_zone checked_at
}
"public.mplus_group_posts" {
  integer group_id
  text channel_id
  text message_id
  timestamp_with_time_zone refresh_at
}
```

---

> Generated by [tbls](https://github.com/k1LoW/tbls)
