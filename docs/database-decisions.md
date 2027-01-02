# Database Decisions Log

A running record of settled database/schema decisions and the reasoning behind them. Each entry links back to the GitHub issue comment with the full discussion -- this log is a summary and index, not a replacement for that context.

Issues carrying a decision are tagged with the `decision` label: `gh issue list --label decision --state all`.

An entry that changed the schema carries a line beginning `Shipped:` under its heading, naming the migration file that carried it (`YYYYMMDDHHMMSS_slug.sql`; more than one, separated by commas). An entry whose change has not shipped opens that line with `not yet` and names the issue that will ship it; one that shipped no migration opens with `no migration` (a convention, a doc, CI, app code) or `by hand` (applied outside a migration, naming the issue that records it). `scripts/ci/decision-log-check.js` fails a pull request whose line names a file that is not under `supabase/migrations/`, a misspelling and a rename included (#943). It proves the name, not the object: whether the object an entry describes is live is still the build's own query, because #250 below recorded four changes in the voice of fact and two of them never shipped.

Each heading's date is the real calendar date the decision was made. It is deliberately **not** taken from the accompanying migration's filename: those timestamps only have to increase monotonically, and have drifted well ahead of real time (the migration written on 2026-07-11 is named `20260726...`). Entries from 2026-07-12 through 2026-07-18 were dated that way by mistake and have been corrected to when they were actually committed. Since #927 new files are stamped by `npm run migration:new`, from the Eastern wall clock, and CI fails one that runs ahead of it, so the drift stops here rather than being corrected after the fact.

---

## 2027-01-01 -- Only people in the guild can sign up for a season (#2366)

Shipped: 20270101193928_season_signup_guild_only.sql

A signup needs no approval and goes on the roster when the season starts. Since #1699 a place on a team opens the guild's data, so any Discord account could have signed itself in.

- **`declare_season_signup()` and `submit_season_signup()` ask `my_guild_team_ids()`**, as `claim_name()` does. Unlike a claim, an ended place on the team is not enough: a raider who was removed comes back through an invite link or an officer first. The old site's function stays, with the check, while going back to that site is possible.
- **Closing signups asks again.** Someone can leave after signing up, so `signup_promotion_plan()` skips a signer who is not in the guild with the reason `not_in_guild`. It covers a leader closing by hand and the season starting. The signup stays as it is and the officers are told, as for the other skipped ones.
- **A character new to the roster has to be the signer's own.** An unclaimed character on the roster makes its owner a member at their next Battle.net sign-in, so a raider could bring in a stranger by naming the stranger's character (found in the fresh-agent review of PR #2404). The plan skips it with the reason `not_their_character`. The check is there, and not in the signup functions, because `update_own_signup()` lets the name be retyped later. A character already on the roster still stays.
- **An officer's approval does not get past that.** An approved signup is skipped too. An officer who wants them on the team sends the invite link, which puts them in the guild.
- **A signup with no account on it is skipped.** Nothing shows whose it is. None was waiting on production on 2027-01-01.
- **`person_guild_ids(person_id)` now holds the rule, and `my_guild_ids()` calls it.** The season start runs with nobody signed in, so it can't ask about "me". `in_guild()` was not used: it leaves out guild jobs, so a BoE manager could have signed up and then been skipped.

## 2026-12-30 -- A guild chooses the order its teams are listed in (#2372)

Shipped: 20261230115213_guild_team_order.sql

The team switcher and Guild settings listed teams by id and Join us by name, and nobody could change either (Kat, 2026-12-30).

- **`teams.sort_order`, null until a guild moves a team.** Every list reads `sort_order` with nulls last, then `id`, so the switcher is unchanged on the day it ships and a new team goes last without `create_team()` knowing about it.
- **`set_guild_team_order(guild_id, team_ids)` saves the whole list**, archived and unlisted teams included. A list that doesn't name every team once is refused, so a page opened before a team was added can't save over it.
- **It asks for `rename_archive_teams`**, like the other changes on that page, instead of a new permission.
- **No unique rule on the number.** Only this function writes it, and ties fall back to `id`.

## 2026-12-29 -- A guild's tables are for its members (#1699)

Shipped: 20261231132327_guild_tables_members_only.sql

The old site read 50 tables signed out. The new app is for members (#1264), so when it goes live 26 of them close. The other 24 are reference data, the same for every guild, and stay open. The sorting is on [#1286](https://github.com/katogaming88/WGA-Raid-Hub/issues/1286#issuecomment-6475090889).

- **20 tables go to the members of the guild.** A member is anyone with a rank above Member, a current place on one of its teams, or a job the guild gave them. The first alone would miss raiders, the second would shut out people who run the guild without raiding, and the BoE manager can be neither.
- **Six go to the team's officers**, and a raider also reads their own rows of three of them: the priority order, the sims and the sims' results.
- **An officer here is `view_loot` or `manage_loot`, not only the permission that writes the table.** The issue said the writing permission, but the team grid offers "View wishlists, priority order and loot history" by itself, and Assistants hold it by default. The writing permission alone would have emptied the Priority page for them. `view_loot` also carries the guild grid's "See every team".
- **Site admins read everything; a Moderator or Support does not**, as in every other rule.
- **The signed-out grant goes too**, so a read is refused instead of coming back empty.
- **`incoming_roster` follows (#503)**: signed in, and in the guild. It runs as its owner, so its filter is the only thing between one guild's signups and another's.
- **A claim is not a way in.** `claim_name()` and `claim_character()` made a place on the team for any Discord account, and that place now opens the guild's data, so a stranger could guess a Member's number and read everything (found in the fresh-agent review of PR #2365). Both now refuse a caller who is neither on the team nor in the guild; the invite link, an officer, or a Battle.net character already on the roster is how someone new gets in.
- **It ships in the same merge as the new site** (Kat, 2026-12-31), since the old site stops working signed out when it runs. The migration applies a few minutes before the new site uploads. The way back is a migration that adds the open rules again; its SQL is in the pull request.

## 2026-12-29 -- A raider's places in the priority order come from a function (#1699)

Shipped: 20261229211757_player_priority_places.sql

A profile says "#2 of 5" beside each BiS pick. The app worked that out from everyone's rows for the item, and at go-live `priority_order` closes to a raider's own rows and the team's officers, which would turn every place into "#1 of 1".

- **`player_priority_places(player_id, season)` returns the character's place and the length of each list, and never who else is in it.** The place is counted, not read from `rank`, because removing a raider leaves gaps in the ranks.
- **It answers the character's own raider, anyone with `view_loot` or `manage_loot` on the team, and site admins.** Anyone else gets no rows, as the table's own rules would give them after go-live.
- **It ships before the rules change**, so the app is already using it when the table closes.

## 2026-12-29 -- The public apply pages get the guild's name from a function (#2328)

Shipped: 20261229135317_guild_public_name.sql

The apply pages are open to anyone, but at go-live signed-out visitors lose direct reads of `guilds` and `teams` (#1699). The page still has to say whose teams it lists.

- **`guild_public_name(guild_key)` returns the guild's current key and name, and nothing else.** It is SECURITY DEFINER and open to `anon`, like `team_recruiting_page()`. No row means no guild has that address, so the page can say Page not found.
- **It looks the guild up through `resolve_address()`**, so capitals and a retired key keep working in links already posted.
- **Not a column on `team_recruiting_page()`**: that returns one entry per team, so a guild with no team listed would have no name.

## 2026-12-28 -- The addon export names every raider on the team (#2333)

Shipped: 20261228190326_export_names_whole_team.sql

`build_rclc_export()` listed only raiders with a BiS pick under `players`. The addon reads that list as who the data is for, so a raider with no picks was skipped by the leader's sync and kept their old lists.

- **`players` now starts from the team's active characters**, with an empty `{}` for one with no picks, on both tracks. Archived characters stay out. A member with no character is left out, as there is no name for the addon to match.
- **No new key and no change to `formatVersion`.** An entry could already be missing any slot, so an empty one reads the same way. `build_rclc_sync_export()` wraps this function, so the Sync app gets the names too.
- **A Council team with only sim gains now has a list of names**, so the addon sends it the ordinary way (lists, then gains) instead of the sims-only message (addon #129). Tried against the addon's own sync code: the gains arrive and old lists go. The import message counts raiders and "0 priority item(s)" instead of saying "sim gains only".
- **An export with nothing marked is now accepted, where the addon used to refuse it as empty.** At the start of a season, the first Sync import clears last season's lists in game, where they used to stay until someone marked a BiS pick or a list was saved. One BiS pick on the team already did the same. Pasting an export for a season with nothing marked clears the BiS picks; pasting the right one brings them back.
- Checked on a copy of production, every team, season and track (36 exports): the priority lists and every pick are unchanged, and each team's names match its active roster.

---

## 2026-12-28 -- An item names its dungeon or profession, and whether wearing it needs one (#2222)

Shipped: 20261228143239_item_origins.sql

The wishlist tagged an item "Crafted" or "M+" and nothing else, so a raider could mark a piece only an Engineer can equip, and could not see which dungeon to run.

- **`items.dungeon`** (Kat, 2026-12-28): the dungeon an M+ item drops in, only on a dungeon item (`items_dungeon_source_only`). One name is enough: none of the 413 items drops in two. It is text, not a link to `mplus_dungeons`, because the dungeon list carries names and no ids.
- **Two more columns for crafted items:** `crafting_profession` and `wear_needs_profession`. No item in the catalog needs a different profession from the one that makes it, so a yes or no is enough.
- **Both or neither, and only on a crafted item** (`items_profession_crafted_only`). Null means not read yet, so a missing answer never reads as "anyone can wear it".
- **The migration fills the 413 dungeon and 97 crafted items already on production**, from the lists in the repo and, for the wear requirement, each crafted item's Wowhead tooltip. Four need the profession, all Engineering headgear. `scripts/dungeon-items-sql.js` fills all three for a new list, and the season catalog report names an item without its dungeon or profession.
- **A boss's place comes from `season_raid_bosses`**, matched by name, so nothing new is stored for the raid order. Season 1 has no rows there, so its bosses sort by name.

---

## 2026-12-27 -- The Sync export's Sidegrade list holds raid items only (#2314)

Shipped: 20261227104642_sync_export_sidegrade_raid_only.sql

On the Priority system `build_rclc_export()` listed every item a raider marked Sidegrade, dungeon drops and crafted pieces too. The loot council can never hand those out, and the addon's "Wishes in this slot" popup showed them.

- **The `side` step now has the `from_raid` filter** that the Wishlist system's lists and the notes already had: `source = 'raid'` and not a placeholder. Tier tokens are raid items, so they stay.
- **The marks themselves are untouched.** They still show on the raider's wishlist on the site.
- **A pasted import doesn't remove entries the addon already saved.** On the Priority system a paste only updates the items it carries. An import from the Sync app replaces the whole list, so it does.
- Checked on a copy of production: 74 dungeon and crafted entries leave the Heroic export and 75 the Mythic, across all teams and seasons. Every raid item's entry is unchanged.

---

## 2026-12-26 -- The Sync export sends sim gains for items marked Sidegrade (#2289)

Shipped: 20261226220732_sync_export_sidegrade_sims.sql

On the Priority system `build_rclc_sim_gains()` sent a gain only for a raider ranked on the item. An item marked Sidegrade is never ranked, so the loot council could not compare it with a BiS pick in game.

- **A Sidegrade mark now counts like a rank** for which gains are sent: the raider's `ok` row in `item_preferences`, for that item and season. The rules for difficulty, out of date, setups and other specs' sims (#2288) apply to it as they do to a ranked item. An item marked Pass, or marked BiS but not ranked, still sends none. An item marked BiS in one slot and Sidegrade in another is BiS, as in `build_rclc_export()`.
- **In the same keys, not a new one.** The export already names who marked an item Sidegrade (`<track>_sidegrade`, #1553), so `formatVersion` stays 1.
- **Someone who already has the item still sends a gain**, as for ranked items. The lists are what leave them out.
- Marks are on the item itself, not per difficulty, so the gain goes out on each track the raider has a sim for.
- Checked on a copy of production with all six teams on the Priority system: 26 gains before, all unchanged, and 28 added, every one for an item its raider marked Sidegrade.

---

## 2026-12-26 -- The Sync export sends every spec's sim gains (#2288)

Shipped: 20261226182619_sync_export_other_specs.sql

`build_rclc_sim_gains()` read only the roster spec's sims, so a raider whose only sim is for another spec showed nothing in game, while the Priority page shows it greyed beside their mark.

- **Two new keys beside `gains` and `outOfDate`**, which are unchanged: `otherSpecs` (item, then raider, then spec name, to the gain) and `otherSpecsOutOfDate` (raider to a list of specs). An addon that does not know them ignores them, so `formatVersion` stays 1, and the Sync app copies the whole `sims` part already.
- **Apart, not mixed into `gains`**, because another spec's gain is information only and must never be sorted on.
- **The spec's name is the label.** It is unique within a class, and the addon knows the raider's class. A sim for another class is left out: `record_character_sim()` refuses one, so it could only be left over from a roster change. A raider with no roster spec sends nothing, as before.
- **The same rules per spec**: setups, weights, out of date, upgrade level, and which items are sent. On the Priority system that is still only raiders ranked on the item. The test that holds this function to the Priority page's `trackGains()` now compares its `others` too.
- **Size:** about 1 MB, built in 0.3 to 1.4 seconds locally, if all 21 of Phoenix's raiders simmed every spec on 250 items at two difficulties. Phoenix's real Mythic part is 1.6 kB.

---

## 2026-12-26 -- The Wishlist system's export carries marks, never ranks (#1564)

Shipped: 20261226123255_wishlist_export.sql

On a team whose loot system is Wishlist, officers decide from the raiders' marks. `build_rclc_export()` reads `team_settings.config.lootSystem` and, for `wishlist`, returns another `priority` map. Every other team's export is unchanged.

- **A top-level `"system": "wishlist"`** tells the addon how to read the lists. No other team carries the key, so a missing one means ranks.
- **Each raid item someone marked has three keys per track** (`H` shown, `M` the same): `H` is always `[]`, `H_status` maps each raider to `bis` or `ok`, and `H_received` names who marked it and already has it on that track or better.
- **Notes sit in a top-level `notes` map**, item then raider, not inside `priority`. Only the author and officers may read a note, and the addon shares its whole `priority` table with the raid (found in review of PR #2310). An addon that doesn't know the key ignores it.
- **The empty `H` is on purpose.** The addon replaces an item's list when one is there, so an import clears that item's ranks from before the team switched, even in an addon that does not know the new keys. An item nobody marked is not in the export; clearing its old ranks is the addon's part (addon #79).
- **Who already has the item keeps their mark.** Left out, as on the ranked list, they would read as "Not on wishlist" in game. Whether they have it is a fact beside the mark, for the officers to weigh.
- **No `H_sidegrade`**: it names Sidegrade raiders who are not ranked, and here nobody is.
- **One rule for "already has it"**: it moved out of the Sidegrade list into a `marks` CTE that both now read.
- **On a Wishlist team only a main-spec award counts as having the item** (`loot_award_counts_as()`), as on the Priority page. The ranked export keeps its older rule, where every award counts when the team has no button list.
- **`priority_order` is neither read nor changed**, so switching back to Loot priority brings the saved orders back as they were.

---

## 2026-12-26 -- An M+ group's Discord post is a card that keeps itself up to date (#2304)

Shipped: 20261226114753_mplus_group_cards.sql

- **`mplus_group_posts` remembers which Discord message is a group's card**, one row per group. It is a table of its own, with no foreign key to `mplus_groups`, because the row has to outlive a deleted group until the bot has removed the message.
- **Triggers mark a card due (`refresh_at`)**, rather than each function doing it: a group also goes when its leader's character or its team is deleted, and no function runs then. Only a change to who is in the group counts; asking, being declined and reminders don't touch the card.
- **The bot's run every minute edits what is due**, drawing the card from the group as it is then. Once up to date, `refresh_at` is the group's start, so the card says it has started; after that it is null. A change made during an edit leaves the card due again.
- **Quiet hours hold the first post, not the edits**: an edit pings nobody.
- **A card someone deleted in Discord is left alone**: its row goes and it is never posted again.
- Groups posted before this shipped keep their one-line post.

---

## 2026-12-25 -- A raider clearing their own RSVP posts too (#1922)

Shipped: 20261225142325_rsvp_clear_posts.sql

`set_own_rsvp()` (the site) and `discord_set_rsvp()` (the signup sheet) queue a post when a clear removed an answer, with the payload an officer's clear already had (#2056) minus `setBy`. Clearing with nothing set posts nothing. In a batched post the raider's last answer still wins, so an answer given and taken back between two posts shows as the clear.

---

## 2026-12-25 -- M+ Groups in Discord (#1889)

Shipped: 20261225125143_mplus_discord.sql

A raider can get a direct message before their M+ run, a new group posts one line in the team's channel, and `/mplus start` and `/mplus find` make and join the same groups as the page.

- **The reminder is two columns on `mplus_group_members`**, `remind_minutes` and `reminded_at`, since it belongs to one character in one group and goes when they leave. It is sent only while they are a member, so someone still waiting or turned down hears nothing.
- **A reminder is marked sent before it goes out**, so two runs can't send it twice. The bot takes one at a time, so each is checked against who is in the group at that moment. When Discord doesn't answer, it is given back and tried again a minute later, until the run starts; giving back matches the time it was taken, so it can't undo a later reminder. When Discord refuses it, it isn't tried again. After three with no answer it stops and gives them back. If the bot itself stops while holding any, those are lost, three at most: losing a reminder was judged better than one sent every minute because the save after it keeps failing.
- **`discord_dm_checks` remembers whether the bot's last message to an account got through.** Discord has no way to ask; the only test is to send one. So the first time someone turns a reminder on, the bot sends a short hello, and the page says so when it was refused. It is keyed by Discord id, not person, as a person can change accounts.
- **The rules live in one place**, as for `/raider received` (#1744), `/boe found` (#1745) and `/raider sim` (#1891): starting a group and asking to join moved into functions that take the person as an argument. The site's functions pass the signed-in person, the bot's pass the person behind the Discord account.
- **New groups are a sixth kind in `team_discord_posts`, `mplus_groups`**, sent through the post queue, so quiet hours apply. A post held past the group's start is dropped, and deleting a group drops its waiting post.
- **A team with M+ turned off can't start a group or ask to join one**, from either place. The page was already hidden; the functions now refuse too. A leader with the page still open can still answer requests sent before.

---

## 2026-12-24 -- The sims reminder in Discord (#1891)

Shipped: 20261224225144_sims_reminder_post.sql

On the days and at the time a team picks, the bot tags the raiders who need a sim. Nobody needing one posts nothing (Kat, 2026-10-18).

- **It is a fifth kind in `team_discord_posts`, `sims_reminder`**, not keys in `team_settings.config` with the other sim settings: the row already carries a channel, a time, a zone and "last posted", and changing the team's server clears it. `post_weekdays` is new, since this post can have several days and the weekly lineup has one.
- **Whoever may change the team's Discord settings sets it**, though its card sits on Settings > Loot > Sims, where the rest is the team leader's. The channel list is only readable with that permission.
- **`post_done_on` is the last posting day dealt with**, posted or nobody to tag. The bot moves it on before it posts, so two runs at once can't tag people twice; a post that fails before anyone is tagged gives the day back and is tried again for a day.
- **Saving never posts at once.** A time already past today counts as dealt with, as does a day it already posted.
- **Who needs a sim is the Priority page's Missing sims rule**, moved to `_shared/sims.ts` as `missingSims()` so the page and the post can't disagree. It is now asked per difficulty, not per loot track, so the reminder covers Normal when a team needs it. With "Need one per difficulty" off, an up-to-date Normal sim now counts on the page too, as the setting says.

---

## 2026-12-24 -- A sim added from Discord: /raider sim (#1891)

Shipped: 20261224210116_discord_raider_sim.sql

A raider can paste a Raidbots or QE Live link into `/raider sim` in Discord instead of opening their profile.

- **The save rules live in one place**, as for `/raider received` (#1744) and `/boe found` (#1745): they moved from `save_character_sim()` into `record_character_sim()`, which takes the person and account as arguments. `save_character_sim()` keeps its own check of who may save. Nothing changes for either site.
- **The report is read and checked by the app's own code.** `sims.ts` and `simSettings.ts` moved to `supabase/functions/_shared/`, since a function can't deploy the app's files, and the app imports them from there. So a report the profile turns away, the bot turns away with the same words.
- **The bot reads the report itself**, where on the site the raider's browser does.
- **Every difficulty in a report saves together or not at all.** The site saves them one at a time and can stop halfway, with the page there to show it; a command has one reply.
- **Only the raider's own active character on the team.** Officers can add a sim for someone else on the site, not here. With two characters on a team, it goes to the one the report names.
- **A team with loot switched off takes no sims**, as its profiles show none.
- **The service role may now write the two sims tables**, which it could only read: the bot's functions run as it, not as the owner (the `/raider leave` shape, #1985).

---

## 2026-12-24 -- A BoE find reported from Discord: /boe found (#1745)

Shipped: 20261224150130_discord_boe_found.sql

A raider can report a BoE they found with `/boe found` in Discord, before it goes in the guild bank.

- **The report rules live in one place**, as for `/raider received` (#1744): they moved from `submit_boe_found()` into `record_boe_found()`, which takes the roster character and the finder's Discord id as arguments. `submit_boe_found()` looks the character up by name and passes on the signed-in account's id. The command links only a roster character the raider holds, so a saved character whose name someone else holds on the roster stays unlinked. Nothing changes for either site.
- **Track and upgrade rank are required.** The issue called them optional, but every report has needed both since #865.
- **The character is always the raider's own**: one on the team's roster, or one saved from their Battle.net, so an alt that found the item can be named. Left out, it is their character on the team, and with two there the command asks which.
- **Only this season's BoEs**, the list the form offers. Unlike the form's function, a name outside it is refused, since the command has no other way to catch a typo.
- **The found post is `boe-webhook`'s**, called by the bot once the find is saved, so the channel rules and the one-post-per-find claim are the same as the site's.

---

## 2026-12-24 -- Mark Received from Discord: /raider received (#1744)

Shipped: 20261224131537_discord_mark_received.sql

A raider can report an item from outside guild raids with `/raider received` in Discord, instead of opening their profile.

- **The report rules live in one place.** The bot runs on the service role with no signed-in user, so it can't call `submit_self_received()`, which takes the caller from `auth.uid()`. The rules moved into `record_self_received()`, which takes the person and account as arguments, and `submit_self_received()` now passes on the signed-in caller, the shape `/raider leave` used (#1985). Nothing changes for either site.
- **A Discord report counts the way a site report does** (Claude, 2026-12-24). The issue said an officer approves each one, but the site has saved a raider's own report at once since #406; only Other, or a note that mentions a raid, waits for an officer. The Discord account proves who the raider is, so the command follows the same rule.
- **The database decides which items the command offers**, in `self_received_choices()`: the profile's season rule (`inSeason()` in `lootPriority.ts`) repeated in SQL. The bot can't import the app's code, and Discord allows 3 seconds for the item box, so one read of 25 rows beats sending the bot the catalog. The report is checked against the same list, so an item from another season is refused.
- **A tier token shows as the piece it becomes** for the raider's class and is saved as the token, which is what wishlists and priority lists hold. Other classes' tokens and pieces are left out.
- **M+, Crafted and Catalyst stand-ins are offered only for the slots the raider picked them for**, since the slot is what tells two apart.
- **The live season only.** Gear a raider receives today is this season's, whichever season the team has open for wishlists.
- **Someone with two characters on the team is sent to the site** (CodeRabbit on PR #2291). We Go Forever's join link allows it, and the command has no character box.
- **The audit row names the person when they have no site account** (`detail.person_id`), since `actor_id` is then empty.
- **A team with received item requests turned off is refused**, as its profiles have no Mark received button.

---

## 2026-12-23 -- Sim gains in the Sync export (#1991)

Shipped: 20261223175713_sync_export_sim_gains.sql

The addon's voting window had no sim gains: the Sync export carried only ranked lists, BiS picks and wishlist marks. Council with sims (#2242) needs them most, since its teams have no ranked list at all.

- **Rebuilt in SQL, not moved** (Claude, 2026-12-23). The Priority page keeps `setupGains()` and `trackGains()` in `app/src/sims/sims.ts`; `build_rclc_sim_gains()` repeats the same rules. Moving the page onto the database too would mean a rewrite of a working page before go-live. They are held together by a test, `tests/rls/sync-export-sims.test.js`, that runs the page's own functions on the same seeded team and compares the numbers.
- **Who gets a gain:** every raider with a sim for their roster spec on Council with sims (Kat, 2026-12-19, on #2242); only raiders ranked on the item on the Priority system; nobody on Loot council or Wishlist.
- **A new `sims` key on each track, beside what `build_rclc_export()` returns,** not inside its `priority` entries. The pasted `/rcpl import` string is still `build_rclc_export()` alone, so sims never reach it. An addon that does not know the key ignores it, so `formatVersion` stays 1.
- **Out of date is one list per track** (`outOfDate`), not a flag on every gain: it is a property of the raider and difficulty, not the item, and the list keeps the export smaller.
- **Size:** a full team simmed on every item, worst case 25 raiders by 250 items by two tracks, is 477 kB and builds in under 100 ms locally. Real sims only list items the spec can use, so real exports are smaller.
- **Not SECURITY DEFINER.** It checks View loot on the team as `build_rclc_export()` does; `sync_export()` runs it as the device's owner.

---

## 2026-12-18 -- One season open for wishlist editing at a time (#2206)

Shipped: 20261218165027_one_open_wishlist_season.sql

A team could have wishlist editing open for several seasons at once, and a raider with the individual unlock (`players.wishlist_allowed`) could edit any season, open or not. With Season 3 open, those raiders could still change Season 2's picks.

- **One season open per team** (Kat, 2026-12-18), held by a unique index on `team_seasons (team_id) where wishlist_open`. `set_team_season()` closes the season that was open in the same step.
- **Opening a season ends every individual unlock on the team** (Kat, 2026-12-18), archived characters included, so none comes back with a returning raider. One audit row, `Wishlist Unlocks Cleared`, names them.
- **The unlock means the live season, and only while no season is open** (Kat, 2026-12-18). A row with no season now opens for nobody; only an unlock opened those before.
- **A trigger refuses an unlock while a season is open**, `players_wishlist_unlock_needs_closed_seasons`, rather than a check in each writer: the unlock is a plain update on `players`. It also looks when a character moves to another team.
- **`set_team_season()` locks the team's row when it opens a season, and the trigger takes a share of that lock.** Without it an unlock saved in the same moment would outlive the opening, and come back to life when the season closed. It then clears the unlocks before it touches `team_seasons`, the order `promote_season_signups()` and `close_started_season_signups()` lock in, and the trigger skips an unlock that was already on; either way round could deadlock (fresh-agent review).
- **Data at the merge**: Sandbox had Season 2 and Season 3 open and keeps Season 3. The unlocks end on both teams with a season open: 11 on Phoenix (6 on the roster) and 9 on Hellfire Rollers (6 on the roster). Hellfire's open season is the live one, so nobody there loses anything they can edit today. These audit rows name the raiders but no officer, since no one pressed a button.
- **Settings offers only the live season and later ones** (CodeRabbit on the PR): opening a finished season would now close the live one, and raiders can't put a wishlist on it. One already open stays listed so it can be closed.
- **A season left open after it ends still counts as open**, so an officer closes it before unlocking one raider.

---

## 2026-12-18 -- Everyone on a roster with a character has a Member (#2201)

Shipped: 20261218112613_member_gets_a_name.sql

The new Roster tells someone with no Member (`names` row) "You don't have a Member yet" and offers to make one. The old roster put characters straight onto memberships, so that was everyone on the three real teams: 48 people, each of whom could have made a second, empty roster spot.

- **Fill in the Names** (Kat, 2026-12-18), rather than change only the page's check. As its own merge before cutover, not on switch day.
- **One trigger, `players_member_gets_name`**, rather than a call in each of the six functions that put a character on a member. It is the shape #1485 used for unclaimed characters, and it also covers claims, the Battle.net import and an officer's re-add. It runs after `players_claim_takes_member`, so someone claiming a character takes over the Member it already had.
- **The label** is the main's nickname, else its character name; `free_name_label()` settles a clash by adding the realm. The main is the character `team_members.name_realm` names, else the earliest joined. The role stays blank, as `create_own_name()` leaves it.
- **Left alone**: members with no active character (the box is right for them), ended memberships, and anyone who holds a Name already. An officer's Remove claim still leaves that person with no Name until it is assigned again, or they next get a character (changed by #2346: their own characters now get them one at once).
- **A bare Name an officer typed ahead is not matched by its label.** Someone who adds a character without claiming it first gets their own, and the officer assigns or deletes the typed one. The invite link asks for the name before the character, so this is only for someone who skips that step.
- **The Name is a copy, made once.** The new Roster shows it ahead of the nickname, so a nickname changed on the current site after this, or a later main swap, does not change it; an officer renames the Member. The recruiter list and the other pages that name a person by their Name show the new one too.
- **Declined (fresh-agent review): a lock for two people adding the same new character within about 3 ms**, such as a raider's Add character and an officer's hand add. The Name and the character are written in opposite orders there, so Postgres can stop one of them with "deadlock detected". The other goes through, nothing is half written, and a retry gets the normal "already on this roster". Same reasoning as the two declined on #1485. The fix, if it is ever seen, is `players_unclaimed_get_member()` taking its per-character advisory lock for linked characters too.
- **Known (fresh-agent review)**: after the current site's Remove claim, the old holder keeps a Name with no character. It already happened to anyone holding a Name, and that site goes at cutover.

---

## 2026-12-18 -- Loot-only names are marked, and the Archived tab leaves them out (#2196)

Shipped: 20261218103715_players_loot_only.sql

`import_rclc_loot()` makes an already-archived `players` row for a loot name that matches nobody on the team. On Phoenix 71 of 107 archived rows were these, beside real departures on the Archived tab.

- **Hidden from the Archived tab, kept in loot history** (Kat, 2026-12-18).
- **A column, `players.loot_only`, not a guess from the data**: some real early departures also have no join date or member. The import sets it when it makes the row.
- **Rows on file marked by where they came from**: the import's own audit entry carries the same transaction time as `archived_at`, and the one-time script of 2026-07-08 wrote all its rows at one instant. 77 rows on production, 71 on Phoenix and 6 on Hellfire Rollers. Some have no loot rows left; they are marked too.
- **Three rows from the 2026-07-08 script are left alone**, since each was later linked to a current member as their old character (Xyorill, Flamess, Inquizical).
- **A trigger clears it**, `players_loot_only_ends`, when `archived_at` is cleared, so every way onto the roster is covered, or when the row is linked to a member (CodeRabbit on the PR), matching the three above. An update can never set it, so someone archived after being on the roster always shows.

---

## 2026-12-17 -- Record on older find puts the newer find back to Found (#1519)

Shipped: 20261217234946_boe_sale_resets_newer_find.sql

When two finds of one item at one rank are open and the newer one's listing sells, the guild's rule records the sale on the older find (#1518). The newer row was left at Listed with nothing on the auction house, and officers could not fix it: `boe_revert()` refuses a Listed row that has listing rows.

- **One call** (Kat, 2026-11-22): `boe_record_sale()` takes an optional `p_from_id`, the row the officer pressed Record Sale on. When that row is Listed, the same transaction records the sale on the older find and puts the newer one back to Found, so neither half can happen alone. A Found row is left as it is.
- **Listing history kept**: the newer find's `boe_listings` rows stay, each with its price and date. Found is what the next Record Listing starts from.
- **Undo Sale** on the older find reverts that sale as before and leaves the newer find at Found.
- **`boe_revert()`'s "Delete the listing rows first" refusal stays** for its own case; this path never goes through it.
- The reset writes its own `BoE Reverted` audit row on the newer find, saying why.
- **Only a newer find of the same item** (CodeRabbit on the PR): same guild, same name and track, the same rank or one not recorded, and the sold row found first, the pair the Record Sale warning offers. Any other row is refused, so the call can never reset an unrelated listing. A starting row that is already Sold, Paid or Retired is refused too (fresh-agent review): from a stale page, the sale was most likely recorded already. Both rows are locked lowest id first, so two calls on one pair from opposite ends cannot deadlock.
- **Not guarded: a relist in the same moment.** If another officer records a new listing on the newer find just before the sale lands, that listing is reset too. It needs two officers on one row within a second; the officer would see it at Found and list it again.

[Full discussion -> #1519](https://github.com/katogaming88/WGA-Raid-Hub/issues/1519#issuecomment-7081796942).

---

## 2026-12-16 -- Each guild picks its BoE channels, and the bot posts there (#1087, #1695)

Shipped: 20261216160820_guild_discord_posts.sql

The BoE Found and BoE Sold channels were two webhook URLs among the Edge Function secrets, one pair for the whole site. The issue, written when the site had one guild, planned a one-row `guild_discord_config`. `guild_discord_posts` holds a row per guild and kind of post instead, as `team_discord_posts` does per team.

- **Picked on Guild settings, in this same change** (Kat, 2026-12-16), from the channels of the servers the guild's teams already use. No one types an id, and the function refuses any other server, so a guild can't aim its posts at another guild's Discord. The posters check the channel is still in that server before they post, and `guild_discord_post_channel()` stops a guild's posts once none of its current teams uses that server, so a server the guild left stops hearing about its finds.
- **Who may change it: Edit BoE payout settings**, the permission behind the BoE sales switch beside it, or a site admin.
- **No Sales channel means sales post nowhere** (Kat, 2026-12-16). The issue had them fall back to the Finds channel, which would leave no way to turn them off.
- **The posts carry the bot's name and picture** (Kat, 2026-12-16), not "BoE Sales": a bot can't rename itself for one message.
- **#1695 came along**, because every guild's sales now post. A finder's name is only looked up in the find's own guild, and the post names only that guild's BoE managers.
- **Nothing is carried over from the secrets**: a webhook URL doesn't say which channel it belongs to, so the channels are picked once after the deploy.

[Full discussion -> #1087](https://github.com/katogaming88/WGA-Raid-Hub/issues/1087).

---

## 2026-12-16 -- Officers hear when signups close by themselves (#1613)

Shipped: 20261216140523_signups_closed_notice.sql

The hourly job that closes signups at season start (#1608) told nobody. It now queues one `signupsClosed` notice for the team's officer channel, from the plan it carried out: who joined, who changed character, who was archived, and which signups still wait for an officer.

- **Queued with the close, in the same transaction**, so there is one notice per close and none for a close that failed. The issue, written before the post queue (#962), expected a new Edge Function and bot route; neither is needed.
- **A close by hand queues nothing**: it goes through `promote_season_signups()`, and the leader has just seen the list.
- **It pings the team's role only when a signup is waiting**, since it posts shortly after midnight Eastern. Quiet hours hold it like any other notice.
- **A close that changed nobody still posts**, so officers know signups are closed.

[Full discussion -> #1613](https://github.com/katogaming88/WGA-Raid-Hub/issues/1613).

---

## 2026-12-16 -- The Fabled Titan Framework is on file and never scored; tier pieces come from the game's data (#1988)

Shipped: no migration (catalog data, loaded by hand)

Season 3's Fabled Titan Framework drops from Mythic Xal'atath, one per kill, as group loot. It makes a Fabled item at the Catalyst but is not gear, so it has no slot or armor type.

- **Left out of the priority scoring** (Kat, 2026-12-16). The site records who got it, and officers choose by hand: at most one a week, for Mythic teams that reach the last boss, is too few to build scoring for.
- **Its `items.slot` is `Fabled`**, a word no wishlist slot offers, so nobody can wish for it and it is never ranked. An import matches it by item id like any other drop, and Loot history shows and filters it as Fabled. Filing it as a `Curio` would have read as a tier token.
- **The Resplendent Fabled Ember is not in the catalog**: it is untradeable personal loot and never reaches the loot council.
- **`tier_token_map` and the class pieces come from the game's item table** (`scripts/fetch-items.js`), one class and one slot per piece, in place of a hand-typed list of names. Run on Season 2 it gives production's 65 rows exactly.

[Full discussion -> #1988](https://github.com/katogaming88/WGA-Raid-Hub/issues/1988).

---

## 2026-12-16 -- A season's raid goes on file under its live Warcraft Logs ids while it is still on the PTR (#2003)

Shipped: 20261216105758_season_3_raids_and_dungeons.sql

#2003 and #2004 first planned to tag Season 3's items with the PTR's zone, then add the raid and re-tag every item on launch day. Warcraft Logs already lists The Worldcore's live zone (59) beside its PTR one (60), and the boss ids are the game's own, so the live ids go in now.

- **No PTR zone or PTR boss id is ever stored**, so there is nothing to re-tag and no leftover to hunt for, as happened with 12.1's zone 57. What is left for launch day is the season's date and `items.is_ptr`.
- **An undated season is never current** (#1717), so no page or job picks Season 3 by itself. It does become a choice where a season can be picked: Season view, Wishlist editing and the current site's report filters.
- **The Gearhold's boss sits under The Worldcore's zone**, where Warcraft Logs files a mini raid's boss.
- **No raid-size cap is set on Noctinaxx** (`raid_encounters.cap`): Season 2's two mini-raid bosses take 25 on Mythic, but Blizzard has not said so for this one.

[Full discussion -> #2003](https://github.com/katogaming88/WGA-Raid-Hub/issues/2003).

---

## 2026-12-14 -- One new-signup notice a day per team (#1655)

Shipped: 20261214182157_daily_signup_digest.sql

A signup no longer posts on its own. Signups open in a rush, and one message per signup would flood the officer channel.

- **A flag on the signup**, `season_signups.officer_notice_pending`, set only when a signup is first saved, by `declare_season_signup()` and `submit_season_signup()`. An edit never sets it.
- **`queue_signup_digests()` runs at 9 PM Eastern** and queues one `signup` notice per team listing its marked signups, through the post queue (#962), so quiet hours and retries apply as before. More than 20 signups are split into two or more notices, Discord's size limit.
- **A notice that failed all five tries** is marked skipped and its signups go out again the next night.
- **A team with no officer channel** gets nothing and the flag is cleared, as a single notice was dropped before.

[Full discussion -> #1655](https://github.com/katogaming88/WGA-Raid-Hub/issues/1655).

---

## 2026-10-21 -- a BoE sold to a guild member, with the finder's cut on the auction house price (#1593)

Shipped: 20261214172015_boe_member_sale.sql

Guild rule: a raider may buy a BoE from the guild for 60% of what it would sell for on the auction house, rounded down to the nearest 1,000g, and the finder still gets their cut. Until this shipped `boe_record_sale` knew only auction house sales, so the first one went in as an auction house sale with a fee nobody paid.

- **The finder's cut is figured on the auction house price** (Russell, 2026-10-21): the cut an auction house sale would have paid, still never more than what came in, so the guild bank takes the whole discount. An item that would sell for 190,000 goes for 114,000: 38,000 to the finder and 76,000 to the bank. Figuring it on what was paid (22,800 and 91,200) was the other choice.
- **The rate is a guild setting**, `guilds.boe_member_rate_pct`, default 60, beside the floor and pivot and written by the same `set_boe_payout_settings`, which takes it as an optional fourth argument after the guild so the admin page keeps working without a field for it. Each guild member sale applies the finding team's guild's rate and copies it into `boe_items.member_rate_pct`, the way a sale copies the floor and pivot. The auction house fee stays a constant: it is the game's number, and the rate is the guild's. First written in October as a `site_settings` column (PR #1598); ported in December after #1647 moved the floor and pivot onto `guilds`.
- **The officer enters the auction house price and the hub figures what they pay** (Russell, 2026-10-21): the rate of that price, rounded down to the nearest 1,000g, the guild taking the rounding along with the discount. `boe_record_sale(id, sale_price, sold_at, buyer_name)`: given a buyer, `sale_price` is what the item would have sold for on the auction house, stored as `ah_price`, and the row's `sale_price` is `ah_price * rate / 100000 * 1000` in whole-number arithmetic; the fee is 0, and the finder gets `least(paid, greatest(floor, round(ah_price * floor / pivot)))`. A price whose figure rounds to nothing (under 1,667g at 60%) is refused. Without a buyer nothing changes, and the BoE pages keep calling it with the id and the price. The thousand is a constant in the function, like the fee, and becomes a setting only if the rounding changes.
- **`sale_channel` is set on every sold or paid row**, `auction_house` or `guild_member`, and the migration names every earlier sale an auction house sale. There is no column default, which would have stamped found rows at insert. `boe_items_member_sale_shape` and `boe_items_member_cols_only_for_member` keep the buyer, the auction house price and the rate on guild member sales only, with no fee and `sale_price` equal to the figure above, so no guild member row can hold any other price, a hand correction included; a zero fee alone does not mark one, since an auction house sale under 10 gold rounds to a zero fee. `finder_payout + guild_cut + ah_fee = sale_price` still holds on every row.
- **Undo Sale clears all four**, and the audit entry names the buyer, the rate and the auction house price.
- **The buyer's name is read wherever the row is**: by the finder through their own-row read, by officers and BoE managers, and in the sold post to the BoE channel (#1594). No column-level rule hides it; a sale inside the guild is not private from the guild. The name is stored with each run of whitespace folded to one space, since a pasted tab or line break would split the audit line.
- **A guild member sale recorded before this as an auction house sale** is corrected by hand through `boe_revert` (twice, when it is paid) and the new call, with the original sale date passed back in; each correction is recorded on #1593.

[Full discussion -> #1593](https://github.com/katogaming88/WGA-Raid-Hub/issues/1593).

---

## 2026-12-04 -- The gear sync marks an equipped BiS wishlist item as received (#1934)

Shipped: 20261204152653_gear_sync_marks_bis_received.sql

- **No officer review** (Kat, 2026-12-04): the receipt is saved approved, with source `Gear sync`. The profile shows it as "Equipped, marked by the gear sync".
- **A trigger on `player_equipped_gear`, not a call from the Edge Function.** The nightly sweep writes gear as the service role and an officer's sync with the officer's own token; the trigger covers both with no change to `blizzard-gear-sync`. It is security definer because `self_received_requests` takes no direct inserts. Officers who can write gear rows could already mark an item received with `direct_mark_received()`, so this opens nothing new.
- **Items match by Blizzard id**; a tier token through the piece it becomes in the current season's `tier_token_map` rows. **Only this season's wishlist picks** (Kat, 2026-12-04): an old season's pick still worn is left alone.
- **It only adds.** Taking an item off never removes a receipt. A pending or approved receipt for the item at the same or a higher track means nothing is added, so re-syncs add nothing and an upgrade adds one row. **A receipt an officer rejects or deletes comes back** at the next sync while the item is still worn (Kat, 2026-12-04).
- **Every receipt is in the audit log** (Kat, 2026-12-04): an officer's Sync gear names the officer, the nightly sync is marked Automatic (#1608).
- **Outside guild raids, like Mark Received**: a `self_received_requests` row, never guild loot or a loot count.
- **Free** (Kat's default for base features): it keeps the wishlist honest, not a team-plan extra.

[Full discussion -> #1934](https://github.com/katogaming88/WGA-Raid-Hub/issues/1934).

---

## 2026-11-30 -- Raid progression is site-wide: the season's raids from one list, a team's kills from its logs (#1531)

Shipped: no migration

- **The season's raids and bosses are `raid_zones` and `raid_encounters`, kept by migration** (Kat, 2026-11-22), as season dates are (#1189). No Staff page, and nothing filled in from Warcraft Logs: when a season's raids are known, a migration adds each raid (its Warcraft Logs zone id, name, season, mini-raid flag and order) and its bosses (encounter ids and order). Production already held MID2's The Venomous Abyss and its 10 bosses, written by the old sync. Tidebound Grotto is not on file yet (Warcraft Logs had no bosses for it); it needs that migration once it has.
- **Both Warcraft Logs syncs read that list and never write it.** `wcl-progression-sync` used to take each team's typed list (`team_settings.config.raidProgression`), ask Warcraft Logs for each zone's bosses, and upsert `raid_zones` and `raid_encounters` from it; `wcl-sync` used the typed list to decide which reports were raid nights. Both now read the current season's raids from the tables.
- **Only the current season's raids count** (Kat, 2026-11-30): last season's raid drops off the cards and the sync the day the new season starts, and its kills stay in `team_raid_progress`, `team_raid_fights` and `team_raid_kills`. The old earlier-tier reads, for a raid an officer had left on the list across a season change, are gone with the typed list.
- **AOTC is the team's first Heroic (or Mythic) kill of the raid's last boss**, from its logs (Kat, 2026-11-30), not a typed date. A mini raid has none.
- **The typed lists stay in the database until cutover** (Kat, 2026-11-30): the current site still reads them for its progression card, priority boss filter and audit. Nothing in the new app or the syncs reads them now; they are deleted at the switch.

[Full discussion -> #1531](https://github.com/katogaming88/WGA-Raid-Hub/issues/1531).

---

## 2026-11-30 -- Each team sets how much each attendance mark counts (#1525)

Shipped: 20261130105355_attendance_shares.sql

- **One row per team, date and mark in `team_attendance_shares`**, a share from 0 to 1. Every save writes a full set of eight dated today in Eastern time; a second save the same day replaces it. Each team starts with a set dated 2000-01-01 holding the old fixed numbers (Present, Bench, Medical Leave, Extended Leave 100%, Late with notice 90%, Excused 80%, Late without notice 50%, No Show 0%), so nothing moves when this lands. A new team gets that set from a trigger on `teams`, whichever function makes it.
- **The team picks what a change does** (Kat, 2026-11-22): `team_settings.config.attendanceShares`, `recount` (the default and the old behavior: every night by the newest set) or `from_change` (each night by the newest set dated on or before it). A config key beside `attendanceTentative` rather than a column, since that is where the attendance choices live.
- **Switching to `from_change` moves no night** (Kat, 2026-11-30, on the fresh review): under `recount` every night already counted by the newest set, so on the switch that set is redated 2000-01-01 and the older sets are dropped. Otherwise a night from before an earlier change would fall back to the older numbers the moment the team switched. Switching back to `recount` recounts, which is what it means.
- **A change counts from today, today's raid included** (Kat, 2026-11-30): a set is dated the day it is saved, and a night counts by a set dated on or before it. The Settings card says so.
- **"Percentage", not "share", on the page** (Kat, 2026-11-30): the card is "How much each attendance mark counts", and each mark "counts as" a percentage. The table and functions keep `share` as their name.
- **`attendance_share(team, status, date)` is the one rule in the database**; `commit_attendance_scores()` now asks it per night instead of a fixed `case`. The app has the same rule in `shareFor()` for My profile, the Roster and the close-season snapshot. Not on Roster and a blank status still count for nothing.
- **Anyone reads the shares**, as anyone reads attendance: the public profile works its percentage out from them. Written only through `set_team_attendance_shares()`, by whoever can change the Tentative choice (`promote_assistants`, the team's officers) or a site admin.
- **The current site keeps its fixed numbers** (it is frozen); only the scores it commits move, through the database.
- **Team setup:** a new team's settings open on the shares, and the new-guild page links to them.

[Full discussion -> #1525](https://github.com/katogaming88/WGA-Raid-Hub/issues/1525).

---

## 2026-11-30 -- Welcome back? on removal (#1500)

Shipped: 20261130090255_welcome_back.sql

- **The answer is on the person, per guild: a new table, `welcome_back`, keyed by (guild, person).** A character or membership row would lose it on an alt or a new team; the person carries every membership in the guild. A row exists only for someone marked No at least once, so a normal removal writes nothing.
- **Asked inside `archive_team_member()`, not a second call**, so a removal can't land without its answer. Two new arguments, `p_welcome_back` (default true) and `p_why_not`, required when No. The defaults keep the current site's four-argument call working. A Yes never lifts an earlier No: only `set_welcome_back()` does.
- **No locks Re-add in `restore_player()`**, so the current site's Re-add is refused too, not only the app's. The check runs after `restore_team_member()` has locked the membership, so a No committed by a removal at the same moment is seen (fresh review on PR #1973). `restore_team_member()` no longer runs from the site at all: EXECUTE is revoked from `authenticated`, since a direct call would skip the lock, and its callers are all database functions.
- **Only a guild officer (Owner or Admin) or a site admin lifts a No** (Kat, 2026-11-30, on the review), with `set_welcome_back()`, optionally leaving a watch-closely note the Roster shows to officers. A No speaks for the whole guild, so one team's officers don't undo another team's call.
- **An officer can mark someone not welcome back after the fact** (Kat, 2026-11-30): `mark_not_welcome_back()`, from the Archived tab, for anyone with a membership on the team, including people removed before this shipped. A No sent with a removal that has already happened is recorded too, rather than dropped with the rest of the repeat call. Both go through one internal helper, `record_not_welcome_back()`, which the site cannot call.
- **The officer record is `officer_record` on the same row**: true when the person held an officer or team-leader membership in the guild at the moment of the No. It survives a flip to Yes; only a guild officer (`my_guild_officer_team_ids()`) or a site admin clears it, through `clear_officer_record()`. Giving an officer role is not refused: the Ranks page and the Team Owner picker warn and go ahead.
- **No direct access to the table.** Read through `team_welcome_back(team)`, by membership on that team: the team's `edit_roster`, the guild's `view_every_team` or `change_team_owner`, or a site admin. That is the Archived tab's audience plus whoever picks a Team Owner. Raiders get "Not authorized".
- **A guild-wide list, `guild_welcome_back(team)`** (Kat, 2026-11-30): everyone marked in the team's guild, whichever team they were on, with a name from their latest membership and every team they've been on. Same audience as `team_welcome_back()`. It sits under the Archived tab, which every team's officers already have, rather than on a page of its own. Read-only there; Welcome back and Clear stay on a team they were on, since both act on a membership.
- **Audit entries** `Not Welcome Back`, `Welcome Back` (with the note) and `Officer Record Cleared`, written straight to `audit_log`: a guild officer clearing a record may hold no team permission `write_audit_log()` asks for.
- **Not here:** a warning when a marked person signs up or claims a spot (left out on purpose by the issue), and the current site's remove box, which keeps defaulting to Yes.

[Full discussion -> #1500](https://github.com/katogaming88/WGA-Raid-Hub/issues/1500).

---

## 2026-11-17 -- News posts in the database (#1523)

Shipped: 20261117212811_news_posts.sql

- **One table, `news_posts`, written with plain table writes under its rules**, not through functions: Staff (`is_site_admin()` today, Admins and Moderators once #1520 lands) insert, edit and delete; nothing else changes on a write. An insert must be signed as the caller (`written_by` = `my_person_id()`, its default), and no edit changes the author: UPDATE is granted on every column but `written_by`.
- **A draft is `published_at` null.** Anyone, signed in or not, reads a post once its date is reached; only Staff read drafts and posts dated later (so the editor can schedule one for free). No separate status column. An add names its columns, so it never picks its own `id` or timestamps.
- **`slug` is the post's address** (`/news/<slug>`), unique, lowercase words and hyphens, kept when the title is edited.
- **Category is Feature, Fix, Change or Announcement.** Change is kept because five `news.json` entries use it.
- **Pictures go in a public bucket, `news-pictures`**: anyone views by URL, Staff alone upload, replace or remove. 5 MB, PNG, JPEG, WebP or GIF.
- **The 27 `news.json` entries are copied in by the migration**, published at their date's noon Eastern, oldest first so a later entry on the same day has the higher id. Body as written, first sentence as the summary, version and pin kept. `news.json` stays for the current site until cutover; a post written on the site does not show there.

[Full discussion -> #1523](https://github.com/katogaming88/WGA-Raid-Hub/issues/1523).

---

## 2026-11-17 -- The Rotator roster status retires (#1352)

Shipped: 20261117133959_retire_rotator.sql

- **Rotator goes app-wide; Bench stays** (#1243 Option 2, 2026-09-27). The per-boss lineup (#1216) does what a week-long Rotator did, boss by boss. Removed: `players.is_rotator`, `officer_set_rotator_week()`, the `Rotator-In` answer on `raid_rsvps`, and the rotator tier and label in `generate_priority_order()`. Bench keeps its tier number (3), so the sort among full status, Trial and Bench is unchanged.
- **Anyone marked Rotator moves to Bench first** (Kat, 2026-10-19). On production on 2026-11-17: four rows, three active on Immolation (Plumnoir-Area 52, Swipesyou-Moon Guard, Yoshpet-Tichondrius) and one archived on Phoenix (Khaosmagi-Thrall). No officer check: Immolation has stopped raiding for the season (Kat, 2026-11-17). As Bench they now sort with the bench in loot priority, can't answer a normal night themselves, and are left out of boss groups, as every benched raider is.
- **A `Rotator-In` answer becomes `Attending`**: it meant an officer put the raider in for that night. Production had none on 2026-11-17, so this only guards the deploy.
- **The current site and the new app ship in the same PR**, since both read `is_rotator` and a dropped column fails the whole roster read.

[Full discussion -> #1352](https://github.com/katogaming88/WGA-Raid-Hub/issues/1352).

---

## 2026-11-17 -- A raid night's title (#1478)

Shipped: 20261117091736_raid_night_titles.sql

- **A weekly night's title is a column on `raid_schedule`; one date's title is its own table, `raid_night_titles`** (team, date, title). A normal Tuesday has no row of its own, so "Rename this night" needed somewhere to live. A third `raid_schedule_exceptions` type was the other shape on the issue, but the current site's Schedule tab lists every exception that is not `added` as a cancelled night, so a rename would have shown there as Cancelled.
- **First match wins: the date's title, then the weekly night's, then a heading worked out where it is shown** (Kat, 2026-10-06). No default title is stored, so changing the team default difficulty still changes every untitled night. A rename never carries forward: the next week reads the weekly title again.
- **A date's title covers every night on that date**, an extra night included, so an extra night is renamed the same way and `raid_schedule_exceptions` gets no title column.
- **1 to 40 characters, trimmed**, on both. Reads and writes follow `raid_schedule`: anyone reads; the team's `edit_schedule` permission or a site admin writes.
- **The Discord signup sheet is unchanged.** `raid_night_info()` does not return the title yet, and the sheet's heading stays "<team> -- Signup Sheet" with the date.

[Full discussion -> #1478](https://github.com/katogaming88/WGA-Raid-Hub/issues/1478).

---

## 2026-11-12 -- Who tickets would add, and where the bot can make them (#1814)

Shipped: 20261112115816_team_ticket_viewers.sql

- **`team_ticket_viewers(team)` answers who the team's tickets would add, with a yes or no for a linked Discord.** The settings page (#1548) has to warn about anyone who can't be added, and an officer can't read `people.discord_id`. It follows `recruit-ticket`'s `viewerIds()`: current members only, Owner and officers, assistants and the guild's Owner and Admins as the team's three settings say, each person once in their first group. Names come from `team_member_name()` for someone on the team and `guild_person_name()` for a guild Owner or Admin who isn't, as on the Ranks and Members pages. Those fall back to the Discord name when nothing else is set; never a Discord id.
- **Same gate as `team_recruiting_settings()`** (`edit_recruiting`, or a site admin), since only that page shows it.
- **`discord-settings` marks each category with what the bot lacks to make ticket channels there** (no migration). `recruit-ticket` makes each ticket with its own overwrites, so the channel doesn't follow its category's, and Discord lets the bot grant only what it has. In the category: View Channel, Manage Channels, Send Messages, Embed Links, Attach Files (given to the applicant and the team's people) and Read Message History. Manage Permissions is checked on the bot's roles alone, server-wide, and shown as "Manage Roles (server setting)", its name under Server Settings › Roles: the ticket's own overwrites never grant it and only an Administrator can set it in one, so a category overwrite would show nothing missing while every #1545 sync was refused (fresh-agent review). Create Private Threads, for an officer thread, belongs to the officer channel and is not part of this.

[Full discussion -> #1814](https://github.com/katogaming88/WGA-Raid-Hub/issues/1814).

---

## 2026-11-12 -- What the application form needs from the database (#1810)

Shipped: 20261112105006_applicant_ticket_and_other_specs.sql

- **The applicant reads their ticket through `my_applications()`, not the table.** It now returns `ticket_url`, the full `https://discord.com/channels/<server>/<channel>` link built from the record's `discord_channel_id` and the team's `team_discord_config.guild_id`, so neither id is opened to applicants on its own and `recruit_applications` keeps no read for signed-in users. The link is null until the ticket channel exists, once the application closes, and once the ticket is deleted: opened early or late, it lands on Discord's "no access" screen.
- **Whether they joined the Discord is the latest of discord-join's two history rows** (`joined_discord` / `join_failed`), read inside the function, so the after-send page can say "Setting up your ticket..." or "we couldn't add you" without the applicant reading the history. `add_to_server` is the team's setting now, so the page knows whether to wait for the Discord step at all.
- **`send_application()` takes `p_other_specs`**, defaulting to none, so a call with the old six arguments still works; the old six-argument function is dropped, since a second overload would make those calls ambiguous. Up to 4, each a spec of the character's own class in `classes_specs`, not the one it applies as, none twice.
- **The M+ score, logs and Mythic kills are written by `character-stats`, with the service key, never by the browser** (an applicant could type any score). The form calls it once more after sending, with the application; the function checks it is the caller's own open application, sent with that Blizzard character, and fills only empty columns, so a number officers saw on the ticket card never moves and a source that was down can be filled by asking again. One logs average fits the record, so it is Mythic's when the character has Mythic logs, else Heroic's. No migration: the columns are #1539's.

[Full discussion -> #1810](https://github.com/katogaming88/WGA-Raid-Hub/issues/1810).

---

## 2026-11-10 -- Find my ticket (#1542)

Shipped: 20261110142922_discord_find_ticket.sql

- **Kept per Discord server, not per team.** Teams share a server, and the issue asks for one Find my ticket message per server, so `discord_find_ticket` is keyed by `server_id`: the channel picked and the message the bot posted there, so it edits or removes that one instead of posting another. A column on `team_recruiting` would have let two teams in one server pick two channels.
- **An Edge Function's own table.** Only `discord-settings` uses it, with the service key (the button's press reads the recruit records, not this), so the table grants only `service_role` and `claude_readers`. No SQL function: the setting needs a Discord post in the same step, which only the Edge Function can make.
- **Setting it asks Edit recruiting, through the database.** The function calls `team_recruiting_settings()` with the caller's own token, which refuses anyone without `edit_recruiting` on the team (or a site admin), then takes the team's own server from `team_discord_config`. A channel is only taken while some team in that server uses private tickets.
- **Only the guild that set it changes it** (Kat, 2026-11-10, from the fresh-agent review). The row keeps `guild_id`, the guild of the team that first set it; a team of another guild pointed at the same Discord server is refused, so it can't move the message into an announcements channel or delete it.
- **Every set, move and removal writes an `audit_log` row** on the team (Kat, 2026-11-10), with the service key, since `write_audit_log()` doesn't take Edit recruiting (the same path #1764 tracks for the rest of discord-settings). Re-posting a message someone deleted by hand in the same channel writes none.

[Full discussion -> #1542](https://github.com/katogaming88/WGA-Raid-Hub/issues/1542).

---

## 2026-11-09 -- Adding an applicant to the Discord server (#1540)

Shipped: 20261109225537_recruit_discord_join_failed.sql

- **Raid Hub runs its own Discord step, not Supabase's sign-in** (Kat, 2026-11-09). Discord adds someone to a server only with a `guilds.join` token from the bot's own app, and Supabase's Discord sign-in hands its token over once, may be another app, and refuses to re-link an account that already linked Discord. The `discord-join` Edge Function sends the applicant to Discord's consent screen for the bot's app after they send, then swaps the code, checks the Discord account is theirs, adds them, and drops the token. It is never stored.
- **The code comes back through the site, not straight to the function.** Discord returns the applicant to the after-send page, which hands the code over signed in as them, so the function keeps its sign-in check. The state is an HMAC of the application and the person, so a code can't be put on someone else's application.
- **A failed add is a history row, `discord_join_failed`, with the reason in `detail`.** No new column: the Recruits page reads it off the history, as it does the other events. The officers are told in their officer channel, and the applicant gets a single-use, week-long invite the bot makes to the server's welcome channel (Kat's pick over officers pasting a link). Already a member is `joined_discord` with detail `Already a member`.

[Full discussion -> #1540](https://github.com/katogaming88/WGA-Raid-Hub/issues/1540).

---

## 2026-11-09 -- Recruit trials (#1793)

Shipped: 20261109202717_recruit_trials.sql

- **Start trial makes the membership, as the invite link does.** The person comes on as a raider, or back from the archive as one, and the character they applied with goes on the roster as a Trial: new, or back from the archive with the last stint's officer flags cleared, as the invite link and the signup add reset them. A character on the roster now, or one someone else holds, is refused. The character is linked to them only while it is still theirs; one that has moved to someone else goes on unlinked, as the signup add does (fresh-agent review). A ticket-only recruit with no Discord id has no person, so their character goes on unlinked, as an officer's hand add.
- **It shares the signup add's pieces, not the function.** `add_signup_to_roster()` reads a signup and asks for a signed-in officer at every step (`restore_team_member()`, `hold_team_member()`, `write_audit_log()`), which the bot isn't. The trial functions write the same rows in the same lock order: the record, the team, the membership, then the character, as Archive Member takes them.
- **The record keeps the roster row it made** (`trial_player_id`), so Joined and Not joining act on that row, not on a name that may have changed, **and the membership it made or brought back** (`trial_team_member_id`, null when they were already on the team).
- **The dates are Eastern calendar dates**, like a roster join date: today to today plus the team's `trial_days`. Extend adds the team's current `trial_days` to the end date and needs a reason. Whether the bot also says it in the ticket is the bot's question (#1542), not a column.
- **Not joining takes one of the roster's removal reasons**, so it reads like any other removal, and writes the removal in the acting officer's name, which the notes trigger would leave blank from the bot. The membership the trial made or brought back is archived too, with the same reason, when it is still a raider's with no other character on the team: being on a team is what makes someone a guild member (#1517), and they aren't joining. It goes before the character, as Archive Member does, so a waiting main swap reads Membership ended (CodeRabbit). A membership they had before applying stays, even with no character on the team (fresh-agent review).
- **Joined is refused when an officer already took the trial character off the roster**; Not joining still closes the record then.
- **The trial actions ask Edit roster as well as Edit recruiting**, as the signup add asks Edit roster as well as Manage signups (#1646). Officers have both by default; the Team Owner and site admins always do.

[Full discussion -> #1793](https://github.com/katogaming88/WGA-Raid-Hub/issues/1793).

---

## 2026-11-09 -- Recruit records (#1539)

Shipped: 20261109145938_recruit_records.sql

- **The trial actions are their own issue, #1793** (Kat, 2026-11-09). Start trial puts the applicant on the roster, which wants the signup add's locking and restore path, and was too much to review beside the rest. This adds the trial columns #1793 fills.
- **One table for the record, four beside it.** `recruit_applications` holds the application and where it stands; notes, history, the saved conversation and reminders sent are their own tables, so the record stays light and a long conversation doesn't ride along on every list read.
- **The character's numbers are copied when sent**, as columns, so a later gear change doesn't rewrite what officers saw. Name, realm, class, spec and item level come from `characters`; #1538 fills the M+ score, logs and kills.
- **Answers are a list on the record, each with the question's label and wording as sent**, so editing or deleting a question later never rewrites an old application. `{team}` and `{raid nights}` stay as written; the page fills them as it does on the form. A picture answer is its path, and must be one the applicant uploaded for that team.
- **A recruiter's credit keeps the code and name**, not only the person: `guild_recruiters` rows go when the person does (#1537's review). The code is checked on the server against the guild's active recruiters.
- **Whose turn it is follows the last-message times.** The bot sets `applicant_last_message_at` and `officers_last_message_at`; a trigger flips an open record between `waiting_on_officers` and `waiting_on_applicant`, so the two can't disagree.
- **Who sees records is one function, `recruit_access()`**, built on #1535's ticket settings: `edit_recruiting` holders manage; assistants add notes when `visible_to_team_assistants`; the guild's Owner and Admins read when `visible_to_guild_admins`, as does anyone with `view_every_team`. `visible_to_team_officers` is left to the Discord ticket: the officers who could untick it are the ones it would hide records from. The `application-pictures` bucket's view rule now uses the same function.
- **The bot calls service-role versions that take the acting person's Discord id**, and the database checks that person's rights as well as the bot (#1542), so an applicant pressing a button in their own ticket is refused even if the bot's check slips (CodeRabbit). They share their body with the site's functions, so history and audit rows are the same; a note's audit row names the record and where it came from, never the note. Plain bookkeeping (Discord ids, last-message times, history, the conversation, reminders sent) the bot writes straight into the tables.
- **Your own record is never yours to manage.** Someone who can see a team's records (an Admin with See every team, a site admin, an officer) and applies to it sees it only as an applicant: not in the Recruits list, no notes, history or conversation, and no notes, declines or reopens on it, from the site or the bot (fresh-agent review). A recruiter can't credit themselves either.
- **Attachments keep their name and type only** (Kat, 2026-11-09). Discord's links expire, and copying files to Storage would need a bucket and a cleanup job for little use.
- **Everything is kept for now** (Kat, 2026-11-09), closed records and conversations included, until #1527's data deletion rules.
- **An officer adds a ticket-only recruit by character**, with their Discord id if known (which gives them a `people` row, as `person_for_discord_id()` does elsewhere), so a later application of theirs shows as Applied before.

[Full discussion -> #1539](https://github.com/katogaming88/WGA-Raid-Hub/issues/1539).

---

## 2026-11-09 -- Application questions (#1536)

Shipped: 20261109100209_application_questions.sql

- **Starter questions are site-wide rows; a team stores only what it changed.** `application_starter_questions` is seeded by the migration with the issue's 12 questions, each with a fixed key, a group, a short name for the settings page (the mockup's), the wording, the answer type and its default on and required. `team_application_starters` holds a row only where a team's on or required differs from the default, so a team with no rows gets the defaults, and a starter question added or re-defaulted later reaches every team that never touched it, without a backfill. Teams never edit a starter's wording; they switch it off and write their own. (Reversed by #1826: a team rewords a starter in place.)
- **A team's own questions are their own list, after the starters**, as the mockup's settings page shows them. Starter questions keep the site's order; the team orders its own. Up to 20, label up to 40 characters, wording up to 300, one line each. Answer types: short text (a limit up to 200), paragraph (up to 4,000), link, choice (2 to 10 options), yes/no, picture. `recruiter` (Who sent you?) is a starter-only type.
- **Own questions keep their ids across saves.** `save_team_application_questions()` takes the whole list: an id changes that question in place, no id adds one, and one left out is deleted, so answers (#1539) can point at a question. Answers keep their own copy of the wording (#1539), so a later edit doesn't rewrite an old application.
- **`{team}` and `{raid nights}` are left in the wording for the page to fill.** The nights come from `raid_schedule` through `team_recruiting_page()`, and the page shows them in the applicant's own time zone, which SQL can't know. #1539 decides what wording an answer keeps.
- **The form is read by anyone signed in while the team takes applications** (applying needs a Battle.net sign-in), and by the team's officers any time so they can look at it. It returns only the questions that are on.
- **Picture answers go straight to a private Storage bucket**, `application-pictures`, under `<team id>/<user id>/`, with Storage's own 5 MB and image-type limits, rather than through an Edge Function like officer bio photos: there is nothing to resize, and the rules on `storage.objects` are enforced by the database. The uploader, the team's `edit_recruiting` holders and site admins can view them. #1539 may widen who views them if it gives recruits their own permission.
- Each save writes one `audit_log` row (the whole section before and after), none when nothing changed.

[Full discussion -> #1536](https://github.com/katogaming88/WGA-Raid-Hub/issues/1536).

---

## 2026-11-08 -- Recruiters and their links (#1537)

Shipped: 20261108171312_guild_recruiters.sql

- **A table of its own, not a `guild_grants` row.** `guild_recruiters` holds the person, the guild, the code and whether they are switched on. A grant row would have had nowhere to keep the code, and deleting it on switch-off would lose the code that past links and past credit name.
- **The code is a player-code-style `new_url_code()`**: 8 random characters, unique site-wide, never the recruiter's name, and fixed once issued. Switching off keeps the row and the code, so switching back on brings the same link back, and links already posted keep naming the same person.
- **A new guild permission, `manage_recruiters`, on for Admins** (the Owner has every permission), rather than reusing `edit_guild_profile`, so a guild can give it to Team Leads. No site admin override, as with `set_guild_rank()`. The guild grid page doesn't list it yet; the Members tab issue (#1550) adds the row with the switch.
- **Only people in the guild** (a guild rank, or a current team there) can be switched on, the same test as `set_guild_rank()`, now the helper `in_guild()`. **Leaving the guild switches a recruiter off** (Kat, 2026-11-08, from the fresh-agent review; CodeRabbit raised the gap): a trigger on `team_members` and `guild_ranks` turns `active` off when their last current team in the guild or their guild rank goes, logged as a switch-off with the reason. They can't be switched back on until they're back, and coming back doesn't switch them on: an Admin does, and gets the same code. `guild_recruiter_list()` also says whether each one is still `in_guild`, and both lookups check it too.
- **Two lookups for anyone, signed out included**, since a link may be opened before signing in. `recruiter_for_code()` gives a name and whether they are on, and only for the guild in the link's address, so the same code credits its recruiter whichever of the guild's teams the person applies to. `guild_active_recruiters()` is the "Who sent you?" list. Names only, and only a public name (Kat, 2026-11-08, from the fresh-agent review): their Name on a current team, else their Discord display name, never the Discord username people search for to message someone. A recruiter with neither is left off the list and their link shows no name. The officers' list keeps the Members tab's full fallback; the list carries each code as the key the form sends back, which is already in the recruiter's public links, rather than a people id.
- Each switch writes one guild-level `audit_log` row naming the person and the code; the same switch again writes none.
- A new code that's already taken is retried up to 5 times, telling it apart from the same person switched on a moment ago by the failed constraint's name (fresh-agent review).

[Full discussion -> #1537](https://github.com/katogaming88/WGA-Raid-Hub/issues/1537).

---

## 2026-11-08 -- Each team's recruiting settings and open spots (#1535)

Shipped: 20261108130421_team_recruiting.sql

- **Two tables, no direct access.** `team_recruiting` is one row per team, made with the team by a trigger and backfilled for every team, with recruiting off and the issue's defaults. `team_recruiting_spots` is the open spots list. Both revoke everything from `anon` and `authenticated`, like the Discord settings tables (#1712).
- **The Discord part lives on `team_recruiting`, not `team_discord_config`.** A team has a `team_discord_config` row only once it picks a server, and a recruiting page should open before that.
- **A spot's role is tank, healer, melee or ranged**, not tank/healer/DPS plus a melee-or-ranged column: the apply page filters by those four, so one column covers both. A spot with a spec takes the spec's role from `classes_specs`; an "Any" spot names its role. The same spec twice, or two "Any" rows for one role, is refused by two partial unique indexes.
- **A new team permission, `edit_recruiting`, on for Officers.** The Team Owner has every permission; Assistants don't edit recruiting (#1517). The team grid on Settings > Ranks doesn't list it yet; #1548 adds the row, and then the Team Owner can hand it to Assistants.
- **Writes are two functions.** `save_team_recruiting(team, changes)` takes an object of the fields to change, so each section of the page saves only its own; an unknown field is refused, and every limit is a named check constraint the page can map to a message. The two list columns check each item on its own (one level deep, no blank or null items, no `|`, `,`, `;` or `/` in a language) through an immutable helper, `text_items_match()`, since a check can't hold a subquery (CodeRabbit and the fresh-agent review). `set_team_recruiting_spots(team, spots)` replaces the whole list in order, and refuses a key it doesn't know, so a mistyped `spec_id` can't save an "Any" spot (fresh-agent review). Each writes one `audit_log` row (field by field from and to, or the list before and after), none when nothing changed.
- **The apply pages read through `team_recruiting_page(guild, team)`, granted to `anon`** (#1286's rule for a public page showing guild data). It returns only what the pages show: the public settings, the spots, the team's active weekly raid nights and its boss progress, and none of the Discord settings. With a team, that team if it is taking applications or listed; without, the guild's listed teams, leaving out archived teams and teams kept off the guild's pages. Raid nights and progress come through it so the apply pages keep working when `raid_schedule` and `team_raid_progress` go to members only at cutover (#1699), without those tables staying open to anyone.
- **Cross-field rules:** a `discord_ticket` team needs a ticket link while taking applications; a Discord `ticket` needs "add to the server" on; the officer thread alongside a ticket needs ticket mode; the reminder comes before the "No reply" close and the officer ping before the Team Owner ping, when both are set.
- **WGA's teams:** Phoenix and Hellfire Rollers take the form with a private ticket (adding the applicant to the server); Immolation and Wrathless send people to their own ticket. All four stay off until the cutover turns them on, and their ticket links are filled in then.
- **An unlisted team starts off the guild's apply page** (Kat, 2026-11-08, from the fresh-agent review): the row's `listed_on_guild_page` copies `not teams.unlisted`, at the backfill (Wrathless) and for each new team, so its officers' settings say what visitors see. `team_recruiting_page()` leaves unlisted teams out of the guild's list either way.
- **Turning applications off changes only the row**, so open applications and trials (#1539) carry on.

[Full discussion -> #1535](https://github.com/katogaming88/WGA-Raid-Hub/issues/1535).

---

## 2026-11-06 -- Changing a team rank and the Team Owner (#1651)

Shipped: 20261106121137_team_ranks_and_owner.sql

`team_members_guard_rank` refuses a rank written directly by a client and pointed at "the rank functions", which did not exist yet. Settings > Ranks and the guild's Teams list needed them.

- **`set_team_rank(team, member, rank)`** follows #1517's grids. The Team Owner sets Officer, Assistant or Raider. Anyone whose rank has `promote_assistants` (Officers by default) moves someone between Raider and Assistant only, so an Officer cannot make or unmake an Officer. Team Owner is never a rank it sets or takes away.
- **`change_team_owner(team, member)`** asks `change_team_owner` on the guild's grid (the guild Owner and Admins by default). The new Team Owner must be a current member who has signed in, as `transfer_guild_ownership()` requires; the old one becomes an Officer. An archived team is refused, by both this and `set_team_rank()`.
- **A site admin gets no override on either.** The issue asks for a refusal for anyone the grids don't allow, and `admin_grant_team_role()` is still there for Staff.
- **The handover is one statement.** Stepping down on its own fires `team_members_pass_ownership` at once, which hands the team to any other team leader, and the person picked would then hit `team_members_one_owner`. Row triggers that run after a statement wait for its end, so a data-modifying `with` steps the old owner down first and promotes the new one in the same statement; the trigger then finds an owner and does nothing. A test covers a second team leader being on the team. Making the trigger deferred would have done it too, but every RLS test runs in one rolled-back transaction, so a deferred trigger would never fire there.
- **`team_member_ranks(team)`** is one read for both pages. Holding `change_team_owner` doesn't by itself let someone read `team_members`, and the page needs a name for someone with no Name yet: the name the Roster shows (a nickname, else the character, a current one ahead of an archived one), else their Discord name, which only a function can read. `team_member_name()` holds that order for the page and the Audit log, and no client can call it. It answers `promote_assistants` on the team or `change_team_owner` on its guild.
- **Ranks are on their own Settings page, not the Roster** (Kat, 2026-11-06, after seeing them on the rows).
- **The old roles follow by the existing trigger** (`team_members_keep_rank_and_role`), so the current site sees each change. An Assistant is still a `raider` there.
- Each change writes a team-level `audit_log` row naming the person, since the Audit log fills its Target column only for characters. An unchanged rank writes none.
- **Two handovers at the same moment:** the second gets a plain "someone else just changed" message instead of a raw unique-index error, and the data stays right.

[Full discussion -> #1651](https://github.com/katogaming88/WGA-Raid-Hub/issues/1651).

## 2026-11-01 -- Every Discord notice goes through a queue (#962)

Shipped: 20261101202408_discord_post_queue.sql

Until now the page that made a change called `discord-bot-webhook` straight after it, and the relay posted right away. A post that failed was lost, quiet hours on Settings › Discord could hold nothing, a request row could be replayed into repeated posts inside a minute, and the text came from what the page sent, with the row only proving the request was real (CodeRabbit on #1727).

- **The write queues the notice, built from what it saved.** `set_own_rsvp()`, `submit_season_signup()`, `add_own_character()`, `submit_bis_link()`, `flag_bis_list_changed()`, `submit_self_received()` (a report held for review only) and `submit_mplus_exclusion()` each add a `discord_post_queue` row in the same transaction as the change, with the fields the message is built from. Nobody else can add one: `queue_discord_post()` is revoked from every site role and is not SECURITY DEFINER, so only those functions, running as the owner, reach it. The page calls for those notices are gone, and so are the relay's six actions and their row-from-the-last-minute check. A queued row carries the text as of the change, so a notice held by quiet hours still says what happened then and when.
- **Enqueued in each function, not by triggers on the tables.** An officer changing a raider's RSVP, or a signup an officer adds, never posted, and a trigger cannot tell those writes from the raider's own.
- **A row only when the team has a channel for that kind of post**, so teams without Discord leave nothing behind. The drain reads the channel and ping role again when it posts, so a kind turned off in the meantime is skipped.
- **The drain is discord-bot-webhook's, called every minute by pg_cron** with the optional-rsvp-reminders secret the function and Vault already hold, so no new secret and no new function name (#998 is the first new name through the merge deploy). A notice posts up to about a minute after the change.
- **Each row posts once.** `claim_discord_posts()` takes rows `for update skip locked` and marks them taken, so two runs never share one. A run that dies holding rows frees them after ten minutes; a run that dies between Discord's answer and marking the row could post it twice, which is rare enough to accept.
- **The deploy window can post a notice twice.** Migrations apply before functions deploy, so for a few minutes after merge an open page on the old code still asks the relay to post while the save also queues the notice (fresh-agent review on #1729). Nothing is lost, and it ends once the functions and pages are live. Each Discord call also gives up after 10 seconds, so a hung call counts as a failed try instead of running the drain out of time and leaving its row to come back every ten minutes, never marked failed (same review).
- **Quiet hours are checked in the claim**, in the team's own time zone, running past midnight when the end is earlier than the start.
- **A failed try waits and tries again**: 1, 2, 4 then 8 minutes, five tries in all, then the row stays `failed` with `last_error`. A row whose own fields are short is `failed` at once, since no later try can fix it. Nothing reads the failures yet; #1711 (Discord activity) will.
- **`submit_season_signup()` now refuses a blank character**, whose notice could not be built (CodeRabbit on #1729). The pages never send one.
- **Two CodeRabbit notes declined (#1729).** A try is counted when the row is claimed, not when Discord fails, so a run that dies mid-post still uses up one of the five tries; counting only Discord's refusals would let such a row come back forever. Quiet hours are checked when the batch is claimed, not again before each post: a batch posts within seconds, so at worst a notice from the minute before quiet hours start posts a few seconds into them.
- **`flag_bis_list_changed()` queues nothing when its flag is already waiting**, so a second click no longer pings the officers again.
- **`my_recent_own_add()` is dropped.** It read an add back from the Audit Log for the relay's notice (#1674); `add_own_character()` queues that notice itself now.
- **Kept for now, with no cleanup job:** posted and skipped rows stay. Only teams with channels add rows, and #1711 will want the history.

[Full discussion -> #962](https://github.com/katogaming88/WGA-Raid-Hub/issues/962).

## 2026-10-29 -- The guild's Members tab: list, change a rank, hand over the guild (#1650)

Shipped: 20261029103849_guild_members_and_ranks.sql

`guild_ranks` has no write rule for any client role, so the Members tab (merged as #1704) needed functions of its own.

- **`guild_members(guild)`** lists everyone in the guild: anyone with a rank above Member there, or on a current team of it, since Member is automatic. A row left at `member` counts for nothing: the current site's Revoke Guild Officer leaves one behind, and counting it would keep someone who has left every team in the guild for good, able to be ranked or handed the guild (fresh-agent review). Each row has a name to show (their Name on a team in the guild, else their Discord name, else "Unnamed"), their rank, and whether it is the caller. It is for the Owner and anyone whose rank has `edit_guild_profile` (Admins by default), the same people the app lets onto Guild settings. There is no "manage members" permission on the grid, so it borrows that one, as the app's `manageMembers` already does.
- **`set_guild_rank(guild, person, rank)`** and **`transfer_guild_ownership(guild, person)`** are the Owner's only, checked against the Owner's own `guild_ranks` row rather than the grid: #1517's grid has no line for them, and an Owner is the one rank that holds every permission. Making someone a Member deletes their row, a leftover one included; a rank of Owner is refused here and goes through the handover. The guild can only be handed to someone who has signed in, so it is never left with an Owner nobody can act as.
- **A handover locks the Owner's row first**, so a rank change and a handover from the same Owner at the same moment run one after the other, and the second finds the caller no longer the Owner. The old Owner becomes an Admin before the new one is written, because a guild has one owner (`guild_ranks_one_owner`).
- **The current site's guild officer grant follows by the existing trigger** (`guild_ranks_keep_grant`): an Owner or Admin holds it, nobody else does. Nothing new was needed for it.
- Each change writes a guild-level `audit_log` row (no team, target the guild), as `set_boe_payout_settings()` does.

[Full discussion -> #1650](https://github.com/katogaming88/WGA-Raid-Hub/issues/1650).

## 2026-10-28 -- The new app asks the rank grids what to show: `my_permissions()` (#1649)

Shipped: 20261028150447_my_permissions.sql

The new app decided what to show from role names (`officer`, `team_leader`, the any-guild `guild_officer` flag). Since #1646 and #1647 the database asks each rank's permission instead, so the screens could show tools the database refuses, or hide ones it allows (an Assistant had no officer menu at all).

- **One function, `my_permissions(team, guild)`**, returns the permissions the caller's rank has on that team and on its guild: `{"team": [...], "guild": [...]}`. It runs `has_team_permission()` and `has_guild_permission()` over every row of `rank_permissions`, so it can never disagree with the rules. Asking one permission at a time would have been about two dozen calls per page (Kat, 2026-10-28, chose the one function).
- **Both arguments are optional.** A guild page names no team. When a team is named, its own guild is asked about, whatever guild is passed, so naming a team cannot borrow another guild's rank.
- **Runs as the caller (not SECURITY DEFINER).** `has_team_permission()` and `has_guild_permission()` already take identity from `auth.uid()`, and `rank_permissions` is public. EXECUTE for `authenticated` only.
- **Site admins are not in it**, matching the two functions it calls. The app adds Staff itself where the database lets them.
- **Team settings stay the Team Owner's.** The grid has no "edit team settings" permission, so the app's Loot and Signup settings still ask whether the person leads the team.

[Full discussion -> #1649](https://github.com/katogaming88/WGA-Raid-Hub/issues/1649).

---

## 2026-10-28 -- We Go Again's people get their new ranks: Kat is the guild's Owner, both site admins Admins (#1648)

Shipped: 20261028115219_wga_new_ranks.sql

#1517's cutover list for We Go Again, done now so the guild test's testers have their ranks.

- **Already done by #1645:** each team's team leader is its Team Owner, officers are Officers, raiders are Raiders, nobody is an Assistant, and the two guild officers are Admins.
- **Each team's one team leader is its Team Owner** (Kat, 2026-10-28: there should never be more than one). Production has exactly one on every team; Hellfire Rollers and Wrathless share theirs. Should a second appear, `team_members_keep_rank_and_role` makes them an Officer, so the migration does not check for one.
- **Both of We Go Again's site admins become Admins**, named by their `site_admin` grant rather than by id: Rex, so he keeps recording BoE sales, and Kat, whose row then becomes **Owner**. Kat is named by her Discord id: this is a one-off for one guild. The migration stops if We Go Again has members and no Owner results.
- **`boe_manager` grants stay until cutover** for the current site; the new app ignores them.
- **The seed's Owner is Immolation's team leader**, a persona no test uses as an ungranted leader. The seed's site admin stays Staff with no guild rank, unlike Rex, so the tests keep a Staff who gets nothing from the guild.

[Full discussion -> #1648](https://github.com/katogaming88/WGA-Raid-Hub/issues/1648).

---

## 2026-10-28 -- A guild rank only reads inside a team: "See every team (read-only)" on the guild grid, and the two per-person switches go (#1647, part 2)

Shipped: 20261028000710_guild_officers_read_every_team.sql

The second half of #1647. #1517 planned two per-person switches, "See every team, read-only" and "Officer on every team". Kat replaced them (2026-10-28): a guild officer reads every team, and anyone who also runs a team is promoted on it by its Team Owner.

- **Read-only is a guild grid row, `view_every_team`** ("See every team (read-only)"), on for Admins in every guild, new and existing. The Owner has it, as every guild permission, and can switch it per rank like the rest of the grid. It reads what an Officer reads on every team in the guild and writes nothing. Two pieces carry it:
  - `my_permission_team_ids()` answers the four read-only team permissions (`see_rsvps`, `view_reports`, `view_loot`, `view_team_audit_log`) as an Officer for it. Every rule and function asking those four only reads, and none is in `write_audit_log()`'s list.
  - The officer reads that ask an edit permission take `my_guild_permission_team_ids('view_every_team')` (part 1's helper): memberships, people, characters, main swaps, removal reasons, boss groups, lineups, boss picks, raid night participation, signups, `incoming_roster`, `resolve_person()`, `also_on_teams()` and `earlier_characters()`. Officer notes and the priority list's two dismissal lists get a SELECT rule of their own, since their only rule was a write rule (fresh review).
- **Left out of it on purpose:** invite links (the code is a key to join the team), the Battle.net and unnamed-member lookups (Assign tools), and BoE finds, which follow the guild's own BoE permissions (#1694).
- **No guild rank writes inside a team.** 24 functions drop their separate guild officer arm. Of 21 rules, 12 drop it and 9 officer reads swap it for the grid row. Both were done by exact substitution from the generated definitions and `pg_policies`.
- **The switch columns are dropped.** `guild_ranks.sees_every_team` and `officer_on_every_team` (#1645) were never set; #1646's `my_permission_team_ids()` read the second. A rank row is now only for owner, admin and team_lead.
- **The current site: We Go Again's two guild officers lose their writes on other teams** (roster, attendance, schedule, bios, #607) and keep reading every team (Kat, 2026-10-28). Each keeps everything on the team they hold a rank on, and the current site's edit buttons on other teams fail until cutover. Its Grant and Revoke Guild Officer keep working as in #1645: an Admin reads every team.
- **`is_guild_officer_of_team()` and `is_guild_officer_of()` are dropped**, since nothing asks them. `my_guild_officer_team_ids()` stays for the `guild_ranks` read rule.
- **On the way there:** this PR first built the two switches, with today's guild officers given "Officer on every team". The tests showed that would also give them loot import, priority and approvals on every team, and Kat chose the read-only grid row instead.

[Full discussion -> #1647](https://github.com/katogaming88/WGA-Raid-Hub/issues/1647).

---

## 2026-10-27 -- Guild-level checks ask the guild grid in their own guild; bio cards and BoE payout settings move to the guild (#1647, part 1)

Shipped: 20261027222102_guild_checks_ask_permission.sql

The first half of #1647. The team checks' guild officer arm becoming "Officer on every team" and "See every team, read-only" is part 2.

- **Which permission each check asks:** `create_teams` for `create_team()`; `rename_archive_teams` for `update_team()`, `set_team_archived()` and `set_team_unlisted()` (unlisting goes with archiving); `edit_all_bios` / `edit_own_bio` for the bio cards; `record_boe` for listing, selling, retiring, editing, reverting and deleting a find, and for `resolve_boe_finder_discord_id()`; `pay_any_boe` for `can_settle_boe()` beside the team's own `pay_boe_cuts`; `edit_boe_settings` for the payout settings (until now site admins only); `view_guild_audit_log` for the audit log's guild arm, which also reads the guild's own rows (bio card and payout settings saves, no team, the guild as `target_id`; CodeRabbit). Each in the guild of the team or find it acts on, never "any guild".
- **One lookup per query for the rules:** `my_guild_permission_team_ids('<permission>')`, every team in a guild where the caller has that permission, wrapped and constant-named like `my_permission_team_ids()`. The BoE read rules take `pay_any_boe` as well as `record_boe`, so whoever may pay a find can see it.
- **BoE Manager counts as `record_boe` and `pay_any_boe` in its own guild until cutover**, inside `has_guild_permission()`, so the current site keeps working and nothing asks `is_boe_manager()` (any guild) any more. The `boe-sold-webhook` Edge Function asked it too; it now takes the caller's `my_guild_permission_team_ids('record_boe')` and checks the find's team once the row is read (fresh review). It reads the row as the caller rather than the service role, and posts only We Go Again's sales, because the one sold channel is We Go Again's; per-guild channels are #1695 (CodeRabbit). It stays for the current site's buttons, as `is_guild_officer()` does; `tests/rls/guild-officer-per-guild.test.js` fails if a rule, view or function calls either.
- **We Go Again's guild officers gain BoE recording and the payout settings**, because they are Admins (#1645) and the default grid gives Admins both. On the current site the BoE buttons still follow `is_boe_manager()`, so nothing changes on screen.
- **A card is someone's own by its `personId`.** The cards had no owner, and "edit own bio card" needs one. With `edit_own_bio` only, a save must bring back every card that is not the caller's (including any card with no `personId`) unchanged and in the same order, so they can add, edit, move among and remove only their own, and at most one card may be theirs (fresh review). The guild row is locked for the check. Nothing sets `personId` yet; the new app's editor will when Team Leads get their page.
- **Bio cards and payout settings are columns on `guilds`** (`officer_bios`, `boe_payout_floor`, `boe_payout_pivot`), public like the rest of the row, written only by their two functions. Production has one guild, so the `site_settings` values became We Go Again's (the first guild) and the old columns were dropped. Both functions take the guild (left out, the only guild while there is one, as for the grants in #1324); the current site passes We Go Again's id. `boe_record_sale()` prices from the finding team's guild.
- **The team functions and both settings writers write their own audit row**, because the caller need not be an officer of the team, which `write_audit_log()` asks.
- **Not done here:** "Change a team's Team Owner" and "Edit guild profile" have no function yet; they come with their pages.

[Full discussion -> #1647](https://github.com/katogaming88/WGA-Raid-Hub/issues/1647).

---

## 2026-10-27 -- Loot, priority, BoE, audit log and team-leader checks ask the team grid; team-leader-only becomes Team Owner (#1646, part 2)

Shipped: 20261027204027_team_checks_ask_permission_loot.sql

The second half of #1646. With it, no team-level check compares role names; the guild-level ones (BoE Manager grants, bio cards, `resolve_person()`'s BoE flag) are the next issue.

- **Changing loot is `manage_loot`, reading it is `view_loot`.** Writing loot, priority, scoring, performance, gear and raid progress, acting on BiS, M+ and received-item requests (and the inbox note that tells the raider), loot responses and marking received ask `manage_loot`. Reading wishlists and the three request queues, the RCLC export, the drift check and the suggested order ask `view_loot`, the grid's "read-only" line, so an Assistant sees them and cannot act. The two dismissal tables have no public read and stay with `manage_loot`.
- **Attendance reads the lineup.** Attendance is taken against the night's lineup (`wcl-sync`'s attendance pull reads `raid_night_lineups` and `raid_night_bosses`), so their read rules take `attendance` beside part 1's `edit_schedule`; on the default grid the two go together (CodeRabbit).
- **The team's own BoE is `pay_boe_cuts`**, beside the BoE Manager and site admin arms; **the audit log is `view_team_audit_log`**; **the streamer list is `edit_roster`**, as it is the team's people.
- **Team Owner, not team leader.** #1517 makes team settings and the grid "Team Owner only" and keeps them off the grid, so `my_leader_team_ids()` now returns the teams the caller owns and everything that asked it follows unchanged: `team_settings` writes, the team leaders' direct `team_members` writes, season start, granting and revoking roles, and archiving an officer. Production had one current team leader per team and #1645 made each the owner, so nobody's access moved. A second team leader is an Officer by rank (#1517: "Co-leads are Officers") until the owner steps down. The current site hands a team over that way (make someone team leader, then step down), so a new trigger, `team_members_pass_ownership()`, gives the team to the earliest other current team leader who has signed in (then any other) when its owner stops being one (another rank, archived, moved or deleted); with none, the team waits for a site admin as before, never left owned by nobody while a team leader is there (CodeRabbit). Two older tests that had one act after the owner was archived now have the owner act.
- **The Edge Functions follow.** `wcl-sync` asks `attendance` for its attendance sync and `manage_loot` for scoring, performance and the season tab's log lookups; `blizzard-gear-sync` (gear) asks `manage_loot`. Both used to read the role (CodeRabbit caught the attendance sync).
- **Snapshots:** the real owners have no account on a restored snapshot, so `snapshot-personas.js` makes each team's leader persona its owner and the real one an Officer, or nobody could try the owner's pages locally.

[Full discussion -> #1646](https://github.com/katogaming88/WGA-Raid-Hub/issues/1646).

---

## 2026-10-27 -- Roster, schedule, attendance, signup and report checks ask the team grid's permission (#1646, part 1)

Shipped: 20261027192144_team_checks_ask_permission.sql

The first half of moving the "officer or team leader" checks onto #1645's ranks, so an Assistant can help run raids before cutover. Loot, priority, settings and the team-leader-only checks are part 2.

- **Which permission each check asks:** `edit_roster` for players, names, officer notes, memberships, people and characters on the team, main swaps, removal reasons, invite links and the Battle.net and unnamed-member lookups; `edit_schedule` for the schedule, its exceptions and settings, lineups, boss picks and boss groups; `see_rsvps` for everyone's RSVPs; `attendance` for attendance, raid night participation, the rotator week and setting someone's RSVP (bench); `manage_signups` for season signups, and with `edit_roster` as well for adding one to the roster (the roster functions it calls ask that); `view_reports` for raid reports and kills.
- **One lookup per query, as before.** The table rules call `my_permission_team_ids('<permission>')`, an array of the caller's teams with that permission, wrapped in `(select ...)` so it runs once per query like `my_officer_team_ids()` did (#1106). It takes only a constant name, which the rule-shape test allows. `has_team_permission()` now asks it, so the two cannot disagree.
- **`write_audit_log()` lets in anyone with a team permission that changes something** (`edit_roster`, `edit_schedule`, `attendance`, `manage_signups`, `manage_loot`, `pay_boe_cuts`, `promote_assistants`), because every officer-side action logs through it. A read-only permission (RSVPs, reports, loot, the audit log) does not, so it cannot add rows that look like someone did something (CodeRabbit).
- **Archiving an Assistant also asks `promote_assistants`**, because they come back a Raider, so it takes the rank away; on the default grid that is Officers and the Team Owner, not another Assistant (fresh-agent review). A guild officer of the team's guild still can, as before (CodeRabbit).
- **Identity reads follow `edit_roster`:** `team_members`, `people` and `characters` on the team, and `resolve_person()`, which still shows the BoE Manager flag only to the callers who saw it before (the person, site admins, any officer or team leader, guild officers; CodeRabbit). A team whose grid turned `edit_roster` off for a rank would hide them from that rank's other pages; nothing can change a grid until the grid page exists.
- **The guild officer and site admin arms are untouched** (the next issue), and so is the current site: an Assistant is a raider there, and Officers and Team Owners pass exactly what officers and team leaders did.

[Full discussion -> #1646](https://github.com/katogaming88/WGA-Raid-Hub/issues/1646).

---

## 2026-10-27 -- Guild and team ranks, with each rank's permissions stored, kept in step with today's roles (#1645)

Shipped: 20261027160445_guild_and_team_ranks.sql

The database step of #1517's roles, before cutover so the guild test's officers can try them (Kat, 2026-10-24). Nothing asks the new checks yet; moving the existing "officer or team leader" checks over is the next two issues.

- **Team rank is a column on `team_members`** (`rank`: owner, officer, assistant, raider), since each person holds one rank per team and the membership row is already that. One owner per team is a unique index over the current rows.
- **Guild rank is its own table, `guild_ranks`** (owner, admin, team_lead, member), one row per person per guild, with the two per-person switches ("See every team, read-only", "Officer on every team") on the same row, both off. Member is automatic for anyone on a team in the guild, so a member has a row only to hold a switch. One owner per guild is a unique index.
- **The grids are rows.** `rank_permissions` lists every permission on both grids with #1517's defaults; `guild_rank_permissions` and `team_rank_permissions` are each guild's and team's own copy, filled by a trigger when it is made and backfilled here. A row means the rank has the permission. Owners hold everything on their grid and have no rows, so the owner-only lines ("Promote and demote Admins", "Edit team settings and the grid") are not stored at all. A composite key on `(permission, scope)` keeps a team permission off the guild grid and back.
- **Two checks, never null:** `has_team_permission(team_id, permission)` and `has_guild_permission(guild_id, permission)`. "Officer on every team" answers as an officer; "See every team" is stored only, for the read rules that come later. A name not on the grid is false even for an owner, so a misspelt check fails closed.
- **Kept in step both ways until cutover**, because the current site writes `team_members.role` directly (Grant and Revoke Officer) and `guild_grants` through Grant and Revoke Guild Officer. Team: owner = `team_leader`, officer = `officer`, assistant and raider = `raider`; a `team_leader` on a team that already has an owner is an officer by rank and still a team leader on the current site (Phoenix's co-leader). A check constraint holds the pairs, and a write naming both is judged by it rather than quietly fixed. Bringing a member back takes the rank from the role the revive names, so a returning Assistant is a Raider. A client cannot write `rank` directly (a guard trigger, as for `archived_at`); the team leaders' direct `role` writes still work. Guild: owner and admin hold a `guild_officer` grant and nobody else does; revoking the owner's grant is refused. BoE Manager has no rank (it goes away at cutover), and Staff is `site_admin` unchanged.
- **"Exactly one" is at most one, enforced; at least one by construction.** `create_team()` and `create_guild()` make their caller the owner, and every team on production has one team leader. Requiring one at commit would stop a site admin from removing a team leader on the current site, which has no way to hand a team over. We Go Again has no guild owner until the conversion issue picks one (Kat, per #1517).
- **The backfill is only what keeps the two in step:** each team's earliest current team leader is its owner, the other roles keep their names, and each guild officer grant is an admin rank. It runs with the `updated_at` and person triggers off, so no membership looks edited (#272).

[Full discussion -> #1517](https://github.com/katogaming88/WGA-Raid-Hub/issues/1517).

---

## 2026-10-27 -- A grant belongs to a guild, and a guild officer acts in their own guild (#1324)

Shipped: 20261027135907_guild_officer_per_guild.sql

Every guild officer check asked `is_guild_officer()`, "a guild officer in any guild", and Grant Guild Officer, Grant BoE Manager, Grant Site Admin and Add Team worked out the guild by assuming there was only one. With a second guild the four buttons stopped, for We Go Again too, and a We Go Again guild officer could add a player to the other guild's roster (measured 2026-09-23).

- **A guild officer grant, a BoE manager grant and a new team name their guild.** `admin_grant_guild_officer()`, `admin_grant_boe_manager()`, their revokes and `admin_create_team()` take `guild_id`. Left out it is the only guild while there is one, so no caller had to change at once, and an error naming the problem once there are two. A person can hold the same grant in two guilds (the unique key was already per guild), so the duplicate check and the revoke are per guild too. The lists return each grant's `guild_id`, and the Site Admin page has a Guild picker on those three forms and a Guild column on both lists.
- **A site admin is site-wide.** `is_site_admin()` reads no guild, so its grant takes none: the row names the first guild because the column needs one, and its duplicate check and revoke ignore it.
- **A guild officer reaches the teams of their own guilds.** Rules ask `my_guild_officer_team_ids()`, the once-per-query array (#1106); functions ask `is_guild_officer_of_team(team_id)`, which is never null so a missing team cannot slip through an `if not (...)`. The 22 rules and 23 functions were rewritten by exact substitution of the one call, so nothing else in them changed. `people` and `characters` have no team: a guild officer reads a person on a team in their guild, the shape the officer branch already had. `resolve_person()` lists only those teams, and `incoming_roster` shows pending signups to the signup's own guild.
- **Audit rows with no team are site admins' only.** Grants, boss caps and bio saves log with no team, which belongs to no guild. No page shows them to a guild officer (the officer tab filters to a team; the Admin page is site admins only). `write_audit_log()` no longer lets a guild officer write one; `set_encounter_cap()` and `set_guild_officer_bios()` write their own row, as `create_guild()` does.
- **A boss's raider cap is Blizzard's, so only a site admin sets it** (Kat, 2026-10-27). It is the same for every guild (regular Mythic is 20; a flex fight allows more), so no guild should set the maximum; a guild officer could before. Whether a team brings the maximum on a flex fight is the team's own choice, which this does not touch.
- **One check stays "any guild", because it is stored once for the whole site:** the guild officer bio cards (`set_guild_officer_bios()`, which #1647 moves to the guild). `is_guild_officer()` also stays for deciding what to show (the current site's menus, the bio photo upload). `tests/rls/guild-officer-per-guild.test.js` fails if any other rule, view or function calls it.
- **Not in this change:** `is_boe_manager()` still asks any guild; BoE grants are now per guild, and the BoE checks follow in #1647. The guild-creation switch stays shut until the rest of the Multi-guild milestone is done.

[Full discussion -> #1324](https://github.com/katogaming88/WGA-Raid-Hub/issues/1324).

---

## 2026-10-23 -- Add character: a member with no roster character adds their own; a main swap keeps an officer (#1463)

Shipped: 20261026163945_add_own_character.sql

Someone with a current membership on a team and no active character there had no way onto the roster but an officer: `request_main_swap()` refuses anyone without a character to swap from. Kat, 2026-10-23: a player joining partway through the season adds their own character, and an officer undoes a wrong one afterwards. This replaces the 2026-10-06 decision that a member's first character goes through an officer.

- **`add_own_character(team_id, character_id, class_spec_id)`**, `SECURITY DEFINER`, for `authenticated`. The character has to be on the caller's account and the spec of its class. A new character starts as a trial joining that day; one they played on this team before keeps its own trial flag, join date and history, as a re-add does, while its backup flags and the wishlist and BiS exceptions an officer set for its last stint reset, as with the signup add and the invite link.
- **Refused:** no membership on the team, an ended one (#1401), anyone with an active character there (a main swap), a character already on the roster, and a removed character someone else held there (its history is theirs, as #1433 holds for a swap).
- **The membership is held first** (#1432), `for no key update` rather than the officers' share hold: it still waits behind Archive Member's `for update`, and also queues two of the caller's own adds (a double click, two tabs), which a share hold would let both through to add two characters.
- **Officers are told in Discord**, the officer channel, through `discord-bot-webhook`'s `addCharacter` action, sent by the page once the add returns, as signup notices are. The Audit Log gets "Player Added", "<spec>, added by the member", written by the function itself since `write_audit_log()` is an officer's.
- **Mistakes are undone after the fact** with Remove claim, Remove or Archive Member. Who may claim a Member is unchanged. A main swap keeps an officer's approval, since it archives a character and moves its attendance.

[Full discussion -> #1463](https://github.com/katogaming88/WGA-Raid-Hub/issues/1463).

---

## 2026-10-08 -- an approved main swap refuses an alt that is someone else's character (#1433)

Shipped: 20261008153641_approved_swap_links_revived_row.sql

Approving a main swap brought the alt's roster row back with the link it already had (`coalesce(players.team_member_id, excluded.team_member_id)`). An alt someone else once played on this team came back as their character: the raider's old character was archived, the raider held nothing on the team, and the "approved" notice went to the other person, since an inbox reads by the row's link.

- **A row someone else holds is refused, on the roster or archived**: "<alt> is someone else's character on this team", and the swap stays waiting for the officer to decline it or sort the row out (Russell, 2026-10-08). The issue asked for the row to move to the raider, as a signup main swap moves a revived row to the signer. That was rejected once the code review laid out what moves with it: the row's loot (which then counts toward the raider's season total), its attendance (on nights both raided, the raider's own record stays on the old character and the other person's reads as theirs), its inbox, wishlist, streamer entry, officer notes and removal reason. The roster row is keyed on the name, so the database cannot tell whether the name came back to the person who played it or was freed and taken by someone new. How a reused name keeps two people's history apart is a separate decision, with the roster row keyed on person and character as the shape under consideration. The refusal holds also when the holder's membership has ended. A row nobody holds, or the raider's own, is approved onto as before and takes the raider's membership.
- **The raider is the person on the request.** The old character's link used to stand in for them. On the current site an officer's Remove claim unlinks a character and a later claim by name can hand it to someone else, so a swap approved after that would have put the alt, and the notice, on that person. The approval now reads the membership of `main_swap_requests.person_id` on the team, holds it for share, and refuses a swap whose old character is no longer linked to it ("<old> is no longer linked to the raider who asked") or whose raider has left the team (reachable only past the #1428 trigger, by a restore with triggers off).
- **Reachable with no mistake by anyone.** The ask refuses a name already on the roster, so a live row came on while the swap waited: the raider deleted, renamed or moved the character after asking, Blizzard freed the name, and someone else on the realm brought it onto the team through the invite link, the Battle.net auto-link, a swap of their own or a signup. A typo on a signup or a Discord claim of an unlinked row by that name gets there too, and so does an officer re-adding the other person's archived row. `characters` is unique on the Blizzard id only, so two people can list one name.
- **The lock order does not change.** The read that decides the refusal holds the row the upsert holds next (`for no key update`), so the order stays membership, new roster row, old character, request (#1428). A row added after that read is the upsert's to meet, as before.
- **The signup path is left as it is**: it still moves a revived row to the signer, and links a new character to the old character's membership even when that membership has ended (found in #1432). Both wait on the same decision. The #1428 trigger's "Already on the roster" approval onto an unlinked row, which leaves the row unlinked, is filed on its own.

[Full discussion -> #1433](https://github.com/katogaming88/WGA-Raid-Hub/issues/1433).

---

## 2026-10-06 -- a row for every Warcraft Logs report, saying whether it is the team's raid (#1469)

Shipped: 20261007145043_team_raid_reports.sql

Three readers decided on their own which reports were the team's: attendance by the title rule (`wcl-sync`), and the kills and the progression card by counting every report in the guild. Nothing kept a list of the reports, so an officer could neither see what the syncs had read nor overturn the rule. `team_raid_reports` is that list, the first of four steps (#1469 to #1472); nothing reads it yet.

- **The sync records, the database decides.** `wcl-progression-sync` writes one row per team and report on every run, with the title rule's verdict in `kind`. An officer's choice goes in `kind_override` (#1472) and `effective_kind` is the one the readers will count (#1471). The first build put the rule inside the sync and deleted the kills it judged; it was dropped in #1468's review, since a judgment an officer overturns would have lost them.
- **The verdict moves with the title.** The sync rewrites `kind` on every run, so a report renamed on Warcraft Logs is judged again; an override is never sent, so it stands through the rewrite. One rule, `_shared/alt-run.ts`, now serves both syncs.
- **Never deleted by the site or the sync.** The sync reads a guild's reports from a tier's start, so a row is the only record of an older report. Neither the site roles nor the service role can delete one, and the site roles keep SELECT only, so a direct write is refused rather than filtered to nothing. A team's deletion still takes its rows with it.
- **Read like `team_raid_kills`:** the team's raiders and officers, guild officers and site admins. No public read until #1286 sets the rule for a new table.
- **One fetch per team, from the tier start.** The sync read the guild's whole history once for each raid on the team's list (both teams list two), about 270 points a run. It now reads the current tier's reports once per team, with each report's title and zone, and the earlier tiers' once more only while a raid filed under one is listed (below). Complexity is fixed by the query's shape (measured 2026-10-06: page size x (5 + 100 x fields per fight) + 4, refused above 50,000), so the two report fields add nothing that matters at 50 a page.
- **A raid filed under an earlier tier is read from that tier's start.** A raid already on file keeps its tier, as before, and its progress and kills come from the reports since the start of the tier it is filed under: one more read for the team, from the earliest such tier's start up to the current tier's, so the extra window never grows past the earlier tiers; none for a raid with no bosses, a raid filed under a tier that starts later, or a current tier with no start, all inside the current read already. Warcraft Logs places a report in a window by its start, both ends included (measured 2026-10-08), so a night running past a tier's start belongs to the read before it, and only a report starting on that instant comes back from both, kept once. Read from the current tier's start, the outgoing raid on launch day would rebuild its progress from the new tier's nights. The first build skipped such a raid instead, and the second review showed the cost: a new raid an officer adds before the launch is filed under the outgoing tier, and would never have synced from the launch on. That raid stays filed under the outgoing tier, as on main, which Season View and `close_season()` read; filing it under the tier it belongs to is a separate question. No team lists a raid filed under an earlier tier today (read 2026-10-07).
- **A reports page or a zone query Warcraft Logs does not answer is the team's error for that run,** and nothing is written for it, and so is a list still going at the page cap. The loop used to stop and carry on with the partial list, and progress rebuilt from a partial list can lose a kill date; an unanswered zone query read as a zone it does not know, which would now drop that raid's bosses out of every report's counts.
- **A failed reports write is reported, and the progress and kills still sync,** as a failed kills write already was. A raid counts as synced once its progress is written.
- **The counts are Heroic and Mythic pulls and kills on the bosses of the raids the team lists,** as the progression card counts them (each boss from its raid's tier start), counted again on every run that reads the report: a raid taken off the list leaves the counts of the reports still read. A report of another raid keeps its row with zero. Each pull is kept as a fact in #1470.
- **No key from `team_raid_kills` yet.** Its rows predate the table; #1470 keys every pull to its report.

[Full discussion -> #1469](https://github.com/katogaming88/WGA-Raid-Hub/issues/1469).

---

## 2026-10-06 -- Remove and a signup add hold the membership before the character (#1432)

Shipped: 20261006204019_membership_before_character.sql

Archive Member (`archive_team_member()`) locks the membership, then each of the person's characters. Remove (`archive_player()`) and a signup add (`add_signup_to_roster()`) took the character first and reached the membership last, through the foreign keys on `removal_reasons.team_member_id` (since #1427) and on the new character's `team_member_id`. Run on the same raider at the same moment, each waited on the other and Postgres cancelled one with "deadlock detected". Both now hold the membership first.

- **Through a helper that runs as its owner, `hold_team_member()`.** Both functions run with the officer's own rights, and a share lock on a membership row is filtered by `team_members`' UPDATE policy, which only team leaders and site admins pass. For a plain officer or a guild officer the lock would have matched no row and held nothing, with no error, so the fix as the issue first described it would have changed nothing for most officers. The helper is gated like `archive_player()`, and also lets a call with nobody signed in through, which only the database owner can make, since a signup add made that way has always worked. It holds the row for share and writes nothing.
- **Share, not update.** The hold only has to wait behind Archive Member's `for update`. Share also lets the review (#1428), a claim and another Remove on the same membership run beside it.
- **The add holds the signer's membership and the old character's,** lowest id first. The main swap picker lists any character on the roster, so the old one can belong to someone else.
- **Being able to wait has two consequences, both handled.** A signup main swap that waited behind Archive Member finds the old character already off the roster, and no longer stamps it a second time, since its removal reason is keyed on the date it left. A signer archived while the add waited is brought back, as if the archive had landed first (#1402).
- **The restore of an archived signer stays before the holds,** so two adds for one archived signer in the same batch push still take the membership for update one after the other. Accepted: two adds for one signer that meet an archive in the same instant both hold for share and both try to upgrade, so one is cancelled and the officer adds it again. Two swaps in one batch from each other's characters, when a signer's membership is archived, can take their holds out of order, with the same outcome.
- **Also accepted:** a claim that links the character to a membership between Remove's read and its hold is not covered, and the same holds for the old character of a signup swap, where the window includes the wait at the holds. Either would also need that membership archived in the same instant.
- **`review_main_swap_request()` is recreated with one comment changed**, which named the key share a removal took on the membership.
- **Measured, not only commented.** The suite runs each case in one transaction and cannot see a deadlock, so the held locks are tested (`rowLockModes()`) and the order was measured by a two-session script on the pull request: before the migration both paths ended in "deadlock detected", and after it the call waits holding nothing on the character.
- **Found, not fixed here:** a signup main swap from a character whose membership has ended links the new character to that ended membership, with no race needed.

[Full discussion -> #1432](https://github.com/katogaming88/WGA-Raid-Hub/issues/1432).

---

## 2026-10-02 -- a boss killed earlier in the lockout comes off the team's later nights (#1246)

Shipped: 20261005220909_lineup_skips_killed_bosses.sql

Every kill is kept (`team_raid_kills`) and each night says its difficulty, but an officer still took each killed boss off the coming nights by hand. The lineup now does it.

- **At kill time, by trigger.** An after-insert statement trigger on `team_raid_kills` runs `skip_killed_bosses()` on the rows the insert stored, so a kill reaches the plan on the progression sync's next run (Monday, Tuesday and Thursday evenings Eastern). A kill from another night waits for the next of those runs.
- **An error fails the insert.** The sync sends every kill again on its next run, which retries the skip. The failure shows only in the run's reply today, which nothing reads; recording each run's outcome, as #1174 does for the gear sweep, is #1475. Turning the error into a warning was the first build; the review showed it would never retry, since a re-sent kill is skipped as already stored and the next log of it is no longer the first.
- **One rule decides which kills count for a night,** `kills_before_night()`: the boss's kills at the night's difficulty, earlier in the night's lockout and before the night. A kill counts in the lockout its report started in (`lockout_start_at()`), so a Tuesday report from before the reset belongs to the week before. The skip and a newly planned night both use it.
- **Which nights.** The team's nights not yet started (any night after today, and tonight until its scheduled start), whose difficulty from `raid_night_info()` matches, where no officer has saved the boss (`confirmed_at`) or skipped it. A night that goes Heroic into Mythic counts as Mythic, so a Heroic kill leaves its boss on it, and a night with no difficulty is never touched. The kill's own night keeps its lineup, which #1242's attendance reads.
- **A night under way is left alone.** Decided on review: once a raid starts, its plan is the record #1242's participation is compared against, and a boss greyed out between pulls is a surprise to the raid leader. The start is `raid_night_info()`'s, in the night's own time zone; a night with no start time counts as started. A late log picked up before the start still reaches tonight. The sync's first tick is 8:00 pm Eastern, so a team that starts at or before 8:00 gets no tick before its start; the fix for that is the cron window (`20260821010329_wcl_progression_sync_wider_window.sql`), not this rule. Planning tonight after its start still fills it, with killed bosses arriving skipped: that makes a plan, it does not edit one.
- **Only when the insert brings the night's first kills.** A boss comes off a night when every kill of it before the night arrived in this insert. Another log of a kill already counted changes nothing, which is what lets Put back stick, and a Tuesday log uploaded after Friday's still reaches Thursday. Two logs in one insert count once, as the earlier report's.
- **The boss stays on the list as skipped, with the kill in `raid_night_bosses.skipped_for_kill_id`.** Put back and a lineup save clear it, as they clear a hand skip, and a check keeps the column on skipped bosses only. It is what the grid's greying (kat's board A2 on #1216) can read; the page is not part of this.
- **A night planned after the kill arrives skipped,** with the same audit entry.
- **Logged with no actor,** through `log_killed_boss_skips()`, which the skip and the fill share. One `Skip Killed Boss` entry per boss per night, naming the night, the boss, the kill's date, its difficulty and its report. The audit log readers show a blank author for a null actor, so the action name is what says the sync did it.
- **The lock comes first.** The skip takes the per-team lineup lock before it reads, so a night filled at the same moment is either seen by the skip or sees the kill, and the hourly fill now takes its team locks in team order, as the skip does. A test wraps the rule to refuse a read made without the team's lock; the race itself cannot be staged in one rolled-back transaction.
- **Only the team's raids count** (#1471, `20261127194940_main_reports_only.sql`). `team_raid_kills` keeps every kill the sync reads, alt runs included; `kills_before_night()` counts only kills from reports whose `team_raid_reports.effective_kind` is `main`, so an alt group's kill takes nothing off. The first build counted every kill; a fix inside the sync was built and dropped in review then, since it deleted the kills it judged, which loses them if the judgment is overturned.
- **No catch-up at deploy:** production held no lineup rows when this was built, so there was nothing planned for kills already stored to reach.
- **Accepted, from the review:** a report that runs on into the next raid night dates its kills to the night it started, so a boss killed in the later night is taken off that night; a night whose difficulty an officer changes after the skip keeps the skip, or misses one, by the order things happened; a delete and re-fetch of `team_raid_kills` treats every kill as new, re-skipping bosses an officer put back; and the night's difficulty and start are read once per boss row, a few dozen lookups on the sync's three evenings a week.
- **Not here:** re-checking filled nights when a night's difficulty changes, and the grid's greying.

[Full discussion -> #1246](https://github.com/katogaming88/WGA-Raid-Hub/issues/1246).

---

## 2026-10-04 -- the nightly backup dumps stay unencrypted (#1418)

Shipped: no migration, decision only.

`db-backup.yml` uploads two unencrypted `pg_dump` files (the public schema,
and `auth.users`/`auth.identities`) to R2 every night. Kat's call: leave it,
option 3 from the issue. R2 already encrypts stored files at rest, so the
real exposure is whoever holds the workflow's secrets or the read-only
restore profile -- the same people who already hold full production
access, encrypted backups or not. Encrypting in the workflow (option 1)
trades that for a worse failure mode on a small volunteer-run project with
no real key-custody practice: a lost offline private key loses every
backup, which defeats the point of having them. Trimming the auth dump
(option 2) is not pursued either -- a restore should rebuild the full
account, not a partial one. Worth revisiting if the project ever has a
second site admin and a documented key-rotation plan.

[Full discussion -> #1418](https://github.com/katogaming88/WGA-Raid-Hub/issues/1418)

---

## 2026-10-04 -- every current-site character claim posts to the officer channel (#1419)

Shipped: not yet, #1419 (Discord post, #959's architecture).

The current site's Claim button (`claim_character()`) lets any signed-in
Discord account claim any unclaimed roster character, with no ownership
check -- measured exploitable on the local stack 2026-10-02. Kat's call:
option 2, post every claim to the team's officer channel, the way Mark
Received and M+ requests already do. The bug self-resolves at cutover
(#1105): the new app proves ownership through Battle.net, so this is a
time-boxed risk on a site that's retiring, and option 3's officer-approval
queue is real work not worth building for something leaving soon. Option 1
(leave it, officers keep watching Claims Management) is zero-cost but
leaves the blind spot until an officer happens to check; the poster closes
it for the cost of a small change behind #959's existing architecture.

[Full discussion -> #1419](https://github.com/katogaming88/WGA-Raid-Hub/issues/1419)

---

## 2026-10-04 -- public forms require sign-in and team membership (#1417)

Shipped: not yet, #1417 (and #1286, whose membership check this reuses).

Four request forms (M+ exclusion, BiS Source, My BiS Changed, Mark Received)
and the BoE find report call a database or Edge Function directly with no
sign-in and no rate limit. Kat's call: sign-in alone isn't enough -- nobody
reaches a team's forms without being signed in *and* a member of that
team's guild, the same membership check #1286 gives every other
members-only table and function, not a separate rule invented for these
six endpoints. A per-character hourly submission cap (counted from rows
already written) stays on top as defense in depth. A bot check (Cloudflare
Turnstile) was considered and rejected -- this is a guild tool at guild
scale, not a public target, and Turnstile adds an Edge Function dependency
and friction for a threat that doesn't apply here. The contact form is out
of scope (#959's territory).

[Full discussion -> #1417](https://github.com/katogaming88/WGA-Raid-Hub/issues/1417)

---

## 2026-09-28 -- a `names` table, separate from `team_members` (#1355)

Shipped: 20261003232012_names_table.sql

The design and Rex's review are discussed in full on #1355 (both already
summarized in this log under "ending a membership archives it; it is never
deleted" and the entries that follow it); this entry just records the table
itself landing. A `names` row is a roster row's display label, independent
of `team_members`: bare and officer-created until someone claims it
(self-service, `claim_name()`) or an officer assigns it directly, a plain
write since there's no risk to guard beyond the same-team check and the
per-team label uniqueness Rex asked for. `claim_name()` refuses on the
caller's own archived membership, the rule decided on #1355 on 2026-10-02
and already shipped for `claim_character()` (#1401) -- coming back takes an
officer, not a claim. Database only; the Roster page doesn't read or write
it yet.

[Full discussion -> #1355](https://github.com/katogaming88/WGA-Raid-Hub/issues/1355#issuecomment-5863645131)

---

## 2026-10-03 -- a role grant brings someone archived back with that role, and a revoke refuses them (#1403)

Shipped: 20261003154127_role_grant_restores_archived_member.sql

`admin_grant_team_role()` and `admin_revoke_team_role()` read a membership without asking whether #1355 had archived it. The grant refused someone archived with "already has the raider role on this team", naming a role that no longer counted. The revoke took the archived row for a role to remove: it demoted it to raider (always, since #1427 gives every archived membership a removal reason) or deleted it when nothing pointed at it. No page calls either; the site admin runs them from `docs/supabase-setup-guide.md`.

- **The grant brings them back with the granted role.** A grant is the team leader's or a site admin's action, so by the rule settled on #1355 (any action of an officer's or above brings an archived member back) it restores the membership, with the role it grants rather than the one the row held. A current membership is still refused: a sitting role is never rewritten by a grant.
- **Inline, in the row the grant already locks**, not through `restore_team_member()`. That function restores as a raider by design, and a role parameter on it would let any officer bring someone back as an officer or team leader; the grant's own gate is already the gate for setting a role. Two grants racing on one archived row run one after the other on that lock, and the second finds a current membership and is refused. The lock order against other paths stays a review item, as for #1428.
- **Logged twice**, as an officer's restore is: `team_member_restored` naming the role the row held, the entry `restore_team_member()` writes, and `team_role_granted` with `restored: true` in its detail. The invite link's join writes neither, so `team_member_restored` does not list every return to a team.
- **Only a site admin brings anyone back as team leader** (Russell, 2026-10-04), as only a site admin archives one. A team leader brings someone who left back as a raider or an officer, an archived team leader included; asking for team leader is refused with a message saying so. The rule is about coming back: a team leader still makes someone new to the team team leader, as since #910. Nobody keeps their old role either way: the role they come back with is the one the grant names. The rule holds for the grant, the only way back with a role. A team leader can still set a current member's role, team leader included, by writing the row directly under the team-leader update policy; the officer page does not offer that, and it is a role change rather than a way back, so this entry leaves it as it is.
- **One restore body per path, not a shared helper.** The three ways back write different things (the invite link's upsert, `restore_team_member()`'s raider, the grant's role); folding them into one internal function is its own change.
- **Their characters stay archived**, and no removal reason is touched. An officer re-adds the characters they play, which `restore_player()` (#1133) does.
- **Accepted:** a mistyped Discord id that belongs to someone archived now brings them back with a role instead of being refused. That is worse than a mistyped id for someone never on the team: a newcomer's row usually waits for their first sign-in, while someone who left has an account, so the role takes effect at once. It is accepted because the grant is a deliberate act by a team leader or site admin naming one Discord id, both entries say what happened, and archiving them again (`archive_team_member()`) takes the access away. The re-archived row keeps the granted role; the role they first left with is in the `team_member_restored` entry.
- **The revoke refuses an archived membership and says why**: the membership has ended, so it has no role to remove. Someone never on the team keeps "does not have a role on this team", so the site admin can tell an ended membership from a mistyped Discord id. The row is left as it is: someone archived holds no role to take, and the delete would have erased the record archiving exists to keep. The revoke locks the row before it checks, so a revoke that meets a grant restoring the same person should wait for it and then take the role the grant gave; no rolled-back test can show that, so it stays a review item. A revoke after a grant brought someone back demotes them and keeps the row, since their archived characters and their removal reason still point at it.

[Full discussion -> #1403](https://github.com/katogaming88/WGA-Raid-Hub/issues/1403).

## 2026-10-03 -- a declined main swap stays declined (#1430)

Shipped: 20261003152246_declined_main_swap_stays_declined.sql

An officer's decline did not stick. `request_main_swap()` refused only while another request was waiting, so the raider could ask for the same alt again straight away and it was back in the officers' queue. Once declined, that raider cannot ask for that alt again on that team (decided 2026-10-03).

- **Blocked for good, for that alt only.** Chosen over a block for a set time, a block until next season, an officer choice at each decline between "not now" and "no", blocking every alt for a while after a decline, and allowing the ask but showing the old decline in the queue. A button for an officer to let the raider ask again was weighed and left until officers need one. Until then the way back is an officer putting the alt on the roster by hand, or next season's signup.
- **The same alt is the same name.** It is matched by name key (lower case, no spaces) against the request's `name_realm`, the way #1428 matches it, and not by `character_id`, since choosing alts again replaces the `characters` row and nulls the request's link to it. Whatever spec they ask for counts as the same swap.
- **What does not block:** a cancelled request (the raider's own, or #1428's when the character left the roster), an approved one, a decline on another team, and another raider's decline for the same name.
- **Where it sits in the ask:** after "already on this roster" and before the waiting check, so a raider with another swap waiting is told the alt was declined rather than that one is waiting.
- **One read for both rules, no lock and no backfill** (from the code review). The decline and the waiting request are read in one statement, so a decline that commits while the raider asks again is seen either as still waiting or as declined, and the ask is refused either way. Read in two statements, a decline landing between them passed both, and #1428's lock on the character the ask swaps from stopped that only when it was the character the declined request was from. Production has no main swap requests (2026-10-03).
- **A decline does not lapse.** If officers later put the alt on the roster and it leaves again, the old decline still refuses the ask. The officers' way back covers it: they add the alt by hand again. The lift for officers is what would clear it, if one is ever built.
- **The raider sees it on the new app's Characters card**, where a declined alt shows Declined and the officer's note instead of the ask, in a pull request after this migration's.

[Full discussion -> #1430](https://github.com/katogaming88/WGA-Raid-Hub/issues/1430).

## 2026-10-03 -- the Roster tab's re-add is one call that keeps why they left (#1133)

Shipped: 20261003130915_restore_player.sql

Re-adding a removed player on the Roster tab was three client writes: an update of the character, a second write clearing its removal reason that swallowed its own failure, and the audit entry. Two rules settled since the issue was filed changed the fix: a removal's reason is never lost (#1427), and any officer action that brings someone back restores their archived membership (#1355). This supersedes the #476 entries' "Cleared (`null`) on reactivation".

- **One function, `restore_player()`, run with the officer's rights** like `archive_player()`, which it pairs with. It takes the form's values, so the re-add happens whole or not at all, and the rebuilt Roster page (#1360) can call the same function.
- **The reason stays.** The function never touches `player_officer_notes` or `removal_reasons`. The notes columns keep the latest reason, and a later removal still gets a row of its own, dated by its own `archived_at`.
- **The membership comes back through `restore_team_member()`, asked about every linked character**, not only one whose membership reads as archived. That call locks the membership before the character is written, the order `archive_team_member()` takes, so an archive cannot land between the read and the update. The character's own link decides whose membership comes back, since a Roster re-add has no signer to go by, unlike the signup add (#1402). A link to another team's membership is refused (none on production on 2026-10-03, of 76 linked characters).
- **A blank field keeps what the character had.** The old re-add blanked a nickname or join date the form left empty; of 70 removed characters on 2026-10-03, 20 carried a nickname and 39 a join date. The form pre-fills today's date, so a re-add still replaces the join date unless the officer clears the field. The backup flags, the rotator flag and the BiS link carry over, as before.
- **Only the spelling of the name can change, and the link must be the one it read.** Otherwise the update refuses, and the membership restore rolls back with it.
- **The audit entry is written inside the function**, as `add_signup_to_roster()` has since #1136, so a failed second call cannot lose it.
- **Not a trigger on un-archive.** `add_signup_to_roster()` revives a row that can still be linked to a different person before it moves the link to the signer, so a trigger would restore the wrong person's membership. A direct update of `players.archived_at` can still leave a live character on an archived membership, and #1401's reads cover that state until #1434 guards the column.
- **Clearing an officer note updates the row in place** rather than upserting, so a player who never had a notes row does not gain a blank one. The two blank rows on production (players 163 and 139, 2026-10-03) stay: they hold no recorded value and nothing reads them.

[Full discussion -> #1133](https://github.com/katogaming88/WGA-Raid-Hub/issues/1133).

## 2026-10-03 -- a waiting main swap is cancelled when its character leaves the roster (#1428)

Shipped: 20261003124046_waiting_main_swap_cancelled_on_archive.sql

Once the character a main swap is from is archived, the swap can never be approved, so it is cancelled rather than left in the officers' queue (decided 2026-10-03). Until now it stayed there: Approve failed with "no longer on the roster", and Decline sent a "declined" note to someone who had left, or about a swap already done by hand.

- **Cancel, not decline, hide or block.** For Archive Member, cancelling was chosen over leaving it for an officer to clear, declining it (no officer judged the swap itself), hiding it until the person returns (a request nobody can see, which can come back stale), showing it as ended with Decline only (still manual), and refusing the archive while a request waits. The rule then widened to every way a character leaves the roster, since an approval can never succeed once the old character is gone. Refusing a Remove while a swap waits was rejected: the current site has no main swap queue, so an officer there would be blocked by something they cannot see.
- **A trigger on `players.archived_at`, as #1383's priority cleanup.** Four paths archive a character (`archive_player()`, `archive_team_member()`, a signup main swap through `add_signup_to_roster()`, an officer's direct update), and the trigger covers each and any still to come. It runs as its owner: `main_swap_requests` and `notifications` have no write rule for the officer whose archive fires it.
- **Who closed it, and why.** The acting officer is the reviewer (`my_person_id()`, null for the service role). "Membership ended" when the character's membership is archived, with no notification, since they left; "Character removed" otherwise, with a notification to the raider on the archived character, which their inbox still reads, unless nobody holds the character any more (its claim removed), since no inbox would show it.
- **Already done another way** (from the code review). A swap to a character that is on the roster by the time the old one leaves, unlinked or the raider's own, through a signup main swap to the same alt or by hand, closes as approved with that row as `approved_player_id`, "Already on the roster", and no notification: cancelling it would tell a raider their swap was cancelled just as they got it. Not when the membership was archived (they left, whatever is on the roster), and not for a row held by someone else's membership.
- **Not revived.** Restoring the member or re-adding the character leaves the request cancelled. The raider asks again: a cancelled request does not block asking, and #1430, which blocks a declined one, leaves it that way.
- **The review waits behind an archive.** Archive Member locks the membership, then the characters, then, through the trigger, the request; Remove and a signup main swap hold the membership for share first since #1432, then lock the character, then the request (a signup swap writes the new roster row before it archives the old one). The review takes the membership for share, which their share does not block, then the new roster row, then the old character, then the request, and checks the status again once it holds the request, so it waits behind any of them instead of deadlocking. It marks an approval approved before it archives the old character, so the trigger leaves that one alone. `request_main_swap()` holds the character it checked `for share` until the request is saved, so a removal cannot slip between the check and the insert. Remove or a signup main swap and Archive Member of the same raider at the same moment could deadlock with each other until #1432 put the membership first on both.
- **The review still refuses** a swap waiting from a character already off the roster, which only a restore with triggers off could now leave (from the second code review), and a swap the old character was already renamed into, which would archive the row it approved. Since #1433 it also refuses an alt that is someone else's character on this team, on the roster or archived, and an old character no longer linked to the raider who asked. A backfill in the same migration cancels any swap already waiting from a character off the roster (none on production, 2026-10-03).

[Full discussion -> #1428](https://github.com/katogaming88/WGA-Raid-Hub/issues/1428).

## 2026-10-03 -- every removal reason is kept, one row each (#1427)

Shipped: 20261003091840_removal_reasons.sql

A removal's reason is never lost (decided 2026-10-03). A character's reason lived only on its `player_officer_notes` row, which holds the latest one: the Roster tab's re-add cleared it (player 139, removed 2026-09-23, kept its reason only in the audit log) and a later removal wrote over it. A membership's reason (Archive Member) landed only on its characters, and for a member with none, only in the audit log.

- **A table, not the audit log.** The audit log is the record of who did what, written by the Roster tab as a separate best-effort call after the removal, in free text of two shapes, and migrations have rewritten its rows twice. It stays the accountability trail; `removal_reasons` is the record of why someone left.
- **A trigger for characters, the function for memberships.** A character's row is written by a trigger on the notes row whenever a reason is written there, so every path that records one is covered: `archive_player()`, `archive_team_member()`, an officer editing the row. Clearing a reason writes nothing. A membership's own row (`player_id` null) is written by `archive_team_member()`.
- **Only a removal, dated by the removal** (from the code review). The trigger records a reason only for a character that has been removed, since a reason written on one still on the roster would be a permanent false record. Its row is dated by the character's `archived_at`, and one row is kept per removal, reason and detail: writing the same reason again adds nothing, and a corrected detail is kept beside the first under the same removal, so departures are counted by removal, not by row.
- **Revoking a role keeps a membership with a reason on record** as a raider, the way it keeps one a character points at (#910): the key from `removal_reasons` has no delete action, so the delete would fail on it.
- **Append-only.** No write policy, and every privilege but select revoked from the site roles and the service role, so a direct write or a truncate fails loudly instead of being filtered to nothing (the 2026-09-30 lesson). The trigger function runs as its owner for that reason.
- **No action on delete for the character and the membership.** A character or membership with a reason on record cannot be deleted on its own; a whole-team delete still cascades. Every other key into `players` cascades or nulls, which would drop the history or lose whose it was.
- **The remover is a person** (`people.id`, from `my_person_id()`), as on `main_swap_requests.reviewed_by`, since account ids do not survive a full rebuild.
- **Filled from the audit log:** each `Player Removed` entry carrying "reason: detail" since #476 (13 on 2026-10-03, the detail being everything after the first ": "), and each Archive Member entry since #1355 (none on 2026-10-03), with the character's membership link as it stood when copied. The notes columns stay as the latest reason.

[Full discussion -> #1427](https://github.com/katogaming88/WGA-Raid-Hub/issues/1427).

## 2026-10-03 -- an officer adding an archived person's season signup brings them back (#1402)

Shipped: 20261003001101_signup_add_restores_member.sql

The rule settled on #1355 (any officer action brings an archived member back, as a raider) reaches the Pending Roster tab's add. `add_signup_to_roster()` brought the character back and left the membership archived, so the person sat on the roster with no role on the team.

- **The restore is its own function, `restore_team_member()`.** The add runs with the officer's own rights, and an officer cannot change `archived_at`: the team leader's update policy and the trigger that keeps the column to functions both refuse it. Making the whole add `SECURITY DEFINER` would have moved its authorization out of the row rules and into code. The new function runs as its owner and is gated like `archive_team_member()`, and the add can only call what the officer can execute, so it is granted to `authenticated`. Called directly, it does only what the #1355 rule already lets any officer do.
- **The signer's membership, and only that.** Every signup that can still be added has a signer: `submit_season_signup()` refuses a signed-out caller, and the 19 production signups with none (2026-10-02) are 15 added and 4 rejected. Restoring whoever the added character is linked to as well would have brought an archived member back when someone else signs up with a character name they used to play.
- **Restored before the character is written,** so the add locks the membership before the character, the order `archive_team_member()` and the invite link take.
- **Logged twice:** a `team_member_restored` row on the membership, naming the role it held (the one trace of an officer or leader coming back as a raider), and "membership restored" on the add's `Player Added` row, which names the character (the Audit Log tab resolves names for character targets only). The add goes by what `restore_team_member()` answers, read under its lock, and not by its own earlier read: the Pending Roster tab's batch push sends its adds at once, so two signups by one person both see them archived.
- **Nobody signed in and an archived signer: the add is refused.** Skipping the restore would recreate the bug; nothing calls the add that way.

[Full discussion -> #1402](https://github.com/katogaming88/WGA-Raid-Hub/issues/1402).

## 2026-10-02 -- a raid night says which difficulty it is for, with a team default (#1246)

Shipped: 20261002203140_raid_night_difficulty.sql

The lineup can only take a boss killed earlier in the week off a later night when it knows which difficulty that night is for, and nothing on the schedule said so. Both teams with a raid list have killed bosses on both difficulties this tier.

- **Per night, with a team default.** `raid_schedule.difficulty` and `raid_schedule_exceptions.difficulty` follow `is_optional`'s pattern: set where the schedule is set, resolved per date. Null means the team default, kept one row per team in `team_schedule_settings` (the shape `team_lineup_settings` set for #1244), so a team that has gone all-Mythic changes one value and a Heroic Monday beside a Mythic Thursday can still be said. A night set explicitly keeps its pick when the default changes, and the Schedule tab shows which default a night follows.
- **A mixed night counts as Mythic, and is its own choice.** A week runs Heroic before Mythic, so a night that finishes Heroic and pushes into Mythic is pushing bosses already killed on Heroic. Counting it as Heroic would take exactly those bosses off it; counting it as Mythic can only miss a skip, which leaves the officer's Skip where it is today. It is stored as its own value, `heroic_into_mythic`, so the Schedule tab shows what the officer picked (decided on #1406); `raid_night_info()` reports it as `mythic`, the difficulty the night's kills count at, so the rule lives in the resolver and nothing that reads it has to know it.
- **One resolver, not a fourth.** `raid_night_info()` gains a `difficulty` column rather than a new function beside it, since three night resolvers already exist. Its existing precedence decides: a cancelled date has none, an added night's own value then the default, the weekday rule's own value then the default. The return type change is a drop and create, which repeats the function's comment and its `service_role` grant.
- **Officers write the default under `raid_schedule`'s own rule**: the team's officers, guild officers and site admins, by a direct write from the tab (#894's convention for schedule tables). `set_updated_at()` stamps `updated_at` on every change, as on `team_invite_links`, so the row never carries a browser's clock.
- **Anyone reads it, unlike `team_raid_kills`.** `raid_night_info()` is not `SECURITY DEFINER` and anyone may execute it, so a narrower read would give a signed-out caller or a raider a null difficulty on every night left at default while an officer got the real one. The schedule tables it sits beside are public read for the same reason. It is one more table for #1286's inventory.
- **Not here:** the two client resolvers (`computeRaidNights()`, `raidNights()`) show no difficulty yet. The automatic skip came in #1246's next pull request (the killed-boss entry above).

[Full discussion -> #1246](https://github.com/katogaming88/WGA-Raid-Hub/issues/1246).

---

## 2026-10-02 -- every boss kill is kept, and this lockout's kills are one query away (#1246)

Shipped: 20261002181943_team_raid_kills.sql

`team_raid_progress` keeps each boss's first kill on each difficulty, so a boss on farm looks the same every week and nothing could say which bosses a team had already killed since Tuesday's reset. `wcl-progression-sync` already read every kill of every report on each run, and kept only the first.

- **A table of kills, not a weekly table.** `team_raid_kills` holds one row per kill fight: the team, the boss (`raid_encounters.id`), the difficulty, the report code and fight id, and the raid date the report falls on (the 6 a.m. cutoff attendance uses). "Killed this week" is a filter over it, the view `team_raid_kills_this_week`, one row per boss and difficulty with its first kill of the week. A stored week would go stale at every reset and need a job to roll it, the cost the schedule decision (#892) refused for nights.
- **A kill is a team fact, not a night fact.** No foreign key to `raid_night_bosses`: a kill happens whether or not the night was scheduled or planned. `raid_night_participation` keys to the plan because it only means something against one.
- **The progression sync writes it.** `wcl-sync` runs when an officer clicks Refresh; the progression sync runs on the cron and already had every kill in hand, from the fields it fetched before, so the Warcraft Logs query's complexity budget is untouched. Its upsert skips a fight already kept, so the first run backfills every kill in the reports it reads.
- **Heroic and Mythic only**, as `team_raid_progress`.
- **The week starts on the Tuesday reset.** `lockout_week_start()` works from the raid date alone, since a Monday night's 1 a.m. kill already carries Monday's date. It is not the rotator's Sunday-to-Saturday week (#924). The view's own side of the boundary is `lockout_start_at(now())`, which turns over at the reset itself, Tuesday 15:00 UTC: `raid_today()` turns at midnight Eastern, which would have dropped a Monday raid's kills while it was still pulling. The filter is a date range from it, worked out once per read.
- **The week's first kill is the earliest report's.** Each row keeps its report's start time, and the view orders by that and the fight number, because reports arrive newest first and two logs of one night share a raid date.
- **The team's raiders and officers read it**, with guild officers and site admins, as on `raid_night_participation`. No public read until #1286 settles the rule for new tables. Only the sync's service role writes it.
- **A failed kills write does not stop progress.** The sync reports it in the run's errors and goes on to the team's other raids, since the landing page's progression card reads `team_raid_progress`.
- **Kept, not pruned, and dated by the report.** A kill stays when its report is later deleted on Warcraft Logs, and a report logged across two nights dates every kill to its first night, as attendance does. Each run re-sends every kill it reads; the insert skips those already kept. All three were weighed in review and left: deletions and multi-night logs are rare, and filtering what is re-sent would also stop a missed kill from ever being caught up.
- **`team_raid_progress` gets the table comment it never had**, naming what it holds and pointing at the kills.

[Full discussion -> #1246](https://github.com/katogaming88/WGA-Raid-Hub/issues/1246).

---

## 2026-10-01 -- removing a raider takes them off the live season's priority lists, whoever removes them (#1383)

Shipped: 20261001194452_archive_drops_live_priority.sql

The Roster tab archived a raider with `archive_player()` and then cleared their ranks with a second call, `remove_player_priority_order()`, aimed at the season the page had in view and with its result ignored. A raider removed from Hellfire on 2026-09-05 still held 26 ranks in MID2 on 2026-10-01, the only live-season ranks any archived raider held, and the RCLootCouncil export had listed them on those items since. Permissions were not why: the removal was made by a site admin, whom the cleanup admits. What the page held that day cannot be reconstructed, which leaves the season it sent as the likely cause.

- **A trigger on `players.archived_at`, not a fix in the page or in `archive_player()`.** `players_drop_live_priority_on_archive` fires when `archived_at` goes from null to a value and deletes the character's ranks in the live tier, inside the archive's own transaction. Every path that archives a character gets it: `archive_player()`, an officer's direct update, the main swap, the signup promotion, and any path still to come. Reporting the failure on the page would have kept two calls and the pinned season; moving the delete into `archive_player()` would have left every other path without it.
- **Security definer, because guild officers may remove a raider.** `archive_player()` admits `is_guild_officer()`, while the priority write rule leaves guild officers out on purpose (#607), so a guild officer's removal could never clear the ranks and a delete made with their rights would have matched nothing and said nothing. The archive is the act being authorized and the delete follows it; a guild officer still cannot edit or regenerate a list. The trigger function is executable by no site role.
- **Only the live tier.** An earlier tier's list is history and keeps whoever was on it, as the swap and the promotion already did. No tier on file means nothing is deleted.
- **A Priority tab opened before the removal cannot save the raider back.** `save_priority_order()` refuses a live-season list naming a raider who is no longer on the roster, and names them; the edit dialog shows the message. An earlier tier's list saves as before. Archiving takes the strongest lock on the raider's row (measured locally: a `for key share` read waits on it), so a save's own insert already waits for a removal in progress to finish. The one gap left is a removal that commits between a save's check and its insert, inside that one call; a row lock in the check was weighed and left out, since nothing could test it and the export filter keeps the addon clean either way.
- **The export leaves out an archived raider** in its ranked lists, as its BiS read already did, so that window cannot reach the addon.
- **The 26 ranks went with the migration**, which deletes the live-tier ranks every archived raider still held. The nightly dump is the only record of them; the trigger writes no audit row of its own, since the removal's own audit row already says who left.
- **`remove_player_priority_order()` is dropped.** Its only caller was the Roster tab's second call. A page cached from before the change still makes the call and ignores the error, and the trigger has done the work by then. The drop-in-two-PRs rule (#935) is for a read the live bundle would fail on, and this call's failure was already ignored.
- **One place deletes the ranks.** `add_signup_to_roster()` and `review_main_swap_request()` each deleted the archived character's live ranks themselves; both blocks are gone, since each function's own archive fires the trigger. Their suites assert the ranks still go.
- **A list emptied by a removal shows as unmanaged again**, as it did when the Roster tab's call worked: the trigger writes no confirmed-empty mark, because the list's only candidate leaving is a reason for an officer to look at it. None of the 26 production lists held only the departed raider.

[Full discussion -> #1383](https://github.com/katogaming88/WGA-Raid-Hub/issues/1383).

---

## 2026-09-30 -- a tier's track floors live on the tier (#1267)

Shipped: 20260930203517_season_track_floors.sql, 20260930230623_retire_track_floor_setting.sql

The gear sync takes an equipped item's track from its bonus ids and falls back to item level floors only for gear that carries no track bonus id: crafted, Timewarped and the like. Those floors were `team_settings.config.trackIlvlThresholds`, typed into the Admin tab by hand on each team. Measured 2026-09-30, Phoenix and Hellfire held the same six values and Immolation and Wrathless held none, so Immolation's 84 such gear rows had no track, 56 of which clear a floor.

- **Six floors, not the two the issue names.** The issue was written about the Hero and Myth floors `generate_priority_order()` once compared against; since `20260913013949` it reads the stored track instead, and the sync grades against all six (Myth, Hero, Champion, Veteran, Adventurer, Explorer).
- **A table keyed by tier and track, not six columns on `seasons` or a JSON object** (Russell, 2026-09-30). The track is a CHECK over the six names, so a mistyped track is refused where a JSON key would silently never match, which is the trap the settings key has. Public read and `claude_readers`, no write policy, the `track_bonus_ids` trust model: the rows arrive with the migration that adds the tier, the way its dates do (`docs/updating-fetch-items-for-new-tier.md`).
- **The sync reads the current tier's floors once per run, for every team.** No current tier, or a tier with no rows, means no floors, which leaves that gear without a track as before. A failed read stops the run before it writes, as a failed bonus-id read already did.
- **MID2 carries the six values both teams held; MID1 carries none.** The floors were first entered on 2026-08-31, after MID1 ended, and nothing reads an ended tier's. Phoenix's 111 and Hellfire's 131 gear rows with no track bonus id grade identically against the tier's floors.
- **Tripwire.** `tests/rls/season-track-floors.test.js` goes red when any tier from MID2 on has fewer than six floors, so the pull request that adds a tier without them fails, whatever date the tier starts on.
- **The settings key and its Admin card went in a second pull request**, once the sync reading the table was live, so no deployed reader ever lost its input. `20260930230623` strips the key from every team; the Admin tab's Features section keeps the gear sync button under a heading of its own. The floors are not shown anywhere in the app: nobody acts on them, and they change only with a tier's migration.

[Full discussion -> #1267](https://github.com/katogaming88/WGA-Raid-Hub/issues/1267).

---

## 2026-09-28 -- ending a membership archives it; it is never deleted (#1355)

Shipped: 20261002220740_team_members_archived_at.sql

Rex's review of the `names` design (comment on #1355, 2026-09-28) found that the first pass at "Delete Member" -- an outright `DELETE` of the `team_members` row -- had a real bug: `players.team_member_id` is `ON DELETE SET NULL`, so deleting the membership would null it on every character that pointed at it, *archived ones included*. That link is what says whose an archived character's loot, attendance and BoE finds were, and how `earlier_characters()` finds an old main. Losing it also frees the character for the next Battle.net import carrying the same name to silently revive as theirs, since the join already revives any archived character nobody holds.

The codebase already had a rule against exactly this: `admin_revoke_team_role()` (decisions log, #910) demotes to raider rather than deleting whenever a `players` row still points at the membership. The `names` design's first pass missed applying that same rule to its own new delete path.

- **`team_members` gets `archived_at`,** the column `players` already has for the same idea. `archive_team_member()` (renamed from `delete_team_member`) sets it and archives the person's active characters with it, instead of deleting either row.
- **`team_invite_link_join()` clears it on the way back in.** Its insert's `on conflict (team_id, person_id)` went from `do nothing` to `do update set role = 'raider', archived_at = null where team_members.archived_at is not null`, so a returning member (and, through the usual upsert, their character) picks back up instead of staying invisible. The role goes back to `raider` because the link is a raider's way in: without it an archived officer was an officer again the moment they opened any raider's link, and a leader a site admin had archived came back as the leader (#1382 review). The `where` keeps the old `do nothing` for a current member, whose row is left untouched (an update would move its `updated_at` for nothing) and found by the select after it.
- **Five predicates start skipping archived rows:** `my_team_role()`, `my_officer_team_ids()`, `my_leader_team_ids()`, `is_any_team_officer()`, `is_team_leader_anywhere()`. An archived membership stops being "this person's role on this team" the instant it's set. `my_player_ids()` and `earlier_characters()` don't change -- they answer history, not current standing.
- **An officer's membership is archived by the team leader or a site admin, the leader's by a site admin alone.** Officers archive a raider who left, which was the decision on #1355; ending an officer's membership is a role change, and every other path that ends or changes a role belongs to the team leader or a site admin (`admin_revoke_team_role()`). The #1382 review measured an officer archiving the leader, after which the team had no active leader and only a site admin could grant roles; a leader archiving their own membership ends the same way, so only a site admin, who can then grant the role, archives the leader. A guild officer is held to the same rule.
- **Any officer action brings an archived member back; nothing self-service does** (2026-10-02, [comment on #1355](https://github.com/katogaming88/WGA-Raid-Hub/issues/1355#issuecomment-5963772785)). The decision that only a fresh invite link brings someone back was written about self-service Claim; it extends to every way back. The invite link (here), an officer adding their season signup (#1402, through `restore_team_member()`; its entry above), re-adding them on the Roster tab (#1133) and a role grant (#1403) restore the membership, as a raider or with the granted role. Claiming a Name or a character, and the Battle.net import linking one, never do (#1401). Officers already bring people back through signups and the Roster tab, while the link has never been used and its join only accepts a Battle.net-imported character, which 1 of the 74 people on a team had on 2026-10-02.
- **Team leaders lose direct DELETE on `team_members`.** The old single `ALL` write policy let a team leader delete a membership straight from the table, skipping `admin_revoke_team_role()`'s check entirely -- and would have kept skipping `archive_team_member()`'s "archive, don't delete" rule the same way. Split into separate INSERT and UPDATE policies (Postgres policies don't take a multi-command list); nothing grants table-level DELETE to anyone now. The UPDATE policy would still let a team leader or a site admin set or clear `archived_at` directly, skipping the characters, the reason and the audit row `archive_team_member()` writes, so a trigger (`team_members_archived_at_through_functions`) refuses a direct change to that column (2026-10-02): the two database functions are the only ways a membership ends or comes back.
- **An archive records why they left, the way the Roster tab's removal does.** `archive_team_member()` takes a reason (one of the six `archive_player()` accepts, #476) and a detail, writes them to each character it archives (the two archive columns only, so an officer note stays) and to the audit entry with the archived character ids, since a member with no characters has no notes row to hold them. Since #1427 the membership's reason also gets a row of its own in `removal_reasons` (entry above). Without it, a departure through Archive Member would leave the retention record blank (#1382 review). A second archive now returns before anything is written or logged.
- **`write_audit_log()` is called before the archive, not after,** inside `archive_team_member()` -- it re-checks the caller's own officer status live, and an officer archiving their own membership failed that check the instant their own row said `archived_at is not null`, aborting the archive it had just done. Found by a test for exactly that case, not by Rex's review. Nobody can archive their own officer or leader membership since the rule above, and the order stays.
- **Not changed:** `admin_revoke_team_role()`'s own delete branch (a memberless grant with zero characters) still deletes outright; Rex's review didn't ask for that to change. Since #1427 it demotes instead when a removal reason points at the membership (entry above), and since #1403 it refuses an archived membership outright (entry above). "Remove from Guild" (archiving every membership a person has across the guild, not just one team) is tracked as #1379.

[Full discussion -> #1355](https://github.com/katogaming88/WGA-Raid-Hub/issues/1355#issuecomment-5863645131) (Rex's review comment).

---

## 2026-09-28 -- the setup status and the demand report count one season (#1268)

Shipped: 20260928020820_demand_and_setup_status_season.sql

The last two readers of `item_preferences` that counted a raider's picks across every season. `wishlist_setup_status()`, which the bot's `/nudge-missing` reads, counted a slot filled in one tier as filled in another, in both of its reads: the wishlist count and the loop that fills `missing_bis_rows`, the list the DM prints. `bis_demand_vs_awards` counted demand across every season beside awards counted per season. Since #936's picker a raider holds picks in two tiers as a matter of course, so both read wrong from the first day that happens.

- **The nudge chases what a raider's own page lets them edit.** The comment of 2026-09-24 on #1268 set the team's open switches as the tiers the nudge asks about. #936's rule (2026-09-27, below) came after it: a raider never edits a tier before the live one, and the per-raider override is for the live tier. Measured on 2026-09-28 the two readings differ by a whole team: Phoenix has MID2's switch off and 9 raiders on the override, so the switches alone would have sent Phoenix no nudge at all, the missing BiS link included, since the link has no switch of its own. The status answers for the team's open tiers from the live one on, plus the live tier for a raider with the override, and a finished tier left open is not chased.
- **One row per raider per tier, and one DM per raider.** The function names the tier on each row (`season`, `season_name`), so its return type changed and it was dropped and created, with the `service_role` grant its first migration gave it. The bot folds a raider's rows into one DM, because its 24-hour log is keyed by Discord id and category and a second DM in one run would land in the Skipped list; the missing BiS link belongs to the raider and is raised once. The DM names each tier only once the team's rows span more than one, so every team today reads as before.
- **The demand report stays driven by demand, per season.** Demand is grouped by the pick's season and an award meets it only in its own season. An item handed out in a season nobody on the roster wants it in is not listed, the way an award nobody ever wanted never has been: the report answers how much of what raiders want has been handed out. Listing them would have added 37 rows to Phoenix's MID2 table, 15 to Hellfire's and 91 to Phoenix's MID1 (measured 2026-09-28), which now shows its empty state because nobody on the roster holds a MID1 pick. The middle reading, listing such an item only when someone wants it in another season, matched no row on production.
- **A pick with no season fills no tier and is demand in no season**, as the write gate and the priority readers already read it.
- **Tested against a real second tier.** No tier can start after MID2 while it is open-ended, so the test that needs one closes MID2 inside its transaction and starts the next tier a month out, which is what the migration that adds a tier will do; `tests/rls/seasons.test.js` already closed MID2 the same way.
- **Not moved with this.** The bot's DM change reaches raiders when the bot is next deployed (#997 moves it off the VM). Until then the running bot reads the new rows correctly: it ignores the two new columns, and no raider can have two tiers before a tier after MID2 exists. #1368, the picker reading the app's shared season list, follows separately.

[Full discussion -> #1268](https://github.com/katogaming88/WGA-Raid-Hub/issues/1268).

---

## 2026-09-27 -- a raider's own wishlist is on the seasons the team opened, not the officer's pin (#936)

Shipped: no migration

The last of what decision 13 on #1189 gave #936. Season View is the officer's planning control, and it also chose the season a raider's own wishlist was on: an officer who pinned MID1 and opened its switch moved every raider's new picks into MID1, and a pin on a closed season closed every raider's wishlist. A raider's own wishlist is now on a season the team opened; in the new app the raider picks it.

- **The pin stays for everyone reading someone else's wishlist.** #1351 put every officer-side reading of the wishlist on the season on screen, and an officer opening a raider's profile is one of them. Both sites already split on ownership, the owner's own read (`fetchMyItemPreferences()`, the app's editor for its owner) against the officer's (`fetchTeamItemPreferences()`, `fetchPlayerItemPreferences()`, `editorSeason()`), so only the owner's side moved.
- **The default is the live tier while the raider can edit it**, else the newest season open to them after it, else the live tier to read. Newest first is the signup picker's default and is not used here: a team opening the next tier's wishlist before launch would otherwise move every raider off the tier being raided. The per-raider override counts as being able to edit the live tier, since it is for the tier being raided, and on the current site, which has no picker, sending an allowed raider to another open season would leave them no way back.
- **Never a season before the live tier, on either site.** Nothing turns a finished tier's switch off, so on the day a tier starts the one before it is usually still open (on 2026-09-27 one team had MID2's switch on and the other had it off). Falling back to it would have sent that team's raiders to editing the finished tier's wishlist, where before this they sat on the new tier, read-only, until an officer opened it.
- **The app has the picker; the current site has the default and no control.** The picker offers the live tier and the open seasons after it, and keeps the raider's pick in their browser, so leaving the tab or reloading does not move them back. The profile page was already rebuilt (#1102), so nothing would carry a second picker over, and #936 was dated to cutover. On the current site the pin chose the catalog as well as the stamp, through `isItemInSeasonScope()`, so moving the stamp alone would have shown one season's items and saved picks into another. Its body moved to `itemInSeasonScopeFor()`, which takes the season; every officer caller is unchanged, and the raider's page scopes against its own season through `wishlistItemInScope()`.
- **Both sites name the season.** A raider's wishlist is no longer always on the live tier, so the page says which season it is on ("Wishlist for Midnight Season 3"), and the app's count says which season it counts, on the Overview as well as the Wishlist tab. An officer reading a raider's wishlist in the app is told the season too.
- **The raider's page reads a season with no raid zones the way it always did with no pin**, as every seeded item. The pinned-season strictness (a season with no zones shows nothing, the honest state for an officer checking an import) belongs to the officer's screen. A switch opened before a tier's zones exist offers the whole catalog, which was already true at every tier boundary.
- **No live tier is still no season.** An empty `DATA.seasons` means the seasons read failed, so the order of the open seasons is unknown too; the page stays on no season and read-only (2026-09-24 below) rather than guessing from the switches.
- **Two readers of the raider's own rows took the pin through a shared helper.** `bisItemsFromWishlistPrefs()` builds the raider's own BiS List and live completion badge as well as the officer's profile view, and it scoped each row by the pin. Since #1351 the raider's rows arrive already narrowed to their season, so a pin on another season hid every M+ and crafted BiS pick from their own list. It takes the season rule as an argument now, and the raider's two callers pass theirs.
- **The app's Wishlist tab reads one season.** Its summary card counted the live tier while its editor showed the pinned one, so under a pin the two numbers on one screen disagreed. Both read the tab's season, and the count waits for the read that decides it, so it never shows the live tier's count first or in place of that read failing; the Overview keeps the live tier.
- **Not moved with this.** #1268: the demand report and the setup status still count picks from every season, and an officer opening a second season's switch now makes that ordinary rather than a pin away. A read-only look back at a closed season: the picker offers only the live tier and the open seasons after it, so a raider still cannot see last tier's picks, which neither site has shown.

[Full discussion -> #936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936).

---

## 2026-09-26 -- the priority readers answer for one season (#936)

Shipped: 20260927174243_priority_readers_season.sql

`generate_priority_order()`'s candidate pool and `build_rclc_export()`'s two reads of `item_preferences` filter on the season they are given. The current site's own two officer-side reads do the same, through `scopeToSeasonView()` in `js/common.js`.

- **The unique key was doing this work, and stopped.** Until `item_preferences_no_dupe_item_key` gained the season (2026-09-24, above), a raider held one row per item and slot, so a read of every season could only return the season in play and every officer-side reader was correct without naming one. Widening the key ended that guarantee, and the two errors run in opposite directions: `generate_priority_order()` takes the strongest status across a raider's rows, so a BiS pick left in an earlier season makes them a candidate at the top of this season's order even where their row here says `pass`; the demand report and the setup status count rows, so a slot filled in another season reads as filled here (#1268, not this change).
- **`build_rclc_export()` reads the table twice**, and both reads were unscoped. The `bis` CTE is the per-raider BiS list RCLootCouncil receives, so two seasons of picks arrived merged into one slot's list. The `wish` CTE is the status beside each exported rank.
- **The export's filter supersedes the 2026-09-24 entry below**, which left it to its own issue as a behaviour question. The reason that entry gave for keeping the filter off was matching `generate_priority_order()`'s scope, and that reason ends with this migration. An export cannot rank in one season and label from another, so the question is answered by the coupling rather than decided separately.
- **A pick with no season belongs to no season**, which is the reading the write gate already gives it, so all three reads drop one. On production that is 9 rows on 2 archived characters, and two of the three reads exclude an archived character anyway.
- **The site narrows at the two reads, not at each consumer.** `fetchTeamItemPreferences()` (`js/tabs/tab-priority.js`) and `fetchPlayerItemPreferences()` (`js/common.js`) feed seven officer-facing readings between them, and each takes the rows as fetched. With no season resolving, nothing narrows: `seasons` is filled by migration, so no season means the read failed rather than that there are no seasons, and these are read-only views with no editing to close. Asking for the empty string would show every raider holding an empty wishlist. `bisItemsFromWishlistPrefs()` keeps its own per-row scope from #707, which tests a real item's zone rather than the row's season, so for a pick whose season and whose item's zone disagree the two rules are not the same rule; on today's data every active raider's pick is on MID2 and both answer alike.
- **The export asks for the season on screen, like everything else on that tab.** `fetchExportString()` and `qaExportString()` were the only priority-side readers still passing `currentSeasonCode()`; the ranks they export are saved under the pin by `save_priority_order()`, and with the picks now filtered too, an officer prepping a season under a pin would have received an empty BiS list and no labels. `import_rclc_loot()`'s caller keeps the live tier, because an import files what was won rather than what is being planned.
- **Changing Season View drops what was fetched.** Saving a pin never reloaded the page: it remapped the priority rows already held and rebuilt the visible sub-tab, which was right while these reads carried every season. Both caches are now cleared on the save, and the Incomplete Wishlists banner is re-rendered with them: it is the only thing that cascades to the Roster tab's Wishlists Completed card, the onboarding signal and the BiS Lists tab, and it is otherwise built once at boot, so those three would have kept the previous season's numbers until a reload.
- **One read behind one door.** Five renders fill the team-wide cache, each on its own "not loaded yet" branch, so a pin change asked two of them to read a few thousand rows at once. `loadTeamItemPreferences()` serves them from one read and installs the rows itself. It carries a generation counter with it, because the boot read is three round trips and a pin saved inside that window used to let whichever read finished last win, which could install the old season's rows under the new pin. Measured in a browser: the boot read dropped from two requests to one.
- **Not moved with this.** `wishlist_setup_status()` and `bis_demand_vs_awards` (#1268), and the raider's season switcher, which is what makes a second season of picks ordinary rather than reachable only by pinning an ended season and opening its switch. The tripwire in `tests/rls/item-preferences.test.js` keeps that order for the readers still waiting.

---

## 2026-09-24 -- a wishlist pick is one per item, slot and season (#936)

Shipped: 20260924145125_wishlist_season_key.sql

`item_preferences_no_dupe_item_key` has been `(player_id, item_id, coalesce(slot, ''))` since #515 Phase 1, when there was one tier of picks and no season column. The column exists now, holds a code, and the write gate reads the season on the row, so the row's season already says which tier a pick belongs to everywhere except the key. The third of #936's parts gives it to the key, and both editors stop reading across tiers.

- **The key only widens, so it cannot fail on existing data.** Every pair it used to separate it still separates, and no row has to be touched. A missing season reads as one value (`coalesce(season, '')`), so the two rows a raider could not tell apart, same item and slot with neither stamped, stay a duplicate. The column stays nullable; making it `not null` and the 9 rows with no season belong to #945.
- **Both editors read and write one tier, which they did not have to before.** While a pick was unique by item and slot, finding one in whichever season it landed in gave the same answer as asking about the tier being planned. Once a raider can hold the same item in two tiers those part, and the untiered lookup is the worse one: it hands back a row the write gate refuses, part-way through a re-tag that has already deleted rows. On the current site every query for a raider's own picks now names a tier through one helper (`wishlistScopeToSeason()`), and the insert stamps through the same one, so the tier the gate reads, the tier stamped and the tier queried cannot drift apart. In the app the filter is on the three functions that already take the season: the editor's slots, its write plan and the Loot priority card's count.
- **Clear All is scoped to the tier the page is showing.** It carries no item or slot filter by design, so unscoped it removed picks the page was not showing, and the write gate refuses a statement reaching a closed tier's rows, which would have left a raider holding a past tier of picks pressing a button that did nothing. Its confirm wording still says the whole wishlist and is unchanged here, being raider-facing copy.
- **A pick with no season belongs to no tier, where the page used to fail open on it.** The app's placeholder checks read a null season as the tier being planned, and the site read every row a raider held whatever its season; both now match the row's season exactly, including when no tier resolves and the page asks for the rows with none. That is the same question the write gate asks, so the page can no longer offer an edit the database will refuse. On production the rows this moves are the 9 with no season, all on 2 archived characters, whose profiles no raider edits.
- **No season resolved is not a season, and the page goes read-only.** Scoping the page to one season made it depend on resolving one, and `fetchSupabaseSeasons()` warns and returns an empty list on failure, so a transient failure reads as "no season" rather than as an error. The page would then ask for only the seasonless picks, a raider's wishlist would look empty, and the one raider who can still edit there (one an officer allowed, since the team switch reads closed without a tier) would write a second seasonless row beside the pick they already held, which the widened key permits. So with no season resolving the page narrows nothing and refuses every write, through `wishlistEditableNow()`, which carries its nine call sites and the read-only note already written for the closed case. `isItemInSeasonScope()` moved with it: its raid branch already failed open there while its placeholder branch compared every stamped pick against the empty string and hid them all, so the page showed a different wishlist rather than all of it. Both fail open now when there is no season to compare against, and the strictness once a Season View is pinned is untouched. The app reaches the same state when no tier has started and no pin is set, since its season read errors rather than emptying, and its editor and Loot priority card stop narrowing there too. The root cause, a read that cannot report failure distinctly from emptiness, is filed separately.
- **The tripwire moves rather than going, because the key was doing work for readers that do not name a season.** It used to fail if a tier started after MID2 while the key had no season; that order is kept, and the cases replacing it assert the key carries the season and that a raider can file the same item and slot in two tiers. But while a pick was unique by item and slot, a read of every row a raider holds for an item could only be the tier in play, which is what kept two officer-side readers correct without either naming a season: `generate_priority_order()` takes the strongest status across those rows, so a BiS mark left in another tier would make a raider a candidate for this one at the top of the order even where their row here says pass, and `wishlist_setup_status()` counts them, so a slot filled in another tier reads as filled. The tripwire is re-aimed at those two and deletes itself when #936's remaining piece puts the season on them.
- **Two tiers of picks no longer need a new tier to reach.** An officer can pin Season View to MID1 and open that tier's wishlist switch, which `set_team_season()` still allows for an ended tier (refusing one is listed as not moved on the #939 entry). The key is what blocked that before. The seasons half of the tripwire is the coarse guard, kept because a new tier is the ordinary way this arrives, and the two reader checks are the precise ones.
- **Not moved with this.** The rest of what decision 13 on #1189 gave #936: `generate_priority_order()` filtering picks by season, and a raider's season switcher replacing the Season View pin as the stamp. The demand report and the setup status still count picks from every season (#1268). Nothing reads the column through a filter in SQL yet, so no reader's results move.

[Full discussion -> #936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936).

## 2026-09-24 -- item_preferences.season holds the code, and the database holds the wishlist switch (#936)

Shipped: 20260924003956_wishlist_season_codes.sql, 20260924033647_wishlist_write_gate.sql

The last of the five name columns #932 left keyed to `seasons(display_name)`. The other four converted or went between #933 and #935; this one waited because the wishlist was to follow a team's own cycle, and decision 13 on #1189 (2026-09-20) ended that. It shipped in two parts, the conversion and then the write gate.

- **The foreign key is the conversion, not a backfill beside one.** The rows convert and the key moves to `seasons(code)` in the same migration, so a display name has nowhere to land afterwards: no later writer can reintroduce the format and no row can sit between the two. `seasons(display_name)` is unique and `code` is the primary key, so the mapping is total and unambiguous and the key addition would fail loudly on any row the update missed. Proved against data as well as the constraint, since the local stack holds no wishlist rows: a rollback-only transaction rebuilt the old shape with three named rows and one null, replayed the migration and left three codes, the null untouched and nothing holding a name.
- **Null rows stay null.** They predate the column, and `isItemInSeasonScope()` fails open on them on purpose so a row tagged before the column existed is shown rather than disappearing.
- **Both writers stamp the code they already had.** Each resolved a code to scope the raid catalog by zone and then converted it to a name for this column alone: `resolveSeasonView()` on the current site, the `name` half of `editorSeason()` in the app. Both conversions are gone, and the gate and the stamp are now literally the same value rather than two forms of it.
- **An unresolved tier stamps null, not the empty string.** That is what the code resolver returns when no tier resolves at all, and it is not a `seasons` row, so writing it failed the foreign key with an error a raider could not act on. Reachable through `players.wishlist_allowed`, which opens editing for one raider without a `team_seasons` row to resolve against.
- **`build_rclc_export()` is reissued for its comment, with no behaviour change.** Its wish CTE said it skipped a season filter because the column held a name while `p_season` is a code, and that sentence would have shipped false. The filter stays off for the reason that survives, which is that `generate_priority_order()` does not filter by season either, so `item_id` plus `team_id` is the scope the export has to match. Whether it should filter now that the formats agree is a behaviour question and belongs on its own issue.
- **The database holds the wishlist switch, not only the page.** A trigger, `restrict_item_preferences_to_open_wishlist()`, refuses a raider's insert, update or delete of their own row unless the team's `team_seasons` row for the season stamped on the row has `wishlist_open`, or the character has `players.wishlist_allowed`. An update is checked on both sides, so a row can neither be edited in a closed season nor moved into one. A row with no season has no switch and opens only for the override.
- **The page and the gate ask about different seasons, and agree on today's data.** The page asks about the season it plans for (the Season View pin, else the current tier) and stamps that season on a new pick, but it finds an existing pick by item and slot in any season, because `item_preferences_no_dupe_item_key` has no season in it. The gate asks about the season on the row. Read on production before this shipped (2026-09-24): no team has a pin, Hellfire Rollers has MID2 open with 7 of its 27 active characters on the override, Phoenix has it closed with 8 of its 25 on the override, Immolation has no row, and of the 2,580 rows active raiders hold, none is one the page would let its owner edit and the gate would refuse. (This sentence first said Phoenix had seven, which was Hellfire's figure; the counts came back in team order with no team attached to any of them. Corrected 2026-09-26 from a re-read with the team in the select list. Hellfire's overrides change nothing while its switch is open.) The 9 rows with no season belong to 2 archived characters, who cannot write at all. The two part once a raider holds picks in two seasons: re-tagging an M+ or crafted pick, the site's BiS demote and the app's delete-then-update would all reach a closed season's row, and the demote and the app's plan go out as separate requests, so a refusal part-way would leave a slot with two BiS picks or lose picks already deleted. That needs a tier after MID2, so a tripwire in `tests/rls/item-preferences.test.js` fails when one lands while the key has no season, and #936's season-keyed key goes first.
- **A trigger, not a narrower raiders' policy.** A policy refusal on an update or a delete filters the row out and reports success with nothing changed, so a page open since before an officer closed editing would have shown a removal that never happened; the trigger raises, and both pages print the error they are given. And the officers' note-clearing policy is permissive: OR'd with a narrowed raider policy it would still admit an officer's update to their own character's rows, because the note-only trigger steps aside for a row that is the caller's own. The trigger holds only the caller's own rows, so an officer clearing someone else's note, and anything not running as `authenticated`, pass as before.
- **Not moved with this.** The rest of what decision 13 on #1189 gave #936: the unique key gaining the season, `generate_priority_order()` filtering by it, and a raider's season switcher replacing the Season View pin as the stamp. The site's Clear All deletes every row a raider holds, so once a raider has rows in a season that has closed it is refused as a whole; that needs a second tier of picks, so it arrives with the switcher. The demand report and the setup status still count picks from every season (#1268). Making the column `not null` and the 9 null rows belong to #945.

[Full discussion -> #936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936).

## 2026-09-23 -- Guild and team names are labels: guilds may share a name, a team's name is unique within its guild (#1226)

Shipped: 20260923220757_names_unique_per_guild.sql

Kat's call while reviewing guild creation (2026-09-23): a guild is identified by its random code and a team by its own, so the name is only what people read. Two rules treated it as an identity anyway, `guilds_name_key` (no two guilds share a name) and `teams_name_key` (no two teams share a name anywhere on the site), so a second guild could not have a team called "Phoenix". Supersedes the 2026-09-13 note that `teams.name` stays site-wide until a second guild exists.

- **Both rules are gone; one narrower rule replaces the second.** `teams_guild_id_lower_name_key` makes a team's name unique within its own guild, ignoring case: one guild cannot have two teams called Phoenix, but "WGA Team 1" and "WGA Team 2" are different names, and another guild may reuse either. Guild names may repeat outright (guild names are unique per realm in the game, not across the site).
- **Nothing keyed on the name.** Every lookup uses the id, `url_key` or `slug`; the four teams on production have no repeated name within a guild (checked read-only 2026-09-23), so the index applies cleanly.
- `create_guild()` no longer checks names: a new guild has no other team to clash with. `admin_create_team()` and `admin_update_team()` now get the per-guild error from the index.
- Still open before creation is opened to everyone (#1324): guild officers act in every guild, grants refuse a second guild, and one person can create unlimited guilds.

## 2026-09-23 -- Creating a guild and its first team, behind a switch a site admin flips (#1226)

Shipped: 20260923220749_guild_creation.sql

The site front page (#1226) gets a create-your-guild form. Kat decided (2026-09-23) not to open guild creation yet, but to build it now so opening it later is one switch, not another release.

- **`site_settings.guild_creation_open`, default false.** While false nobody can create a guild, a site admin included (Rex's review of #1323, Kat agreed 2026-09-24): a site admin who means to create one turns the switch on, creates it, and turns it back off. A guild created by accident cannot be undone from the app, and the first one turns off four Site Admin buttons (below). Once true, anyone signed in with Discord can. `admin_set_guild_creation_open()` (site admin only, audit-logged) is the only write path; `guild_creation_open()` reads it and is granted to `anon`, because the signed-out front page decides whether to offer the form before sign-in.
- **`create_guild(name, region, realm, team_name)`** makes the guild, its first team, the `team_settings` row and the caller's `team_leader` membership in one step, and answers with the two address keys. Both keys are the random defaults; a readable key stays a site admin's to give (#1114). The team name is optional (Kat, 2026-09-23: a guild with one team does not name it): left blank, the team takes the guild's name. It refuses a missing Discord (the leader's membership is keyed on it, as in `team_invite_link_join()`), a blank or over-long guild name, an over-long team name, a region outside us/eu/kr/tw, a blank realm (names may repeat, see the next entry). It writes its own `audit_log` row, as the other self-service RPCs do.
- **The switch must stay off until #1324 lands.** A second guild is still unsupported: `only_guild_id()` (used by `admin_grant()`) raises once a second guild exists, and `admin_create_team()` refuses to guess, so Grant Site Admin, Grant Guild Officer, Grant BoE Manager and Add Team all stop working, for We Go Again too (measured in Rex's review of #1323). The switch is the place to hold that line; the site admin's card on the create page says so.
- **Not limited yet:** nothing stops one person creating many guilds once the switch is open. Limits belong to the team plan work (#1259), and the switch is off until then.
- **Measured before this shipped (2026-09-23):** with a second guild, a WGA guild officer could read the new team's members, add a player to it and reset its invite link, because `is_guild_officer()` asks about any guild, not the team's own. Site admin is platform-wide on purpose. This, the grants that refuse to work with two guilds, and the public reads (#1286) are what #1324 has to fix before the switch is opened.

No issue-comment discussion beyond #1226's own text.

## 2026-09-23 -- the invite-link join names a character it can check, not one the caller describes (#1319)

Shipped: 20260923211927_join_verifies_character.sql

The entry below shipped `team_invite_link_join()` taking the character as plain text, with a note that checking it against the caller's account was #1319's job. This is that check, and it changes the function's shape rather than adding a guard.

- **The caller names a character, and does not describe one.** The parameters are the code and a Battle.net id; the name, realm, class and spec are read from `public.characters` for the signed-in person, so the function has no way to express the bug. That is the shape `request_main_swap()` already uses, which answers "That character is not on your account" from the same table. Checking a typed name against the same table was the alternative and was dropped: it costs the same and leaves a guard someone can later move, where this leaves nothing to move.
- **The id is the Battle.net id, not `characters.id`.** It is unique, and it is what the join page already holds for every row of its picker, so the Edge Function that reads Battle.net needed no change.
- **The proof is the save.** `public.characters` is written only by `save_battlenet_characters()`, only from the `battlenet-characters` Edge Function, which holds the person's own Battle.net token, so a row there is a confirmed fact about who holds what. The join page now saves the picked character (with everything already saved, since the save replaces the whole set) and joins with its id. A newcomer has a `people` row from their first sign-in, so this works before they belong to any team.
- **The archived character is what made it urgent.** Removing a departed raider's membership clears the link on their archived characters, so nothing recorded whose they were, and the join brought one back onto the roster under whoever typed the name, with its attendance, loot and BoE history. `claim_character()` and `link_battlenet_roster_characters()` both refuse archived rows, so this function was the only path that could. Claiming an *active* unclaimed character was already possible through `claim_character()` and is not changed here.
- **One upsert, so a race cannot reach the insert.** The select-then-insert it replaces locked nothing when no row matched, so two joins on the same new name both reached the insert and the second surfaced the unique index as a raw duplicate-key error. It is now `on conflict (team_id, name_realm_key) do update ... where players.team_member_id is null or players.team_member_id = excluded.team_member_id`, with no row back meaning the refusal, as `add_signup_to_roster()` and `review_main_swap_request()` do.

## 2026-09-23 -- team_invite_link_join() joins a team through its link (#1264)

Shipped: 20260923132616_team_invite_link_join.sql

The join page could resolve a code but had nothing to call once the raider picked a character. Decided on #1264 (Kat, 2026-09-19): the link is the approval, so a live link puts the person straight on the roster with no officer step.

- **Guild membership is the `team_members` row.** There is no separate guild-membership table, and none was added: a person belongs to a guild through a team_members row on one of its teams, so inserting it is the "added to the guild" step. A separate table waits for guild-only links, which #1264 leaves out for now.
- **Discord is required.** `team_members.discord_id` is not null and the person is resolved from it, as in `claim_character()`. A Battle.net-only account is refused with "Connect Discord before joining a team"; the join page asks for it first.
- **Character handling follows `claim_character()` on the holder check and goes further on archived characters.** An unclaimed roster character is claimed and one held by another person is refused, active or archived, as in `claim_character()`. Reviving an archived, unlinked character is new: `claim_character()` and `link_battlenet_roster_characters()` both refuse archived rows, so this function is the only path that brings one back without an officer. A revived character starts a new stint like `add_signup_to_roster()` gives: on trial, a new join date, and the backup tank/healer, wishlist and BiS flags reset, since an officer granted those to whoever held it before. A new character is inserted on trial, like any new add. The character is still the caller's word, not checked against their account: #1319 tracks that, due before cutover. (Superseded the same day by the entry above: the character is named by its Battle.net id and resolved from `public.characters`.)
- **Always `'joined'` for now.** The active-character limit (#1259) does not exist. The join page already shows the "roster full" state; the limit check goes into this function when #1259 builds it.
- **Writes its own `audit_log` row** ('Joined via Invite Link'), like the BoE lifecycle RPCs, because `write_audit_log()`'s officer gate would refuse the raider calling it.

No issue-comment discussion beyond the decisions already on #1264.

## 2026-09-22 -- team_invite_link_revoke() turns a link off outright (#1264)

Shipped: 20260922203449_team_invite_link_revoke.sql

`team_invite_link_reset()` (#1264, shipped on #1316) only ever replaces a team's invite code with a new one -- there was no way to leave a team with no live link short of resetting to one and then letting it expire. Kat asked for an explicit "remove" while building the officer panel that calls both.

- **`team_invite_link_revoke(p_team_id)` deletes the `team_invite_links` row outright**, same gate as `reset()` (officer/team_leader/guild officer/site admin), same `write_audit_log()` call (`'Invite Link Revoked'`, empty detail). Revoking with no row present succeeds silently rather than erroring -- the caller's intent ("no link should exist") is already satisfied.
- No new RLS policy: the table still has no insert/update/delete grant to any API role, so this stays the only way to remove a row, matching how `reset()` is the only way to write one.

No issue-comment discussion for this one -- it's a small addition inside #1264's own scope, not a separate decision thread.

Shipped: 20260922121912_boe_rpc_own_audit_entries.sql

#766 made the BoE manager grant guild-wide and, to keep the client's `writeAuditLog()` call from failing for a manager with no officer role anywhere, added `is_boe_manager()` to `write_audit_log()`'s gate. That function takes every field from the caller, so the OR let a manager append an audit row for any team, action or target, well past the narrow money role the grant is meant to be -- filed as an investigation on #770 rather than fixed on a schedule, since three things bounded the reach (actor stamped from `auth.uid()`, `audit_log` is read-only, the read gate does not admit the grant). Picked back up 2026-09-22 as a prerequisite for the BoE Sales rebuild in the new app (#1305), which has no client-side audit-log pattern to port in.

- **The five lifecycle RPCs (`boe_record_listing`, `boe_record_sale`, `boe_mark_paid`, `boe_retire`, `boe_revert`) insert their own `audit_log` row directly**, in the same transaction as the mutation, rather than calling `write_audit_log()`. They are already `SECURITY DEFINER` running as postgres, so nothing about their own gate changes. Wording matches what the client used to send byte for byte (`format_boe_gold()`, a small SQL helper mirroring `formatGold()` in `js/boe-manage.js`, reproduces the thousands-separator formatting).
- **`boe_edit_item()` is new**, replacing the raw client-side `UPDATE` `saveBoeEdit()` (#874) used. That path turned out to share the same shape as the five RPCs -- gated by the same `is_boe_manager() or is_site_admin()` RLS rule, also calling `writeAuditLog()` afterward -- so dropping the OR without giving it an RPC of its own would have reintroduced the exact silent-failure bug #770 exists to fix, on a path the original investigation didn't cover. Same gate, same five columns the `check_boe_status_transition` trigger already admits from a direct UPDATE, and builds the same "changed which columns" wording the client used to build (`_boeEditChanges` stays on the client for the "nothing changed, don't call" guard; the detail string itself is now server-side). The raw-UPDATE route and its RLS policy are untouched.
- **`write_audit_log()`'s `is_boe_manager()` OR comes off.** `is_guild_officer()`'s OR (#607) stays -- a separate question, load-bearing for the player/attendance/bio writes it was added for, per #770's own writeup.
- **Entries stay human-readable strings**, not structured `jsonb`, to preserve today's wording exactly. A machine composing the detail now (rather than the client) makes structured `jsonb` a reasonable future call, but a separate one.

[Full discussion -> #770](https://github.com/katogaming88/WGA-Raid-Hub/issues/770), following up on [#766](https://github.com/katogaming88/WGA-Raid-Hub/issues/766).

## 2026-09-21 -- A team's season starts on its first raid night, derived rather than typed (#1269)

Shipped: 20260922000521_team_season_start.sql, 20260922123711_retire_season_dates.sql

Each team typed its own season start into Season Settings (`seasonStart`), and the attendance sync, the new-raider nudge, the onboarding checklist and the profile's date range read it; a typed `seasonEnd` bounded the same range. Decision 13 on #1189 (2026-09-20) made the season app-wide with one set of dates, the tier's own, so the per-team date goes. Read as they are, those readers would then count a late-starting team's first week against it, like marking a class absent for a term that started before the class did. Decided on the issue, 2026-09-20, the fallback settled 2026-09-21.

- **`team_season_start(p_team_id, p_season default current_season())` answers the team's own first raid night in the tier**: the earliest night the attendance sync filed from a Warcraft Logs report (`report_id` set, `report_excluded` false) inside the tier's `[starts_at, ends_at]`, else the tier's start date. A night an officer excluded is skipped; a row an officer typed by hand is not a report and does not move the start. The tier's start rather than the team's first scheduled night as the fallback (2026-09-21): nothing is counted before the first report, and the readers left before it (the nudge, the checklist) move by days between the two. `SECURITY INVOKER` over two public-read tables, so anon may call it, the way the public roster page already reads attendance. Null when no tier has started.
- **One definition for the site, the app and the archive.** `close_season()` writes the night as a closed tier's `start` (its `end` stays the tier's `ends_at`), so the books a close freezes and the live page count over the same window; the site loads it once per page and the app once per team. The attendance sync does not call it: the sync fetches reports from the tier's start and the night is a read on the rows the fetch produces.
- **The window's end is the tier's `ends_at`, and that is what the typed `seasonEnd` used to do.** A team set `seasonEnd` when it stopped raiding before the next tier went live; the tier's own end bounds every team's window now. `MID2` holds no end today, so nothing is bounded and the change is invisible. What to know before one is set: `currentSeasonCode()` answers the latest tier whose start has passed, whatever its end holds, so an `ends_at` written onto the live tier before the next tier's row exists closes the attendance window on that date and stops counting the nights after it. The two go in together.
- **Three pull requests, in this order.** First, the function, with `close_season()` writing it (`20260922000521`). Second, the sync fetches from the tier's start instead of the typed date. Third, the site and the app read the function, the Season Start Date and Season End Date blocks leave the Season tab, and the two keys leave every team's settings, closing the issue. The order is the dependency: every reader moves off the keys before the strip.
- **Production at the third merge** (re-read 2026-09-22, unchanged): teams 1, 2 and 3 each have their first synced night of Midnight Season 2 on 2026-08-18 (typed starts 08-11, 08-18 and none); team 4 has no attendance rows in the tier and reads the tier's 08-11. No attendance row exists before 08-18, so no percentage moves; the nudge and checklist stop treating a raider who joined between 08-11 and 08-17 as a mid-season join on teams 1 and 3. Two teams gain a window they never had: Immolation and Wrathless typed no date, so every reader that asked whether the season had started answered no for them and the new-raider nudge never fired; from the third merge it fires there like anywhere else.
- **Not moved with this.** `item_preferences.season` and the wishlist gate (#936). The tier's own dates (`seasons.starts_at`, `ends_at`).

[Full discussion -> #1269](https://github.com/katogaming88/WGA-Raid-Hub/issues/1269), Season milestone; the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

## 2026-09-21 -- The season is the tier: seasonName retires and the archive closes a tier's books (#938)

Shipped: 20260921192826_cleanups_read_current_season.sql, 20260921194720_close_season.sql, 20260921201717_retire_season_name.sql

`team_settings.config ->> 'seasonName'` named the season a team was on, typed on the Season tab or written by Start New Season, and it fed every stamp and scope the site made (loot imports, scores, priority, the item catalog's scope, the profile card's tier counts) and two database functions. Decision 13 on #1189 (2026-09-20) made the season app-wide: the tier the guild is raiding is `current_season()` (#933) in the database, the `seasons` read on the site and in the app, and nothing per team names it. So the key retires rather than converts, the last of the conversions #932 left for #933 to #938. Decided on the issue, 2026-09-21, measured against `main` 9525601.

- **Four pull requests, in this order, each closing one concern.** First, the two stale-priority cleanups read `current_season()` ([#1293](https://github.com/katogaming88/WGA-Raid-Hub/pull/1293), `20260921192826`). Second, the importer stamps codes ([#1294](https://github.com/katogaming88/WGA-Raid-Hub/pull/1294), no migration). Third, `close_season()` replaces the archive pair ([#1296](https://github.com/katogaming88/WGA-Raid-Hub/pull/1296), `20260921194720`). Fourth, the key leaves every config row and every site and app reader takes the tier (`20260921201717`), closing the issue. The order is the dependency: the old archive names its history entry from the key and the old Season tab writes it back after an archive, so the archive is replaced before the key goes, and the cleanups stop reading it before the strip would turn their read null.
- **`add_signup_to_roster()` and `review_main_swap_request()` clear the archived character's standing `priority_order` rows for `current_season()`.** Both had read the key through a `'^Midnight Season (\d+)$'` regex (20260828124142, and #942 step 5c after it). `regexp_replace` returns its input unchanged on a miss and null on an absent key, so the cleanup was skipped on every team with no name (production, 2026-09-21: teams 3 and 4) and would have matched nothing at the next expansion. Null only on a stack with no tier row, where there is nothing to clear. Same signatures.
- **The importer stamps codes.** `data/seasons.json` ranges carry a `code`, `seasonForDate()` answers with it and throws on a range without one, and both generated files open with a check that raises before the first insert when a stamped code is not a `seasons` row, rather than at the first foreign key a few thousand rows in. No migration.
- **`archive_current_season()` started a season as much as it closed one**: it blanked the name and the dates, emptied the raid list, and the site wrote the next tier's name back. `close_season(p_team_id, p_season, p_roster_snapshot)` only closes: it refuses a tier `seasons` does not hold, a tier that has not ended (its start on or after the current tier's, since `current_season()` is by start date) and a tier the team has already closed; it folds the tier's raids from `raid_zones`, `raid_encounters` and the team's `team_raid_progress` rows rather than from the team's raid list, so closing after the list has been rebuilt for the new tier records the right raids; the entry carries `code`, `name`, the tier's dates, `raids` and the roster snapshot; M+ exclusion, Bench and the BiS link reset as before; the audit entry is the function's own. `SECURITY INVOKER` like the function it replaces, so the `team_settings` write policy is the gate. `unarchive_season()` goes with it: nothing is started, so nothing is undone. The fold is the sync's record: a kill date typed by hand into the raid list and never synced is not in the entry, and a tier the sync never wrote progress for closes with no raids (Immolation and Wrathless for Midnight Season 1). The two history entries on production (both Midnight Season 1) gain `code` through `seasons.display_name`; `name` stays for display and for entries written before.
- **The key leaves every `team_settings.config` row**, and every reader takes the tier: `currentSeasonCode()` and `currentSeasonName()` on the site (`CURRENT_SEASON` in `js/common.js` goes with it), the `seasons` read in the app's `useCurrentSeason()`. The officer toolbar's season selector lists the tiers that have started with the current one marked, instead of the team's name plus its history. A missing jsonb key reads as null, not as a failed request, so the strip is one pull request with its readers (the two-PR rule from #935 is for a drop the live bundle would fail on).
- **Not moved with this.** The team's typed season dates and the attendance start (#1269, next). `item_preferences.season` and the wishlist gate (#936). Widening `set_team_season()` to team officers, and refusing an ended tier server-side there.

[Full discussion -> #938](https://github.com/katogaming88/WGA-Raid-Hub/issues/938), Season milestone; the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

---

## 2026-09-21 -- The signup season is the team_seasons row, and season_signups holds the tier code (#934)

Shipped: 20260921155314_season_signups_codes.sql

`season_signups.season` held display names (`Midnight Season 2`) referencing `seasons(display_name)`, and which tier a team took signups for was `activeSignupSeason` on `team_settings.config`, a name an officer typed as a number on the Season tab; since #939 `submit_season_signup()` found the switch row by that name. Decision 13 on #1189 (2026-09-20) made the season app-wide and left a team its two switches per tier and nothing else, so the key goes rather than converts. Third of the conversions #932 left for #933 to #938.

- **A team's signup seasons are its `team_seasons` rows with `signups_open`.** There is no separate key naming one of them: the officer picks the tier beside the Signups toggle (the `seasons` rows that have not ended, plus any the team still has open), the raider picks one of the open tiers on the form (a select only when more than one is open), and the Sign Up item, the guild cards and the app's cards show when any tier is open. The roster page's incoming tab is named after the tier when exactly one is open.
- **The column holds the code and references `seasons(code)`.** Seventy-eight named rows converted; the one row with no season (team 3, added 2026-07-12, submitted while its switch was on with no tier named) took the tier current on its submit date, `MID1`, the rule #937 used for `boe_items`. The column stays nullable, as #937 left `boe_items.season`: the fixtures insert without one, and a row submitted before the first tier has no tier to take.
- **`submit_season_signup()` and `get_own_signup()` take `p_season`.** The first refuses unless the team's row for that tier has `signups_open` (a display name matches no row and is refused the same way); the second answers with the caller's latest row on that tier. Passed as null, both mean the team's one open tier (the first refusing on none or several), which is what a browser on the old bundle asks for during the ten-minute window between the migration and the site publish (#1083). The old signatures were dropped before the new ones were created: `create or replace` with an added parameter leaves both, and PostgREST refuses an `rpc()` call it cannot resolve to one candidate.
- **`update_own_signup()` keeps an added row editable while the team's row for its tier has `signups_open`.** The 2026-08-07 change made an added row editable because "I'm looking at my added signup" and "signups for this season are still open" were the same fact by argument; the row makes them the same fact by construction.
- **`incoming_roster` joins `team_seasons` on the row's tier**, whichever way the switch is now, instead of `team_settings` on the key: officers close signups and then push the approved rows onto the roster, and the tentative roster stays on the public page across that gap, as it did while the key named the season. Its bypass-RLS shape is unchanged; #503 makes it a function after this.
- **The three dead keys left `team_settings.config`**: `activeSignupSeason`, read by nothing after this file, and `signupsOpen` and `wishlistOpen`, read by nothing since #939 and left for this file to remove. A missing jsonb key reads as null, not as a failed request, so one PR held (the two-PR rule of #935 is for a drop the live bundle would fail on). The old bundle's cost for the window: its Sign Up item, guild cards and officer toggle read closed, and its Season tab box, if saved, writes the dead key back.
- **Not moved with this.** `add_signup_to_roster()` reads the team's `seasonName` by regex, not this column (#938). Refusing an ended tier server-side: the select does not offer one, and `set_team_season()` still accepts any `seasons` code. Widening `set_team_season()` to team officers is a decision of its own.

[Full discussion -> #934](https://github.com/katogaming88/WGA-Raid-Hub/issues/934), Season milestone; the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

## 2026-09-21 -- A team's two season switches are a row per team and tier (#939)

Shipped: 20260921135215_team_seasons.sql

Decision 13 on #1189 (2026-09-20) made the season app-wide, so the per-team cycle table #939 was filed for is not built. What a team keeps per season is two switches, whether raiders can sign up and whether they can edit their wishlist; until now both were one key per team on `team_settings.config` (`signupsOpen`, `wishlistOpen`) with no season attached, so next tier's signups could not be open while this tier's wishlist editing was closed, and nothing recorded which tier a switch was for.

- **`team_seasons(team_id, season_code, signups_open, wishlist_open)`, one row per team and tier.** Public read like `team_settings`; no table write policy. `set_team_season()` is the only writer, gated the way `team_settings`' write policy is (the team's leader and site admins), refusing a tier `seasons` does not hold, keeping a switch passed as null, and writing the audit entries the site used to write from the client (Signups Opened and the other three), with the tier in the detail.
- **No row means both switches closed.** That is what every reader already did with an absent key (`submit_season_signup()`, the site, the app), so the rule moved where presence lives and nothing was minted for a team or a tier: not a jsonb default on `team_settings.config` (the 2026-09-05 body's ask, which `admin_create_team()` bypasses by inserting `'{}'` explicitly, and whose purpose, the null season stamps on teams 3 and 4, the rest of the milestone removes), not a row at team creation (two states, since nothing mints rows when a tier lands), not rows by construction from a trigger on `seasons` or `teams` (the writer-trigger shape #935 just removed, and a tier is Blizzard's calendar), not a defaulted view (a coalesce on a column already `not null default false`; after #934 and #936 every gate is an `exists()` on an open row).
- **Every reader and writer moved in the same PR.** The Signups toggle controls the tier `activeSignupSeason` names and the Wishlist Editing toggle the tier the Season View shows, else the live season, which is the tier a wishlist row is stamped with, so the gate and the stamp agree; the Sign Up button, the guild page's cards and the app's cards read the row the gate reads. A team with no tier to open (3 and 4 at the time) sees the toggle disabled and where the tier is set.
- **The backfill made a row only where a switch was on**, on the tier its config named: two rows (teams 1 and 2 on MID2). Team 3 had signups on with no signup season, so its signups had stamped null (the one null row #934 names) and its Sign Up button closed with this merge. The two config keys stay for the old bundle's cache window (a merge pushes the migration before the site, #1083); #934 strips them.
- **#250 stands corrected the other way.** Its "seasons are expansion-wide and need no `team_id`" was right for dates; the per-team part is these two switches, not a cycle.

[Full discussion -> #939](https://github.com/katogaming88/WGA-Raid-Hub/issues/939), Season milestone; the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

## 2026-09-20 -- bis_items is gone; the wishlist is the only BiS source (#935)

Shipped: 20260920234054_retire_bis_items.sql

`bis_items` was the Sheet-era BiS grid: one row per player per slot, picked by an officer, with an `obtained` flag. The wishlist (`item_preferences`) is where raiders have kept their BiS since 2026-08-07, and on 2026-09-05 the grid was retired rather than kept empty (beside #1032 and #1033, which made the wishlist a BiS pick or a Pass). Production held four rows, all on three players archived in July.

- **Two PRs, one deploy apart.** Since #1083 a merge pushes its migration before it publishes the site, and the live bundle read the table on every page load and wrote it on Mark Received, so one PR would have handed every browser still on the old bundle a failed read for up to ten minutes. PR #1274 (v3.146.0) took every read and write out of the site with the table standing; this migration, cut after that build had been live longer than the page cache, drops it. The same shape applies to any drop of a table the live bundle reads.
- **The drop takes everything that existed only for the table**: its two triggers, four policies, unique index, sequence and three foreign keys (the #932 key on `season` among them); `trg_self_received_sync_bis_obtained` and `sync_bis_obtained_from_self_received()`, which only ever ticked a `bis_items` row on an approval; `restrict_bis_items_update_to_obtained()`; and the `bis_items` branches of `generate_priority_order()` (the `bis` CTE and `has_bis_pick`), `archive_current_season()` (the snapshot and the wipe) and `wishlist_setup_status()` (the officer-bucket passes).
- **The self-received sync stops rather than moving to `item_preferences`.** That table has no `obtained` column, and whether a wanted item was awarded is already answered by `bis_demand_vs_awards` and `rclc_loot`. Decided on the issue, 2026-09-05.
- **History stays.** `seasonHistory` entries already written keep the `bis` snapshot they carry (the Season tab renders it when present); new archives write none.
- **Not moved with this.** `players.bis_link` and the BiS link submissions are unrelated. Who may see a raider's BiS List, now the wishlist's BiS tags and readable by the raider and the team's officers, is #1276; a raider's own tier-count refresh is #1275.

[Full discussion -> #935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935), Season milestone; the first PR is [#1274](https://github.com/katogaming88/WGA-Raid-Hub/pull/1274).

---

## 2026-09-20 -- boe_items holds the tier code, and a find is stamped with the current tier (#937)

Shipped: 20260920160630_boe_items_season_codes.sql

`submit_boe_found()` stamped `boe_items.season` with the reporting team's `config->>'seasonName'` and nothing else, so a team that never ran Start New Season filed every find with no season (#922: eleven rows on production by 2026-09-20, all live submissions from the two teams with no `seasonName`). The picker on `boe.html` answered the same question a different way (that team's `seasonView` or `seasonName`, else the first listed team's), so what a raider was offered and what got stored disagreed. Second of the conversions #932 left for #933 to #938.

- **A find is stamped with `current_season()`, whatever the team's settings say.** Decision 13 on #1189 (2026-09-20) made the season app-wide with no team cycle, so the two-step rule this issue was filed with (the team's open cycle's tier, else the guild's) is one step, and the definition #933 minted is the one value. The picker reads the same function at page load (`rpc('current_season')`, callable by anon) and offers that tier's BoEs for every team; it no longer reads `team_settings` for a season or changes with the team picked, since a BoE is guild property and which team is reporting decides only where the row files. From 00:00 Eastern on a tier's start every find is the new tier's, and the picker offers the whole catalog until the sync files the new raid, the fail-open rule it already had for a tier with no zones.
- **`boe_items.season` holds the code and references `seasons(code)`.** Seventy-two named rows converted; the rows with no season take `current_season()` on the day each was found, which is the tier that was current when it was submitted. The column stays nullable: the function no longer produces a null on any day with a tier row, nothing else writes the column, and the row fixtures in the RLS suite carry none.
- **Not moved with this.** The importer (`scripts/import/tables/boe.js`) still stamps whatever name its `--seasons` file carries, so a BoE import would now be refused as a legacy loot import already is; #938's second pull request moved it to codes (`seasonForDate()` answers with the range's code, and the generated file opens with a check that every stamped code is a `seasons` row). The sold post's season totals, the column's first reader, are #918's follow-up.

[Full discussion -> #937](https://github.com/katogaming88/WGA-Raid-Hub/issues/937), Season milestone; the bug is [#922](https://github.com/katogaming88/WGA-Raid-Hub/issues/922) and the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

## 2026-09-20 -- raid_zones holds the tier code, and the current tier has a definition (#933)

Shipped: 20260920130020_raid_zones_season_codes.sql

The Season View dropdown read `raid_zones.season` and stored what it found, a display name, while every table the picked value went on to query holds the code; `generate_priority_order()`'s LEFT JOIN on `scoring` turned the mismatch into every player scoring null rather than an error (#923, latent because no team had set one). First of the conversions #932 left for #933 to #938.

- **`raid_zones.season` holds the code and references `seasons(code)`.** Three rows converted; the unique key `(wcl_zone_id, season)` stands. A Season View stored on `team_settings.config` converts with it, so the key holds a code by construction (no team had one set). The dropdown stores the code and shows `display_name`; `resolveSeasonViewCode()` returns a code on both branches and `resolveSeasonView()` a name on both, since it stamps `item_preferences.season` and `bis_items.season`, which keep names until #936 and #935. The scope check compares zones by code whether or not a Season View is set: with codes in the table, a team with none would otherwise have compared its season name, matched nothing and fallen open to every tier's items.
- **`current_season(p_on date)` is the latest tier whose start has passed on that day, by start date alone.** Decision 13 on #1189 (2026-09-20) made the season app-wide with one set of dates, no early rollover and dates by migration, so a tier stays current until the next one's migration lands and `ends_at` is not read. The default is today in Eastern; the argument is what makes it testable. Security invoker over the public read on `seasons`, executable by anon, authenticated and the service role. It ships here rather than with #937 because its first reader is now the progression sync.
- **`wcl-progression-sync` stamps a raid it has not filed before with `current_season()`, read once per run, for every team; a raid already on file keeps the tier it was filed under.** This supersedes the #932 paragraph that kept the syncing team's `seasonName` as the stamp: that reason was two teams on different cycles, which decision 13 retires. The kept tier is what makes launch day safe: every team's raid list still names the outgoing raid until an officer replaces it, and re-filing it under the new tier would duplicate its rows and pull it into the new tier's scope (found in review). A team with raids and no `seasonName` syncs; a day with no tier row writes nothing and says so in the response, since the key would refuse the row.
- **`fill_raid_night()` joins `seasons` on the code.** Body otherwise as #1216 left it.

[Full discussion -> #933](https://github.com/katogaming88/WGA-Raid-Hub/issues/933), Season milestone; the model decision is [#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189).

## 2026-09-17 -- A guild records its region and home realm (#1102)

Shipped: 20260917014626_guild_region_realm.sql

The new app's Guild home links to the guild on Raider.IO and the Armory. On the current site those are two WGA addresses written into `js/common.js`, which would send every other guild's visitors to WGA.

**Region and realm on the guild row, not the two links.** Both addresses are built from the region, the realm and the guild's name, so storing the three pieces keeps them from disagreeing, and the realm is also what the page's one-line intro names ("Three raid teams on Tichondrius"). A stored link would have to be edited by hand whenever the guild is renamed.

**Optional, and no new write path.** A guild with no region or realm shows no links. Nobody edits them from the app yet; WGA's are set by this migration, and a future guild settings page is where they would be written. The existing public read on `guilds` already covers the columns, so a signed-out visitor sees the links too.

**The realm is stored as the game spells it.** "Tichondrius", not "tichondrius": the page shows it. The app lowers it and replaces spaces with hyphens for the Armory address, and drops apostrophes, the way Blizzard's realm slugs do.

[Full discussion -> #1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102).

## 2026-09-16 -- Raiders see their teammates' raid-night answers, but not the notes (#1102)

Shipped: 20260916142703_team_rsvp_answers.sql

The new app's Calendar page shows who is out and who is late for a raid night, with counts. `raid_rsvps` only let a raider read their own row, so on the current site a raider sees every teammate as Present even after one has said they are absent.

**Kat's call: answers yes, notes no.** A raider sees that Voljin is Absent and Kat is Late, and the real counts. The note ("Out of town") stays with officers, since the note box has always said it is for officers. Someone signed out sees the schedule only: no names, answers or counts.

**A function, not a wider read on the table.** Row-level rules pick rows, not columns, so letting raiders read teammates' rows would hand over the note too. `team_rsvp_answers(team, from, to)` returns player, night, status and when it changed, and nothing else. Officers keep reading `raid_rsvps` directly.

**Who counts as "on the team": an active character there.** A membership row can outlive a raider's last character, and a raider who has left should not keep watching the team's attendance. The team's officers and leader, guild officers and site admins are also answered.

**It refuses rather than returning nothing.** A signed-out or outside caller gets an error, so the page can tell "nobody has answered" from "you can't see this". The range is capped at 62 days because the page reads a month at a time.

[Full discussion -> #1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102).

## 2026-09-16 -- A raider can ask for a main swap any day, and an officer approves it on the roster (#631, #942 step 5c)

Shipped: `20260916010611_main_swap_requests.sql`.

Until now the only main swap was a field on a season signup, so it existed only while a signup window was open. A raider who rerolled mid-tier had no way to ask for one.

Kat's calls on 2026-09-16:

- **The raider asks, an officer approves.** Never a self-service roster write. `request_main_swap()` records the ask; `review_main_swap_request()` does the work.
- **They ask with a character already listed as an alt** (step 5b), so Blizzard's own character list is the proof they own it. A character not on the list is added by choosing alts first.
- **Officers review it on the roster page**, in a panel above the team, because the officer Reviews page is still a placeholder in the new app. It moves there when that page is built.
- **Approving keeps today's behaviour.** The old character leaves the roster and keeps its loot and raid history; the join date and attendance move across. Kat wants the "every character stays on the books with a Main tick" idea from #631 instead, but as a change made **just before cutover** (#1105), so the current site keeps working unchanged until then.

Settled while building it:

- **The swap steps are `add_signup_to_roster()`'s, minus the signup.** Same on-conflict revival (a character they played before keeps its id, so its loot stays attached), same join-date carry, same attendance move that skips a night the destination already has, same live-season `priority_order` clear, same two audit lines. Sharing the code was rejected for now: the signup path is the current site's and moves at cutover, and a shared function would have to serve both call sites through that move.
- **The spec is the raider's to pick, not Blizzard's to report.** The saved character carries whatever spec Blizzard last saw it in, which is often not the one they mean to raid. The dialog offers that spec first but lists the class's others, and the database refuses a spec of another class.
- **One request per person per team**, as a partial unique index as well as a named refusal, so a double submit cannot make two.
- **The approval notice is inserted straight into `notifications`** rather than through `notify_player()`, whose own check admits a team's officers and site admins but not a guild officer, who may review this.

---

## 2026-09-25 -- A raider on two teams: officers see the other team's name (#486)

Shipped: `20260925232452_also_on_teams.sql`.

Kat's call on 2026-09-14 (#942 re-plan): a Phoenix officer sees "also on Hellfire" on that raider's profile and nothing else from Hellfire. The character stays a roster row per team, each team's history separate, one person above both.

Settled while building it:

- **One function answers it, because the link between the two rows is not public.** A team's officers read only their own team's memberships, so they cannot see the Hellfire membership behind a Phoenix raider. `also_on_teams(team_id)` (security definer, authenticated only) returns pairs of roster row and the other team's name, for the team's officers, site admins and guild officers, and nothing to anyone else.
- **A raider is not answered.** They already know their own teams, and answering them would add a second read rule to keep in step.
- **Only teams where the person has an active character count.** A team they left (character archived) is loot history, handled by `earlier_characters()`, not a current second team.
- **Where it shows:** a tag in the new app's profile header, for officers only. The Roster page carries no such tag yet.

---

## 2026-09-15 -- Who sees alts, and loot totals that follow the raider across mains and teams (#942 step 5b)

Shipped: `20260915185428_loot_from_earlier_characters.sql`.

Kat's calls on 2026-09-15, made on the mockups (https://claude.ai/artifact/VM16JDUUWPVC9YaQV19eRY):

- **Alts show only to the raider and their team's officers**, never on a public page. The `characters` read rules from step 5a already match (the person, officers of their teams, site admins, guild officers), so no rule changed.
- **Choosing alts works on a computer only**, using the `useTouchScreen()` switch the wishlist editor uses.
- **Alt rows on the officer roster start hidden**, behind a Show alts switch. An "N alts" count beside the raider shows either way.
- **A character someone else claimed says "claimed by another player"** and "Ask your officers to check the claim", without naming who. The raider's own team's officers take it up with the other team.
- **Loot on an earlier main this season counts toward the raider's total**, because officers weigh it when awarding. Only the total changes (the new app's roster Items column and the profile's items received, with old-main items marked "on <character>"). The Priority List's "already has this item" check stays per character, and the current site is unchanged.
- **Loot from a team the raider left mid-season carries over too**, listed and marked "on <team>". Leaving means their character there is archived. Someone on two teams at once keeps a separate total on each, so the 2026-09-14 "officers see only the other team's name" rule stands.

Settled while building it:

- **Which characters belong to the same person is not public, so one function answers it.** Loot and roster rows are readable by anyone, but a team's officers read only their own team's memberships. They cannot see the Hellfire membership behind a raider's old Hellfire character. `earlier_characters(team_id)` (security definer, authenticated only) returns pairs of roster row and earlier character: archived characters of the same person, either on this team or on a team where the person has no active character. It returns every pair to the team's officers, site admins and guild officers, only the caller's own pairs to anyone else, and nothing when signed out. The app reads the loot itself by player id.
- **The Battle.net token stays in memory.** The picker needs the token from a Battle.net round trip. The app keeps it only for that page load, and only when the last round trip went to Battle.net (a Discord sign-in leaves Discord's token). Without one, "Choose alts" goes to Battle.net and back. A person with no Battle.net login is sent to connect it instead, since a Battle.net sign-in there would make a new account.

---

## 2026-09-15 -- Alts come from the Battle.net character list: raiders pick them, roster matches link on their own (#942 step 5, #1162)

Shipped: `20260915171944_battlenet_characters.sql`.

Kat's calls on 2026-09-15:

- **A raider picks which characters to show as alts.** The list is their max-level characters (Midnight's level cap, 90), and only what they pick is saved, in a new `characters` table on the person. Rejected: saving every max-level character automatically (clutter), or every character at any level (47 on one tested account).
- **A roster character on their Battle.net list is linked to them on its own.** If Grihz-Illidan is on Phoenix's roster and unclaimed, connecting Battle.net links it, with no claim step. Blizzard's list is the proof of ownership, stronger than the claim dropdown, which lets anyone pick any unclaimed character.
- **The any-time main swap request (#631) is its own change, next.** It needs an officer approval screen.

Settled while building it:

- **The browser never writes characters.** The `battlenet-characters` Edge Function takes the Battle.net token, asks Blizzard whose it is (`oauth.battle.net/userinfo`) and refuses unless that is the Battle.net login linked to the caller: a refused Connect still leaves a working token in the browser (#1162's 2026-09-14 test). It then reads the character list itself and calls three service-role-only database functions. Picked ids from the request are kept only when they are on the caller's own list.
- **A character someone else already claimed is reported, never moved.** `link_battlenet_roster_characters()` answers `claimed_by_someone_else` and leaves it for an officer. An archived roster row is not linked.
- **No Discord, no membership, until cutover.** A membership still needs `team_members.discord_id`, so a Battle.net-only person is told `needs_discord` for a roster match rather than linked. Step 6 removes the need.
- **A saved character can move people.** A Blizzard character id is unique, so saving one another person had saved moves it: the token has just shown whose it is.
- **Who reads characters matches who reads `people`** (the person, officers of their teams, site admins, guild officers). Whether alts show on public pages is decided with the roster and profile screens in the app part of this step.
- **The token is never stored or logged**, only sent to Blizzard for the one request.

---

## 2026-09-15 -- The notification inbox belongs to the person; preferences stay on the account (#942 step 4)

Shipped: `20260915170855_inbox_belongs_to_person.sql`.

Step 4 of the #942 plan, reshaped before it was built. Kat's calls on 2026-09-15:

- **The inbox belongs to the person.** A raider sees notifications on every character they hold, archived ones included. Before this, a main swap archived the old character (still linked to them since #941) and its notifications vanished from their bell. On production that was 21 notifications on archived characters, 12 held by someone who can still sign in.
- **Old ones arrive read.** The migration marks the existing notifications on archived characters read (6 were unread), so nobody gets a bell badge for old messages about a character they swapped away from. Chosen over showing them unread, and over keeping today's current-character-only inbox.
- **`account_preferences` stays keyed by the sign-in account**, not moved to the person as the plan said. The account id does not change when Battle.net and Discord are linked to it, and `account_preferences.auth_user_id` is not a column cutover drops, so moving it would change the sign-in code on both sites for no gain.

Settled while building it:

- **No `notifications.person_id` column.** A notification stays addressed to a character; the read and mark-read rules decide whose inbox it is by asking the person through `my_player_ids()`, the archived-inclusive counterpart of `my_active_player_ids()`.
- **Only the inbox widens.** Every other raider-own-row rule (wishlists, BiS obtained, streamer, self-received, RSVPs, BoE reads, the bonus roll target) keeps `my_active_player_ids()`, so an archived character's own rows stay read-only.

---

## 2026-09-15 -- Every team access check finds the caller through their person, and a membership's account is always its person's (#942 step 3)

Shipped: `20260915161042_person_predicates.sql`.

Step 3 of the plan in the 2026-09-14 entry below. Settled while building it:

- **Every reader moves; writers do not.** `my_team_role()`, `my_officer_team_ids()`, `my_leader_team_ids()`, `my_active_player_ids()`, `is_own_player()`, `is_any_team_officer()`, `is_team_leader_anywhere()`, the `team_members` self-read rule, and the twelve functions that looked a member up by `team_members.auth_user_id` or `discord_id` now go through `person_id`. Functions still write `discord_id` on a new membership, because the person is resolved from it. At cutover (step 6) nothing reads the two copies and they can go.
- **Nobody's access changes, and production was checked first.** On 2026-09-15 all 72 memberships' `auth_user_id` and `discord_id` matched their person's (read-only query). The migration refuses to run if any differ.
- **The copies are kept by trigger, not trusted.** `set_person_from_discord_id()` now also sets `team_members.auth_user_id` from the person on every write, and `copy_person_account_to_members()` carries a person's account change onto their memberships. The copy stays for the current site, which filters its own memberships by `auth_user_id`. The link trigger no longer updates `team_members` itself.
- **Behavior change, on purpose: a membership's account can no longer be set by hand.** A team leader could write `auth_user_id` on a row in their team and bind that membership (and its role) to any account. Whatever is written is now replaced with the person's account. It follows that two old code paths had no state left to handle, and were removed rather than kept as dead branches: `claim_character()`'s refusal of a row linked to another account (#1117), and `admin_grant_team_role()`'s repair of a row whose account was never filled in. A re-grant of the same role is now always refused, still saying so when no account holds the Discord id yet.
- **Whoever reads a membership reads its person.** A new read rule on `people` lets an officer or team leader of a team, a site admin or a guild officer read the people behind that team's memberships. They could already read those memberships' Discord id and account copies, so nothing new is exposed. It is needed because `add_signup_to_roster()` runs as the calling officer and now joins `people`.
- **`my_person_id()`** is the caller's person, the one new helper. Rules call it wrapped, once per query, like the #1106 helpers.
- **Not moved in this step:** `season_signups.auth_user_id` (the signup's own record of its submitter, not a membership copy); `account_preferences` and `notifications` (step 4); `optional-rsvp-reminders`, `boe-sold-webhook` and the bot, which read `team_members.discord_id` or the `boe_managers` view with the service role and keep working through the copies until step 6.

---

## 2026-09-15 -- One guild_grants table holds the site admin, guild officer and BoE manager grants (#942 step 2)

Shipped: `20260915092357_guild_grants.sql`.

Step 2 of the plan in the 2026-09-14 entry below. Settled while building it:

- **A grant is a row: person, guild, grant type.** `guild_grants (person_id, guild_id, grant_type)`, with `grant_type` one of `site_admin`, `guild_officer`, `boe_manager`, unique per person per guild per type. The three tables were the same table three times, each with its own admin trio, link-trigger branch and read rules; a fourth guild-wide grant is now a new value.
- **Nobody's access changes.** The read and write rules move across as they were: site admins read and write every grant, any officer or team leader reads the BoE manager grants (#766), and nobody else reads any. `is_site_admin()`, `is_guild_officer()`, `is_boe_manager()` and the nine `admin_*` functions keep their names, arguments, results and error wording.
- **A grant has no account column; it reaches the account through the person.** The migration refuses to run if any grant's own `auth_user_id` differs from its person's, which is the check that "reads the person's account" answers exactly as "reads the grant's account" did. `link_auth_user_to_member()` no longer updates the three grant tables.
- **The old names stay as read-only views until cutover**, readable only by the service role and the read-only database role. Nothing in either site reads them (the current site's admin page uses the `admin_*` functions); `boe-sold-webhook` reads `boe_managers` with the service role and moves off it when the views are dropped in step 6. Writes through them were not kept: only fixtures wrote the tables directly, and they now write `guild_grants`.
- **Every grant sits on the one guild, and the checks still ask "in any guild".** Scoping a check to the guild being viewed is multi-tenancy (#1045; done in #1324, 2026-10-27). A new grant goes to `only_guild_id()`, which refuses once there is a second guild, as `admin_create_team()` does. This is the guild that the 2026-09-13 addresses entry said these grants would get here.
- **One body per operation.** `admin_list_grants(type)`, `admin_grant(type, discord_id, label)` and `admin_revoke(type, discord_id, label)` hold the logic; the nine named functions are one-line wrappers, so the three copies cannot drift. The wrappers are what `authenticated` can execute; the shared bodies are not.
- **Audit rows keep their action names** (`site_admin_granted`, `boe_manager_revoked`, ...) and target types. Their `target_id` is now a `guild_grants` id; older rows name the old table's id. Neither resolves to a name in the Admin tab's log, which reads the Discord id from `detail`.

---

## 2026-09-15 -- The gear sweep records its outcome on site_settings, one column per trigger (#1174)

Shipped: `20260915003743_site_settings_gear_sync_runs.sql`

The daily `blizzard-gear-sync` sweep wrote nothing on 2026-09-12 to 09-14 and nothing in the database said so (#1095): `cron.job_run_details` reports whether pg_cron queued the request, `net._http_response` holds a 5 s timeout for a function that runs 13 s, and `player_equipped_gear.synced_at` moves on any write, so one sync by hand erases the evidence of the missed mornings. The function's dashboard log was the only record, read by a person after the fact.

- **The function writes its outcome to the settings row at the end of every run**, in its `finally`: `trigger`, `started_at`, `finished_at`, `synced`, `skipped`, `teams`, `players` and `error` (the first message, capped at 300 characters, or null). One row, the last run: `site_settings` is where the guild-wide singletons already live (`maintenance_mode`, `guild_officer_bios`, the BoE payout constants), and the Admin tab reads the row already. A new table for one value was rejected.
- **Two columns, `gear_sync_last_cron_run` and `gear_sync_last_officer_run`, not one key.** The issue asked for one. An officer's "Sync Gear Levels Now" (or a single-player sync) writing the same key would reset the sweep's age, which is exactly how `synced_at` hides a dead cron today. Each trigger keeps its own column, the Admin tab warns from the cron one, and each write is a plain column update by the service role rather than a read-modify-write of one jsonb value.
- **Public-read, function-written.** The row's SELECT policies already cover any column on it, so the error text is stored as the message alone. The writer is the function's service-role client, the first writer on this table that is not a SECURITY DEFINER RPC; on the officer path that client is created after the caller's authorization check, because the caller's own JWT cannot write the row.
- **The age is the net, not the error field.** A repeat of 2026-09-14 that is still answering 504 at the sweep's end fails the record write too, and the previous day's record stays; the Admin tab warns at 36 hours from `finished_at`. When PostgREST has recovered by the end, the record carries `synced = 0` and the first message.
- **A run that synced nobody is not healthy, and a run that cannot read the track table does not write.** From the review of PR #1196. Blizzard refusing every character (a 429, an expired token, an outage) used to record `synced 0, skipped 55, error null` and read as a normal morning; now any refusal other than a 404 is the run's error, and the tab warns on `synced = 0` with `players > 0` whether or not a message was recorded. A failed read of `track_bonus_ids` used to fall back to the item-level guess for every item and record clean; now it throws before the first upsert, since the previous run's tracks are right and guessed ones are the misclassification `20260913013949_track_bonus_ids_and_equipped_bonus_list.sql` measured (286 Hero items read as Myth). An empty cron column warns too, because after the first day it means the recording has never worked. A single-raider sync writes no record: the officer column is the last whole-team sync, and a one-raider record would read as one.
- **Not here:** the same record for `twitch-live-check`, `wcl-progression-sync` and `optional-rsvp-reminders`, which share the shape; a bounded retry inside the sweep, which waits on the 10:00Z window being measured (#1095).

[Full discussion -> #1174](https://github.com/katogaming88/WGA-Raid-Hub/issues/1174), Officer Tooling Improvements.

---

## 2026-09-14 -- seasons is a table, every season column is a foreign key to it, and raid_zones keeps the team's stamp (#932)

Shipped: `20260914224520_seasons_table.sql`

Season lived in three places and none of them was a table: `CURRENT_SEASON` in `js/common.js` for the tier, keys on `team_settings.config` for a team's cycle, and a free-text stamp in two formats on fourteen columns with no CHECK, no foreign key and no default (`docs/season-inventory.md`, #931). A misspelt or invented season was written and found later by a report that came back empty. The first structural step of the Season milestone gives the tier a table and points every column at it, changing no stored value and no client.

- **`seasons(code primary key, display_name unique, starts_at, ends_at)`, one row per raid tier, global.** Tiers are Blizzard's calendar, the same for every guild, so there is no `guild_id`; a team's own cycle was to be #939's `team_seasons` (which became the two switches per tier instead, decision 13 on #1189, shipped 2026-09-21). Two rows, dated from `data/seasons.json`. Public read, `claude_readers`, no write policy: a tier is a migration.
- **Every season column references it, formats unchanged.** The nine code columns (`priority_order`, `rclc_loot`, `scoring`, `player_wcl_season_perf`, the three priority dismissal and marker tables, `tier_token_map`, `track_bonus_ids`) to `seasons(code)`; the five name columns (`bis_items`, `boe_items`, `item_preferences`, `raid_zones`, `season_signups`) to `seasons(display_name)`, which is unique and so a valid target. Nulls stay allowed where they were (#937 and #934 own those). #933 to #938 convert the name columns to codes on top of the keys.
- **Tiers do not overlap: `seasons_no_overlap`, an exclusion constraint over `daterange(starts_at, ends_at, '[]')`.** An open-ended row runs without end, so a second one is refused until the outgoing row is closed, which keeps the issue's "one open-ended row is the current tier" as a database fact; a window that overlaps a tier is refused the same way, which a one-open-ended index would not have done.
- **`raid_zones` keeps the syncing team's `seasonName` as its stamp, and no `current_season()` ships.** The first build read the guild's tier once per run and stamped every team's raids with it, on the reading that a raid belongs to a tier whatever cycle a team has clicked. The review after green found what that breaks: `raid_zones` is one row per `(wcl_zone_id, season)` shared by every team, and the site scopes a team's progress by the team's own `seasonName` (`isItemInSeasonScope()` through `currentZoneIdsForSeason()`), so the differing cycle names are what keep two teams on different cycles apart through the shared rows. Under the guild stamp an early roller's next-tier raids would land under the outgoing tier for everyone, and a late roller's would vanish from its own scope, at exactly the staggered rollover decision 3 of this milestone exists for. Nothing shows today because both syncing teams are on the same tier. So the stamp stays the team's name until #933 gives it codes and #939 gives the cycle a row, and the guild's current tier gets a definition with its first reader (#937), not before. What did change in the sync: a team with raids and no `seasonName` is skipped instead of stamped `Unknown`, which the key would refuse.
- **The next tier is a migration that closes the outgoing row and inserts the new one, landed before any team names the tier.** From here a season name with no row refuses that team's signups (`activeSignupSeason`), finds, wishlist picks and BiS placeholders (`seasonName`) with a constraint error until the row exists, which is the refusal the issue asked for, on an input officers type. Nothing on production is in that state. `docs/updating-fetch-items-for-new-tier.md` carries the step; #934 and #938 give those paths their own refusals when they convert them.
- **The seed carries a closed `seed-season` row and each RLS fixture seeds its own season.** Fifteen files stamped seasons the table would not hold; `seedSeason()` in `tests/rls/helpers.js` is the fixture, inside the test's transaction, one day per call so two never overlap.

[Full discussion -> #932](https://github.com/katogaming88/WGA-Raid-Hub/issues/932), Season milestone.

---

## 2026-09-14 -- A person is a row, alts hang off it, and the build runs in six steps (#942)

Shipped: `20260914221328_people_table.sql` (step 1), `20260915092357_guild_grants.sql` (step 2), `20260915161042_person_predicates.sql` (step 3), `20260915170855_inbox_belongs_to_person.sql` (step 4, reshaped: inbox only), `20260915171944_battlenet_characters.sql` (step 5, storage and Edge Function; the app screens and the main swap request follow), all in entries above. Step 6: not yet, #942.

The re-plan is on [#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942#issuecomment-5673595252). Kat's calls on 2026-09-14:

- **An alt is a character listed on the person, not a roster row.** Grihz's main is his roster row, with attendance, a Priority List spot and loot; his Evoker alt shows under his name with class, spec and item level and none of those. When an officer makes an alt the main, it becomes the roster row the way a main swap does today. Rejected: an `is_alt` flag on `players`, where every roster, attendance, priority, import and export read has to skip flagged rows and one missed read puts an alt into loot priority. This answers #631's open question.
- **Someone on two teams (#486): officers of either team see the other team's name and nothing else from it.** Each team keeps its own roster row and history, one person above both.
- **`team_members` id 8 is kept**, the Immolation officer listed by Discord id who has never signed in. They become a person with no account, and their access starts on first sign-in as it would today.

Settled while building step 1:

- **Every sign-in account is a person, and so is a Discord id listed before its owner signs in.** The person hangs off the account (the Battle.net decision above), with `discord_id` on the row as the key a listing uses until the account arrives.
- **`team_members` stays and becomes the membership table**, rather than a new `team_memberships`. It already is the membership half; renaming it breaks the current site for nothing before January. It gains `person_id` now and loses `discord_id` and `auth_user_id` at cutover. It is still not promoted into the person.
- **`person_id` is kept by trigger, not generated.** A generated column cannot read another table. The trigger overwrites it on every insert and update, not only when `discord_id` changes, because team leaders write `team_members` directly and a `person_id` they picked would outlive the steps that start trusting it.
- **`players` gets no `person_id`.** A character reaches its person through `team_members`, as it reaches its account today; a second path would be a second thing to keep level.
- **Battle.net first, then a listed Discord id: the listed person wins.** The grants point at it, so it takes the account and the account's own empty person is deleted. Nothing else points at a person in step 1; step 4 moves preferences onto the person and has to carry them across in that branch.
- **A person with neither an account nor a Discord id deletes itself**, which is what discarding an empty Battle.net sign-in leaves. The account FK is `on delete set null`, so deleting an account never takes a listed person or their grants with it.
- **Clients read their own row and write none**, the same no-write-rule shape as `notifications`.
- **A Discord identity is never unlinked from an account** (Kat, 2026-09-14, from Rex's review of #1191). The link trigger only handles an identity appearing. If an account could drop its Discord id and link another, the old id would stay on its person, the new id would create a second person with no account, and the next account to link the old id would get no person at all. Nothing unlinks today, so the rule costs nothing now: the new app does not offer `unlinkIdentity` for Discord. Rejected for now: a delete trigger on `auth.identities` that detaches the person. Revisit it only if switching Discord accounts becomes something people need.

---

## 2026-09-14 -- The roster shows attendance and items awarded to officers only (#870)

Shipped: no migration; the new app's Roster page (#870 part 2).

The approved design had Attendance, Items and BiS obtained columns on the roster. Kat's call: showing another raider's items awarded "is not good, as it can cause drama", and attendance the same.

- **Attendance and items awarded are officer-only columns.** Raiders and visitors see name, spec, item level, tier and tags. Both tables stay publicly readable, as they are for the profile and the current site; this decides what the roster offers, and the page does not read them for anyone but an officer.
- **BiS obtained is not on the roster.** It comes from wishlists, which only officers and the raider can read; it belongs with officer tools.
- **Spec icons are bundled with the app**, Blizzard's own art saved from Wowhead's icon server, rather than loaded from Wowhead on every visit.

[Roster -> #870](https://github.com/katogaming88/WGA-Raid-Hub/issues/870).

---

## 2026-09-14 -- A raider reads their own M+ exclusion requests, a Pug raid report is not held for saying "raid", and an Other report needs a note (#868)

Shipped: `20260914201423_mplus_exclusion_requests_own_read.sql`, `20260914201439_submit_self_received_pug_raid_note.sql`

Kat's calls while building the profile's two forms (#868 part 4).

**Measured on prod before deciding (2026-09-14).** Three M+ exclusion requests ever: one approved, two rejected, none re-submitted, and requests are closed on both teams. Mark Received took about 157 reports in 40 days, all but 12 approved.

- **A raider reads their own M+ exclusion requests, every status.** Only officers could read `mplus_exclusion_requests`, so the current site's profile showed "Rejected" and the officer's note from a read that returned nothing to the raider it was about. The new rule matches "Raiders read own self_received_requests", in the once-per-query shape (#1106).
- **A Pug raid report is not sent to review for mentioning "raid".** Pug raid is a Mark Received source now (the 2026-09-14 entry below), and its note will say "raid"; the source already says it was not a guild raid. Other still goes to review, and only the raider's own character auto-approves.
- **An Other report needs a note** (Kat's follow-up). Other goes to an officer, and a report with no note gives them nothing to judge it by. Both sites' forms require it, and `submit_self_received()` refuses one without it. Every other source stays optional.
- **Both forms work on a phone.** Each opens in a dialog with a Submit and a Cancel, so a stray tap saves nothing. The computer-only switch (the entry below) is not used for them.

[Player profile -> #868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868).

---

## 2026-09-14 -- Officer gates settle the null from my_team_role() with coalesce, and an invariant holds the line

Shipped: `20260914172704_officer_gates_coalesce_missing_membership.sql`

Tracking issue: [#752](https://github.com/katogaming88/WGA-Raid-Hub/issues/752).

- **Three gates compared `my_team_role()` bare, and the null opened them.** `my_team_role(team_id)` is null for a caller with no `team_members` row on that team, `null = 'team_leader'` is null, and `if not (false or null)` never raises. `direct_mark_received()` (the filed case), `admin_grant_team_role()` and `admin_revoke_team_role()` (#910, which landed after the issue was filed) had it; every other gate already wrapped the comparison in `coalesce(..., false)`. Measured before the fix: an account with no role anywhere granted itself `team_leader` on a team, and the audit-log call that follows the insert admitted it as that team's leader. Production's audit log shows one grant since the path landed, by a site admin.
- **The null stays in `my_team_role()`; the gate is where it is settled.** Returning an empty string or raising for no row would change 22 callers, the #1106 rule helpers and the policies that read `is not null`. Coalescing at each comparison is the shape the siblings already had.
- **T6 in `tests/rls/function-invariants.test.js` fails any function body that compares `my_team_role()` without `coalesce`.** `resolve_person()` is the named exception: its comparison sits in a WHERE clause, where a null excludes the row as false does. A future exception needs the same reasoning written into its migration.
- **The #910 entry below said the null closed the gate; it opened it.** Only a site admin can open a rosterless team because nobody holds a row on such a team, not because of the null.

[Full discussion -> #752](https://github.com/katogaming88/WGA-Raid-Hub/issues/752)

---

## 2026-09-14 -- Editing can be limited to a computer, and the wishlist is read-only on phones and tablets

Shipped: no migration; `app/src/lib/device.ts` and the wishlist editor (#868 part 3). A rule for the new app's pages, logged here with the wishlist decisions it came from.

Kat's concern: on a phone, a stray tap can mark the wrong item BiS or Pass.

- **A site-wide switch, chosen per page.** `useTouchScreen()` tells a page it is on a phone or tablet. The wishlist editor uses it now. Mark Received, the M+ request form and officer tools decide for themselves when they are built.
- **Judged by the main pointer, not the screen width** (`(pointer: coarse)`). A computer browser that is narrow or zoomed far in, as low vision users do, still edits; screen width would have locked them out. Tablets are treated as phones. A touch-screen laptop keeps its trackpad as the main pointer and edits.
- **The wishlist stays visible on a phone:** slots, picks and marks show, the BiS and Pass buttons are disabled, and a note says editing works on a computer.

---

## 2026-09-14 -- The new wishlist editor has no notes, and adds no M+ or crafted picks until real items exist (#868)

Shipped: no migration; the editor, in the new app only (#868 part 3). `item_preferences.note` and the placeholder rows stay until cutover.

**Measured on prod before deciding (2026-09-14).** 330 wishlist notes from 51 raiders, most of them naming the M+ or crafted item behind a generic pick ("Arcanoweave", "Silvermoon Argent's Sneakers"), a few noting another spec ("Bis if I need to play Outlaw"). 289 generic picks: 172 M+, 113 Crafted, 4 Catalyst.

- **No notes.** The editor is BiS or Pass only. Existing notes stay in the table and are not shown. The real items from #1166 replace what most notes were for.
- **M+ and crafted picks wait for #1166.** Existing generic picks show read-only on their slot. Marking a raid item BiS for that slot replaces the generic pick, as on the current site.
- **A replaced BiS pick is unmarked**, not kept as 2nd Choice, following #1032.
- **Rows keep the current site's shape** so both sites read the same data until cutover: no slot saved for a one-item slot, the slot named for rings, trinkets and weapons. The editor does not write the current site's copy of a ring or trinket BiS into the other slot (`synced_bis`); `generate_priority_order()` reads one row per item either way.
- **A ring or trinket is BiS in one of its two slots, and a Pass covers both.** Six Phoenix raiders saved both BiS trinkets under Trinket 1 on the current site; when one slot holds two and the other none, the later pick reads as the other slot's. The profile's wishlist count reads picks the same way, so a ring counts for one slot, not two.

[Player profile -> #868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868), [real M+ and crafted items -> #1166](https://github.com/katogaming88/WGA-Raid-Hub/issues/1166).

---

## 2026-09-14 -- Mark Received is for gear from outside guild raids, and the wishlist names real M+ and crafted items (#868)

Shipped: not yet. Decisions only; built with the player profile in the new app (#868, #1102), the catalog half in #1166, and the placeholder switch at cutover (#1105).

**Measured on prod before deciding (2026-09-14).** Mark Received is used: 144 approved receipts since 2026-08-07 from 35 raiders overall, mostly Crafted (48), Bonus Roll (33), Great Vault (29) and M+ (25), all approved instantly. The confusion is guild raid drops. Of 17 entries filed under "Other", officers rejected 11: eight say outright they were guild raid drops the importer already records ("awarded in raid", "award through RCLC", "Given by loot council"), two have no note, and one is a traded piece. The approved "Other" entries were real outside-raid sources: Torbjorn's Heroic legs from a weekly quest, Soulcialist's boots from a pug raid, Voljiin's trinket from Timewalking, Neldreth's gloves from a Curio.

**Mark Received becomes "got it outside a guild raid."**

- Instant sources: M+, Great Vault, Crafted, Catalyst, Bonus Roll, **Weekly quest** and **Pug raid**. The last two are new, taken from the approved "Other" entries.
- **Other stays and still goes to officer review**, for the rare real cases (Timewalking, a Curio, a piece someone traded, like Bearsdh's gloves from Twan's token).
- The form says guild raid drops show up on their own after the loot import, which is the mistake behind most rejections.
- `submit_self_received()`'s note check (a note containing "raid" is held for review) is revisited when Pug raid becomes a source, so a pug raid entry is not held for saying "raid".
- A receipt still takes the raider off that item's Priority List, as today.

**The wishlist names real M+ dungeon and crafted items (#1166).** The catalog holds raid loot only, and 50 raiders use the generic `M+` pick (151 slots), with 95 `Crafted` picks. Kat chose importing each season's dungeon pool and crafted gear so a slot names the actual item, over keeping the generic picks, accepting a per-season catalog refresh. These items are BiS picks and Mark Received targets and never get a priority number. The generic `M+`, `Crafted` and `Catalyst` placeholder rows are removed at the same cutover switch as #1032's, and raiders re-mark the real item.

**BiS Source (`players.bis_link`) is dropped from the profile**, as #868 already stated.

[Player profile -> #868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868), [item catalog -> #1166](https://github.com/katogaming88/WGA-Raid-Hub/issues/1166).

---

## 2026-09-14 -- The wishlist is a BiS pick or a Pass, and only a BiS pick gets a priority number (#1032, #1033)

Shipped: not yet. Decision only; the change lands at cutover (#1105), with #935 retiring `bis_items` in the same arc.

`item_preferences.status` allows five values today: `bis`, `good` (2nd Choice), `ok` (Sidegrade), `catalyst` (Catalyst Only) and `pass`. `generate_priority_order()` ranks every non-pass row, with BiS picks first and the others behind them. Kat's call: only `bis` and `pass` remain, and a raider with no BiS pick on an item gets no number for it.

**Measured on prod before deciding (2026-09-14), active raiders on both teams.** The other three choices are heavily used: 1,137 rows (729 `good`, 348 `ok`, 60 `catalyst`) against 922 `bis`. Of the 256 items awarded since wishlists opened on 2026-08-07, 97 went to a raider who had marked it 2nd Choice, Sidegrade or Catalyst Only, and 98 to a BiS pick. No raid neck has a single BiS pick on either team, because raiders' BiS necks are crafted or from M+; Hellfire's Sentinel's Vitriolic Chain has 16 2nd Choice marks and went to Vellisara and Saucynuggz on them. After the change those drops have nobody on the list and officers award them by hand. Kat chose that knowingly over keeping a single "Upgrade" choice ranked behind every BiS pick.

- **It takes effect at cutover, not before.** The current site keeps ranking 2nd Choice and Sidegrade until the new app launches, so no raider's Priority List changes mid-season. The new app's wishlist offers only BiS and Pass from its first day. The `generate_priority_order()` change (the candidate union loses every status but `bis`, and the `wishlist_rank` and score-multiplier tiers go) ships with #1105.
- **Existing `good`, `ok` and `catalyst` rows are deleted at the switch**, and the status check narrows to `bis` and `pass`. Raiders re-mark as BiS anything they actually want. A Catalyst Only want becomes a BiS pick on the tier piece itself.
- **One BiS pick per slot, two for paired slots**: Trinket, Ring, and one-hand weapons (dual wield, see the dual-slot item BiS semantics). A crafted or M+ placeholder counts as the pick for its slot, so a raider whose BiS neck is crafted has no raid neck pick.
- Readers to audit before the switch: `build_rclc_export`, `bis_demand_vs_awards`, `wishlist_setup_status`, Contested Items, and the placeholder path in `generate_priority_order()`, which must keep ranking as it does.

[Wishlist -> #1032](https://github.com/katogaming88/WGA-Raid-Hub/issues/1032), [priority -> #1033](https://github.com/katogaming88/WGA-Raid-Hub/issues/1033), [bis_items retirement -> #935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935).

---

## 2026-09-14 -- Heroic sale runs: guests are signups on a run, and prices are a guild list copied onto each sale (#1070, #1076)

Shipped: not yet. Decisions only; the tables arrive with #1073 (guest signup) in Revamp 2 and #1077 (buyers) in Revamp 3.

Kat's calls before Revamp 2, for the Heroic Sale Runs feature that launches with the rebuilt site. The sales team is a small core roster plus guests from other teams who help on specific runs.

**A guest is a signup on a run, not a roster row (#1070).** Aeglos stays on Phoenix's roster only; helping on one run creates a signup that references his own character (his Phoenix `players` row) and that run's event id (#1071), with a status of pending, approved or declined. The rejected alternative, a hidden guest row on the sales team's `players`, would reuse RSVPs as they are, but give one character two roster rows and make every roster, loot and priority read remember to skip guests. The signup shape is also what #942's people table extends: one person, active on more than one team's data, the same case as #486.

- A run's roster is the core roster plus its approved signups. Attendance for a run reads from that, not from `raid_rsvps`.
- Guests sign up per run. The core roster never signs up.
- Each signup stores the guest's per-boss Heroic parse results at signup time (#1074). How strict the bar is (hard gate, officer judgment, or gate with override) is still open and moved to #1074; it is a rule over that stored data, not a different shape.
- Which team is the sales team is not decided. Nothing names it: it is a team setting (see the no-guild-specific-names rule), so choosing it is setup.

**Prices are a guild price list, copied onto each sale (#1076).** The same snapshot pattern as `boe_items`' payout floor and pivot: a sale copies the list price when it is recorded and can be adjusted, and a later list change never rewrites a past sale.

- **Type and price live on the buyer's record (#1077), not on the run.** Whether one run sells more than one type is "probably yes" and unconfirmed; per-buyer covers both answers.
- **A run carries a display-only list of the types it is selling**, shown on the calendar. Prices never appear there.
- **The sales team's officers and leader manage the price list, buyers and sales**, plus site admins. No new grant, and not `boe_managers`.

[Roster model -> #1070](https://github.com/katogaming88/WGA-Raid-Hub/issues/1070), [pricing -> #1076](https://github.com/katogaming88/WGA-Raid-Hub/issues/1076), milestone Heroic Sale Runs.

---

## 2026-09-14 -- tier_token_map carries a season code, and a season with no tier tokens is said out loud (#1108)

Shipped: `20260914113413_tier_token_map_season.sql`

`tier_token_map` had no season, so every row was implicitly Midnight Season 2's. The issue named the obvious cost (a re-seed replaces last season's mapping and nothing warns while it is missing). Re-auditing the readers found a worse one: the site's tier-piece counter, `classTierResolvedItemsBySlot()`, inverts the whole table into one resolved piece per class per slot. With a second tier seeded next to the first, it keeps whichever row it meets last, so a raider's equipped gear gets checked against the wrong tier, and that count is what `generate_priority_order()` weights tier-token drops by.

**The column holds the season code (`MID2`), not the display name.** It is the form `priority_order`, `rclc_loot` and `scoring` use, the form `generate_priority_order()` is called with, and the key #932's `seasons` table is planned around, so #932 adds the foreign key without converting a value. This went ahead of #931's inventory, which #1155 lists first, because this is the one question #1108 needed from it and #932 had already answered it.

- **Required, no default.** A seeding run that leaves the season out fails on insert rather than filing a new tier under no season. `scripts/generate-tier-token-map-sql.js` now stamps it from a `SEASON` constant changed with the token names.
- **Key is `(season, token_item_id, class)`.** The global uniqueness on `resolved_item_id` stays: each tier's class pieces are new items.
- **`generate_priority_order()` matches the season it is generating** in both of its lookups. Token ids are new each tier, so this changes no result on today's data; it keeps a regenerated archived season on its own tokens.

**The site keeps every season's rows for display and counts one.** The Wishlist and BiS grid still substitute resolved pieces from all seasons (token names differ per tier, and a past season's rows still need their names). The tier-piece counter reads only the season being generated: Season View, else the team's season, the same one the Priority tab passes to the function.

**"Fails loudly" became a warning and a refusal, not an error.** Raising inside `generate_priority_order()` would stop priority for every item, not just tier tokens, the moment a tier launched ahead of its seed. Instead:

- The Priority tab shows "No tier tokens are set up for Midnight Season N" when the season being generated has no rows, and a distinct "could not check" when the read failed, so a network error is not reported as a missing seed.
- **Sync Roster Tier Counts refuses to run** in either case. Before this it would have counted 0 pieces for everyone and written that over each raider's last real count.

[Full discussion -> #1108](https://github.com/katogaming88/WGA-Raid-Hub/issues/1108), Season milestone.

---

## 2026-09-14 -- the new app signs in with Battle.net, and Discord is linked to the same account (#1101)

Shipped: not yet. Lands with #1101 part 3 (sign-in) and #942 (people table); the hosted setup and the current site's Connect Battle.net button are #1157.

Kat's call while #1101 part 3 was being built: the new app's sign-in button is Battle.net, not Discord. It is the direction discussion #689 set out, taken one step at a time: Battle.net becomes how a person signs in and proves which characters are theirs, while Discord stays attached to the same account, because every grant (`team_members`, `site_admins`, `guild_officers`, `boe_managers`), the bot and the Discord notifications are keyed on a Discord id today.

**One auth account, two identities on it.** A person is one `auth.users` row carrying a `custom:battlenet` identity and a `discord` identity, joined with Supabase's manual identity linking. Nothing new in `public` is needed to hold the pair. #942's people table sits on top of that account rather than on either id.

**Characters come from Blizzard, not from a dropdown.** The Battle.net login token reads the account's character list (`/profile/user/wow`), which replaces the claim-your-character prompt and finds alts (#631, #486) without anyone picking them. The list is read by an Edge Function, never trusted from the browser, and the function checks that the token's Battle.net account id is the identity actually linked to the caller: a refused link still hands the browser a working Battle.net token, so holding one proves nothing about the account.

**Verified on the local stack before deciding (2026-09-14).** Battle.net sign-in creates an account with no email and the BattleTag on the identity; the token returned 47 characters across three WoW accounts; Discord-first then Connect Battle.net, and Battle.net-first then Connect Discord, both give one account with both identities, and either button opens it afterwards. A login already attached to a different account is refused ("Identity is already linked to another user"), so there is no takeover by linking.

**The link trigger already covers the new order.** Since #1135 `link_auth_user_to_member()` fires on `auth.identities`, so connecting Discord to a Battle.net account links that person's pre-listed grants the same way a Discord sign-up does. No schema change for that.

**Existing raiders are the one hard case, handled twice.** Everyone on the live site already has a Discord account. If they press Battle.net first they get a second, empty account, and connecting Discord to it is refused, because Supabase cannot merge accounts. So:

- The current site gets a Connect Battle.net button (#1157), where everyone is already signed in with Discord, so most accounts carry both identities before the January cutover (#1105).
- The new app notices a Battle.net sign-in that landed on a brand-new account with nothing attached, offers "Sign in with Discord instead", removes the empty account, and connects Battle.net to the real one.

**Provider setup, recorded because both were found the hard way.** The provider is `custom:battlenet` of type `oauth2` (authorize, token and userinfo at `oauth.battle.net`), not `oidc`: Blizzard publishes its signing key in standard base64 and GoTrue's key parser refuses it. Custom providers live in the auth database, created through the admin API with the `custom:` prefix included, so they are not in `config.toml` and a local `supabase db reset` can lose one. The hosted project also needs manual linking switched on.

[Discussion -> #689](https://github.com/katogaming88/WGA-Raid-Hub/discussions/689), [people table -> #942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942), part of #1101.

---

## 2026-09-13 -- identity is the auth.identities row, not the metadata copy (#1135)

Shipped: `20260913215858_identity_from_auth_identities.sql`, `20260913220137_link_trigger_on_auth_identities.sql`

The third and last piece of the #947 escalation arc, and the one that removes the cause rather than a route to it. #1117 stopped `claim_character()` taking over a linked row and #1118 stopped the link trigger firing for a non-Discord signup. Both are guards on a read that should not have been happening.

GoTrue writes a Discord account's snowflake into two places at sign-in: `auth.identities.provider_id`, which only the provider writes, and `auth.users.raw_user_meta_data ->> 'provider_id'`, which the account itself can rewrite through `PUT /auth/v1/user`. Two records of one fact, one of them forgeable, and the schema read the forgeable one in seven places.

**The decision is that there is one answer to who an account is, and it is the identity row.** `current_discord_id()` reads it, a new `auth_user_for_discord_id()` does the reverse for the four grant RPCs, and nothing else in the schema names the provider string. The metadata copy cannot be deleted, because GoTrue keeps writing it, so it is demoted instead: it is display residue, and T5 in `tests/rls/function-invariants.test.js` plus `tests/ci/functions-identity-source.test.js` refuse a new reader on either side.

**The link trigger moved rather than being guarded again.** It fired `after insert on auth.users`, where the identity row does not exist yet: GoTrue inserts the account first and the identity after it, in the same transaction. That ordering is why #1118's guard had to go through `raw_app_meta_data` instead of the thing it actually wanted. On `auth.identities` the trigger reads the row it fired on, `new.provider` and `new.provider_id` and `new.user_id`, and the question disappears. It is also the shape #942's people table wants, where a verified external identity appearing is what attaches a person to their grants.

Three consequences worth recording:

- **The grant RPCs dropped their `limit 1`.** `identities_provider_id_provider_unique` on `(provider_id, provider)` makes the reverse lookup exact, where `auth.users` gave no such guarantee and an arbitrary row was being taken. `current_discord_id()` has no `limit 1` either, but for the opposite reason: one identity per provider per user is GoTrue's rule enforced at its API rather than a constraint here, so a limit would paper over a state worth seeing.
- **The local seed moved to Discord identities.** It wrote `provider = 'email'`, so every persona would have resolved to nobody. Production has one discord identity per account and no email identity anywhere, and the seed now matches. It costs the local login nothing: `dev:login` signs in by admin magic link, GoTrue looks that up by `auth.users.email`, and verifying one against a discord-only account adds no email identity (checked on the pinned local stack).
- **Nothing changed for any existing account.** Measured on production before shipping: 73 accounts, 73 identity rows, all discord, none missing, no duplicate `provider_id`, and zero accounts whose metadata disagreed with their identity row. No backfill, and no answer changes.

Deliberately left alone: `resolve_actor_name()` and `resolve_discord_display_name()` read `full_name` and `name` out of the same metadata for display. A forged display name is cosmetic, not an escalation. Renaming the Discord-shaped vocabulary, and re-keying `boe_items.finder_discord_id` onto the account, belong to #942 and #659.

---

## 2026-09-13 -- access rules read roles once per query, not from the login token (#1106)

Shipped: `20260913215012_rls_helpers_once_per_query.sql`

#1106 proposed a custom access token hook that writes each person's roles into their login token, so rules compare a token value instead of querying `team_members`. Its first step was a benchmark, run on the previous night's production backup as a signed-in officer ([results on #1106](https://github.com/katogaming88/WGA-Raid-Hub/issues/1106#issuecomment-5657881723)).

- **The cost was per-row helper calls, not role lookups as such.** `my_team_role(team_id)` and `is_own_player(player_id)` take a per-row argument, so Postgres runs their query once for every row: 127 ms to read Phoenix's wishlists against 4 ms with the rules skipped, 45 against 2 for the audit log. Reads whose rules used no such call were already within a couple of milliseconds of skipped.
- **Chosen: array helpers evaluated once per statement.** `my_officer_team_ids()`, `my_leader_team_ids()` and `my_active_player_ids()` return the caller's ids, and rules compare `team_id = ANY ((SELECT my_officer_team_ids())::integer[])`. The scalar subquery has no row reference, so it becomes an InitPlan. The argument-free helpers are wrapped `(SELECT ...)` for the same reason. After: every benchmarked officer read is within about half a millisecond of the rules-skipped time.
- **Rejected: the login-token hook.** It cannot beat "rules skipped", which the rewrite already reaches, and it brings a stale-role window: a removed officer keeps access until their token refreshes (an hour by default), which #1106 would have needed a live check on sensitive writes to contain. It also needed enabling on the hosted project.
- **Rewritten mechanically.** The 54 rule expressions were generated from `pg_policies` by substituting exactly those patterns. Verified by row-set equality: every seeded account and anon, against every public table, sees the identical rows before and after (782 combinations), and the full RLS write suite passes unchanged.
- **Kept honest by a test.** `rule-helpers-once-per-query.test.js` fails when any rule calls a function other than a wrapped, argument-free helper, so a new rule in the old shape is caught in CI rather than by the next timeout.
- **Semantics note:** `my_team_role()` picked an arbitrary row if an account had two memberships on one team; the array form counts any officer row. Nothing enforces one membership per account per team, but production has none.

## 2026-09-13 -- only a Discord signup links a grant row (#1118)

Shipped: `20260913192229_link_trigger_requires_discord_provider.sql`

The other half of #1117, and the same root cause. `link_auth_user_to_member()` fires `after insert on auth.users` and fills `auth_user_id` on any unlinked row in `team_members`, `site_admins`, `guild_officers` or `boe_managers` whose `discord_id` matches `new.raw_user_meta_data ->> 'provider_id'`. Whoever creates the account supplies that value, so the trigger handed out grants on an unverified claim: an email signup carrying somebody's Discord snowflake inherited their row and its role, with no character needed. Each update already carried `and auth_user_id is null`, so the exposure was bounded by the unlinked-grant census, one row on production.

- **One early return, not a fourth condition on each update.** Same semantics, and a fifth grant table added later is covered without anyone remembering to add the clause. `is distinct from` is what makes an account with no `raw_app_meta_data` return early instead of comparing against null.
- **Insert-only, deliberately.** Firing on update as well would have let the local dev tool stamp the provider after creation, but a repeat OAuth sign-in performs three updates (`UpdateOnly(identity)`, `UpdateUserMetaData`, `UpdateAppMetaDataProviders`), so the trigger would run on every sign-in and keep re-reading metadata that stays writable until #1119's successor retires it.
- **An `auth.identities` check is not available here.** The trigger fires before any identity row exists for the new user, which is also why this is a narrowing of the metadata read rather than the move to `auth.identities` that finishes the job.
- **`provider`, the scalar, not the `providers` array.** At insert an account has exactly one provider and the two agree. GoTrue rewrites `provider = providers[0]` when a second identity is linked later, which an insert trigger never sees.
- **Nothing on production changes.** All 73 accounts read `raw_app_meta_data ->> 'provider' = 'discord'` and none lacks an `auth.identities` row, measured the day this shipped.

The dev tool moved with it. `npm run dev:login -- --discord-id` used to be one `generate_link` call and leaned on this trigger to bind the grants. There is no way to reach the guard through the auth API: `adminUserCreate` stamps `provider: "email"` on the model, runs `tx.Create(user)`, and applies caller-supplied `app_metadata` only afterwards as an UPDATE, so the trigger sees `email` every time. Only a real OAuth signup stamps `discord` before the insert. The route now mints its `auth.users` and `auth.identities` rows by SQL, the way `seed.sql` and `snapshot-personas.js` already mint personas, and the guarded trigger links them.

## 2026-09-13 -- user metadata stops deciding who owns a team_members row (#1117)

Shipped: `20260913184623_claim_character_refuse_linked_row.sql`

`claim_character()` resolves a caller with no `auth_user_id` match by their Discord id, read from `auth.users.raw_user_meta_data ->> 'provider_id'`. That column is writable by the account it belongs to, so the caller chose which `team_members` row the fallback found, and the fallback relinked it without checking whether anyone already held it. A row with a role took its role along.

- **The guard is an unlinked check, not a removal of the fallback.** Adopting an unlinked row is the Discord Claims import path (#338) and the reason the fallback exists: a blind insert there violates `team_members_team_id_discord_id_key`. Only a row already linked to a different account is refused.
- **It refuses rather than falling through to the insert.** Falling through would hit that same unique constraint and surface a constraint name instead of the reason.
- **The check rides on the select that already runs**, taking `tm.auth_user_id` alongside the id and role, so there is no second read to go stale between the check and the write.
- **`raw_app_meta_data`, not `raw_user_meta_data`, is the trustworthy half** of an auth row: it is service-role-only and stamped by GoTrue. The repo's own Supabase skill says so at `.agents/skills/supabase/SKILL.md:37`, and the guard on `link_auth_user_to_member()` (#1118) uses it.
- **This does not retire metadata as an identity source.** The two BoE read policies, `submit_boe_found` and the four `admin_grant_*` RPCs still read the same column. Resolving identity from `auth.identities`, which only the provider writes, is the full fix and is tracked separately. Production helps here: all 73 accounts carry `raw_app_meta_data.provider = 'discord'`, none lacks an identities row, and no `provider_id` is duplicated.

This narrows an equivalence `docs/RLS.md` and this log had both recorded as intended, that the metadata claim and a Discord identity are the same fact. They hold the same value; only one of them is attested.

## 2026-09-13 -- a person keeps the link to their archived characters, and name_realm matches ignoring spaces and case (#941)

Shipped: `20260913182610_resolve_person_and_kept_character_links.sql`

Measured on production 2026-09-05 and again 2026-09-13 (unchanged). The identity question gets a function and an index, not a table; the people table is still #942.

- **The link stays on archive.** `add_signup_to_roster()` nulled `players.team_member_id` on the character a main swap retired, which is why none of the eight BoE finds pointing at an archived character could resolve a finder. It no longer does. Consequence accepted: one person can own several `players` rows on a team, only one of them active.
- **Every person-to-character reader filters archived rows.** `is_own_player()` was the one database reader without the filter; it gained it, so a raider's own-row rules never reach a retired character. On the client, the three embedded `players!players_team_member_id_fkey` reads (claim-elsewhere prompt, guild page team pick, roster cold landing) filter too, the same way `js/boe.js` already did. `admin_revoke_team_role()` now counts archived linked characters as claims, which is right: deleting that member would null the kept links.
- **Reviving a reused name hands the link to the signer.** If a signup's name matches an archived row still linked to a different member of that team, the link moves to the signing account's member. A signup with no account (19 of 76 on production) leaves the link alone, because a returning raider re-signing is far more common than a reused character name.
- **`name_realm_key`**: a stored generated column, `lower(replace(name_realm, ' ', ''))`, with a unique index per team. Case and spaces only, the same rule `import_rclc_loot()` already matched on; apostrophes and hyphens are left alone because nothing on production differs by them. The stored `name_realm` keeps its original spelling. The old exact `(team_id, name_realm)` constraint stays for the legacy import script's conflict target.
- **Duplicates merged, not left to fail the index.** Both groups on production were an archived officer-entered row plus an archived import stub carrying three `rclc_loot` rows. The merge keeps the active, then linked, then lowest-id row, moves the tables that cannot clash (`rclc_loot`, `boe_items`, `bis_requests`, `self_received_requests`, `season_signups`, and `audit_log` targets), and refuses to run if a merged-away row has anything in any other table.
- **The backfill links were named by Kat** (2026-09-13), not inferred: nothing recorded which member an archived character had. Fluphie -> Fluffyfistz, Razuvious -> Torbjorn, Xyorill -> Neldreth, Inquizical -> Soulcialist, Flamess -> Flamè, each linked to whoever holds the current character.
- **`resolve_person(discord_id)`** returns one jsonb value rather than rows, because the answer is nested (grants, teams, characters). Visibility follows the existing read rules: self, site admins and guild officers see every team; team officers see only teams they run; the `site_admin`/`guild_officer` flags are shown only to the person and site admins.
- **A generated column is invisible to BEFORE triggers.** `restrict_players_self_update_to_bonus_roll()` compares the whole row via `to_jsonb()`, and `name_realm_key` reads null in `NEW` there, so it now subtracts that column too. Any future generated column on a table with a whole-row guard needs the same.

## 2026-09-13 -- how guilds, URL keys and player codes are stored (#1114)

Shipped: `20260913180002_guild_url_keys.sql`

The schema half of the address decision below (#1100). Settled while building it:

- **Player codes are unique site-wide, not per team.** Simpler to look up, and it survives the code moving to `people` when #942 lands. A code is still looked up _under_ the team the address names, so a real code pasted under the wrong team is not found rather than silently redirected.
- **A player code never changes.** A trigger refuses any update to `players.url_code`, because officers can otherwise edit the whole row, and there is no retired-code table to catch a changed one. Nothing about a player (rename, realm move, main swap) needs a new code.
- **One lookup function, `resolve_address()`, rather than plain reads on three tables.** The app makes one call per navigation and gets back ids, each part's current key, and `is_canonical`. No row means not found; `is_canonical = false` means the address used a retired key or different letter case, so the app redirects. Security invoker, since every table it reads is already public, which is what lets a signed-out visitor open a shared link.
- **Retired keys are written by trigger on `guilds` and `teams`**, not by the admin functions, so a key changed from a migration or the service role is kept too. Changing a key back to one it used to have removes it from the retired list. A current key always wins over a retired one; among retired keys, the most recent wins.
- **No new write path for keys.** Guilds have no client write access at all, and team keys are already set only through the site-admin functions `admin_create_team()` and `admin_update_team()`, so "only a site admin can set a readable key" held without adding anything.
- **Key format**: lowercase letters, digits and single hyphens, 2 to 32 characters, as a CHECK on both tables. Random keys and codes are 8 characters from `[a-z0-9]`, from `pgcrypto`'s `gen_random_bytes`. A collision (odds about 1 in 2.8 trillion per pair) is not retried; the unique constraint turns it into an error.
- **Guild-wide grants stay unscoped for now** (scoped in #1324, 2026-10-27). `guild_officers`, `boe_managers` and `site_admins` get a guild when #942's `guild_grants` replaces them; nothing needs a second guild before then. `admin_create_team()` refuses to guess once a second guild exists, and #1045 adds the argument.
- **Still site-wide for now**, noted for #1045: `teams.name` is unique across all guilds, and a few current-site paths look a team up by slug alone (`?team=`, Edge Functions). Both are correct while there is one guild.

## 2026-09-13 -- one per-account preferences store instead of a table per flag (#940)

Shipped: `20260913162438_account_preferences.sql`

Russell's rule, decided 2026-09-05 on #940 and built now: a "don't show me this again" is a key in a per-account store, not a table of its own. `account_preferences` holds one row per (account, team, key), `team_id` null for guild-wide keys, and replaced `no_character_dismissals` (#512). It also took the notification bell's "cleared through" marker out of `localStorage`, where one inbox had two read-states and the browser's half was lost on a new device.

- **Rows per key, not one jsonb blob per account.** A shapeless blob is what `team_settings.config` drifted into; rows keep a `set_at` per key and keep the keys enumerable.
- **A CHECK names every allowed key** and pins which are guild-wide and which are per team, so adding a key is a migration rather than a typo.
- **The unique key is a real `unique nulls not distinct` constraint**, not an expression index on `coalesce(team_id, 0)`, because PostgREST's `on_conflict` takes column names and needs a matching constraint for the client's upserts.
- **Direct writes under an own-rows RLS rule, no RPC**, the same reasoning #512 gave: no cross-table validation, only "write one row for myself".
- **Claiming a character clears the dismissal, by trigger on `players`**, not by a line in each function, because several paths set the link (`claim_character()`, `add_signup_to_roster()`'s main swap, any future one). The old table was never cleared: 11 of its 12 rows on production belonged to accounts that had since claimed a character, and those rows were not carried over.
- **Deliberately not moved:** `streamers.guild_wide_opt_out` belongs to the person but has no data to migrate, so it moves when `streamers` is next touched; `wga_team`, `wga_open_profile` and the stream widget's collapse state are device state and stay in the browser.

When the people table lands (#942), `auth_user_id` becomes `person_id` and nothing else about the store changes.

## 2026-09-13 -- page addresses carry a guild key and a team key, readable for WGA and coded for everyone else (#1100)

The schema half shipped with #1114 (entry above); the app shell (#1101) routes on it. the full address map is on [#1100](https://github.com/katogaming88/WGA-Raid-Hub/issues/1100#issuecomment-5655852445).

The rebuilt site (#1109) routes every guild-scoped page as `/g/<guild key>/t/<team key>/...`, so WGA's Phoenix roster is `/g/wga/t/phoenix/roster`. Kat's call: WGA keeps readable names, and any other guild that uses the site later gets random codes (`/g/k3n9x2qa/t/p7q4m81z/roster`), the way WoWUtils addresses its groups. There is one route shape; the difference is only in what the key holds.

What that asks of the database:

- **A guild level exists.** A `guilds` row for WGA with key `wga`, and every team linked to it. Nothing models the guild today (guild-wide things like BoE sales and guild officers are simply not team-scoped), and #1045 and the people table in #942 both need it anyway, so the address decision is what brings it forward rather than a new cost.
- **Guilds and teams each carry one URL key.** Teams reuse `teams.slug` (`phoenix`, `hellfire`, `immolation`, `wrathless`). A new guild or team gets a random 8-character lowercase alphanumeric key by default, and only a site admin can replace it with a readable one, so no guild can claim a name like `wga`. Guild keys are unique site-wide, team keys unique within their guild.
- **Players are addressed by a code, never by `name_realm`.** A readable player address would break on a rename, a realm transfer, or a main swap, and `name_realm` is not even normalised today (#941 found `Area 52` and `Area52` forking one person into two rows). A code column on `players` avoids all of that and carries over to `people` when #942 lands.
- **A changed readable key keeps redirecting.** When a guild or team key is renamed, the old key is kept and resolves to the new one, so links already posted in Discord keep working.

Rejected: name-based addresses without a guild segment (`/phoenix/roster`), which read best for WGA today but would need every shared link redirected the day a second guild arrives, and team names can collide across guilds. Codes for WGA too, which would give up readability for WGA's own raiders to buy nothing the key-per-guild scheme does not already give.

## 2026-09-08 -- SQL injection posture: static SQL, pinned search paths, and grants that match production (#1009, #1010, #1011, #1020)

Shipped: `20260908155617_pin_search_path_on_invoker_functions.sql`, `20260908155859_revoke_anon_on_submit_season_signup.sql`, `20260908200838_submit_season_signup_restore_require_auth.sql`

A read-only spike (#1009) asked what stops SQL injection here and what enforces it. The answer to the first was structural and already sound: everything above the database reaches it through PostgREST, which binds filter values and RPC arguments, and below that every function body is static SQL with row-level security bounding anything that got past a filter. No path was found by which text from a raider, an officer, a Discord payload or an external API reaches SQL as SQL.

The answer to the second was nothing. The stance was held by review, so this entry records the four things that now hold it, all in `tests/rls/function-invariants.test.js`: no dynamic SQL in any body (with `rls_auto_enable` allowlisted, whose `format()` argument is DDL object identity), every function pinning its search path, set equality on which SECURITY DEFINER functions `anon` may execute, and `rls_auto_enable` being the only event-trigger function.

Two of those started red. Twelve SECURITY INVOKER functions had no pinned search path while all 59 definers had pinned theirs since July; three of the twelve resolve relations unqualified, which is why the pin was worth taking rather than tidy. It was never reachable: neither API role holds CREATE on the database or the schema, so neither can put a relation ahead of `public` on the path.

The grants half is the more interesting one, and it is why the revoke went into `supabase/roles.sql` rather than a migration. The local Postgres image grants EXECUTE on every new public function to `anon`, `authenticated` and `service_role`; production grants none of them. `roles.sql` is applied before any migration runs, so a default set there lands before the first function exists, where a migration would run last and align nothing. Postgres's built-in PUBLIC default is deliberately left alone, because a per-schema default is added on top of it and cannot remove it, so migrations keep their explicit `revoke ... from public`. That built-in default is the live one on production: the only thing keeping a new function off `anon` there is the author writing that revoke by hand, which 61 migrations do, and the set-equality test is what catches the first one that does not.

Supabase's own security linter is the fifth thing holding the line, and the only one written by somebody else (#1011). It runs on every migration PR against the schema the files build, with an allowlist naming the findings this project has accepted: the `incoming_roster` view #503 tracks, and three that describe the architecture rather than a defect (every submit path is a definer RPC `anon` may call, every write path one `authenticated` may call, and leaked-password protection is a toggle on a password sign-in this project does not have). The allowlist is deliberately fragile in one direction: an entry naming a specific object fails the run once that object is gone, so a fixed finding takes its entry with it and an empty report cannot pass as a clean schema. Worth knowing when reading a green run: `--local` and `--db-url` execute the CLI's embedded lint query, while `--linked` reads the Management API, and those three architectural findings exist only on the API side, so CI never sees them.

It caught one immediately, and the cause was not the one it looked like. `20260726104516_submit_season_signup_auth_user_id.sql` grants `anon` execute and was added 2026-07-15 in #505, one of five migrations in that PR stamped eleven days ahead of the commit that added them. `20260716210158_submit_season_signup_require_auth.sql` revokes `anon` and was added 2026-07-16 in #514, closing #513. So the file written first sorts second, and a replay ends on it. Neither header is wrong: the July 15 one says the function must stay callable by `anon` for recruits with no Discord session, which was true when it was written and was reversed the next day.

Production applied each migration when its PR merged, so it took them in the order they were written and still carries the July 16 definition. The divergence exists only where the schema is rebuilt from files, which is a `db reset`, a shadow database, a new contributor's machine and CI.

Every migration was checked for the same shape: 168 files, 39 database objects defined more than once, and this is the only one whose file order disagrees with the order its definitions were authored in. The class is closed going forward by the rule #927 added to the ledger check, which fails a file stamped ahead of the Eastern wall clock at the commit that added it. The second migration above closes the grant half, and the third closes the body half (#1020), reissuing the July 16 definition so a replay ends on the raise rather than on the opportunistic branch. Restoring the body was taken over renaming the July 15 file, which would sort correctly and is the worse fix: that timestamp is in production's applied ledger, so renaming it makes `supabase migration list` report a version production does not have, which is the state the 2026-08-31 repair existed to get out of. `tests/rls/submit-season-signup.test.js` is the function's first coverage and pins the refusal.

## 2026-09-06 -- the bot moves into this repo, and every poster follows one rule (#953)

Two decisions from the same spike, recorded together because the second is why the first was needed.

### One repo

`katogaming88/wga-raid-bot` becomes `bot/` here and is archived, the way `boe-found-bot` was. Both maintainers agreed.

The bot had already become a first-class part of the app: three site PRs in the week of 2026-09-01 (#914, #915, #920) each shipped with a bot PR on the other side. But milestones are per repo, so a change spanning the relay and a bot route was two PRs with a handshake nobody wrote down, and it happened three times that week. The two repos also sat at very different quality bars. This one carries sixteen workflows, thirty-seven labels, a changelog gate, a version stamp, a migration ledger check and 146 test files. The bot repo had no CI, no labels beyond GitHub's defaults, no README and no changelog, and Russell could not push to it at all.

The reason that outweighs the rest: one repo is the only shape under which "one project" is true by construction rather than by discipline. A milestone can hold bot work, a relay-and-route change is one PR, the site's gates cover the bot from day one, and both maintainers can build anywhere.

Nothing about the bot's runtime changes. It stays a discord.js gateway process on kat's Oracle VM under two pm2 processes behind Caddy, because that design needs a host that never exits: it holds a websocket to Discord's gateway, an inbound express port, a 15-minute timer and a local file for the nudge cooldown. None of those survive a request-scoped runtime. Deploying gains one `cd`.

The cost, accepted: GitHub Pages serves this repo from `main` at `/`, so `bot/src/*.ts` becomes fetchable. Untidy rather than unsafe, since the repo is public, `dist/` and `node_modules/` are ignored and no secret is committed. `.nojekyll` is not the answer and is ruled out separately, because #967 takes its build SHA from Jekyll.

The alternative was two repos under one umbrella: kat grants write access, the bot repo imports the labels, a template, a small CI and a changelog, and a project board spans both. It settles access and vocabulary and nothing else. Milestones stay per repo, every cross-repo change stays two PRs forever, two CI configs drift apart, and every item is re-audited twice. That cost is permanent and paid on exactly the work that is now most active.

### One posting rule

Every poster this project has, webhook or bot, whoever wrote it:

- A post says what the database holds, not what its caller sent it.
- Every send names its `allowed_mentions` explicitly.
- No post from this project notifies `@everyone` or `@here`.
- No route is reachable without a credential appropriate to its caller class.
- Where a post lands is declared in one place.

The Discord facts underneath, which are why this needs both a code half and a server half: with no `allowed_mentions` a webhook parses user mentions only, while a bot's regular message parses users, roles and `@everyone`; `parse` is exclusive with the `users` and `roles` lists; and a role mention notifies only if the role is `mentionable` or the sender holds `MENTION_EVERYONE`. So the code half is #959 and the server half is #963, and neither alone is the rule.

What prompted it: #926 moved the BoE found post off an embed onto plain content, and a mention inside an embed never notifies, so the guard that had been holding was an accident of the format rather than a decision. The audit that followed found the relay deployed with no JWT check and no auth gate of its own, which leaves all nine bot routes open to anyone with the URL, including DMs to arbitrary Discord ids.

Shipped: no migration. Convention and repo shape only; the move is #954 and the gate is #959.

---

## 2026-09-06 -- one product version line, and each piece carries the release that last touched it (#965)

The version was a frontend number wearing a product's name. `js/common.js` held `var VERSION` at 3.91.3 after 396 headings in 83 days, while `package.json` said `1.0.0` and was not a source, and there were no git tags and no GitHub Releases. Everything else the project ships moved without the number ever saying so: 162 migrations in two months, ten Edge Functions with no version constant anywhere in them, and a bot whose `package.json` had never been bumped. A `### Backend` entry had no number of its own and rode whichever version block it happened to land beside, which is also how three numbers (3.77.23, 3.60.32 and 3.60.6) each ended up used twice by a backend-only PR opening a second heading a day later.

Semantic Versioning's first rule requires a declared public API, so the question was never whether to keep semver but what the number is a promise about. `CONTRIBUTING.md` already declared one contract, for URLs, bookmarks, sessions and additive-only schema. Three more were being kept in people's heads: the schema and RPC surface the frontend and the bot both read, the HTTP shape of each Edge Function, and the relay's action map. Those three are why the schema, the functions and the bot had no number that could have meant anything.

Three shapes were available and the choice is between the second and the third:

- **Independent semver per piece** was rejected. Every one of these pieces has exactly one consumer and that consumer is inside this project, so rule 1 has no referent: a separate `1.4.2` for `boe-webhook` would inform nobody, while costing a version line, a changelog and a compatibility matrix per piece.
- **Calendar versioning** was rejected. Its criteria half fit, but 393 distinct versions, CI keyed on `x.y.z`, a news feed keyed on the version and a declared contract table all read the current format, and switching would be churn with no reader who benefits.
- **One product line, changed pieces taking the new number**, was chosen. This is the lockstep mechanism (one series, unchanged pieces keep the number of the last release that touched them), and it answers both "what version is the product" and "what version is this piece" without minting a second ledger. The documented cost is real and accepted: a breaking change in any one contract majors the whole product, which is correct here, because a broken contract breaks the product regardless of which piece holds it.

The pieces already had honest identities from their own platforms, and those stay: the migration ledger head for the schema, each function's deploy counter and bundle hash, the commit for anything built. The product version says which release something belongs to; the platform identity says which artifact is live. Recording both is what makes it possible to detect a function that was merged and never deployed, which nothing in this repo could do before.

Nothing is renumbered. A released number is never reissued and a released block is never rewritten, so the three collisions stay and carry a note; #966 adds the forward check that refuses the next one.

Rejected for now, with the condition that would revive each: PostgREST's schema-per-version with `Accept-Profile` (the docs frame it as multi-tenancy, and it becomes the right tool the day a breaking RPC change has to coexist with the old one for a caller nobody controls; until then the additive rule plus a temporary `fn_v2` beside `fn` is less machinery), and release automation driven by Conventional Commits (the hand stamp works and is not the bottleneck, and it would impose a commit convention on both maintainers).

The repo-neutral reasoning, with its sources graded, is the `versioning-whole-and-parts` knowledge-base entry in claude-config. This entry is the application to this database and this repo.

Shipped: no migration. Convention only; `app_version()` is #969.

---

## 2026-09-05 -- players' officer-only columns move to a side table rather than a revoke or a view (#925)

`players` carries a `Public read players` policy with `qual = true`, `anon` and `authenticated` both hold table-level SELECT, and no column ACL narrows either. Three officer-written columns rode along with the public roster read: `officer_notes`, `archived_reason` and `archived_reason_detail`. Measured against prod on 2026-09-05, an anon read with the publishable key alone returned officer notes on three players and removal reasons on two. That policy's `polroles` is PUBLIC rather than a role list, so every signed-in raider read them too, which is the wider half of the exposure and was not in the issue as filed.

Three mechanisms were considered and two were rejected on structure, not preference:

- **A column revoke alone** cannot work while the shared roster select names the columns. One query at `js/common.js` serves `index.html` signed out and `officer.html` signed in, so revoking breaks the public roster. A column grant cannot separate the two audiences either: officers and raiders both hold `authenticated`, and the split this data needs is per row (am I an officer of this team) while column privileges are per role. No migration in this repo has ever used one.
- **A view** is no help for the same reason the six existing views over `players` are harmless: all six are `security_invoker`, so the base table's RLS applies as the caller and nothing is narrowed. The only view shape that would be a boundary is a definer-rights view, which is exactly what #503 is open to remove from `incoming_roster`. Adding one would move against that.
- **A side table** was chosen. `player_officer_notes` holds the three columns behind an officer-scoped policy admitting the same people the columns were reachable by before: team officers and team leaders on that team, guild officers, site admins. Once the columns are off `players` the public read policy stops applying to them at all, and no later edit to the public select can reintroduce the exposure by naming a column that is not there.

A SECURITY DEFINER read function (#503's idiom) was the near miss. It solves the read for officers but leaves the columns on `players`, so it still needs a column revoke from both `anon` and `authenticated` to close the exposure, which is the mechanism with no precedent here. The side table needs no such companion.

`m_plus_note` deliberately stayed on `players`. It is officer-written but not officer-only: `renderProfile()` shows it on the public profile beside the Excluded badge, so moving it would have blanked a public element. It holds no rows and #945 lists it as a prune candidate.

`archive_player()` came with the move. `archived_at` stays on `players` while the reason moves, so removing a raider now spans two tables; two client writes would leave a window where someone is archived and the reason never landed. The function is SECURITY INVOKER, so both writes pass the caller's own policies, and it refuses a second archive so a double click cannot overwrite the first reason. Its upsert touches only the two archive columns, so removing a player who already has an officer note keeps that note.

Shipped: `supabase/migrations/20260905154234_player_officer_notes.sql`.

---

## 2026-09-04 -- Aggregated Discord signup sheet: the bot owns all the logic, not a new Edge Function

Tracking issue: [#900](https://github.com/katogaming88/WGA-Raid-Hub/issues/900), part of #640.

- **All the roster/RSVP querying, role grouping, embed building, and message-ID bookkeeping lives in the bot** (`wga-raid-bot/src/signupSheet.ts`), using the bot's own service-role Supabase client (same precedent as `wishlistStatus.ts`'s `fetchNudgeCandidates()`, already used by `/nudge-missing`) -- not split between a new site-side Edge Function and the bot. Reason: the Refresh button and the proactive lead-time sweep both need the bot to independently rebuild the exact same embed without any site-triggered event, so the formatting logic has to exist bot-side regardless -- splitting it would mean maintaining the same grouping logic in two places. The site's role shrinks to a migration for the DB objects the bot depends on, one new `discord-bot-webhook` relay action per bot capability, and the officer-facing settings.
- **Two new service-role-only functions**, `raid_night_info()` and `claim_raid_signup_sheet()`, granted to `service_role` with no explicit `revoke` from `anon`/`public` -- this mirrors `wishlist_setup_status()`'s existing grant shape (wga-raid-bot#8) rather than inventing a stricter pattern: neither function is `SECURITY DEFINER`, so RLS on the underlying tables (`raid_signup_sheets` has no policy for anyone but the service role) is the real gate regardless of who can technically call the function.
- **`claim_raid_signup_sheet()`'s atomicity is a `select ... for update` row lock, not a full claim/lease protocol.** A rare remaining race (two truly-simultaneous first-ever calls for a brand-new date, both missing the lock because neither row exists yet) is caught as a `unique_violation` and falls through to a re-select rather than being engineered away -- worst case is one extra duplicate message on a date's very first activity, never repeating, since only one `message_id` ever survives in the row afterward. Matches this codebase's established tolerance for similar low-frequency, self-healing races (#895's reminder-dedup-after-relay-succeeds ordering).
- **The channel ID needs a "Verify" step, not just a text input.** Most of WGA's Discord channels are named near-identically across teams (`phoenix-raid-attendance` vs `hellfire-raid-attendance`), so a raw numeric ID gives an officer no way to confirm they copied the right team's channel. `discord-bot-webhook`'s relay was changed to forward the bot's actual response body (previously discarded on every success) so a new `verifyChannel` action can show the resolved channel name back in the officer UI -- backward compatible, every existing caller is fire-and-forget and already ignores the extra fields.
- **Proactive lead time is officer-configurable, not a fixed cron offset.** Default 48 hours before the raid's actual start time (not "2 calendar days" by date alone) -- a Tuesday 9pm ET raid posts the preceding Sunday at 9pm ET. Lives in `team_settings.config.signupSheetLeadHours`, same team-leader/site-admin-only `set_team_setting()` path as every other flat settings key, no new RPC.
- **Bench players get their own section regardless of RSVP status**, diverging from the issue's original "every non-bench roster member" text -- Kat's explicit correction: an optional night is exactly the kind of night a bench player might get pulled in for, so they need to be visible on the sheet too, not silently excluded.

[Full discussion -> #900](https://github.com/katogaming88/WGA-Raid-Hub/issues/900)

---

## 2026-09-04 -- Optional raid nights: bench included, reminder dedup gets its own locked table

Tracking issue: [#895](https://github.com/katogaming88/WGA-Raid-Hub/issues/895), Phase 4 of 4 for the raid calendar (part of #640).

- **Bench players are not excluded from an optional night.** On a normal raid night, bench has nothing to RSVP about -- there's no default-Present for them to override, so `set_own_rsvp()` blocked them outright. Kat's correction while scoping this phase: an optional night (e.g. a bonus clear) is exactly the kind of night a bench player might get pulled in for, so treating bench the same as a mandatory night would silently exclude players who could actually attend. `set_own_rsvp()`'s bench guard now only applies when the target night is _not_ optional; the reminder sweep's roster query (`optional-rsvp-reminders`) deliberately has no `is_bench=false` filter, unlike every other roster query in this schema.
- **A shared `is_optional_raid_night(team_id, raid_date)` SQL function, not two copies of the precedence.** Both `set_own_rsvp()`'s server-side gate on the `Attending` status/bench exception, and the Edge Function's date-window scan, need to agree on exactly what counts as an optional night (cancelled exception wins > added exception wins > active recurring rule > not a raid night at all). Rather than port `js/calendar.js`'s `computeRaidNights()` precedence into both SQL and the Edge Function's TypeScript separately -- and risk the two drifting -- it's one `STABLE` SQL function, called from both.
- **`raid_rsvp_reminders_sent` gets RLS enabled with no read policy for anyone but the service role and `claude_readers`** (not even officer-read, unlike `audit_log`). It's a pure dedup log for the 24h/2h DM sweep, not an audit trail of a real action someone took -- a checkpoint row is meaningless without cross-referencing `raid_rsvps`/`raid_schedule` anyway, and there's no officer workflow that needs to see it. A service-role query in the SQL Editor is enough if it ever needs debugging.
- **The dedup insert happens after the bot-relay call succeeds, not before.** A crashed/timed-out relay call legitimately retries on the next 15-minute cron tick rather than being falsely marked sent -- same fire-and-forget tolerance already accepted by `_notifyRsvpBot`'s own RSVP-change notification. The accepted tradeoff is a rare double-DM if the relay succeeds but the dedup insert itself fails.

[Full discussion -> #895](https://github.com/katogaming88/WGA-Raid-Hub/issues/895)

---

## 2026-09-04 -- Per-team roles get a grant RPC, like the guild-wide tiers

Tracking issue: [#910](https://github.com/katogaming88/WGA-Raid-Hub/issues/910), part of the BoE Tracker milestone.

- **The per-team tier was the only grant tier with no RPC.** `site_admins`, `boe_managers` and `guild_officers` each have an `admin_{list,grant,revoke}_*` trio that resolves `auth_user_id` at grant time. `team_members` had none: the only writer was `claim_character()`, which requires a claimable character on that team, and the officer dashboard's promote is a bare role update on a character that is already claimed. So the role needed membership and membership needed a roster, which meant **a team with no players could not be given an officer through any path in the site.** Wrathless (team 4) is that team.
- **`claim_character()` was never the officer path, and making it one was rejected.** Claiming is a raider proving which character is theirs; a role is a grant. Relaxing the claim to mint membership rows would put the two on the same code path and give anyone who can claim a way to appear on a team's member list.
- **Grant refuses to change a role that is already set.** `role` drives `my_team_role()`, `can_settle_boe()`, `is_any_team_officer()`, `is_team_leader_anywhere()` and the read rules built on them. An upsert whose conflict branch wrote `role` would let one mistyped Discord id demote a sitting team leader, with the audit entry reading like a fresh grant and nothing anywhere reading as an error. Changing a role stays with the promote path. The one repeat case that writes is filling an `auth_user_id` that was never linked, which is logged as a relink rather than a grant.
- **Revoke demotes rather than deletes whenever a character is claimed.** `players_team_member_id_fkey` is `ON DELETE SET NULL`, so removing a member a character points at would silently unclaim that character: no error, no audit entry, and the person's own data quietly detached. A memberless row is deleted as normal.
- **Only a site admin can open a rosterless team**, and that falls out of the gate rather than being a special case: the gate is `is_site_admin() or my_team_role(team_id) = 'team_leader'`, and `my_team_role()` is null for everybody on a team with no members. Corrected 2026-09-14 by #752: that null passed the gate rather than closing it, the gate now coalesces it to false, and the statement holds because nobody holds a row on a rosterless team.
- **The identity refactor was considered and deferred.** The four grant tables each carry `(discord_id, auth_user_id)`: one person, unnamed, stored four times with four linkers. A `people` plus `team_memberships` model would collapse that and remove the unenforced duplication between `players.team_id` and its member's `team_id`. Against one dead row and one leader needing a second team, it is four to six PRs ending in a column drop on live prod with no rollback. Revisit only if Wrathless gains a roster.
- **`link_auth_user_to_member()` gained its missing fourth branch.** It has covered `team_members`, `site_admins` and `boe_managers` since #766 and never `guild_officers`, so a guild officer granted before their first sign-in stayed unlinked. Both current holders signed in first, which is why nobody hit it.

[Full discussion -> #910](https://github.com/katogaming88/WGA-Raid-Hub/issues/910)

---

## 2026-09-03 -- The finder's Discord id is stamped at submit, never client-supplied

Tracking issue: [#889](https://github.com/katogaming88/WGA-Raid-Hub/issues/889), part of the BoE Tracker milestone.

`submit_boe_found()` never read `auth.uid()`: the finder was the typed name, `player_id` resolved only on an exact match with an unarchived roster character on the chosen team, and the raider read policy was `is_own_player(player_id)` alone. On prod 24 of 67 rows carried a `player_id` and 16 of those reached a signed-in member; the other 43 were a typed name and nothing else, every Immolation and Wrathless row among them, since those teams have no roster. A raider who signs in should see the BoEs they reported, on every team, whatever they typed.

The row now carries `finder_discord_id`, stamped inside the RPC from the caller's auth row through a new `current_discord_id()` helper (the same `raw_user_meta_data ->> 'provider_id'` claim that `claim_character()` and the admin grant trios read), null for a signed-out submit. It is never client-supplied: the RPC's arguments are unchanged and the transition trigger's plain-UPDATE list does not include the column, so only the RPC and the one-time backfill write it. The raider read on `boe_items` becomes own player or own Discord id, both sides guarded non-null so a signed-out find never matches an account with none, and `boe_listings` gains the matching read through its parent row (it had no raider read at all, which would have shown a raider's listed find with a blank Listings cell once the page opens to raiders). The 16 rows whose player reached a member were backfilled from `team_members.discord_id`, the string `link_auth_user_to_member()` equates with the provider id at first sign-in.

Out of scope, per the issue: a raider claiming historical rows (asserting that a typed name was theirs is the same attribution problem the typed name already has) and a manager setting the id by hand (a hand-typed 18-digit id is a typo waiting to attach someone else to a payout). Accepted limit: a find reported signed out stays visible to the team's officers and the BoE managers only; the raiders of the teams that never sign in are in that case by design, and the page (#890) says so.

[Full discussion -> #889](https://github.com/katogaming88/WGA-Raid-Hub/issues/889)

---

## 2026-09-03 -- Raid Schedule admin tab writes directly under Phase 1's existing RLS, no new migration

Tracking issue: [katogaming88/WGA-Raid-Hub#894](https://github.com/katogaming88/WGA-Raid-Hub/issues/894), part of #640.

Phase 3 (the officer Raid Schedule tab) needed no migration at all -- Phase 1's `raid_schedule`/`raid_schedule_exceptions` migration already shipped the officer-write RLS policies up front specifically so this wouldn't need a follow-up. `js/tabs/tab-schedule.js` writes with plain authenticated `.insert()`/`.update()`/`.delete()` calls, matching `updateRosterFieldSupabase()`'s convention (`js/tabs/tab-roster.js`) rather than adding RPC wrappers -- this is officer config-table editing, the same shape as the rest of officer tooling (Season Settings, Roster field edits), unlike `raid_rsvps`' own-row RPC below, which exists specifically because a raider's own RSVP has no officer-write path at all.

A cancelled or removed night leaves any `raid_rsvps` rows already submitted for that date in place -- there is no cleanup job for them in v1. This is an accepted gap: those rows become harmless (nothing renders them once the night they're attached to no longer computes), and notifying affected raiders is out of scope until it becomes a real pain point.

[Full discussion -> #640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)

---

## 2026-09-03 -- raid_rsvps has no public or officer write policy at all

Tracking issue: [katogaming88/WGA-Raid-Hub#893](https://github.com/katogaming88/WGA-Raid-Hub/issues/893), part of #640.

Every write onto `raid_rsvps` goes through `set_own_rsvp()` (SECURITY DEFINER) -- there is no INSERT/UPDATE/DELETE RLS policy, not even for officers. This follows the `self_received_requests` precedent (that table also has no direct INSERT policy for anyone) rather than the more common officer-write-policy shape (`attendance`, `raid_schedule`): a raider's own RSVP is a first-person statement, not something an officer should be able to silently rewrite in a raider's voice. If an officer ever needs a correction path, that should be its own explicitly-named function/action later, not a blanket write grant.

`set_own_rsvp()` also deliberately does not take a `player_id` parameter -- it resolves the caller's own row itself, from `auth.uid()`, inside the same statement it writes with. Every other "own row" RPC in this schema (`update_own_signup()`, `claim_character()`) instead takes some identifying parameter and races a lookup against the write's own `WHERE` clause (the TOCTOU-safe idiom documented on those functions). That pattern exists because those functions are correcting/claiming an _existing_ row that already has an id to look up; an RSVP has no id to be handed in the first place; the caller is only ever asserting "my status, for this date," so deriving `player_id` fresh removes the race entirely instead of just closing it.

[Full discussion -> #640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)

---

## 2026-09-03 -- Team officers settle BoE payouts for their own team

Tracking issue: [#888](https://github.com/katogaming88/WGA-Raid-Hub/issues/888). Every BoE lifecycle RPC gated on `is_boe_manager() or is_site_admin()`, so a team officer read their team's rows and could act on none of them, while in practice a team's officers are who hand the finder their cut, and Immolation and Wrathless raid with the guild without otherwise using the site.

- **Native, by role, payout only.** `can_settle_boe(team_id)` is `is_boe_manager() or is_site_admin() or my_team_role(team_id) in ('officer', 'team_leader')`: the same authority the read policy already trusts, no new table, flag or admin surface. It gates `boe_mark_paid` and the paid-to-sold edge of `boe_revert`, so an officer marks a payout paid or donated and can undo that one step. Listing, sale, retire, edit and delete stay with managers and site admins.
- **Two shapes rejected** (Russell, 2026-09-03). A per-team switch (`features.boeOfficers`, default off) inverts the flag convention, leaves officers looking at rows with no buttons until someone flips it, and Wrathless has no Admin tab to flip it from. A per-team grant list (`boe_managers.team_id`) reverses #766's guild-wide reshape and duplicates `team_members.role` for exactly the people who would receive it. Both put their cost on the teams with the least admin surface.
- **No officer rows for Immolation or Wrathless in this change.** Immolation has a leader and an officer row already; Wrathless has none and its raiders report by typed name without signing in. A row assigns someone work, so it waits for an officer to ask; the setup guide's hand-insert section carries the recipe, and an admin surface for it gets an issue only on a second ask.
- The buttons arrive with #890, which opens the BoE page to every signed-in raider; this change is the migration and its tests, with no visible effect until then.

[Full discussion -> #888](https://github.com/katogaming88/WGA-Raid-Hub/issues/888)

---

## 2026-09-03 -- Raid calendar RSVP intent stays fully separate from the attendance table

Tracking issue: [katogaming88/WGA-Raid-Hub#640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640) (phased into #892-#895).

`raid_schedule`/`raid_schedule_exceptions` (#892) are new tables for the calendar's recurring weekly raid-night rule plus one-off cancel/add exceptions. **Decision: raid nights are computed on the fly from these two tables for a requested date range, not materialized as per-instance rows.** A recurring rule needs no per-instance row until something is attached to a specific date (an exception, or an RSVP in #893) -- materializing "the next N months of nights" today would need a cron job to keep extending the horizon and a cleanup story for old rows, both avoided by computing instances client-side instead.

**Decision, stated directly by Kat and worth being explicit about:** the forthcoming `raid_rsvps` table (#893, self-mark Late/Leaving Early/Tentative/Absent) is forward-looking self-declared _intent_, captured before a raid happens. It is never synced into, or treated as a substitute for, the existing `attendance` table -- that table stays the sole retrospective record (populated from WCL log pulls or officer entry after the raid) and the sole input to the loot-fairness scoring pipeline. Someone can RSVP "Present" and still no-show; only `attendance` says what actually happened. This was raised explicitly because the two tables look similar (both are per-player, per-raid-night status) and the risk was a future contributor assuming one derives from the other.

A raid night can additionally be flagged `is_optional` (#895): on those nights there is no automatic default-Present, every non-bench raider must explicitly respond, and unresponsive raiders get a direct-message reminder from the Discord bot at 24h and again at 2h before raid time.

[Full discussion -> #640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)

---

## 2026-09-03 -- The auction house fee comes off the top; the finder is capped at the net

Tracking issue: [katogaming88/WGA-Raid-Hub#861](https://github.com/katogaming88/WGA-Raid-Hub/issues/861). Record Sale wrote `guild_cut = sale_price - finder_payout`, so every guild cut overstated what the bank receives by the game's 5% auction house fee (about 491,000 gold over last season's sales). The 2026-08-25 entry below chose to leave the fee unmodeled; this supersedes that bullet.

- **`boe_items.ah_fee`**, the fee the game kept, set by `boe_record_sale` and nulled by `boe_revert` with the rest of the receipt. `guild_cut` is now `sale_price - ah_fee - finder_payout`, and `boe_items_money_sums` enforces `finder_payout + guild_cut + ah_fee = sale_price` on every sold or paid row: the invariant this change creates, and the one that would have caught the gap.
- **The fee is the game's fixed 5% and not a setting** (Russell, 2026-09-03). No `site_settings` column, no admin field, no third argument on `set_boe_payout_settings`, though the issue had all three: one named constant in `boe_record_sale` and the same literal in the backfill. Checked against two real mails: a 125,000 sale with a 6,250 cut (prod row 24) and a 47,999 sale with a cut of 2,399 gold 95 silver (row 27). Silver and copper are ignored by decision, so the fee is `round(sale * 5 / 100)`, half away from zero, the payout's own rounding. The deposit the game refunds on a sold auction nets to zero and is not modeled.
- **The finder is capped at the net, not the gross** (Russell, 2026-09-03): `finder_payout = least(sale - fee, greatest(floor, round(sale * floor / pivot)))`, so on a sub-floor sale the guild takes zero rather than going out of pocket by the fee. Every payout above the floor is unchanged. Two prod rows moved: ids 2 and 25, both sub-floor sales with a guild cut of 0.
- **The backfill corrects every row sold before the fee existed**, the 48 imported from the sheets included, since the sheet never subtracted it either; 62 rows on prod at apply time. `check_boe_status_transition` returns early for any role but `authenticated`, so the migration's direct UPDATE needs no trigger bypass (the issue's worry about one was unfounded). The importer's generated SQL predates the column and would fail the completeness constraint on a re-run; the Form is closed and no further import is owed, so it stays as the historical record it is.
- The manager view shows the fee between the sale and the finder's cut in Awaiting Payout and History, names the guild cut as net, and a donated payout reads as the sale net of the fee, never the fee itself. The admin dashboard's payout read-back names the cap.

[Full discussion -> #861](https://github.com/katogaming88/WGA-Raid-Hub/issues/861)

---

## 2026-09-03 -- The BoE alias route went with the Google Form (#750)

The 2026-09-02 entry below planned it: `scripts/boe-names/aliases.txt`, `parseAliasesFile` and the alias block in `catalogSql` were temporary, earning one last run at the delta import from the Form. The Form closed on 2026-09-03 and they are gone. The generated catalog file links `boe_items` rows by catalog name only; a misspelled row is a manager's Edit (#874), and the picker sends the catalog spelling so none arrive in bulk.

---

## 2026-09-03 -- A BoE find is identified by name, track and upgrade rank; no item level column

Tracking issue: [katogaming88/WGA-Raid-Hub#865](https://github.com/katogaming88/WGA-Raid-Hub/issues/865). Two finds of the same item on the same track looked identical in the manager view, and a manager recording a sale had no way to tell which one sold. Raiders had been typing the rank into the item name or the note; the importer stripped it.

- **`boe_items.upgrade_rank text`**, the tooltip's "2/6", under a shape check (`^[0-9]{1,2}/[0-9]{1,2}$`) rather than the six values the form offers. The 61 rows imported from the sheets carry null, the manager's edit form keeps a blank option for them, and a season whose track goes to another denominator changes three option lists (the static options in `index.html`, `BOE_RANKS` in `js/boe-manage.js`, the array in `submit_boe_found`) and no schema.
- **No item level column**, though the issue had one. Within a season a track at a rank is one item level, and the row already snapshots the season, so the level was derivable; it had earned its place only while the rank was optional free text. The one imported row that carried "(Mythic 279)" and no rank keeps the number in its note.
- **Track and rank are required on the raider path only.** The form refuses without them and `submit_boe_found` raises on both, so a stale cached client cannot bypass it; a direct UPDATE from the manager's edit form may still clear either, which legacy rows need.
- **The first-come-first-served rule is a warning at Record Sale, not a block:** an older open row with the same name, track and rank (a rankless row counts as the same item) makes the page name that finder and ask; the manager may know exactly which one sold.
- **The backfill moves a rank-only note into the column** ("2/6" as the whole note was the rank, not a note) and keys on `(team_id, found_at)` like every BoE backfill here.
- Since [#880](https://github.com/katogaming88/WGA-Raid-Hub/pull/880) the raider form's item is a select over the season catalog with no typed fallback, superseding the "free text stays allowed" line in the #875 entry below: a BoE missing from the catalog cannot be reported until the catalog gains it.

[Full discussion -> #865](https://github.com/katogaming88/WGA-Raid-Hub/issues/865)

---

## 2026-09-02 -- A donated BoE payout is a flag on the settle step, not a status

Tracking issue: [katogaming88/WGA-Raid-Hub#862](https://github.com/katogaming88/WGA-Raid-Hub/issues/862). Some finders give their cut to the guild. The sheet recorded that in its Notes column and the Form's note field carried the intent, so on the site a donated sale looked exactly like an unpaid one, Mark Paid claimed gold changed hands that did not, and the guild income totals left the donated cut out.

- **`boe_items.payout_donated boolean not null default false`**, written only by `boe_mark_paid(id, paid_at, donated)` and `submit_boe_found(..., donate)`. Not a status: the lifecycle vocabulary and every status constraint stay as they are, `boe_revert` needs no new edge (paid back to sold leaves the flag; the next settle click sets it either way), and `check_boe_status_transition` blocks the flag on a plain UPDATE without a change, since it is not in the trigger's list of directly editable columns.
- **The money columns do not change.** `finder_payout` stays what the finder was owed under policy and `guild_cut` the policy remainder, so the recognition is visible and #861's auction house fee applies the same way either route. On the page a donated paid row reads Finder payout 0 and the whole amount as guild cut, and guild income counts it that way (Russell, 2026-09-02, on the first cut: the finder elected to take nothing, so History must not show them a cut); the stored split is the policy record Undo Payout restores. The donated total shows on its own line. A sold row that is donating stays outstanding until a manager settles it: the flag before settlement is intent, and only the button decides.
- **The raider's checkbox is intent, the manager's button is the decision.** `submit_boe_found` stores the intent on the row, the page shows it as a Donating marker so the manager knows which button to reach for, and a plain Mark Paid clears it, so a flag can never survive a manager choosing otherwise.
- **Backfill by `(team_id, found_at)`**, listed from the rows whose note already said the cut was donated (nine on 2026-09-02, two of them open finds whose flag lands as the raider's intent), rather than a runtime match on the note that would flag any future note containing the word.

[Full discussion -> #862](https://github.com/katogaming88/WGA-Raid-Hub/issues/862)

---

## 2026-09-02 -- BoEs live in `items` under `is_boe`; the found form picks from them

Tracking issue: [katogaming88/WGA-Raid-Hub#875](https://github.com/katogaming88/WGA-Raid-Hub/issues/875). The found form's item field was free text, and the tracker held 23 spellings for 17 real items across 66 rows. #874 is the repair half (a manager corrects a row); this is the prevention half.

- **`items.is_boe boolean not null default false`**, not a table of its own. `boe_items.item_id` already points at `items`, `submit_boe_found` already resolves the name there, `fetchSupabaseItems()` already loads the table, and #852's direction is one complete item database per season. The price is one skip in `buildItemMaps()`: a flagged row goes into `DATA.boeItems` and into no other map, so the BiS grid, the wishlist, the Priority tab, the boss filters and the equipped-gear lookup never see one.
- **The catalog rows are a generated data file, not a migration.** `seed.sql` inserts `items` ids 1 to 3 explicitly after migrations run, so sequence-assigned rows in a migration collide on the primary key at every reset. `scripts/fetch-boe-items.js` resolves the names in `scripts/boe-names/*.txt` through Wowhead's suggestion endpoint (the zone page has no trash-drop list, which is also why #852's bulk import would miss them) and writes `data/sql/boe-catalog.sql`, applied through `psql service=wga-admin` at a checkpoint like the history import (#749). Idempotent by construction: the insert skips an existing spelling and every link guards on `item_id is null`.
- **`submit_boe_found` links BoEs only, case-insensitively, and stores the catalog spelling.** A find is a BoE, so a same-named boss drop would be the wrong link; `items_lower_name_key` is unique on `lower(name)`; and storing `i.name` keeps the server agreeing with both clients when the items read has not resolved. Same signature, so no grant churn. Consequence accepted: `import_rclc_loot` resolves by name too and would now link a BoE that came through RCLC, which is harmless.
- **A native `<datalist>`** on both forms rather than a hand-rolled picker: type-to-filter, keyboard and screen-reader support for free, and free text stays allowed so a find can be reported before the catalog knows the item. The raider form offers the viewed season's BoEs (by `wcl_zone_id`, through the same helper the season filter uses, failing open to every BoE when the season has no zones); a case-insensitive match submits the catalog spelling. The manager's edit form does its own small public read of `items where is_boe`, and Save writes `item_id` with the name so the link and the text can never disagree.
- **Known misspellings are aliases by spelling** (`scripts/boe-names/aliases.txt`, `wrong => Catalog Name`), not rows keyed by `(team_id, found_at)` as the issue first sketched: spellings need no prod ids, the file can be tracked, and the link keeps the submitted spelling in the row's note so nothing a raider typed is lost. The file is temporary: the picker sends the catalog spelling, so misspellings no longer arrive in bulk, and a single one is a manager's Edit (#874). It earns one more run at the #750 delta import from the Form, then goes with the Form in the close-out PR.

[Full discussion -> #875](https://github.com/katogaming88/WGA-Raid-Hub/issues/875)

---

## 2026-09-02 -- build_rclc_export: split Hero/Myth into separate export strings

Tracking issue: [katogaming88/WGA-Raid-Hub#859](https://github.com/katogaming88/WGA-Raid-Hub/issues/859). The combined Hero+Myth export string measured ~68.5k raw JSON chars / ~91k base64 chars live against team 1's full roster/season -- pasting that into the RCLootCouncil_PriorityLoot addon's import box stalled the WoW client for several seconds, close to a disconnect. Confirmed independent of the addon's EditBox rendering: switching it from multiline (word-wrapped) to single-line (#853, [addon PR #53](https://github.com/katogaming88/RCLootCouncil_PriorityLoot/pull/53)) didn't fix it -- the addon's Lua has no paste handler left to blame either, so the stall is inside WoW's native paste-into-EditBox handling itself. The string is just too large, full stop.

- **`build_rclc_export(p_team_id, p_season, p_track)`** -- `p_track` (`'Hero'`/`'Myth'`) is now required, scoping the `priority` half of the payload to one track (roughly halving it). `players` (BiS data) and `statusLabels` aren't track-specific and stay whole in both halves -- they're small (one entry per player's BiS picks, not per-item ranked lists across 100+ items).
- **Old 2-arg signature dropped outright**, not kept as an overload -- both known callers (Priority tab, Quick Actions) are updated in the same change; a stray caller silently getting a half-empty export would be worse than a clean break.
- **Rejected chunked multi-part paste** (splitting into fixed-size pieces the addon concatenates before decoding) as the primary fix -- more robust in theory against arbitrary future growth, but Kat's call was to keep it simple and match the ~50/50 size split, reusing the Heroic/Mythic toggle idiom the Priority List tab already has (#851).
- **Frontend:** Priority tab's export card gets a Heroic/Mythic toggle (`switchPrioExportTrack`, same shape as `switchPriorityListDiff`); Quick Actions gets two buttons instead of one.
- **Addon-side counterpart** (separate repo): `RCPL_Data_SaveImportedData()` no longer wipes `RCPL_DB.priority`/`players` on every import -- it merges per-item track keys instead, so importing Hero then Myth (either order, or re-importing just one track later) accumulates into one complete dataset. `/rcpl reset` is the explicit "start fresh" action for officers who want a clean slate.

[Full discussion -> #859](https://github.com/katogaming88/WGA-Raid-Hub/issues/859)

---

## 2026-09-02 -- generate_priority_order: exclude OS/M+ RCLC responses from counting as received loot

Tracking issue: [katogaming88/WGA-Raid-Hub#856](https://github.com/katogaming88/WGA-Raid-Hub/issues/856). The `recip` CTE treated _any_ `rclc_loot` row for a player/item/season as "already received this" (drives the has_myth/has_hero/has_champ exclusion and softening multipliers), regardless of the RCLC response label actually selected. An off-spec (OS) or Mythic+ (M+) roll response isn't a loot council award for that character's main spec, so it shouldn't suppress or soften future priority the way an actual MS award does.

- **`recip`'s `rclc_loot` subquery now excludes rows whose `response` contains "OS" or "M+" as a standalone token**, case-insensitive word-boundary match (`response` is guild-configurable freeform text, not a fixed vocabulary -- e.g. "Top Pick"/"Need" already seen live -- so exact-match wasn't safe).
- **Loot history/reporting is untouched.** These rows still land in `rclc_loot` and any officer report views over it; only `generate_priority_order()`'s exclusion/multiplier logic ignores them now.
- **`self_received_requests` is unaffected** -- it has no `response` column; those are always intentional officer-approved claims, not RCLC roll responses.

[Full discussion -> #856](https://github.com/katogaming88/WGA-Raid-Hub/issues/856)

---

## 2026-09-01 -- priority_stale_dismissals: let officers dismiss stale-after-Heroic Priority List conflicts too

Tracking issue: [katogaming88/WGA-Raid-Hub#850](https://github.com/katogaming88/WGA-Raid-Hub/issues/850). Same-boss Priority List conflicts were already dismissible (`priority_conflict_dismissals`) -- an officer who reviewed one and confirmed it's fine could acknowledge it so the banner stopped re-flagging it. The other conflict kind the same banner shows -- a Mythic #1 who already has the Heroic version of that exact item (`priority_order_stale_after_heroic`) -- had no such path.

- **New `priority_stale_dismissals` table**, sibling to `priority_conflict_dismissals` (same RLS policy shape, same `check_team_id_matches_player()` trigger, same nullable `player_id` via `ON DELETE SET NULL`), but keyed by (team, player, season, item) instead of (team, player, season, boss, track) -- a stale entry has no boss/track pairing of its own; the underlying view is always Myth-track by definition.
- **Rejected reusing `priority_conflict_dismissals` directly.** Its `boss`/`track` columns are NOT NULL, and its unique constraint would need a partial-index rework to safely support a second, differently-shaped key (player+item) alongside the existing one -- Postgres doesn't treat two NULLs as equal for uniqueness purposes, so a plain nullable-column approach risked silent duplicate dismissal rows.
- **Frontend:** `getPriorityListConflicts()` (js/tabs/tab-priority.js) filters `DATA.priorityStaleAfterHeroic` against `DATA.priorityStaleDismissals` the same way it already filters same-boss groups. The banner's per-row Dismiss button and the collapsed "N dismissed" section now cover both conflict kinds together.

[Full discussion -> #850](https://github.com/katogaming88/WGA-Raid-Hub/issues/850)

---

## 2026-08-31 -- priority_order_confirmed_empty: mark a deliberately-empty priority list so it stays out of Unmanaged Items

Tracking issue: [katogaming88/WGA-Raid-Hub#847](https://github.com/katogaming88/WGA-Raid-Hub/issues/847). Sometimes nobody legitimately wants a given item/track -- an officer opens Priority Edit, finds no candidates, and saves with zero players ranked. `save_priority_order()` had no way to represent that: a zero-player save just deletes any existing `priority_order` rows and inserts nothing, so there was nothing left in the DB to distinguish "officer confirmed empty" from "nobody has ever touched this." `_isFullyManaged()` (js/tabs/tab-priority.js) only checks whether the `heroic`/`mythic` key is present at all, and both cases looked identical -- a deliberately-empty item fell right back into Unmanaged Items on the next reload or Season View switch.

- **New `public.priority_order_confirmed_empty`** marker table, one row per team/season/item/track, upserted/cleared by `save_priority_order()` itself (not written directly by the frontend). A zero-player save upserts the mark; a later save of the same item/track with a real roster clears it.
- **Rejected a NULL `player_id` sentinel row in `priority_order` itself.** That table's `player_id` is NOT NULL with an FK/unique-constraint shape several other readers (RCLootCouncil export, drift check, fairness warnings) assume is always a real player -- a marker row there risked silently corrupting those. A separate table keeps every existing `priority_order` consumer untouched.
- **Frontend:** `fetchSupabasePriorityOrderConfirmedEmpty()` (js/common.js) fetches the marks; `mapSupabasePriorityOrder()` seeds an empty-but-present array for that diff from them, which is all `_isFullyManaged()` needs to treat the item as handled. `prioEditSave()` (js/tabs/tab-priority.js) mirrors the same upsert/clear into the local raw-rows cache so the effect is immediate, not just after a reload.

[Full discussion -> #847](https://github.com/katogaming88/WGA-Raid-Hub/issues/847)

---

## 2026-08-31 -- player_equipped_gear: equipped-gear-level awareness for priority generation

Tracking issue: [katogaming88/WGA-Raid-Hub#845](https://github.com/katogaming88/WGA-Raid-Hub/issues/845). `generate_priority_order()` only ever compared a candidate's loot-award history for the _exact item_ being generated against the track being generated -- no way to see "this raider already has a Hero-equivalent item equipped in this slot, just a different one" (e.g. a Hero belt from an earlier boss shouldn't leave someone first priority on a different Hero belt drop).

- **Data source: the Blizzard API's Character Equipment Summary endpoint, not Raider.IO.** First drafted against Raider.IO (keyless, no OAuth needed), then switched after Kat pointed out this project already has `BLIZZARD_CLIENT_ID`/`BLIZZARD_CLIENT_SECRET` set up for `scripts/fetch-item-stats.js`, and that Blizzard's API returns an item's track directly. Confirmed live against 3 real roster characters: `equipped_items[].name_description.display_string` gives `"Normal"`/`"Heroic"`/`"Mythic"` for a raid-track piece (and other strings entirely for Mythic+/crafted/catalyst gear -- see below). Since OAuth client-credentials can't be exposed to the browser, the officer-triggered on-demand sync moved from a direct client fetch (like the existing Raider.IO tier sync still is) to going through the new `blizzard-gear-sync` Edge Function -- that function accepts both a cron-secret call (full sweep, service role) and a JWT-forwarded officer call (one team, or one player), mirroring the existing `twitch-live-check` vs `wcl-sync` split in one function rather than two. The existing Raider.IO-based class-tier sync (`fetchRaiderIoGear`, `applyRaiderIoTierSync`) is untouched -- only equipped-gear-level detection moved.
- **The fairness comparison is raw `item_level >= threshold`, not a track-string match -- deliberately, after a live-data surprise.** The initial design planned to gate the multiplier on the row's `track` label matching the track being generated. Live testing showed `name_description` is a general gear-_source_ descriptor, not raid-track-only (`"Mythic+"` for a dungeon drop, `"Tidal Crafted"` for crafted gear, `"Mythic Sporefused: Myth"` for a special boss-specific item -- not a catalyst conversion, Kat clarified, but a distinct unique item with no raid track of its own -- and no descriptor at all for a Champion-track raid piece unless it dropped from Normal specifically). Kat's call: any equal-or-higher-ilvl gear should count toward "already itemized here," regardless of source -- a Mythic+ piece at Hero-equivalent ilvl suppresses priority the same as an actual Hero raid drop would. So the table still stores a `track` label (exact-matched from `name_description`: `"Normal"`->Champion, `"Heroic"`->Hero, `"Mythic"`->Myth, everything else null) purely for the human-readable status text, but `generate_priority_order()`'s actual multiplier compares `player_equipped_gear.item_level` against `team_settings.config.trackIlvlThresholds` (officer-maintained `{Hero, Myth}` min ilvl per season, same manual-reseed shape `tier_token_map` already has) -- unconfigured thresholds mean the whole factor is a no-op, not a guess.
- **New weighted fairness factor, not a hard exclusion.** Mirrors the existing Champion/Hero same-item multiplier pattern in `generate_priority_order()`, deliberately weaker (0.92x vs. the existing 0.85-1.15x range) -- "already itemized in this slot" is a softer signal than "already owns this exact item," so it stacks on top rather than competing with the existing multipliers.
- **New `public.player_equipped_gear`** table, one row per player per Blizzard API equipment slot -- keyed on Blizzard's own positional vocabulary (`FINGER_1`/`FINGER_2`, `TRINKET_1`/`TRINKET_2`, `MAIN_HAND`/`OFF_HAND`) rather than `items.slot`'s ambiguous type-based Finger/Trinket, since the API already resolves which physical slot each item sits in. Public read (armory-visible data already), officer + service-role write.
- **Refresh: scheduled daily sync via pg_cron, plus an officer on-demand button.** Modeled directly on `twitch-live-check`/`wcl-progression-sync`'s existing secret-header/service-role pattern for the scheduled path.
- Finger/Trinket fan out to both equipment slot keys when matching a candidate's equipped gear (a ring/trinket fits either socket); Weapon and Off Hand deliberately stay separate, matching the existing dual-wield BiS dedupe decision -- neither fans into the other.

[Full discussion -> #845](https://github.com/katogaming88/WGA-Raid-Hub/issues/845)

---

## 2026-08-28 -- players.archived_reason_detail: required freeform detail alongside the exit-reason dropdown

Tracking issue: [katogaming88/WGA-Raid-Hub#476](https://github.com/katogaming88/WGA-Raid-Hub/issues/476), follow-up to the `archived_reason` dropdown shipped earlier the same day. The fixed-vocabulary category alone (`schedule_conflict`, `drama`, etc.) doesn't capture the specifics an officer actually wants on record -- which guild someone moved to, what the schedule conflict was.

- **New `players.archived_reason_detail text`, nullable, sibling to `archived_reason`.** No CHECK constraint -- freeform by design, the category column already carries the queryable structure.
- **Required at removal time** alongside the reason dropdown -- `executeRemovePlayer()` blocks the removal until both are filled in.
- **Cleared (`null`) on reactivation**, same as `archived_reason`.
- **Audit log detail now reads `"<reason>: <detail>"`** instead of just the reason code.

[Full discussion -> #476](https://github.com/katogaming88/WGA-Raid-Hub/issues/476)

---

## 2026-08-28 -- players.archived_reason: fixed-vocabulary exit reason captured at roster removal

Tracking issue: [katogaming88/WGA-Raid-Hub#476](https://github.com/katogaming88/WGA-Raid-Hub/issues/476). Nothing tracked _why_ a player left the roster, only that they had (`players.archived_at`). Over a few seasons that makes it impossible to spot retention patterns (e.g. losing people right after bench stretches).

- **New `players.archived_reason text`, nullable, sibling to `archived_at`.** No new table -- smallest change that captures the data.
- **Fixed vocabulary via CHECK constraint** (`schedule_conflict` / `performance` / `drama` / `moved_guilds` / `switching_mains` / `other`) rather than free text, backing an officer-facing dropdown in the remove-player confirm panel. Keeps the data queryable for pattern-spotting instead of needing NLP over freeform notes.
- **Required at removal time** -- `executeRemovePlayer()` blocks the removal until a reason is picked, so the column doesn't silently stay null on new removals the way `archived_at`'s companion data has elsewhere.
- **Cleared (`null`) on reactivation** -- `addPlayerToRosterSupabase()`'s un-archive path resets it alongside `archived_at` when a previously-removed name_realm rejoins.
- **Left `null` on the main-swap auto-archive path** (`add_signup_to_roster()` archiving the old character when a new one is promoted). That isn't a real roster exit -- the player is still active under the new character -- so backfilling a reason there would muddy the column's meaning.

[Full discussion -> #476](https://github.com/katogaming88/WGA-Raid-Hub/issues/476)

---

## 2026-08-27 -- Database default timezone set to America/New_York

Tracking issue: [katogaming88/WGA-Raid-Hub#803](https://github.com/katogaming88/WGA-Raid-Hub/issues/803). Every `timestamptz` column was already stored correctly -- Postgres always stores `timestamptz` as UTC internally, and `import_rclc_loot()`'s `at time zone 'America/New_York'` conversion correctly interpreted RCLC's raid-local wall-clock time before storing it. But the database's session-level `timezone` setting was still Postgres/Supabase's default of `UTC`, so any raw read that doesn't explicitly convert -- Supabase Studio's table grid, an ad-hoc query -- displayed every timestamptz in UTC (e.g. `rclc_loot.awarded_at` showing 1-4am for raid times that were really 9-11pm Eastern).

- **Ran `alter database postgres set timezone to 'America/New_York';` via the Supabase SQL Editor.** Display-only, not a data change -- `timestamptz` values stay stored as UTC internally, this only changes what offset a session sees when reading one back as text, for any session that doesn't set its own `timezone` explicitly.
- **Database-wide, not scoped to `rclc_loot`.** Every `timestamptz` column across the schema now displays in Eastern by default in Studio/raw queries, not just `awarded_at`.
- **Doesn't touch app correctness.** The app's own JS formatting (`mapSupabaseLoot()`'s explicit `timeZone: 'America/New_York'`, etc.) already converted to Eastern regardless of the source string's offset -- an absolute instant parses identically in JS no matter which offset Postgres renders it with.

[Full discussion -> #803](https://github.com/katogaming88/WGA-Raid-Hub/issues/803)

---

## 2026-08-27 -- rclc_loot: capture RCLC's response label going forward

Tracking issue: [katogaming88/WGA-Raid-Hub#801](https://github.com/katogaming88/WGA-Raid-Hub/issues/801). `rclc_loot` never stored RCLC's own response label per award (Need/Greed/Off-spec, or a guild's custom labels like "Top Pick"/"Side Piece") -- `submitLootImport()` only ever picked `id/player/date/time/itemID/itemName/instance/boss` off each RCLC export entry, silently dropping `response` on the way in. Surfaced when Hellfire wanted a one-time cleanup of already-imported rows by response type, which turned out to be impossible without the original export.

- **New `rclc_loot.response text`, nullable, no CHECK constraint.** RCLC lets each guild configure its own response labels, so unlike `track` (a real fixed Champion/Hero/Myth set) there's no fixed vocabulary to validate against.
- **`import_rclc_loot()` now extracts and stores it** (trimmed, null if blank) alongside the existing columns.
- **Existing rows stay `null`, unrecoverable from the DB alone** -- same gap already accepted for pre-season-tracking `audit_log` detail rows. A one-time cleanup for already-imported rows needs the original RCLC export cross-referenced by `rclc_id`, tracked separately once that's in hand.

[Full discussion -> #801](https://github.com/katogaming88/WGA-Raid-Hub/issues/801)

---

## 2026-08-26 -- rclc export: attach wishlist status to the ranked priority list, additive only

Tracking issue: [katogaming88/WGA-Raid-Hub#760](https://github.com/katogaming88/WGA-Raid-Hub/issues/760). The RCLootCouncil_PriorityLoot addon's voting-frame panel only ever showed a bare rank ("3rd") with no sense of whether that's a raider's real BiS pick, a lower-tier Good/OK pick, or not backed by a wishlist entry at all.

- **New `<track>_status` sibling keys in `build_rclc_export()`'s priority payload** (e.g. `H_status: {"Name-Realm": "bis"}`), sourced from `item_preferences.status` joined against `priority_order` by player+item. Sibling keys rather than restructuring the existing `H`/`M` name arrays -- an addon client that hasn't picked up the new field simply ignores the extra key, so this doesn't force a synchronized addon release.
- **Sparse by design**, not a placeholder value for every rank. A ranked player with no matching `item_preferences` row (fallback ranking signals like tier-token matching can place someone with no wishlist entry backing it) is simply absent from the status map, so the addon can render "nothing extra" rather than a misleading tag.
- **Only bis/good/ok are attached** -- `catalyst` and `pass` are `item_preferences.status` values too, but neither is a "wants this" wishlist tier in the sense this feature is surfacing.
- **Loot-council-only surface, by product decision (Kat) not a technical constraint**: the addon only shows this in the officer voting frame's "Full Priority Order" panel, never the raider-facing loot roll frame -- the export itself doesn't distinguish who's allowed to see it (the whole payload is already officer/team_leader-gated at the RPC level).
- **New top-level `statusLabels` object, merging each team's Wishlist Tier Labels (`team_settings.config->'wishlistStatusLabels'`, officer-editable, #515 Phase 2) over the site's own bis/good/ok defaults.** Caught before merging: a hardcoded "BiS"/"Good"/"OK" in the addon would already have been wrong for at least one live team, which has overridden `good` to "2nd Choice" and `ok` to "Sidegrade". Merged server-side (not left sparse like the per-item status map) so the addon always gets a complete 3-key label set with zero label logic of its own to keep in sync with the site's defaults.

[Full discussion -> #760](https://github.com/katogaming88/WGA-Raid-Hub/issues/760)

---

## 2026-08-25 -- Self-received corrections: delete is an RPC, revert is the existing UPDATE policy

Tracking issue: [katogaming88/WGA-Raid-Hub#756](https://github.com/katogaming88/WGA-Raid-Hub/issues/756). Approve/reject on the Requests tab were one-way doors: approved rows vanished from every UI surface, and 8 exact duplicate approved rows (raiders resubmitting when feedback failed, the v3.61.1 bug) had no cleanup path short of the site-admin whole-team wipe.

- **Delete is a SECURITY DEFINER RPC (`delete_self_received_request(p_id)`), not a new DELETE policy.** The table deliberately has no DELETE policy for anyone, and the docs/RLS.md contract is that request-table writes go through definer functions only; a policy would loosen that for every ad-hoc client query. The RPC is the per-row officer-tier complement to `danger_clear_self_received_requests()` (site-admin, whole-team).
- **Revert-to-pending needs no backend at all.** The existing `Officers update self_received_requests` policy carries a plain status UPDATE (the same shape approve/reject already use), and `check_team_id_matches_player` re-validating on the way through is a feature: a row whose player changed teams refuses to revert with a clear error instead of silently landing in the wrong team's queue.
- **Any status is deletable.** Restricting to approved/rejected would only force a reject-then-delete two-step for a pending duplicate, with the same end state and no added safety.
- **Null-player rows delete fine.** `player_id` is ON DELETE SET NULL by schema design, so refusing would strand exactly the rows most in need of cleanup; the audit detail carries a "player no longer on roster" marker instead.
- **The audit entry is written inside the RPC**, action `Self-Received Deleted`, because the row is gone afterwards and a failed client-side follow-up would leave an unlogged delete (`write_audit_log`'s gate is identical to the RPC's own, and a raise there rolls the delete back, failing safe). Target is `players`, never the request row: the Audit tab resolves targets against live tables, and a deleted row would blank TARGET forever. The gate wraps `my_team_role()` in coalesce so a no-role caller is refused rather than slipping through on a null comparison (the #752 shape); `is_guild_officer()` stays excluded like every approval surface here.
- **The one-way `bis_items.obtained` sync stays one-way.** Deleting or reverting an approved row does not untick the BiS Manager box (the 20260725100000 decision stands: an officer may have ticked it by hand for an unrelated reason). The Requests tab compensates with a passive hint on approved rows whose matching `bis_items` row is obtained, pointing at BiS Manager where untick is already an officer action. The two fairness views subquery this table live, so a delete or revert lifts a player's priority exclusion on its own.
- Implemented in `20260826030444_delete_self_received_request.sql`. Tests in `tests/rls/self-received-corrections.test.js` cover the role matrix, the audit entry, null-player deletes, the direct-DELETE dead end, and the revert path including the one-way sync and re-approve edges.

---

## 2026-08-25 -- BoE tracker backend: two-table lifecycle, grant-only writes, gross-sale split

Tracking issue: [katogaming88/WGA-Raid-Hub#745](https://github.com/katogaming88/WGA-Raid-Hub/issues/745). Folds the guild-bank BoE workflow (found -> listed -> sold -> paid, plus retire and revert) into the site, replacing a Google Form, an Apps Script relay bot, and a hand-kept sale spreadsheet.

- **Two tables, not one.** `boe_items` holds one row per found BoE with its lifecycle and money receipt; `boe_listings` holds one row per AH listing event. Relists are repeating events with their own timestamp and price, so folding them into lifecycle columns on `boe_items` would lose the history the sheet never captured.
- **No public read.** `boe_items` and `boe_listings` are officer/manager-only (the `item_preferences` privacy call, not the `rclc_loot` transparency call): payouts owed per person and live listing prices are undercutting intel. A finder reads their own rows via `is_own_player(player_id)`.
- **Grant-only writes via a standalone `boe_managers` table**, same shape as `guild_officers` (#607) and `site_admins`. Every money mutation requires a `boe_managers` grant or `is_site_admin()`. Plain officers are read-only, and site admins assign grants through the `admin_*_boe_manager` trio. Managing the guild bank is a deliberate assignment, not blanket officer access, and `is_guild_officer()` passes no BoE gate, matching its exclusion from approvals and loot import.
- **The grant is guild-wide, not per-team** (#766, reversing #745). It shipped hanging off `team_member_id`, so a grant reached one team and self-revoked when its holder lost their officer role there. Both conditions were wrong: BoEs are guild property, and whoever runs the guild bank runs it for the whole guild regardless of which team they raid on. Reshaped to `discord_id` + `auth_user_id` with an argument-less `is_boe_manager()`, so the grant now persists until a site admin revokes it, exactly like the other two guild-wide grants. Two consequences worth naming: the read policies on `boe_items`/`boe_listings` had to admit `is_boe_manager()` too, since a manager who can mutate a row they cannot see is a worse failure than either half alone; and `write_audit_log()` had to admit it as well, because its own gate assumed an officer role that a manager no longer needs to hold. The `boe_managers` read deliberately went wider than the `guild_officers` template (any officer on any team, not site admins only), so an ungranted officer looking at a find they cannot act on can see who can.
- **The split formula (guild policy) computes on the gross sale.** finder_payout = 20% of the gross sale or a 20,000g floor, whichever is larger, capped at the sale itself; guild_cut is the rest and is never negative. The 5% AH cut is not modeled: the guild absorbs it, which keeps the math the managers do by hand simple. Verified against last season's 46-row tracking sheet, both rounding directions included; a sub-floor sale (the sheet never had one) pays the finder the whole sale and the guild takes zero.
- **Considered and rejected: a percent-of-net guild cut with `ah_cut`/`ah_cut_pct`/`guild_cut_pct` snapshot columns** (the issue's original design). The real policy is a floor-or-percentage on the gross, so those columns came out; `payout_floor` and `payout_pivot` snapshot the two constants that actually drive it.
- **Payout constants are guild-wide, not per-team.** `boe_payout_floor` and `boe_payout_pivot` live on the `site_settings` singleton (public read, `set_boe_payout_settings()` SECURITY DEFINER site-admin-only write), not `team_settings`, because the guild runs one policy across every team. Each sold row snapshots the values in force, so history survives a policy change.
- **Finder free-text fallback.** `submit_boe_found()` resolves the name to a `players` row when it can but is non-fatal otherwise (null `player_id`, raw `finder_name` kept), and resolves the item against the catalog opportunistically (`item_id` usually null, `item_name` is the identity). A found BoE is a fact, not a request, so there is no approval state.
- **Lifecycle edges live in the RPCs, not an unconditional trigger.** `check_boe_status_transition` blocks a plain UPDATE from moving status/money/timestamps (metadata edits still pass), but the legal-edge set is enforced per-RPC with a `select ... for update` lock first, because `boe_revert`'s correction edges run backwards and an unconditional forward-edge trigger (the `restrict_bis_items_update_to_obtained` shape) would block the revert itself.
- Implemented in `20260825225243_boe_tracker.sql`. Tests in `tests/rls/boe.test.js` cover the RLS matrix, the manager gate on every RPC, the lifecycle transitions, the split formula (vectors transcribed from the sheet), and the revert edges; the shared `write-policies` and `read-matrix` suites gained the three tables.
- **Historical import (#749, 2026-09-01) is a one-time SQL file from `scripts/import/boe.js`, not a replay through the RPCs.** Sales land as `paid` with `payout_paid_at = sold_at` (the gold changed hands at the time), the cuts exactly as the sheet recorded them (the generator checks every row against the formula and warns on a mismatch rather than correcting it), and `payout_floor`/`payout_pivot` snapshotted at the 20,000 / 100,000 the sheet was kept under. No `boe_listings` rows exist for them, so `boe_revert` on an imported sale lands on `found`, not `listed`. Sales match Form submissions by finder and item, never by team: the earliest submissions predate the Form's team question, and the sold sheet's spelling, team and track win wherever the two disagree, because it is the payout record. Idempotency is `NOT EXISTS` on `(team_id, found_at)` with `item_name` deliberately outside the key, so a find that sells between two runs (and takes the sold sheet's spelling) never doubles; the flip side is that a sale the sheet records against an already-imported open find is skipped by a re-run and gets recorded in the app instead. The exports pair finder names with payout amounts, so they live only in the gitignored `data/boe/` directory and are never attached to the tracker.

---

## 2026-08-22 -- `import_rclc_loot()` carries season into its audit detail

Decided directly in conversation (no tracking issue): the Loot Import tab's history view (previously a flat per-item table) was rebuilt to group entries into one row per import event and needed to season-scope that list, but `audit_log` has no season column and `rclc_loot.season` (already written by this same call) has no reference back to which import wrote it -- there's no reliable way to join the two after the fact.

- `import_rclc_loot()`'s `write_audit_log()` call now writes `{summary, season}` as the detail jsonb instead of a bare summary string, since `p_season` is already available in that same function call. One extra field, no new column.
- **Rows written before this migration keep their old plain-string detail and have no season to filter by.** Retroactively backfilling one is not feasible: correlating a specific `audit_log` row back to the exact `rclc_loot` row it came from would require reconstructing insertion-order pairing across two separate id sequences, which is fragile enough (and unverifiable after the fact) that it was ruled out rather than attempted. The history view surfaces these under an explicit "Unknown season" bucket instead of guessing one, so nothing silently disappears or gets misattributed to whichever season happens to be active now.
- This changes what "Loot Imported (RCLC)" actions render as on the general Audit Log tab too (`formatAuditDetail()` flattens the new `{summary, season}` object into "Summary: ..., Season: ..." instead of the old bare string) -- accepted as a minor side effect of the same detail column, not worth a separate code path just to preserve the old rendering for one action type.
- Implemented in `20260822163718_import_rclc_loot_audit_season.sql`.

---

## 2026-08-22 -- `restrict_players_self_update_to_bonus_roll()` trigger missed the `is_site_admin()` catch-up

Decided directly in conversation (no tracking issue): a site admin with no `team_members` row on Hellfire and no `guild_officers` row hit a 400 on every `players` PATCH while running the Reports tab's bulk Raider.IO tier sync (`syncRosterTierCounts()`) against that team -- the RLS policy on `players` already allows `is_site_admin()` through (per the 2026-08-15 sweep below), but this trigger is a hand-mirrored copy of that predicate living in a separate function, not a `CREATE POLICY` statement, so the 2026-08-15 sweep's own audit (which looked for officer-write policies) never touched it.

- `is_site_admin()` added to the trigger's bypass check, alongside the existing `my_team_role`/`is_guild_officer()` clauses, matching the RLS policy it's meant to mirror.
- `20260809220657_players_bonus_roll_target.sql`'s own comment already flagged this exact drift risk ("if that policy's predicate changes, update this to match... starts getting wrongly blocked here") -- it just wasn't caught when the 2026-08-15 sweep landed.
- Implemented in `20260822194907_players_self_update_trigger_site_admin.sql`.

---

## 2026-08-17 -- `generate_priority_order()`: `avg_existing_rank` fairness tiebreaker

Decided directly in conversation (no tracking issue), following on from the Suggest Order re-click fixes (3.60.13/3.60.14 -- see CHANGELOG): those fixes only ever nudged the #1 slot away from someone who already held rank 1 on another item, and only on a manual re-click. Two gaps remained: every OTHER rank in a suggested list (not just #1), and every FIRST click, still ignored how much priority a candidate already carried across the rest of the priority order -- and nothing corrected the opposite failure mode either, where a consistently lower-scoring raider could sit near the bottom of _every_ list, every time, since two equally-unstacked candidates just fell back to raw score.

- **One metric handles both directions**, rather than two separate mechanisms: `avg_existing_rank`, each candidate's average `rank` across every OTHER item/track they're currently placed on this season (excludes the row for the exact item+track being generated, so a stale self-reference from the row about to be replaced doesn't count against them). Sorted descending with nulls first -- a great average (near 1, already well-prioritized) sorts later here; a poor average (10+, habitually low) sorts earlier, a genuine boost; no placements at all (null) sorts earliest of all, since that candidate has the least existing priority of anyone.
- **Considered and rejected**: a coarse rank-1/2/3-only weighted bucket sum (rank 1 = 3 points, rank 2 = 2, rank 3 = 1, rank 4+ = 0). Caught in review before shipping -- it only ever discouraged stacking at the very top and treated every rank below 4 identically, so it couldn't distinguish "always rank 10" from "never placed at all," and did nothing for the "boost the habitual bottom-dweller" half of the ask.
- **Slotted as a new hard sort tier, positioned after tier-piece catch-up (`tier_rank`) and before raw performance score** -- it only breaks ties among candidates who are already equally deserving (same wishlist tag, same tier-piece need). It never overrides an actual BiS/tier need with a fairness nudge; a BiS pick with heavy existing load still outranks a Good-tier pick with none.
- **Purely an internal sort factor, not a new output column** -- `CREATE OR REPLACE` (not `DROP FUNCTION`) since the return shape is unchanged, so `check_priority_order_drift()`'s hardcoded ordinality column list needed no update this time (contrast the 2026-08-11 entry below, where adding `wishlist_status` as an output column did require that).
- Implemented in `20260817135343_generate_priority_order_existing_load.sql`. New tests in `tests/rls/priority-existing-load.test.js` cover: no-placements beats holding rank 1 elsewhere; a poor average beats a great average; the current item/track's own stale row is excluded from its holder's average; wishlist tier always wins regardless of existing load.

---

## 2026-08-15 -- `wishlist_setup_status()` function for the Discord bot's missing-data nudge

Tracking issue: [katogaming88/wga-raid-bot#8](https://github.com/katogaming88/wga-raid-bot/issues/8). The bot needs to know, per team, which active raiders are missing a wishlist entirely, missing a BiS source link, or have a wishlist with rows still missing a real BiS pick, so it can DM them without an officer manually checking. Two things were decided:

- **The bot connects directly with the service-role key**, not through a new web-app endpoint. The bot repo doesn't yet have a Supabase dependency, but it's the simplest option -- no new endpoint to build/deploy/auth in this repo, and it matches where the app already is (fully Supabase-native, GAS retirement complete). Revisit if a second bot-facing use case appears and a proper API surface starts to pay for itself.
- **`missing_bis_rows` reproduces `wishlistCompleteness()`'s "missing a real BiS pick" rule** (`js/wishlist.js`, #690) rather than a simpler "every slot has some tag" check. Confirmed with a live example (WISHLIST 100% (45/45), but 5 slots with no actual BiS-status pick) that the simple check would have missed entirely -- everything Good/OK-tagged reads as "done" even though the BiS List silently falls back to a non-BiS pick. The port includes the Finger/Trinket sibling-mirroring rule, the one-hand-weapon-makes-Off-Hand-required rule (both the raider's own tag and the officer's `bis_items` pick), and `wishlistOfficerRowBuckets`'s greedy legacy-row assignment (explicit `bis_items.slot` claims its row first, unslotted legacy rows fall back to their catalog slot's first open row in `id` order).
- **No shared source with the client-side logic** -- same accepted tradeoff as `wishlistOfficerRowBuckets`'s own "own copy" comment. If `wishlistCompleteness()` changes, `wishlist_setup_status()` needs a matching update or the bot's nudges will drift from what the Wishlist tab actually shows.
- Implemented in `20260815162755_wishlist_setup_status_bot.sql`.

---

## 2026-08-15 -- `is_site_admin()` OR'd into every remaining officer-write policy

Decided directly in conversation (no tracking issue): a site admin without a `team_members` row on a given team hit RLS write rejections there -- surfaced live as "new row violates row-level security policy for table player_wcl_season_perf" when fetching WCL performance for Hellfire from an admin session with no officer role on that team. `is_site_admin()` was already OR'd into most officer-_view_ policies (`item_preferences`, `audit_log`, `team_members`) but had never been extended to the officer-_write_ policies on ten tables: `players`, `attendance`, `bis_items`, `item_preferences` (note-clear UPDATE), `player_wcl_season_perf`, `priority_order`, `rclc_loot`, `scoring`, `streamers`, `team_raid_progress`.

- **Full sweep, not a single-table patch.** Given the choice between fixing only `player_wcl_season_perf` (the table that actually errored) or auditing every officer-write policy for the same gap, went with the full sweep -- the same silent rejection would have resurfaced the next time an admin touched a different table on a team they hadn't personally claimed a character on.
- **Deliberately distinct from the `is_guild_officer()` (#607) scoping.** Guild officer access is narrower by design -- excluded from approvals, season settings, priority generation, and loot import (see the 2026-07-30 guild-officer-tier decision below). `is_site_admin()` carries no such carve-out anywhere else in the schema; every other officer-gated policy already passes a site admin unconditionally, so the write policies were simply catching up to that existing convention, not establishing a new one. `priority_order`/`rclc_loot` in particular now admit `is_site_admin()` while still correctly excluding `is_guild_officer()`.
- **Reverses part of the 2026-08-10 `item_preferences` decision below**, which deliberately left the note-clear UPDATE policy scoped to `my_team_role` only ("broadening write access... wasn't asked for and wasn't touched"). It's asked for now.
- Implemented in `20260815010941_site_admin_officer_write_policies.sql`.

---

## 2026-08-12 -- `update_own_signup()`/`get_own_signup()`: don't reset status on a no-op edit, and use the live roster as source of truth once added

Decided directly in conversation (no tracking issue): `update_own_signup()` unconditionally reset an `'approved'`/`'added'` signup back to `'pending'` (clearing `approved_player_id`/`reviewed_*`) on _every_ edit call, even one that changed nothing. Confirmed live -- Khaosmagi (Mage/Arcane, already on the roster as Mage/Arcane) opened their already-added signup and hit Submit without changing anything, and it bounced back into the officer review queue with nothing to actually review. A second, related bug surfaced in the same conversation: `get_own_signup()` (the read side, used to pre-fill "Edit signup") only ever read the signup's own stored snapshot, never the live `players` row -- confirmed live when an officer renamed a roster player directly (Noctrana -> Raintotem) and the raider's own edit form kept showing the old name.

- **Root cause for both**: once a signup is `'added'` (linked via `approved_player_id` to a real `players` row), that row -- not the signup's own stored columns -- is the actual source of truth for name/class/spec, since it's the one thing an officer can still edit independently afterward (Roster tab). Nothing kept the two in sync.
- **`get_own_signup()` fix**: for an `'added'` row, left-joins to the live `players` row via `approved_player_id` and prefers its `name_realm`/`class_spec_id` over the signup's own stored snapshot. `off_specs`/`player_note`/`main_swap`/`swap_from_name_realm` have no roster equivalent to go stale against, so those still come from the signup row as before. A pending/approved-not-yet-added signup has no linked player yet, so it's unaffected -- still reads its own stored values.
- **`update_own_signup()` fix**: before writing, compares the incoming values against _current truth_ -- the live player (via `approved_player_id`) when one exists, the signup's own stored snapshot otherwise -- and only resets `status`/`approved_player_id`/`reviewed_*`/`signup_officer_note` if something actually differs. Getting this right required using the _live_ player as the comparison baseline, not the signup's stored snapshot: if an officer had manually changed the roster since the signup was added, comparing against the stale snapshot would let a raider "no-op" back to values that no longer match the roster (silently contradicting the officer's manual change), while comparing against the live row correctly still treats that as a real edit needing review. Matching the _current_ live state, even if it differs from what the signup itself last recorded, correctly counts as a no-op.
- Implemented in `20260812045902_update_own_signup_noop_skip_status_reset.sql`. New tests in `tests/rls/own-signup.test.js` cover both the no-op skip and the live-vs-stale-snapshot distinction directly.

---

## 2026-08-11 -- `generate_priority_order()`: return raw `wishlist_status`, not pre-formatted text

Decided directly in conversation (no tracking issue): the Priority Order editor showed hardcoded "Wishlist: Good"/"Wishlist: OK"/"Wishlist: Catalyst Only" text, ignoring a team's own custom wishlist status label overrides (`team_settings.config.wishlistStatusLabels`) that every other wishlist display on the site already respects.

- **Split the wishlist tier out of `status_label` into its own raw `wishlist_status` column** (`bis`/`good`/`ok`/`catalyst`/`null`) instead of baking display text into the SQL function -- the client (`js/tabs/tab-priority.js` `prioEditRenderList()`) now builds the label itself from `WISHLIST_LABEL_DEFAULTS` + `labelOverrides`, the same pattern `buildPriorityNotesTab()` already uses. `bis`/untagged still render no label at all, unchanged -- BiS is the default "really keeping this" case, only a sidegrade tag gets called out.
- **Adding a column required `DROP FUNCTION` before recreating** -- `CREATE OR REPLACE FUNCTION` cannot change an existing function's return type/shape in Postgres. The drop also wipes grants, so they're explicitly re-applied in the same migration (officer/team_leader/site_admin only, matching the original 20260710130000 migration).
- **Found and fixed a real bug the column addition exposed**: `check_priority_order_drift()` called `generate_priority_order()` via `WITH ORDINALITY AS t(player_id, name_realm, role, weighted_total, status_label, ord)` -- a hardcoded positional column list sized for the old 5-column shape. The new 6th column silently shifted the real ordinality value onto `wishlist_status`'s text, scrambling the "current top 3" comparison instead of erroring. Caught by `tests/rls/priority-order-drift-check.test.js` failing after the column was added -- not something a manual `psql` spot-check against `generate_priority_order()` alone would have surfaced, since that function's own output was correct.
- Implemented in `20260811122020_priority_order_raw_wishlist_status.sql`. `tests/rls/priority-wishlist-ranking.test.js` updated to assert `wishlist_status` directly instead of substring-matching `status_label`.

**Second, related change, same migration:** live case reported -- Torbjorn (tagged 2nd Choice) ranked above Katorri (tagged BiS) on Gebbo's Bottomless Bag when generating a Heroic priority order. Root cause was two separate things:

- Wishlist status only ever affected ranking as a **multiplier on `raw_score`**, not a hard sort tier, for regular (non-tier-token) items -- a well-performing 2nd Choice raider could out-rank a lower-performing BiS raider. Tier tokens already avoided this via `bis_match_rank`, a binary BiS-vs-sidegrade sort tier ahead of score. **Generalized this into `wishlist_rank`**, a 3-way hard tier (BiS/untagged-bis-pick > Good > OK/Catalyst, tied) applied to every item, checked before `weighted_total` in the `order by`. Tier tokens keep their existing binary split unchanged -- `tier_pieces_equipped` catch-up is a stronger, more specific signal there than a 3-way wishlist split would add.
- Separately, no one on the team had a `scoring` row for the current season at all (`MID2`) -- the #264 "Fetch WCL Performance" seed step (`_seedScoringFromSeasonPerf()`, `js/tabs/tab-season.js`) hadn't been run yet this season transition, so every `raw_score` was `NULL` and the observed order was an arbitrary tie-break, not a real score comparison. Running it seeded most of the roster correctly; that upsert call had no error handling at all (fire-and-forget with no `.then`/`.catch`), so a real failure there would have been completely silent -- added a `.catch`-equivalent `console.error` so a future failure is at least visible, even though this particular run succeeded once retried.
- New tests in `tests/rls/priority-wishlist-ranking.test.js` assert the tiering directly: a lower-scored BiS raider outranks a higher-scored Good raider, OK/Catalyst tie and fall back to score between each other, Good outranks OK regardless of score.

---

## 2026-08-10 -- `submit_bis_link()`: block a second submission while one is pending

Decided directly in conversation (no tracking issue): a raider could resubmit a BiS Source link repeatedly with no guard, piling up duplicate pending `bis_requests` rows in the officer review queue for the same character.

- **Enforced at the RPC, not just the UI.** `submit_bis_link()` is `SECURITY DEFINER`, granted to `anon` (the form runs unauthenticated on the public roster page, per the function's original comment) -- the client never had a reliable way to know its own pending status anyway, since raiders have no read access to `bis_requests` (officer/site-admin only). Added a `raise exception` guard before the insert rather than adding raider-facing read access + client-side hiding, keeping the fix scoped to the actual reported problem.
- **Mirrors `flag_bis_list_changed()`'s existing dedupe** (`20260726101533_flag_bis_list_changed.sql`), which already no-ops a re-flag of the same still-pending link -- this is the equivalent guard for a genuinely new submission.
- **Client now surfaces the RPC's actual error message** (`js/common.js` `submitBiSForm()`) instead of a generic "Failed to submit" -- raiders see exactly why (already pending, submissions closed, blank link), all of which the function already raised as distinct exceptions.
- Implemented in `20260810224022_submit_bis_link_block_duplicate_pending.sql`. Covered by `tests/rls/submit-bis-link.test.js` (rejects while pending, succeeds with none pending, succeeds again once the prior request is resolved).

---

## 2026-08-10 -- `item_preferences`: extend read access to site admin / guild officer

Decided directly in conversation (no tracking issue): a site admin (assuming the guild officer tier too) couldn't see another team's raider wishlist tags at all -- `item_preferences` was missed when guild-officer tier (`20260730113259_guild_officer_tier.sql`) extended cross-team view access to `audit_log`/`team_members` read.

- **Same "view-only" category as `audit_log`/`team_members`**, not the "denied" category (approvals, season settings, priority generation, loot import -- actions a guild officer is deliberately excluded from). Reading a raider's wishlist tags is passive visibility, not an action, so it follows the `audit_log`/`team_members` precedent: `alter policy "Officers read item_preferences" ... using (... or is_site_admin() or is_guild_officer())`.
- **The officer UPDATE grant (note-clear) was deliberately left scoped to `my_team_role` only**, not extended the same way -- the read gap was the reported problem; broadening write access to a table that already has a narrow, only-recently-added officer write path wasn't asked for and wasn't touched.
- Implemented in `20260810214342_item_preferences_site_admin_guild_officer_read.sql`. Covered by 2 new cases in `tests/rls/item-preferences.test.js` (site admin and guild officer both see a team-1 raider's row).

---

## 2026-08-10 -- `generate_priority_order()`: match wishlist tags by item_id, not slot = null

Found while investigating an unrelated question about an orphaned `item_preferences` row on a raider's profile: `generate_priority_order()`'s wishlist CTE (`20260720165552_priority_wishlist_ranking.sql`) has filtered `ip.slot is null` since it shipped 2026-07-20. That was a no-op at the time -- every real item's row had `slot = null` unconditionally, only placeholder (Other Sources) rows carried a slot. Two later features started writing an explicit slot on real items too and neither updated this function: Finger/Trinket disambiguation (#623, 2026-08-01) and the Weapon/Off Hand dual-wield fix (#673, 2026-08-08).

- **Real-world impact:** since 2026-08-01/08-08 respectively, any status a raider tagged on a Finger 1/Finger 2/Trinket 1/Trinket 2/Weapon/Off Hand item was invisible to priority-order generation -- including `pass`. A raider explicitly passing on one of these items was silently still eligible to be suggested for it. Caught live on one raider (Torbjorn) whose four `pass`-tagged weapons were, in practice, only still excluded because his _pre-disambiguation legacy rows_ (the ones the bug actually read) happened to still exist untouched.
- **Fix:** match on `item_id` alone (drop the slot filter). Since the same `item_id` can now carry more than one row per player (one per disambiguated row it's eligible for -- e.g. a one-hander tagged differently for Weapon vs. Off Hand), collapse to a single best status per player via a ranked `array_agg`. "Best" = most favorable to candidacy, matching the existing multiplier order (bis > good > catalyst > ok > pass/excluded) -- a raider who wants an item in _either_ hand/finger/ring slot is still a genuine candidate for it; only a raider who passed on _every_ row for that `item_id` is excluded.
- **Rejected:** trying to resolve which physical slot a drop "is" and only reading that row's status -- the schema has no notion of which equip slot a specific drop instance will occupy (a one-hander can go in either hand), so there's no principled way to prefer one row over the other except by favorability.
- Implemented in `20260810163045_priority_order_wishlist_slot_aware.sql`. Covered by 4 new cases in `tests/rls/priority-wishlist-ranking.test.js` (explicit-slot status now counted, pass-on-explicit-slot still excludes, best-of-two-hands wins over a pass in the other, all-rows-pass still excludes).

---

## 2026-08-10 -- `item_preferences`: officer can clear (not edit) a raider's note

Decided directly in conversation (no tracking issue): some raiders were leaving redundant/noisy `item_preferences.note` text (e.g. restating "BiS" when the status tier already says so), and the Priority > Notes sub-tab had no way to clean that up -- officers could only read notes, not touch them.

- **Narrow officer UPDATE policy** (`my_team_role(team_id)` officer/team_leader, same predicate as the table's existing officer read policy) plus a restrict trigger, following the now-established shape from `bis_items.obtained` and `players.bonus_roll_encounter_id`: the policy alone only scopes _which row_, so the trigger locks down _what_ the write can do.
- **Stricter than the `obtained`/`bonus_roll_encounter_id` precedents on purpose**: those only restrict _which column_ changes; this restricts the column _and_ the value -- an officer-driven update must set `note` to `NULL`, nothing else. The feature is "clear a note," not "edit a note," and locking the value prevents an officer from quietly rewriting a raider's stated reasoning.
- **Owner-exemption branch reused verbatim** from `restrict_players_self_update_to_bonus_roll()`: `current_user <> 'authenticated'` (service role / SQL Editor / migrations) OR `is_own_player(player_id)` bypass the restriction entirely, so a raider's own existing full-column-freedom self-service policy on this table is untouched -- only a non-owning actor (reaching the row through the new officer policy) is restricted to the note-clear.
- Implemented in `20260810160841_item_preferences_officer_clear_note.sql` and `js/tabs/tab-priority.js`'s `clearWishlistNote()` (Notes sub-tab). Covered by `tests/rls/item-preferences.test.js`.

---

## 2026-08-09 -- `players.bonus_roll_encounter_id`: self-service Bonus Roll target, informational only

Decided directly in conversation (no tracking issue): raiders wanted a way to declare which current-raid boss they're planning to spend their weekly Bonus Roll on until they get the item(s) they're after, so officers have a heads-up when making in-raid loot calls. Split into two pieces up front -- a live in-game addon flag (RCLootCouncil_PriorityLoot's `nonTradeables`-based "already bonus-rolled this pull" column, shipped separately, addon-only) and this web-app piece: a forward-looking planning declaration, not live combat data.

- **Single nullable `players.bonus_roll_encounter_id`** (FK to `raid_encounters`, `on delete set null`) rather than a new table -- one active target at a time, matching how the real Bonus Roll mechanic works (one boss per week). Deliberately **not** fed into `generate_priority_order()` -- a coin doesn't guarantee a win, and mixing "spent real currency" into the same ranking math as tier-piece-count/wishlist-status felt like a different kind of signal. Purely informational: an officer badge (`.tag-bonus-roll`, Roster tab) and a self-service dropdown on the raider's own profile.
- **Narrow self-service UPDATE policy** (`is_own_player(id)`, same predicate as `streamers`/`item_preferences`/`bis_items.obtained`) plus a restrict trigger, since the policy alone only scopes _which row_, not _which column_ -- without it a raider could touch any column on their own `players` row through this policy. The trigger's exemption went through two iterations, both found via the full RLS test suite rather than assumption: it originally checked `my_team_role() = any(['officer','admin'])`, copied from a stale reading of the `players` table's own write policy (the real predicate is `['officer','team_leader']` OR `is_guild_officer()`, changed by an earlier role-rename migration). Settled on `current_user <> 'authenticated'` (covers any privileged/non-PostgREST write, including `archive_current_season()` -- SECURITY INVOKER, so `current_user` never actually changes inside it, meaning the _only_ thing that exempts it is matching the live officer/team_leader/guild-officer predicate exactly) OR that same live predicate.
- **Dropdown data (`raid_encounters`, joined to `raid_zones`) is fetched unfiltered by season and filtered client-side** at render time against `resolveSeasonView()`, not the hardcoded `CURRENT_SEASON` item-catalog-tier constant -- caught live: the first version filtered server-side by `CURRENT_SEASON.code`, which doesn't match a team's actual configured `raid_zones.season`, and also fires before `DATA.seasonView`/`seasonName` exist yet during bootstrap (both wrong, for two different reasons). Matches `isItemInSeasonScope()`'s existing "fetch once, filter at use time" split.
- **Found and fixed a real duplicate-boss-name data issue along the way** (unrelated to this feature's code): two `raid_zones` rows both containing an encounter named "Nymrissa Wavecaller" -- one the live zone (wcl_zone_id 53), one a stale PTR-era zone id (57) for the same mini-raid boss. Deleted the stale `raid_zones` row directly (cascades through `raid_encounters`/`team_raid_progress`); no rows referenced it yet, confirmed via read-only query before deleting.
- Implemented in `20260809220657_players_bonus_roll_target.sql`, `js/bonusRoll.js` (new, index.html-only), and `js/tabs/tab-roster.js`'s Roster tab badge. Covered by `tests/rls/players-bonus-roll-target.test.js` and `tests/frontend/bonus-roll-target.test.js`.

## 2026-08-08 -- `generate_priority_order()`: rank true tier-token BiS holders ahead of sidegrade taggers

Decided directly in conversation (no tracking issue), a follow-up to #651's tier-piece-count weighting (`20260804140751_tier_pieces_priority_weighting.sql`). That change ranked candidates for a tier-token drop purely by how many tier pieces they already have equipped -- so a raider who only tagged this specific token as a sidegrade (Good/OK/Catalyst Only) could still outrank a raider with this exact token tagged as their actual BiS, if the sidegrade tagger happened to be closer to a 2pc/4pc bonus. Kat wants raiders to keep getting set bonuses quickly, but not at the expense of handing a token to someone who's going to replace it later.

- **New `bis_match_rank` sort key**, slotted in between `status_tier` (bench/trial) and the existing `tier_rank` (piece count) in the `order by` clause. 0 (best) for a raider with `status = 'bis'` on this token via `item_preferences`, or with no wishlist row at all but a `bis_items` pick for it -- the same "untagged reads as BiS" treatment the existing wishlist score multiplier already gives that case. 1 otherwise. Neutral (0 for everyone) on non-tier items, same pattern `tier_rank` already uses, so ordering elsewhere is untouched.
- **BiS-match dominates, tier_rank only breaks ties among equally-true-BiS raiders.** A raider with this token tagged BiS and 0/5 pieces still outranks a raider one piece away from a set bonus who only tagged it Good -- confirmed as the intended behavior, not a bug, since "is this raider actually keeping the piece" matters more than "how close are they to a bonus."
- **Doesn't touch candidacy** -- the `bis`/`wishlist` CTEs and the `candidates` union/except are unchanged. This only reorders raiders already eligible to appear.
- **Not a hard lock.** The suggested order is still just a default; officers can hand a drop to someone else in raid based on real-time need (e.g. giving it to a raider continuing into Mythic over one only raiding Heroic), same as always.
- Implemented in `20260808212802_tier_priority_bis_match.sql`, function body only -- no schema/RLS change. New coverage in `tests/rls/priority-tier-bis-match.test.js`.

## 2026-08-08 -- `wcl-progression-sync`: extend the cron sync to Heroic, not just Mythic (#629)

Decided directly in conversation, expanding #629's original ask (automate the AOTC date) to the same live pull-count/best-%/kill-date tracking Mythic already gets, since AOTC is really just one derived fact from that same Heroic data.

- **One unfiltered fights query instead of two filtered ones.** #629 flagged that adding a Heroic query would roughly double this job's WCL API usage. Instead, the `reports()` query dropped its `fights(difficulty: 5)` filter in favor of a bare `fights { ... difficulty ... }` and buckets each fight into a Mythic or Heroic `DifficultyAgg` in the same pass -- no extra request/page loop per zone. LFR/Normal fights ride along in the same response and are simply ignored.
- **`team_raid_progress` gained `heroic_pulls`/`heroic_best_pct`/`heroic_report_code`/`heroic_fight_id`** to sit alongside the `heroic_date` column that already existed (added with #285 but never written to by anything automatic -- only the officer-triggered "Fetch from WCL" button computed a Heroic kill date, and only for the AOTC field).
- **No cron write into `team_settings.config.raidProgression`.** #629 flagged that AOTC only exists inside that JSON blob and a cron merge into it would be uglier than a normalized column write. Sidestepped entirely: the public progression card now prefers the _live_ `team_raid_progress` Heroic kill date on a raid's last boss over the officer-typed `raid.aotcDate` field, falling back to it only when the sync hasn't produced one yet. AOTC updates itself the moment the sync sees the kill, with zero risk of a cron job clobbering an officer's manual entry (there's nothing to clobber -- it never writes there).
- **Displayed per-boss, not just used for AOTC.** Each boss row on the progression card now shows a second Heroic line (kill date once cleared, otherwise live pulls + best % remaining, with a report link when the sync found one) -- the same shape the Mythic row already has via `_renderPullsBadge()`, factored into a parallel `_renderHeroicRow()`. Mythic's own "killed" gating (`boss.mythicDate`, config-JSON, officer-confirmed via Save) is untouched -- only the new Heroic row is fully live/unconfirmed, since there's no equivalent manually-saved per-boss Heroic field to prefer it over.
- Implemented in `20260808164225_team_raid_progress_heroic_columns.sql` (schema only) plus a `wcl-progression-sync` function-body change -- no RLS change, existing "Officers write team_raid_progress" policy already covers the new columns.

## 2026-08-07 -- `update_own_signup()`: allow editing an already-`added` signup while its season is still open

Decided directly in conversation (no tracking issue), found from a screenshot: a raider already promoted to the roster (`status = 'added'`) saw a hard "signup details are locked" message even while the team's signup window for that season was still open and other raiders were still submitting.

- **Root cause**: `update_own_signup()` (from #500) locked any `status = 'added'` row outright, treating "already on the roster" as always meaning "the signup window is closed." Those aren't the same thing -- an officer can (and routinely does) promote signups while the season's signup window stays open for everyone else.
- **The season-open check is free**: `get_own_signup()` already only returns an `added` row while its `season` still matches `team_settings.config.activeSignupSeason` -- once an officer moves that setting on, the row stops coming back and the raider gets a fresh form instead. So "the raider is looking at their added signup" and "signups for that season are still open" were already the same fact; `update_own_signup()` just wasn't using it. The fix re-derives the same check server-side (season match) rather than trusting the client.
- **Edit does not touch the live roster directly.** Considered auto-syncing the edited name/class/spec straight onto the `players` row `add_signup_to_roster()` already created, but Kat rejected that -- an officer should still have to approve any change to someone already on the roster. Instead, editing an `added` signup reverts it to `pending` (clearing `approved_player_id`/`reviewed_at`/`reviewed_by`/`signup_officer_note`, same as the existing `approved`-not-yet-promoted edit path from #500) and sends it back through normal officer review + a fresh `add_signup_to_roster()` promotion, which naturally applies the edit via its existing upsert-by-`name_realm` behavior.
- **`approved_player_id` is nulled alongside the status revert** -- required by the pre-existing `season_signups_player_only_when_added` CHECK (only `added` rows may have it set).
- Implemented in `20260807232530_update_own_signup_allow_added_while_open.sql`, function body only -- no RLS or schema change. `docs/RLS.md`'s `update_own_signup` entry and `tests/rls/own-signup.test.js` updated to match.

## 2026-08-06 -- `add_signup_to_roster()`: compute join_date in America/New_York, not the session's UTC current_date

Decided directly in conversation (no tracking issue), found live: pushing Phoenix's pending roster to active in the evening EDT set new characters' `join_date` one calendar day ahead (Aug 6 EDT showed as Aug 7).

- **Root cause**: `add_signup_to_roster()` used bare `current_date` for a new character's `join_date`. Supabase's DB session runs in UTC by default (confirmed: `show timezone` -> UTC), so `current_date` is "today in UTC," not "today in the raid's local timezone." Past roughly 8pm EDT / 9pm EST, UTC has already rolled to the next calendar day. Same class of bug the rest of this codebase already accounts for elsewhere (`import_rclc_loot()`'s `awarded_at`, `mapSupabaseLoot()` in `js/common.js`) -- just missed here since `join_date` is a plain `date` column, not a `timestamptz`, so there was no obvious "at time zone" spot to reach for.
- **Fix**: compute `v_today := (now() at time zone 'America/New_York')::date` once at the top of the function and use it everywhere `current_date` was used -- both the new-character `join_date` insert and the join_date-carry-over guard added earlier the same day (20260806202156), which compared against `current_date` too and inherited the same one-day-early cutoff.
- **Test coverage**: `tests/rls/promotion.test.js` gained an assertion that a newly-created character's `join_date` matches `(now() at time zone 'America/New_York')::date` computed independently in the test -- proves the fix's actual behavior rather than depending on wall-clock luck (the bug is only externally observable as wrong in the roughly-4-hour daily window where UTC and America/New_York disagree on the date).
- **Swept for the same bug elsewhere**: `current_date` only appears in this function's own migration history across the whole `supabase/migrations/` tree -- no other latent instance found.
- **Known pre-existing bad data not covered by this migration**: Phoenix's roster push tonight straddled the UTC midnight rollover before this fix shipped -- 5 of the pushed characters landed with `join_date = 2026-08-07` instead of `2026-08-06` (`Saucewell-Area 52`, `Khaosmagi-Thrall`, `Sullÿ-Thrall`, `Drowzen-Moon Guard`, `Astraoneiros-Area 52`; ids 176/182/185/190/197). Corrected with a one-off `update ... where id in (...)` run directly against production -- the fix only prevents this going forward, it doesn't repair rows already written under the old function.

## 2026-08-06 -- `import_rclc_loot()`: parse track from anywhere in the instance string, not just after the last hyphen

Decided directly in conversation (no tracking issue), found while backfilling Phoenix's missing Sporefall loot history and noticing every imported row showed "Other" instead of its real difficulty in the Loot feed.

- **Root cause**: track parsing assumed every RCLC `instance` string has the fixed shape `"<Name>-<Difficulty>"` and took everything after the _last_ hyphen as the difficulty word (`regexp_replace(instance, '^.*-', '')`). Sporefall is a Mythic Flex raid (15-25 players), and RCLC's instance string for it is `"Sporefall-Mythic - Flexible Raiding"` -- a second hyphen before the flex qualifier. The greedy match consumed through that second hyphen too, leaving `"Flexible Raiding"` as the parsed suffix instead of `"Mythic"`, so `track` landed `null` on every Sporefall row.
- **Fix**: search the whole instance string for `mythic`/`heroic`/`normal` as a standalone word (case-insensitive, `~* '\mword\M'`) instead of assuming a fixed trailing shape. Robust to whatever comes after the difficulty word. Implemented in `20260806214054_import_rclc_loot_flex_track_suffix.sql`, same 3-arg signature -- function body only, no RLS or schema change.
- **Test coverage added**: `tests/rls/rclc-loot-import.test.js` -- nothing tested this function before. Covers the classic `"<Name>-<Difficulty>"` format, the Sporefall flex format (regression case), an unrecognized instance string staying `null` rather than guessing, item/player resolution, the unknown-player archived-stub path, unresolved-item counting, dedupe-by-`rclc_id`, and the officer/team-leader authorization gate.
- **Pre-existing bad data already backfilled manually**, not by this migration: the 10 Sporefall rows already imported to Phoenix before this fix landed had `track = null`. Fixed with a one-off `UPDATE ... where rclc_id in (...)` mapping each row back to its correct track by hand, run directly against production. Nothing else affected -- Sporefall was the only raid using a flex-qualified instance string so far.

## 2026-08-06 -- `archive_current_season()`: wipe placeholder BiS entries too, not just real items

Decided directly in conversation (no tracking issue), found while walking through what "Start New Season" does before running it on Phoenix tonight.

- **Previous behavior (#498)**: the season-end `bis_items` wipe explicitly excluded placeholder rows (`and not i.is_placeholder` in the DELETE) -- items tagged as "Other Sources" (M+/Crafted/Catalyst), which have no real `wow_item_id` and exist purely to flag a slot as covered by something other than a raid drop. Real item picks were wiped; these carried forward untouched.
- **Why that's wrong**: per Kat, every BiS list/wishlist is scoped to a season the same as real items are -- what a raider wants from a Mythic+ vault, or has crafted, can target a completely different slot next tier. There's no more reason to carry a stale placeholder forward than a stale real-item pick.
- **Fix**: dropped the `is_placeholder` exclusion from the DELETE in `archive_current_season()` -- the whole `bis_items` table gets wiped for the active roster on archive, not just the real-item subset. The season-history snapshot (`v_bis_snapshot`) was never filtered by `is_placeholder` in the first place, so nothing changes about what's preserved in `seasonHistory`. Implemented in `20260806210047_archive_season_wipe_placeholder_bis.sql`, function body only -- no RLS or schema change. Confirmation-dialog copy in `js/tabs/tab-season.js` updated to match (previously said "M+/Crafted/Catalyst entries are kept").

## 2026-08-06 -- `add_signup_to_roster()`: carry `join_date` to the new character on a main-swap archive

Decided directly in conversation (no tracking issue), found while walking through what Phoenix's "Start New Season" / pending-roster push would do before running it tonight.

- **Root cause**: same shape as the `team_member_id` fix below (2026-08-03) but a separate gap the original fix didn't cover. On a genuine main-swap (new character name/realm, distinct from the old one), the new `players` row is a plain insert with `join_date = current_date` -- there's no `(team_id, name_realm)` conflict to trigger the on-conflict branch that would otherwise preserve an existing date. Every main-swap silently reset the raider's displayed tenure to "today."
- **Fix**: capture the archived row's `join_date` alongside `team_member_id`, then apply it to the new row only if the new row's `join_date` is still today's date (i.e. it went through the plain-insert path, not the on-conflict reactivation path). Implemented in `20260806202156_add_signup_to_roster_carry_join_date.sql`, same 5-arg signature -- function body only, no RLS or schema change.
- **Reactivating a previously-archived alt as the swap target still lands on the swapped-from date, not the alt's own original history.** The existing on-conflict branch already refreshes a reactivated archived character's `join_date` to today (same as it refreshes `is_trial`) regardless of this fix -- so there was never an "alt's own date" being preserved for this fix to protect. The swap-carry logic runs after that refresh and overwrites the resulting today's-date with the swapped-from date, same as the plain-insert case. Covered by `tests/rls/promotion.test.js`.
- **No backfill.** Unlike the `team_member_id` fix, this doesn't correct any already-processed signups -- Phoenix's roster push happens after this migration ships, so nothing needed fixing retroactively.

## 2026-08-03 -- `add_signup_to_roster()`: carry `team_member_id` to the new character on a main-swap archive

Decided directly in conversation (no tracking issue): found while investigating why a Hellfire officer (Crilynn-Nesingwary, `team_members.role = 'officer'`) lost dashboard access after a main-swap signup archived her old character in favor of a new one (Vellisara-Nesingwary).

- **Root cause**: `add_signup_to_roster`'s `p_archive_player_id` path only set `archived_at = now()` on the old `players` row -- it never moved `team_member_id` (the Discord account / role link) to the newly inserted row for the new character name. The account link was orphaned onto an inactive, archived character; the new active character came in completely unclaimed.
- **Not officer-specific.** Any raider's claimed-character link breaks the same way on a main-swap, officer or not -- confirmed 11 approved-but-not-yet-pushed main-swap signups on Phoenix at the time, one of which (`Ród-Shadowsong <- Hotstreak-Shadowsong`) also carried an officer's link and would have hit the identical failure if pushed to roster before this fix.
- **Fix**: capture the archived row's `team_member_id` before nulling it out, then apply it to the new row only if the new row doesn't already have one (protects the reactivation path, where an existing archived row matching the new name might already carry its own link). Implemented in `20260803230409_add_signup_to_roster_carry_team_member.sql`, same 5-arg signature as `20260726145742_players_backup_tank_healer.sql`, function body only -- no RLS or schema change.
- **Known pre-existing bad data not covered by this migration**: Crilynn/Vellisara on Hellfire still needs a manual backfill (`players.team_member_id` moved from the archived Crilynn row to the active Vellisara row) since the fix only prevents the bug going forward, it doesn't repair signups already processed under the old function.

## 2026-07-31 -- `generate_priority_order()`: bench/trial sort by tier, not by a second score multiplier

Decided directly in conversation (no tracking issue): an officer flagged that a trial DPS could outrank a long-term healer for the same item, which felt wrong even though nothing stops an officer from manually reordering the generated list afterward.

- **Root cause was structural, not a bad constant.** The old design multiplied `role_mult` (Tank 0.50 / Heal 0.75 / Ranged-Melee 1.0) by a second status multiplier (flat 0.85 trial / 0.45 bench for Ranged-Melee, `role_mult * 0.80`/`0.65` for Tank/Heal) to push bench/trial below full-status raiders. A flat 0.85 for trial DPS is higher than a full-status healer's own 0.75, so trial DPS could beat full heal outright. Retuning the constants to fix that (and the analogous trial-vs-full-tank case) while also preserving trial-lighter-than-bench and dps>heal>tank ordering within each tier turned out to have no solution wider than a razor-thin band -- one shared multiplicative score can't encode two independent orderings (status tier, and role-within-tier) at once.
- **Sort by tier first, role/score second, instead.** `status_tier` (0 full / 1 trial / 2 bench, bench taking precedence if a player is somehow both) is now a pure `order by` key, not a score input. No bench/trial raider of any role can outrank a full-status raider by construction, regardless of role weights -- no constant-tuning needed.
- **Status no longer discounts `weighted_total` at all.** A bench/trial raider's score is `raw_score * role_mult` (plus the existing item-ownership and wishlist multipliers), identical math to a full-status raider. Officers now see a trial/bench raider's real weighted score; status only changes which tier they sort into. This removed the old `BENCH_ROLE_MULTIPLIER`/`TRIAL_ROLE_MULTIPLIER`/flat bench/trial constants entirely -- one less set of magic numbers to retune later.
- Implemented in `20260801032445_priority_tier_bench_trial.sql`, replacing `generate_priority_order()` from `20260710130000_priority_generator.sql`/`20260720165552_priority_wishlist_ranking.sql`. No RLS or schema change -- function body only.

## 2026-07-30 -- Guild Officer access tier (#607): standalone grant (`guild_officers`), full on players/attendance/bios, view-only elsewhere, approvals/settings/priority-gen/loot-import stay blocked

Implements [#607](https://github.com/katogaming88/WGA-Raid-Hub/issues/607): elevated (not full) cross-team access for people with genuine guild-wide authority -- e.g. a Guild Master who raids on one team but isn't part of that team's own officer/team_leader roster and may still need to step in and resolve issues on any team.

- **Standalone grant, not derived from `team_members.role`.** Considered and rejected: "anyone who is `officer`/`team_leader` on at least one team also gets this on every other team." That doesn't cover the actual motivating case -- a Guild Master with no team-officer role anywhere still needs the access, and conversely a team's own officer shouldn't automatically get elevated rights on every other team just by virtue of running their own roster. Went with a new `guild_officers(id, discord_id, auth_user_id)` table instead, structurally identical to `site_admins` and managed the same way (grant/revoke by Discord ID from `admin.html`'s new Guild Officers tab, `is_site_admin()`-gated).
- **New `is_guild_officer()`**, guild-wide, no `team_id` param, mirroring `is_site_admin()` exactly -- a fifth, orthogonal tier alongside the [#294](https://github.com/katogaming88/WGA-Raid-Hub/issues/294) vocabulary (raider/officer/team_leader/site_admin), not a value squeezed into `team_members.role`.
- **Full access** (OR'd into existing officer-write policies, plus `write_audit_log()` so those writes' self-logging doesn't fail): `players`, `attendance`. Also `set_guild_officer_bios()` -- a deliberate reversal of the 2026-07-26 decision that only `is_site_admin()` should write guild-wide bios. That reasoning was specifically about a _single team's own_ leader having no natural authority over guild-wide content; a guild officer, by definition here, represents genuine cross-team leadership, so the exclusion doesn't apply to this new tier.
- **View-only**: `audit_log` SELECT gets `OR is_guild_officer()`, same for `team_members` SELECT (the Roster tab's Discord Claims panel reads it). The four officer report views and `priority_order` SELECT needed **no RLS change at all** -- both were already public-read/cross-team-readable; the view-only requirement for those was purely a frontend gating problem (hide the edit/regenerate controls), not a database one.
- **Deliberately excluded, no RLS change**: `bis_requests`, `mplus_exclusion_requests`, `season_signups`, `self_received_requests` (approvals), `team_settings` (season settings), `priority_order` write policy (generation/editing), `rclc_loot` write policy (loot import), `team_members` write policy. `is_guild_officer()` is never OR'd into any of these -- a guild-officer-only caller is denied by RLS exactly like a raider, independent of whatever the frontend renders.

## 2026-07-29 -- `items.main_stats`: array, spec-scoped filtering, Trinket/Weapon/Off Hand only

Decided directly in conversation (no tracking issue): filter Wishlist/BiS-grid Trinket/Weapon/Off Hand rows by whether the raider's spec can use the item's main stat, same as `items.armor_type` already gates the armor rows.

- **Array, not a single value** -- nullable jsonb, e.g. `["AGILITY","INTELLECT"]`, mirroring `secondary_stats`'s shape/semantics (`null` = not yet backfilled, `[]` = confirmed stat-less/universal). Necessary because this expansion's itemization lets one item roll several usable main stats at once (e.g. a Mail shoulder both a Hunter and an Elemental Shaman can use).
- **Backfilled by `scripts/fetch-item-stats.js`** (extended, not a new script) -- Blizzard's `preview_item.stats[].type.type` already yields clean `STRENGTH`/`AGILITY`/`INTELLECT` values; the Wowhead PTR fallback needed a second parsing path since Wowhead marks primary stats with numeric comment codes (`<!--stat5-->` etc), not the plain-text stat names secondary stats use.
- **Falls back to the item's Equip:/Use: effect text when there's no raw stat entry at all** -- many raid trinkets (procs/on-use effects) carry their stat restriction only in the effect description (e.g. Hex Lord's Dooming Idol drains/restores Intellect via its proc, with no stat line on the tooltip). Blizzard consistently names the exact stat(s) in that text when a trinket is genuinely restricted, and uses generic phrasing or lists all three when a trinket is meant to be universal -- confirmed empirically against several current-tier trinkets, so this only ever narrows `main_stats`, never over-filters a universal proc.
- **Filter scoped to Trinket 1/2, Weapon, Off Hand only** -- Neck/Back/Wrist/Finger never roll a main stat in this expansion's itemization, so they're intentionally left unfiltered rather than gated on data that will always be absent.
- **Keyed by spec, not class, for the lookup** -- `specMainStat(class, spec)` in `js/common.js`, not a flat `spec -> stat` map -- because Death Knight's "Frost" spec (Strength) and Mage's "Frost" spec (Intellect) are the same string with different meanings. Druid/Monk/Paladin/Shaman (main stat varies across all their specs) and Demon Hunter's Devourer tank spec (Intellect, unlike Havoc/Vengeance's Agility) get per-spec overrides; every other class/spec resolves from a flat per-class stat.

## 2026-07-26 -- `players.is_backup_tank`/`is_backup_healer`: independent, non-exclusive, always-on flags

Decided directly in conversation (no tracking issue): a way for officers to mark designated backup tanks/healers on the roster.

- **Multiple raiders can hold either designation at once** -- no single-holder exclusivity, no auto-clearing a previous holder. Same shape as `is_trial`/`is_bench`: independent booleans, no cross-player bookkeeping.
- **Not restricted to a player's current role** -- a Melee DPS with a tank offspec can be flagged Backup Tank. The columns carry no role check, client or server side.
- **Always available, no feature flag** -- unlike Bench (gated by `featureEnabled('bench')`), every team gets both toggles unconditionally.
- **Public badge, same visibility as Trial/Bench** -- shown on the profile page (shared by index.html and officer.html's inline render) and as a status tag in the officer roster table. Not shown on the public roster table, since Trial/Bench aren't either.
- **Threaded through `add_signup_to_roster()` at promotion time**, not stored on `season_signups` -- same pattern `is_trial` already uses, since there's nothing on a signup itself to derive a backup-role designation from (no smart default, unlike Trial's "new character, not a main-swap" heuristic).
- **Adding the two trailing parameters produced a second, distinct function overload** rather than replacing `add_signup_to_roster()` in place -- confirmed against a local `db reset`, which left the old 3-arg and new 5-arg signatures both callable. The migration explicitly drops the old overload and re-grants the new one (`authenticated` only, revoked from `anon`/`public`) rather than relying on `CREATE OR REPLACE` to carry grants forward, since a genuinely new function doesn't inherit them and Postgres grants EXECUTE to `PUBLIC` by default.

---

## 2026-07-26 -- Guild Officer Bios move to `site_settings`, gated by `is_site_admin()`

Decided directly in conversation (no tracking issue): Guild Officer Bios (#577/#586) had been stored in `team_settings.config.guildOfficerBios`, which is scoped per team_id -- a bio saved on one team's site never showed up on another's, even though the guild's officers are the same people regardless of which team's site you're viewing.

- **Moved to `site_settings.guild_officer_bios`** (a new jsonb column on the existing guild-wide singleton table added for maintenance mode, #245) -- same shape/RLS/public-read pattern as `maintenance_mode`, no new table, no new RLS policy needed (the table's existing "Public read site_settings" `using (true)` policy and base grant already cover it).
- **Write access gated by `is_site_admin()`**, not `my_team_role(team_id) = 'team_leader'` -- a team's own leader has no natural authority over guild-wide content. New `set_guild_officer_bios()` RPC mirrors `admin_set_maintenance_mode()`'s shape exactly (`SECURITY DEFINER`, `is_site_admin()` check, its own `write_audit_log()` call).
- The officer editor (`officer.html`'s Bios tab) still shows the current Guild bios to any officer, read-only, with the add/save/reorder controls disabled and a note shown when the logged-in user isn't a site admin -- rather than hiding the section outright, so a non-admin officer can still see who's listed.
- Existing data backfilled from whichever team had a non-empty `guildOfficerBios` (only one did), then that now-dead key stripped from every team's `team_settings.config`.

---

## 2026-07-25 -- `incoming_roster` view exposes `swap_from_name_realm`

Decided directly in conversation (no tracking issue) while building the signup-time "who else already plays this class" feature: a returning roster member who submits a genuine main-swap to a _different_ character name would otherwise show up twice in that comparison -- once under their current roster character, once under the new incoming one -- since the client had no way to know one supersedes the other.

- **Added `s.swap_from_name_realm` to the `incoming_roster` view's column list** (appended at the end, not inserted mid-list -- `CREATE OR REPLACE VIEW` can only add trailing columns without erroring). Not a security change: character names are already public everywhere else in this app (roster, bios, loot log); the view's existing officer-only boundary (`player_note`, `signup_officer_note`, `reviewed_at`, `reviewed_by`, `off_specs`, `main_swap`, `submitted_at`) is unchanged.
- Client-side (`js/signup.js`'s `signupClassmatesPool()`), an incoming row's `swapFromNameRealm` now excludes that name+realm from the roster half of the comparison pool entirely, rather than showing both. A same-name resubmission (no real swap, just resigning under the same character) is handled separately by de-duping on name+realm, keeping the incoming entry.
- Migration (`20260726104522_incoming_roster_swap_from_name_realm.sql`) had to sort _after_ `20260726104514_incoming_roster_public_view.sql` (the view's actual `CREATE VIEW`) -- a real ordering conflict, not just cosmetic drift, since a plain `CREATE VIEW` errors if the view already exists.

---

## 2026-07-23 -- Un-bundles signups from `seasonView` (#549 correction): `signupSeason` keeps its own independent setting

Surfaced during implementation, before #549 shipped: bundling `signupSeason` into `seasonView` (the 2026-07-22 entry below) assumed the two concepts move on the same timeline. They don't. Signups for the next tier routinely open while the current tier is still being raided -- that overlap is the normal case, not an edge case -- but item/BiS/Wishlist scoping is about what raiders should see for tonight's raid. Pointing `seasonView` at the next season to open its signups would have also flipped every raider's Priority tab/BiS grid/Wishlist to that next season's (probably still-incomplete) item catalog mid-raid.

- **`signupSeason` (`team_settings.config.activeSignupSeason`) is un-retired.** Signups keep their own independent free-typed setting, exactly as before #549 touched it -- separate Season Settings card, separate save path, separate RPC/view reads (`submit_season_signup`, `get_own_signup`, `incoming_roster`). None of the DB objects `activeSignupSeason` already touched needed changing; the migration proposed in the original #549 work was never applied to production and was reverted before merge.
- **`seasonView` keeps its full original scope for item/BiS/Wishlist**: the `raid_zones`-sourced dropdown, `isItemInSeasonScope()`/`currentZoneIdsForSeason()` reading `DATA.raidZones` instead of `DATA.raidProgression`, and the four "Show all seasons" checkboxes' retirement all stand as decided in the entry below. Only the "signups read/write `seasonView` directly" clause is reversed.
- **The two settings are allowed to diverge on purpose.** An officer can have `seasonView` unset (raiders see the live season's items) while `signupSeason` already points at the next tier (new recruits get tagged correctly) -- that's the actual intended workflow, not a state to guard against.

[Full discussion -> #549](https://github.com/katogaming88/WGA-Raid-Hub/issues/549)

---

## 2026-07-22 -- Unified `seasonView` setting (#549): replaces `raidProgression`-based item scoping, `signupSeason`, and "Show all seasons"

Surfaced while importing Season 2 (The Venomous Abyss) items ahead of actually switching the team over to it: #535 shipped item-catalog season scoping reading `DATA.raidProgression`, but `raidProgression` is really WCL progress-tracking config (which raids to pull kill/attendance data for), not a good source for "which season's loot to show." There was no way to prep Season 2's item catalog/wishlist/signups while Season 1 was still the live, actively-tracked season without either editing the live `raidProgression` (reshaping what raiders see immediately) or relying on the "Show all seasons" checkbox (shows everything unfiltered, not a specific season). Separately, `signupSeason` (`team_settings.config.activeSignupSeason`) already solved a version of this same problem for signups alone -- a real precedent for "a season you're actively managing, separate from the live raiding season," just reinvented ad hoc and shared with nothing else.

- **A single `team_settings.config.seasonView`, nullable.** Empty/unset resolves to "whichever season is live" (`DATA.seasonName`) -- today's default behavior for everything. Explicit values come from **`raid_zones.season`** (distinct values, e.g. `"Midnight Season 2"`), not a free-typed field and not the JS-constant mechanism #537 proposed (see below) -- `raid_zones` is already the authoritative `wcl_zone_id <-> season` mapping used for WCL progress tracking (#285), so making a season selectable is just adding its `raid_zones` row, a step already required for that tier eventually anyway.
- **One Season Settings dropdown** ("Season your team is planning"), not per-tab toggles.
- **Everything season-scoped reads `seasonView` instead of its own mechanism**: the Priority tab/BiS grid's `isItemInSeasonScope()`/`currentZoneIds()` (`raidProgression`-derived today, #535), the Wishlist's season filter, and `signupSeason` (retired as its own free-typed field -- signups read/write `seasonView` directly). The "Show all seasons" checkboxes are **retired entirely**, not kept alongside the picker -- auditing an old BiS entry means picking that old season by name from `seasonView`, not a separate blanket "show everything unfiltered" toggle.
- **`raidProgression`/`seasonName`/attendance/WCL progress tracking are untouched.** An officer can point `seasonView` at Season 2 to manage signups/wishlist/BiS-prep for it while Season 1 keeps raiding, tracking attendance, and pulling WCL data normally -- these are deliberately decoupled concepts now.
- **Fail-open only applies to the default (unset) case.** Unset resolves to the live season and fails open the way #535 does today (no season tag, or no `raid_zones` rows configured at all, still shows -- an incompletely-onboarded team isn't punished with an empty catalog). An **explicitly** set `seasonView` filters strictly: no `raid_zones` row for that season yet, or zero items/signups tagged to it, means an empty view, not a fallback to "show everything" or a silent default back to the live season. This doubles as the way to verify a new tier's import actually worked -- point `seasonView` at it and watch views go from empty to populated as the import completes.
- **Supersedes part of #537.** That decision's constant was meant to carry `wclZoneId` and "drive both this issue's auto-naming and #535's items/bosses season filter" -- wrong now that the filter reads `seasonView`/`raid_zones.season` instead of a JS constant. #537's actual scope (auto-generating `seasonName`/`signupSeason` display strings from a code+prefix pattern for the "New Season" button) is unaffected; only that one clause is corrected here rather than edited in place (matching how the #455 entry handled correcting stale references in older entries).

[Full discussion -> #549](https://github.com/katogaming88/WGA-Raid-Hub/issues/549)

---

## 2026-07-22 -- Scoping `items` by raid tier (#535): a global `wcl_zone_id` column, not a per-team season label or a per-team override table

`items`/`item_bosses` have no season/tier concept at all -- every item ever imported sits in the same flat catalog forever, and the Priority tab, BiS grid, and Wishlist all list the entire unfiltered catalog. Confirmed while scoping a re-import for Season 2: nothing today would stop Season 1 bosses/items from showing up right alongside Season 2's once imported.

- **`items.wcl_zone_id`, not a free-text `items.season` column.** `items` has no `team_id` -- it's shared across all three teams (Phoenix, Hellfire, Immolation), while each team's own season name (`team_settings.config.seasonName`) is independently officer-typed and could label the same real raid tier differently between teams. A free-text season column on a _shared_ table risks showing/hiding the wrong items for one team. `wcl_zone_id` mirrors `raid_zones.wcl_zone_id` (#285) -- a stable, team-agnostic identifier tied to the actual game content.
- **No per-team override table.** A single global zone ID per item is enough, since the underlying game content is identical across teams -- only each team's _current_ zone selection differs, and that already lives in their own `team_settings.config.raidProgression`. "Current season" for filtering purposes is just whichever zone ID(s) appear in a team's own `raidProgression` right now, with no new season concept to introduce or keep in sync.
- **Filtered by default, with a "Show all seasons" toggle**, not fully hidden. Losing the ability to correct an old BiS entry or look something up during an audit was judged worse than the clutter this fixes.
- **Placeholder items (`M+`/`Crafted`/`Catalyst`) stay exempt from the filter** -- they aren't tied to a raid zone at all.
- **Rollout covers three places, not just the Priority tab that prompted this**: the Priority tab's item picker/boss filter/Unmanaged Items, the BiS 16-slot grid editor, and the raider Wishlist's per-slot item buckets. Officer loot import is unaffected either way since it matches pasted loot by item name, not a filtered list.

[Full discussion -> #535](https://github.com/katogaming88/WGA-Raid-Hub/issues/535)

---

## 2026-07-22 -- Season naming driven by a shared code constant, not free-typed per team (#537)

`seasonName`/`signupSeason`/`seasonCodePrefix`/`seasonDisplayPrefix` are all officer-typed free text stored independently per team in `team_settings.config`. All three teams raid the same real-world tier at once, but nothing enforces their season-name strings actually match -- and every downstream `season` column (`rclc_loot`, `priority_order`/scoring, `season_signups`) is a plain string-equality check against whatever got typed.

- **A single JS constant Kat updates once per real-world tier, not a DB reference table or a free-typed field.** Same manual-per-tier-edit workflow already used for `scripts/fetch-items.js`'s hardcoded zone ID -- every team's "New Season" button reads and applies the same value, so drift is structurally impossible rather than merely encouraged against. Deliberately not a DB table: avoids a new globally-shared table + RLS + admin UI for something that already has an equivalent manual-edit workflow elsewhere.
- **Shared with #535's per-item `wcl_zone_id`.** The same constant carries `{code, displayName, wclZoneId}` -- one per-tier update drives both this issue's auto-naming and #535's items/bosses season filter, instead of two per-tier configs that could themselves drift apart.
- **"New Season" combines archive + auto-name into one click**, replacing today's two-step "archive wipes the name -> officer retypes it" flow -- but still requires the same confirmation dialog as today's Archive button before it runs, since archiving stays a destructive, hard-to-reverse action regardless of how the new name gets filled in.
- **The generated name must still match the format the existing free-text `season` columns already compare against** (`seasonCodeForDisplay()`/`seasonDisplayName()` in `js/common.js`) -- this changes _where the value comes from_, not the string format those columns already expect.

[Full discussion -> #537](https://github.com/katogaming88/WGA-Raid-Hub/issues/537)

---

## 2026-08-03 -- Season code/display prefix hardcoded, no longer a per-team setting (#643)

`seasonCodePrefix`/`seasonDisplayPrefix` were an officer-editable per-team `team_settings.config` setting (#341), read at translation time by `_seasonCodePrefix()`/`_seasonDisplayPrefix()` in `js/common.js`. #537 already established that expansion boundaries require a manual code edit to `CURRENT_SEASON`, which made the per-team setting redundant with a step that already has to happen in code -- and, per #537's own decision log, a per-team value only risked two teams drifting to different prefixes for what's actually the same real-world expansion.

- **Now hardcoded constants** (`SEASON_CODE_PREFIX`/`SEASON_DISPLAY_PREFIX` in `js/common.js`), Kat-updated in the same commit as `CURRENT_SEASON` at an expansion boundary. Removed from `SEASON_CONFIG_KEYS` and the Season Settings UI entirely.
- **Verified no-op for existing data**: a read-only prod query confirmed no team had ever set a non-default value for either field, and every stored `seasonName` already matched the default `"Midnight Season N"` pattern -- no backfill/migration needed.
- **Season Name and Signup Season inputs simplified to a number** (`seasonNameInput`/`signupSeasonInput`, now `type="number"`) since the prefix is no longer officer-typed; `saveSeasonName()`/`saveSignupSeason()` compose the full name from the number + `SEASON_DISPLAY_PREFIX`. A capped dropdown (1/2/3) was considered and rejected -- season counts occasionally exceed 3 within an expansion, and a number input has no ceiling to maintain.
- **Follow-up filed separately, not addressed here**: #642, a "New Expansion" confirmation toggle on Start New Season as a safety net against forgetting to update `CURRENT_SEASON`/the prefix constants at the actual boundary.

[Full discussion -> #643](https://github.com/katogaming88/WGA-Raid-Hub/issues/643)

---

## 2026-07-16 -- Season signups now require a Discord login (reverses #403's anon-callable decision)

`submit_season_signup` was deliberately granted to `anon` in the 2026-07-10 entry below, for prospective recruits with no Discord session yet. That's reversed: every signup must now be tied to a real account, so an anonymous submitter has no way in.

- **`submit_season_signup` raises `Not signed in` when `auth.uid()` is null**, instead of opportunistically capturing `auth_user_id` only when present. `anon` loses execute on the function entirely; only `authenticated` can call it now (`20260716210158_submit_season_signup_require_auth.sql`).
- **Frontend gate matches the RPC gate**: `js/signup.js`'s `showSignupView()` renders a "You must sign in with Discord to do this" message with a login button in place of the step-1 form when there's no Discord session, rather than hiding the "Sign Up" nav item. The RPC check is the real guarantee; the frontend message just avoids a raider filling out four steps before hitting a wall.
- **Logging in still doesn't require a claimed character.** A raider can sign in with Discord and sign up with no character claimed at all -- claiming only gates the main-swap option (a swap must be tied to a claimed character to auto-fill "switching from", same PR), not the ability to sign up.

[Full discussion -> #513](https://github.com/katogaming88/WGA-Raid-Hub/issues/513)

---

## 2026-07-13 -- twitch-live-check / wcl-progression-sync (#493): pg_cron + pg_net replaces GitHub Actions scheduling

Both Edge Functions were originally put on a GitHub Actions cron schedule because this project had no `pg_cron`/`pg_net` infrastructure at the time (#285, #286 -- see the 2026-07-12 entry below). In practice, GitHub Actions' scheduled-workflow trigger never actually honored either workflow's cron expression: checking `twitch-live-check.yml`'s run history, real gaps between runs were 1-3 hours the entire time, not the 5 minutes it was scheduled for. That's a real correctness gap, not just cosmetic drift -- the landing-page "who's live" banner/widget trusts `streamers.is_live`, and a raider going live could show as offline there for up to an hour. Confirmed directly: a raider was live and playable on the Streams tab (which embeds Twitch directly, no `is_live` dependency) while `is_live` was still `false` from a check taken nearly an hour earlier.

- **`pg_cron` + `pg_net` enabled, calling both Edge Functions directly from Postgres** (`supabase/migrations/20260713234553_pg_cron_edge_function_scheduling.sql`), rather than switching to a different external cron service or making the landing-page UI tolerate staleness instead. Removes GitHub Actions' unreliable scheduling from the loop entirely for both functions.
- **Both workflows' `schedule:` trigger removed, `workflow_dispatch` kept** as a manual fallback/debug trigger -- pg_cron now owns the cadence for both.
- **`wcl-progression-sync` moved to pg_cron in the same migration**, on the assumption it has the same reliability gap, even though no missed scheduled run was directly observed for it -- its only invocations so far have been manual `workflow_dispatch` runs, so there's no scheduled-run history to check against.
- **Shared secrets stored in Supabase Vault** (`vault.create_secret`), not inlined in the migration -- the migration only schedules the cron jobs assuming `twitch_live_check_secret` / `wcl_progress_sync_secret` already exist in Vault, reusing the same values already set as GitHub Actions repo secrets and Edge Function secrets.

[Full discussion -> #493](https://github.com/katogaming88/WGA-Raid-Hub/issues/493)

---

## 2026-07-12 -- Mythic pull count/best % progression (#285): normalized WCL reference tables + a GitHub Actions cron, not a JSON blob or a manual-only refresh

Landing-page ask: show live pull count/best % on the current work-in-progress mythic boss, and total pulls on already-killed bosses, matching WCL's own reports view. `team_settings.config.raidProgression` already holds an officer-curated raid/boss list (Season Settings' "Refresh from WCL" button), but that list only stores `{name, mythicDate}` per boss -- no WCL encounter ID -- and only updates when an officer manually clicks refresh.

- **New `raid_zones`/`raid_encounters` tables, not reusing the config JSON.** Same category as `items`/`classes_specs`: shared reference data, public read, no authenticated write policy (only a service-role sync or manual SQL Editor edit ever touches them). `team_raid_progress` is the per-team row, one per encounter, upserted by the sync.
- **The sync re-queries WCL's `zone(id).encounters` every run rather than trusting `config.raidProgression`'s boss list for encounter IDs**, since `tab-season.js`'s `fetchWclForRaid()` discards the ID WCL returns before saving. The landing page's render side has the same gap -- it joins `DATA.raidProgress` to a boss by `(wclZoneId, normalised boss name)`, not encounter ID, since that's the only key `config.raidProgression` actually carries client-side.
- **A new `wcl-progression-sync` Edge Function on a GitHub Actions cron, not `wcl-sync` or a manual button.** `wcl-sync`'s existing actions all forward a real officer's JWT and are gated by `my_team_role()`; there's no logged-in officer for a scheduled job, so this new function uses the service-role key + a shared `x-cron-secret` header, mirroring `twitch-live-check` (chosen there because no `pg_cron`/`pg_net` infrastructure exists in this project's Supabase instance).
- **Cadence: every 30 minutes, but only Tue/Thu/Mon 9:30pm-midnight Eastern** (Kat's actual raid nights, Monday being the standing makeup/extra-day slot) -- pull counts only change during raid nights, so polling the rest of the week would just waste WCL API calls for no fresher data. GitHub Actions cron is UTC-only with no DST awareness, so the schedule is padded an hour on each side to cover both US DST offsets without a biannual manual edit (see `.github/workflows/wcl-progression-sync.yml`'s header comment for the exact UTC math).
- **`team_raid_progress` still gets an officer/team-leader write policy** even though the sync is the only writer today, matching the `streamers`/`player_wcl_season_perf` pattern of leaving a manual-correction path open.

[Full discussion -> #285](https://github.com/katogaming88/WGA-Raid-Hub/issues/285)

---

## 2026-07-11 -- Danger Zone request-table clears (#225): five single-purpose RPCs, not one generic one; loot stays a direct delete

The Danger Zone's seven "Clear ___ Sheet" ops were the last GAS call sites left standing once #386/#423/#453/#455 finished migrating everything else -- retiring Apps Script (#225) meant finally giving them a real destination instead of a dead GAS action.

- **Five separate `danger_clear_*` functions, not one function parameterized by table name.** Every other request-table write in this schema (`submit_self_received`, `direct_mark_received`, `set_team_setting`, etc.) is single-purpose SECURITY DEFINER, and a table-name-as-parameter design would mean building a `delete from` statement dynamically -- avoidable SQL-injection-adjacent surface for a feature that only ever needed five fixed targets.
- **All five are `is_site_admin()`-only, not `my_team_role() OR is_site_admin()`.** None of the underlying `DANGER_OPS` entries carry `teamLeader: true` except Clear Season History (the #294 decision), so these five stay narrower than the officer-or-site-admin shape `direct_mark_received()` uses.
- **`danger_clear_pending_roster` is a distinct, narrower op from `danger_clear_season_signups`.** The old GAS "Pending Roster" sheet was specifically the queue of approved-but-not-yet-added signups, not every signup ever submitted -- matched here to the `pending_roster` view's own definition (`status = 'approved' and approved_player_id is null`) rather than reusing the full-clear RPC with a filter flag, so the two operations can't be confused by a caller passing the wrong argument.
- **`rclc_loot` ("Clear Loot Data") gets no RPC at all.** Officers already hold a direct `ALL` grant on it for their own team (the same grant the loot-import path uses), so a Danger Zone SECURITY DEFINER wrapper would be narrowing access that already exists, not widening it. Stays a plain client-side delete.
- **"Clear Pasted Loot Sheet" is retired outright, not migrated.** #219 replaced the old paste-to-sheet-then-import flow with a direct paste-to-RPC import (`import_rclc_loot()`) that writes straight to `rclc_loot` with no staging table, so the sheet this op used to clear has had no Supabase-side equivalent since #219 shipped.

[Full discussion -> #225](https://github.com/katogaming88/WGA-Raid-Hub/issues/225)

---

## 2026-07-11 -- Dropped season_snapshots (#455): designed to replace the season history blob, never actually used

Surfaced while fixing #423 (Danger Zone's Clear Season History op described itself as clearing this table -- it never did). `season_snapshots` (`team_id`, `season`, `snapped_at`, `data jsonb`) was designed in the original migration plan (`docs/supabase-migration-plan.md`) to hold one row per archived season per team, explicitly called out as replacing "the season history blob" from the GAS Script Properties era.

- **What actually shipped instead:** #221 (PR #401) built the real archive/unarchive feature against `team_settings.config.seasonHistory` -- an array inside the general-purpose settings JSON blob -- rather than a `season_snapshots` row. That decision was never written down anywhere; it reads as an oversight, not a reconsideration. The table shipped with correct RLS from day one (team-leader write, per the #294 decision) and stayed accurately documented through several later RLS audits, but nothing in `js/` ever read or wrote it.
- **Verified dead before dropping:** 0 rows on both live teams, zero references anywhere in `js/`, zero foreign keys from any other table. The drop migration re-checks the row count at migration time rather than trusting that to still hold.
- **Not editing `docs/supabase-setup-guide.md`.** Rex owns later phases there per standing practice; this drop is noted for him separately rather than touched into the locked file.
- **Existing decision-log entries mentioning `season_snapshots`** (RLS policy history, e.g. the #413 and #294 entries below) are left as-is -- they're accurate records of decisions made about the table while it existed, not claims that it's still in use.

[Full discussion -> #455](https://github.com/katogaming88/WGA-Raid-Hub/issues/455)

---

## 2026-07-11 -- Item catalog slot vocabulary (#453): re-derived from Wowhead, not translated; duplicates deleted, not merged

`items.slot` held a vocabulary hand-typed into the retired GAS "Item Lookup" spreadsheet (`Boots`, `Gloves`, `Belt`, `Bracers`, `Cloak`, `Shoulders`, `Ring`, `1H/2H`, `OH`, `Unknown`). The game, Wowhead, `scripts/fetch-items.js`, and `bis_items.slot` all say `Feet`, `Hands`, `Waist`, `Wrist`, `Back`, `Shoulder`, `Finger`, and split weapons into `One-Hand`/`Two-Hand`/`Ranged` -- so the catalog was the only thing out of step, and every consumer carried a synonym table to bridge it. Surfaced while building #386, where the display slot and `bis_items.slot` diverging nearly shipped a silent no-op.

- **Slots re-derived from Wowhead by `wow_item_id` (the `&xml` endpoint's `<inventorySlot>`), not string-translated from the old words.** A mapping table cannot split `1H/2H` into One-Hand (12 items) / Two-Hand (5) / Ranged (2), and cannot recover `Unknown` (19 items) at all -- together ~30% of the catalog. Every item carries a `wow_item_id`, so the authoritative source was available and guessing was unnecessary.
- **The type-vs-position split is kept, because it is irreducible.** `items.slot` is an equip _type_ (a ring fits either finger; Wowhead returns `Finger`, i.e. Blizzard's `InventoryType`), while `bis_items.slot` is a _position_ (`Finger 1`). Only the officer's BiS assignment can say which, so `BIS_CATALOG_SLOT_TO_ROWS` still fans `Finger`/`Trinket` out to both numbered rows. This mirrors how the game models it (`INVTYPE_*` vs `INVSLOT_*`) and how the RCLootCouncil addon already does (`INVTYPE_FINGER = { "ring1", "ring2" }`).
- **19 duplicate rows deleted rather than merged, and a unique index added on `wow_item_id`.** The catalog held 132 rows for 113 distinct items -- every tier token existed twice, once hand-filed with a slot and once seeded bare as `Unknown`. They evaded `unique(lower(name))` because the hand-filed rows carry an armor-type suffix (`Alnforged Riftbloom (Plate)`) and the seeded ones do not; nothing enforced uniqueness on `wow_item_id`. Confirmed against the live database that no `bis_items`, `rclc_loot`, `priority_order`, `self_received_requests` or `item_bosses` row referenced a duplicate, and that all 19 survivors kept their boss mapping -- so a delete was safe and a merge unnecessary. The migration guards this rather than trusting it: it raises if any reference exists at run time.
- **Armor type dropped from tier-token names.** `Alnforged Riftbloom (Plate)` -> `Alnforged Riftbloom`; `items.armor_type` already stores `Plate`. The suffix was how the spreadsheet told four identically-named tokens apart, which the column now does. Only a suffix literally repeating `armor_type` is stripped, so `Chiming Void Curio (Tier)` -- a class-set trade token with no armor type -- is left alone. This has to run _after_ the dedupe, since the bare names were exactly what the duplicate rows occupied.
- **`Curio` and `Placeholder` map to no BiS row on purpose.** The one Curio is a class-set trade token ("trade this for powerful class set armor"), and the placeholders (M+/Crafted/Catalyst) name a loot source. Neither names a gear position, so neither is exportable as a BiS slot.
- **Noted, not done: keying slots by the game's numeric `InventoryType`/`INVSLOT` id** with a reference table, which would buy FK integrity (`Trinket 3` becomes unstorable) and a natural sort order. Not needed to fix the above -- once the names are normalized they already agree -- so it stays a possible follow-up rather than scope here.

[Full discussion -> #453](https://github.com/katogaming88/WGA-Raid-Hub/issues/453)

---

## 2026-07-11 -- Self-received approval syncs bis_items.obtained (#386): a slot column plus a one-way trigger, not RPC-side writes

Approving a self-received item should tick the matching BiS row as obtained, so BiS Manager stays the one place officers actively _edit_ a list and "Mark received" is only a received-state signal (#217's stated intent). Three decisions fell out of it.

- **Added `self_received_requests.slot` (nullable text)** rather than matching on `(player_id, item_id)` alone. `bis_items` is unique on `(player_id, item_id, coalesce(slot, ''))`, and the placeholder items -- `M+`, `Crafted`, `Catalyst` (`items.is_placeholder`) -- name a loot _source_ rather than a piece of gear, so one player legitimately lists `M+` against six different slots (10 such rows live at the time of writing). An approved `M+` with no slot could not say which of those rows it filled; flipping all of them would fill six slots from one drop. The frontend already knew the answer (the "Mark received" button is rendered per BiS row) and simply had nowhere to put it.
- **The button sends the raw `bis_items.slot`, not the displayed slot name.** These diverge routinely -- the item catalog says `Boots`/`Gloves`/`Trinket` where `bis_items` says `Feet`/`Hands`/`Trinket 1` (and 30 live rows carry a blank BiS slot against a `Trinket` catalog slot). `mapSupabaseBisItems()` already exposed both as `entry.slot` (display) and `entry.dbSlot` (raw), for exactly this reason on the tab-bis.js delete/update path. Sending the display slot would have made the trigger match nothing for most real items -- a silent no-op, not an error.
- **The flip lives in a trigger on `self_received_requests`, not inside `submit_self_received()`/`direct_mark_received()`.** There is a third path to `approved` that is neither RPC: the officer Requests tab (`js/tabs/tab-requests.js`) approves a pending row with a plain `UPDATE`. A trigger catches all three (raider auto-approve, officer direct-mark, queue approval) and cannot be bypassed by a fourth. `SECURITY DEFINER`, since a raider auto-approving their own item is not an officer and writes to `bis_items` are restricted to officers.
- **One-way on purpose**: approving sets `obtained = true`; rejecting or reverting an approval never sets it back to `false`. An officer may have ticked the box by hand for an unrelated reason, and clearing it here would silently discard that. Unticking stays a deliberate officer action in BiS Manager.
- **Both RPCs were dropped and recreated, not `CREATE OR REPLACE`d.** A function is identified by `(name, argument types)`, so adding `p_slot` would have left the old 6-argument version in place as an overload that PostgREST could still resolve calls to.

[Full discussion -> #386](https://github.com/katogaming88/WGA-Raid-Hub/issues/386)

---

## 2026-07-10 -- Season-code to display-name mapping (#341): stays a frontend translation, now pattern-derived instead of hardcoded per season

`scoring.season`/`priority_order.season`/`rclc_loot.season` store a compact code (`MID1`, decided on #320) as the stable join/filter key across those tables, while officers see and type a free-text display name (`DATA.seasonName`, Season Settings tab -> `team_settings.config` via `saveTeamSetting()`, #221). Something has to translate between the two on every read/write that touches season data.

- **Kept as a frontend translation in `js/common.js`** (`seasonDisplayName()`/`seasonCodeForDisplay()`), rather than a dedicated `seasons` table or a `settings.config` key -- this was already the de facto mechanism since #209 (a single hardcoded `SEASON_LABELS` entry), just never formally decided.
- **Revised during the same PR from a hardcoded map to a pattern**: the first draft kept `SEASON_LABELS = { MID1: 'Midnight Season 1' }` as the permanent mechanism and documented a runbook ("add the next season's code here before officers start using it") -- flagged as insufficient before merge, since it required remembering a manual step at every season boundary with a silent failure mode if skipped (every `p_season`-resolving write would store the full display string instead of a short code). Replaced with a regex pattern (`'MID' + N` <-> `'Midnight Season ' + N`), so `MID2`, `MID3`, etc. translate automatically the moment they appear, no code change required. `SEASON_LABELS` is now empty by default and survives only as an explicit override for a season that breaks the pattern.
- **Revised again to make the prefixes themselves configurable**: `MID`/`Midnight Season` were still literal strings baked into the regex, so a future expansion (whose codes won't start with `MID`) would still need a code change. Moved them to `team_settings.config.seasonCodePrefix`/`seasonDisplayPrefix`, editable from a new "Season Code Prefix" field in Season Settings, defaulting to today's values when unset so no existing team needs a backfill. Flagged as an interim per-team setting: every team plays the same real-world expansion timeline, so this is really cross-team config that belongs on the site admin dashboard once #232 exists, not something each team's officers could independently drift on -- noted on #232 for when that lands.
- **No `data/seasons.json` involvement**: that file is an optional local input to the one-time legacy-loot-history import script (`scripts/import/generate.js`), not a repo-tracked or deployed artifact -- it doesn't intersect with this live-app translation at all.

[Full discussion -> #341](https://github.com/katogaming88/WGA-Raid-Hub/issues/341)

---

## 2026-07-10 -- players.officer_notes (#407): the column #407 assumed already existed had to be added

#407's premise -- "`players.officer_notes` already exists as a column in the schema but is never read or written anywhere in `js/`" -- was wrong. The column that actually exists is `mplus_exclusion_requests.officer_notes` (`initial_schema.sql`), a different table entirely; `dbdoc/public.players.md`'s relations diagram embeds that table's full column list next to `players`' own for the FK diagram, which is what got misread as a `players` column both when the issue was filed and when this fix's own PR first shipped without the column. Confirmed against the live database only after roster loads started failing with `column players.officer_notes does not exist`, well after the frontend write path (`renamePlayer`/`savePlayerNote`) had already been wired to it.

- **Plain `alter table ... add column officer_notes text`, no default, matching `m_plus_note`'s shape** -- an officer free-text field with no structural constraints of its own.
- **No RLS change**: `Officers write players` already grants UPDATE on the whole row to officer/team_leader; a new nullable column needs no new grant.
- **Takeaway for future request-table/column audits**: verify a claimed-existing column against the live database (or at minimum a full-text match on the exact table name in `dbdoc/schema.json`, not a substring/adjacent-context match) before writing the frontend side against it -- `dbdoc/`'s per-table relations diagrams intentionally embed related tables' columns for the ER diagram, which reads identically to that table's own column list at a skim.

[Full discussion -> #407](https://github.com/katogaming88/WGA-Raid-Hub/issues/407)

---

## 2026-07-10 -- Self-received request write path (#406): both submit and direct-mark go through SECURITY DEFINER RPCs, auto-approve now checks real Supabase Auth

`self_received_requests` fit the live feature exactly (`track`/`source`/`note` match `submitSelfReceivedRequest`'s payload one-to-one) -- it just never had an INSERT path or any frontend reference, matching #404/#405's finding for the other two request tables.

- **Two new RPCs, both SECURITY DEFINER: `submit_self_received()` (raider, granted to `anon`+`authenticated`) and `direct_mark_received()` (officer, granted to `authenticated` only).** Unlike `submit_bis_link()`/`submit_mplus_exclusion()`, the officer path here also needed a definer function rather than a plain RLS-gated insert -- `tests/rls/write-policies.test.js` already asserts request tables have no INSERT policy for anyone, officers included, so `direct_mark_received()` checks `my_team_role()`/`is_site_admin()` inside the function body instead.
- **Auto-approve now checks `auth.uid()` through `players.team_member_id -> team_members.auth_user_id`, replacing GAS's legacy Discord OAuth session-token check.** #222 already moved login itself onto Supabase Auth (`js/discord.js`'s `getDiscordSession()` wraps a real Supabase Auth session, not a GAS token), so "is the submitting raider signed in as this character" is a straight join instead of a client-supplied token GAS had to independently validate.
- **`DATA.selfReceived` (a player's approved self-received items, used for BiS-completion and profile badges) now reads from Supabase first, falling back to the Apps Script heavy chunk** -- same pattern as `bisList`/`priorityOrder` (#217, #220). Only `approved` rows are pulled; pending/rejected stay officer-queue-only.

[Full discussion -> #406](https://github.com/katogaming88/WGA-Raid-Hub/issues/406)

---

## 2026-07-10 -- Site-admin cross-team access on request tables (#413): four tables were missing OR is_site_admin()

While verifying #403's historical Hellfire signup backfill actually landed in production, the officer Signups History tab showed "No signups recorded" despite the data being confirmed correct via direct read-only access. Root cause: `my_team_role(team_id)` resolves per-team from `team_members`, and Kat's own account isn't a `team_members` row on Hellfire's team (a different Discord account holds team_leader there) -- so as far as RLS was concerned, the account had zero role on that team, same as any stranger.

That's expected behavior for a plain officer -- but Kat is also a site admin, and every other officer-scoped table already ORs in `is_site_admin()` so a site admin isn't limited to only the teams where they personally hold a `team_members` role (`audit_log`, `team_members`, `team_settings`, `season_snapshots`). Auditing every "Officers read/update" policy in the schema found four that never got this clause when `initial_schema.sql` created them: `season_signups`, `bis_requests`, `mplus_exclusion_requests`, `self_received_requests` -- all four "request" tables, all predating #403/#404/#405 (those PRs added RPCs/columns to three of them but never touched their read/update policies).

- **Added `OR is_site_admin()` to the read and update policies on all four tables**, matching the existing pattern exactly (`my_team_role(team_id) = ANY (ARRAY['officer','team_leader']) OR is_site_admin()`).
- **Updated `docs/RLS.md`'s per-table matrix and "Known issues" section**, which had also gone stale: it still said the write path for `season_signups`/`bis_requests`/`mplus_exclusion_requests` was "service-role only," true before #403-#405 but superseded once each got a narrow SECURITY DEFINER RPC. Those three PRs never triggered the "update RLS.md" CI check because none of them touched policy SQL -- only this PR's actual policy change did, which is exactly the gap that let the note go stale silently.
- **RLS test coverage added** (`tests/rls/read-matrix.test.js`, `write-policies.test.js`): site admin (a UID with no `team_members` row on either seeded team) can read all four tables and update at least one, proving the fix rather than just the policy text.

[Full discussion -> #413](https://github.com/katogaming88/WGA-Raid-Hub/issues/413)

---

## 2026-07-10 -- M+ exclusion write path (#405): approve now sets players.m_plus_excluded directly, rejection state derived live

Unlike `bis_requests` (#404), `mplus_exclusion_requests` already fit the live feature exactly (`reason`/`raiderio_url`/`status` match `submitMPlusExclusion`'s payload one-to-one) -- it just never got an INSERT path or any frontend reference. Confirmed 0 rows in production before writing this.

- **New `submit_mplus_exclusion()` RPC, SECURITY DEFINER, granted to `anon`** -- same trust model as `submit_bis_link()`/`submit_season_signup()`: the form runs unauthenticated on the public roster page. Re-validates `mPlusExclusionsOpen` server-side.
- **Approve now sets `players.m_plus_excluded`/`m_plus_note` directly, in the same officer action as marking the request approved.** GAS decoupled these: `approveMPlusExclusion` only ever updated the request's own status/note, and a _separate_ manual roster toggle (`setMPlusExcluded`, a Script Property array) was the only thing that actually excluded the player from weekly M+ requirements. That meant an approved request could sit approved indefinitely without the player ever actually being excluded, if the officer forgot the second step. Collapsing this into one write matches #404's BiS approve precedent (which also writes `players.bis_link` directly) and closes a real gap rather than just porting GAS's behavior faithfully.
- **`mPlusRejected`/`mPlusRejectionNote` are derived live from the most recent rejected request per player, not new `players` columns.** GAS tracked these via a Script-Property-backed scan of the whole exclusion sheet; `players` has no rejection-state columns, and adding one for what's fundamentally a request-table fact (was the raider's most recent submission turned down) would just duplicate state already in `mplus_exclusion_requests`. `fetchSupabaseMPlusRejections()` (`js/common.js`) queries the latest `rejected` row per `player_id` alongside the roster fetch and merges it in client-side.
- **Bulk "clear all" now just resets `players.m_plus_excluded = false` for the whole team**, with nothing else to reconcile -- GAS's version additionally flipped any `Approved` sheet rows to a `Reset` sentinel status so a later re-scan wouldn't double-count them; that bookkeeping only existed because the sheet itself was the source of truth for exclusion state. Since exclusion now lives solely on `players`, clearing it is the whole operation.

[Full discussion -> #405](https://github.com/katogaming88/WGA-Raid-Hub/issues/405)

---

## 2026-07-10 -- bis_requests repurposed for BiS link submissions (#404): dropped bis_req_item_id, gating moved to players.bis_allowed

`bis_requests` existed since `initial_schema.sql` with Officers read/update RLS already in place, but nothing ever wrote to it (confirmed 0 rows, 0 references in `js/`). Its shape -- `bis_req_item_id integer NOT NULL`, an FK to `items` -- couldn't hold what the live raider-facing feature actually submits: a whole BiS list URL (`js/common.js` `submitBiSForm` -> GAS `submitBiS`), one per player, unrelated to any single item. It looks like it was scaffolded generically alongside the other request tables (`self_received_requests`, `mplus_exclusion_requests`) assuming a per-item shape this feature never matched.

- **Repurposed the existing table rather than adding a second one**, since it was empty and unreferenced anywhere: dropped `bis_req_item_id`, added `bis_link text not null` and `player_note text`.
- **New `submit_bis_link()` RPC, SECURITY DEFINER, granted to `anon`** -- the submission form runs unauthenticated on the public roster page, same trust model as the GAS action it replaces. Re-validates the gate server-side (`team_settings.config.bisSubmissionsOpen` team-wide, or the player's own `bis_allowed`) rather than trusting the client's decision to show the form.
- **Per-player submission gating (`allowBisForPlayer`/`revokeBisForPlayer`) moved to a `players.bis_allowed` boolean column, not `team_settings`.** GAS stored this as a Script Property array toggled by any officer, no role distinction. The natural Supabase home for team-wide config, `set_team_setting()` (#221), is gated by "Team leaders write settings" -- routing a per-player toggle through it would have tightened today's any-officer access down to team_leader/site_admin only. A column on `players` keeps it on that table's existing officer-write rule instead (already officer _and_ team_leader), so the toggle stays exactly as accessible as it is today, with no new RPC.
- **Officer approve/reject and manual link edits write `bis_requests`/`players` directly** (two separate calls, not one transaction) -- both tables already have officer-write RLS, matching the direct-write pattern `js/tabs/tab-roster.js` already uses elsewhere. A failure between the two calls just leaves the request pending for a retry, no partial state an officer could act on incorrectly.

[Full discussion -> #404](https://github.com/katogaming88/WGA-Raid-Hub/issues/404)

---

## 2026-07-10 -- season_signups write path (#403): SECURITY DEFINER RPC granted to anon, no anti-spam token yet

`season_signups` had no INSERT path of any kind -- only officer read/update -- because the public signup form (`js/signup.js`) still wrote exclusively to the GAS "Roster Responses" Sheet, which the officer Signups/Pending Roster tabs stopped reading when they switched to Supabase-only reads in #328. Every real signup submitted since then landed somewhere no officer screen ever reads.

- **New `submit_season_signup()` RPC, SECURITY DEFINER, granted to `anon` (and `authenticated`)** -- unlike `claim_character()` (#212), which requires `auth.uid()`, this form runs for prospective recruits with no Discord session at all, so `anon` must be able to call it directly. It checks `team_settings.config.signupsOpen` server-side (the form's client-side gate was cosmetic only) and resolves `class_spec_id`/`swap_class_spec_id` from class/spec text itself, forcing `status = 'pending'`. `season_signups` still grants `anon` no direct table INSERT -- this function is the only write path.
- **No anti-spam token for v1.** #328's original out-of-scope note wanted an Edge Function with a spam token; Edge Functions are Phase 7 and don't exist yet. The `signupsOpen` server-side check alone is already strictly tighter than the status quo (GAS's `submitSignup` had no server-side gate at all), so shipping the RPC now without a token is not a regression. A token or the Edge Function replacement can be added later without a breaking change to the form's payload shape.
- **The free-text Discord Name field is dropped from the form**, per the #340 decision: the verified Discord link lives on `team_members` via the Claims flow now, and the typed handle predates that.
- **The GAS `submitSignup` call stays in place, called after the Supabase write succeeds**, solely for its Discord bot notification side effect -- #224 owns moving that notification to an Edge Function. No GAS code changed in this PR.
- **One-time historical backfill**: Hellfire's GAS sheet held ~21 real MID2 signups (Phoenix's sheet only had 2 June test rows, skipped). Cross-referenced against the live `players` table for team 2 to resolve each row's status: already-rostered names became `status = 'added'` with `approved_player_id` set (settled history, not a live queue item); the sheet's one `Denied` row became `rejected`; two names with no roster match and no denial (`Dhbruh-Dalaran`, flagged during the audit that opened #403, and `Poplockndots-Thrall`, found during this backfill) became `status = 'approved'` with `approved_player_id` left null, surfacing them in Pending Roster for an officer to actually decide on rather than leaving them invisible.

[Full discussion -> #403](https://github.com/katogaming88/WGA-Raid-Hub/issues/403)

---

## 2026-07-10 -- bis_items.slot (#393): officer-chosen slot for placeholder entries

Placeholder BiS entries (M+, Crafted, Catalyst) were displaying the literal word "Placeholder" as their slot -- `items.slot` is `NOT NULL`, and those rows store that sentinel since they name a loot source, not a gear slot. The old GAS BiS List sheet carried the real slot per-row instead (a player wrote "M+" into whichever slot's row they meant); that context was discarded at the #217/#320 migration, when `bis_items` collapsed to `(player_id, item_id)` with no home for it -- a known, documented, unrecoverable loss (`scripts/import/tables/bis.js`), same acceptance as the audit_log TARGET backfill (#377).

- **Added `bis_items.slot text`, nullable.** Originally scoped to placeholder rows only, but extended same-day once the editor moved to a fixed slot grid (below): "Finger"/"Trinket" alone can't say which of the two numbered rows a _real_ ring or trinket is for either, so every row the editor writes now carries an explicit `slot`, not just placeholder rows. Stays null only for legacy rows written before this column existed.
- **`bis_items_no_dupe_item_key` changed from `UNIQUE (player_id, item_id)` to a `UNIQUE (player_id, item_id, coalesce(slot, ''))` expression index**, so the same item (placeholder or real) can be aimed at two different slots for one player (e.g. both Finger slots at "M+", or two different rings each explicitly slotted). Legacy rows with `slot` still null keep deduping exactly as before, since `coalesce(slot, '')` collapses them all to `''`.
- **Frontend:** the BiS Manager editor became a fixed 16-slot grid (`BIS_SLOTS`, `js/tabs/tab-bis.js`) instead of a flat search-then-add list -- every row an officer fills writes its canonical slot to `bis_items.slot`, and the grid's per-row search is scoped to items whose catalog slot fits that row (`BIS_CATALOG_SLOT_TO_ROWS`), with M+/Crafted/Catalyst placeholders always offered everywhere. Delete/toggle-obtained now filter on `slot` too (`.eq('slot', ...)` / `.is('slot', null)`), since `item_id` alone no longer uniquely targets a row once more than one can share it.

[Full discussion -> #393](https://github.com/katogaming88/WGA-Raid-Hub/issues/393)

---

## 2026-07-09 -- Discord Claims display name (#389): new function, not a reuse of resolve_actor_name()

The Roster tab's Discord Claims list only ever showed the raw Discord snowflake id, making it hard for an officer to visually confirm the right account claimed the right character. `resolve_actor_name()` (#376) already resolves an actor uuid to a display name, but for a different purpose (the audit log's CHANGED BY column) with a resolution order that's wrong here: linked-character nickname/name first, Discord display name only as a last resort for a site admin acting cross-team.

- **New `resolve_discord_display_name(p_actor_id uuid, p_team_id integer)` function** instead of adding a mode flag to `resolve_actor_name()`. The claims-verification use case specifically wants the raw Discord display name every time, not the identity resolveAuditName prioritizes -- showing a claimed character's own nickname back as "the Discord name" would defeat the purpose (confirming the human behind the claim, not the character).
- **Same SECURITY DEFINER shape and gate** as `resolve_actor_name()`/`write_audit_log()`: officer/team_leader-or-site-admin on the team, since it's still surfacing `auth.users` PII not exposed to anon/authenticated directly.
- **Resolved client-side per claim, not joined in the query** -- `fetchTeamClaims()` (`js/discord.js`) only calls it for rows with a non-null `auth_user_id` (a pre-listed officer awaiting their first login has none yet), since a SECURITY DEFINER function can't be embedded in a PostgREST select the way a foreign-key join can.

[Full discussion -> #389](https://github.com/katogaming88/WGA-Raid-Hub/issues/389)

---

## 2026-07-09 -- RCLC loot import (#219): SECURITY INVOKER RPC, instance-suffix track, boss/itemID read straight off the export

The GAS paste-import only ever carried `id, player, date, itemName, instance` into the "Pasted Loot" sheet -- no difficulty, boss, or item-id derivation existed anywhere in the import path. Migrating this needed real new logic, not a straight port, and a sample live RCLC JSON export (provided by Kat) settled several things the issue itself had flagged as open:

- **Boss is directly in the export** (`"boss":"Chimaerus the Undreamt God"`) -- no `item_bosses` lookup needed at all, despite the issue's implementation steps suggesting one. `item_bosses` is many-to-many (`(item_id, boss)` composite PK, an item can drop from several bosses), so a lookup-based resolution would have been ambiguous anyway; the export already answers the question directly per row.
- **Item resolved by `itemID` (wow_item_id) first, name as fallback** -- the export's `itemID` field matches `items.wow_item_id` unambiguously, more reliable than name matching (special characters, renames). Mirrors the historical import's `itemIdByWowId` pattern for the legacy tracker source.
- **Track derived from the `instance` string's difficulty suffix only** (`"The Dreamrift-Mythic"` -> `Myth`), the same `parseTrack()` logic the one-time historical import already proved out. The export's `itemString` does technically encode the authoritative track via Blizzard bonus IDs, but decoding those needs a maintained bonus-ID reference table this repo doesn't have -- deferred as a documented future enhancement, not attempted now. Confirmed with Kat rather than half-implementing a guess.
- **"Source" is moot** -- `rclc_loot` has no column for it; the concept only applies to a different table (`self_received_requests`). What Kat actually wanted noted as "from the RCLC import" lives in the audit log action name (`'Loot Imported (RCLC)'`), not a data column.
- **Unresolved items are left `item_id = null` and counted, not auto-created.** Auto-creating a placeholder `items` row (matching the historical import's legacy-source behavior) would require `SECURITY DEFINER`, since `items` grants no authenticated role a direct write. Given the season's Item Lookup should already be populated before loot starts flowing, a genuinely unresolved item is a sign that needs updating, not something to paper over -- so the RPC stays `SECURITY INVOKER` instead, matching `add_signup_to_roster()`'s reasoning ("authorization comes from existing RLS") since officers already have full write access to both `players` and `rclc_loot` directly.
- **Player resolution is an exact `name_realm` match (case-insensitive), no diacritic folding**, unlike the Node-side one-time-import registry (`scripts/import/lib/registry.js`), which folds diacritics because sheet data was officer-typed by hand across multiple tabs inconsistently. RCLC reads the name straight from the game client, so it should already match the roster's `name_realm` exactly. Unknown names get an archived stub, same shape as the historical import's stub rows.
- **`awarded_at` combines the export's separate `date` and `time` fields** (assumed America/New_York, matching the site's existing display-timezone assumption for this data), an improvement over the GAS path, which discarded time-of-day entirely.
- **"Import History" moved to Supabase after all, but sourced from `audit_log`, not `rclc_loot` directly, and without a "Clear All" button.** Originally deferred (see below) because `rclc_loot` mixes paste-imports with the separate legacy-tracker rows the #320 historical import already merged in, with no column distinguishing which is which -- querying it directly would misrepresent old history as recent imports, and a "Clear All" could delete real history instead of just recent pastes. Kat wanted the visibility restored once the GAS-sourced version turned up permanently empty in practice (nothing writes to the old "Pasted Loot" sheet anymore). The fix: every successful import already logs one `'Loot Imported (RCLC)'` audit_log entry per row, and -- critically -- only genuine paste-imports ever produce that action, since it's called from nowhere else. Querying `audit_log` for that action (already RLS-scoped to the team via "Officers read audit_log") gives an exactly-accurate recent-imports list with zero schema change, reusing `resolveAuditTargetNames()`/`auditFormatTs()` from the Audit Log tab (#378). "Clear All" is dropped, not rebuilt: there's still no safe way to select only paste-imported rows out of `rclc_loot` for deletion. A properly-scoped season-reset-clearing feature is a future issue if it's ever needed, not something to improvise here.

[Full discussion -> #219](https://github.com/katogaming88/WGA-Raid-Hub/issues/219)

---

## 2026-07-09 -- Attendance writes (#218): writes-only, reads deliberately staying on Apps Script for now

Unlike roster (#216) and BiS (#217), attendance's Supabase table doesn't yet have a live pipeline feeding it real data. Checked the live DB before starting:

```
 team_id | count |    max     |    min
---------+-------+------------+------------
       1 |   829 | 2026-06-25 | 2026-03-17
```

Hellfire and Immolation have zero rows. Phoenix's 829 rows are a one-time historical import, frozen at 2026-06-25 -- the pipeline that actually produces new attendance data (`refreshAttendanceWCL` in `gs/Attendance.gs`, run weekly) still writes only to the Google Sheet, and that migration is a separate issue (#223, Phase 7), not done yet.

- **Writes move to Supabase; reads stay on the Apps Script Sheet.** Migrating grid reads now (mirroring #217's BiS precedent) would show an empty grid for any team without the historical import and a stale one for Phoenix, since nothing populates new raid nights in Supabase until #223 ships. `setPlayerStatus`/`toggleReportExcluded` (`js/tabs/tab-attendance.js`) now write to `attendance` via upsert/update, but `getAttendanceGrid` keeps reading the Sheet.
- **A second, separate write path existed and needed the same fix**: `saveAttendanceFromCard()` (`js/common.js`), fired from the player-profile "Attendance" history card rather than the Attendance tab's grid, called the same GAS `setAttendanceStatus` action through its own independent code path -- caught only during manual testing, not by grepping the issue's own scope notes (which only mentioned `tab-attendance.js`). Ported to the identical Supabase upsert + audit log shape as `setPlayerStatus`. Worth remembering for #219/#220: search the whole `js/` tree for a GAS action name before assuming a single call site, since this codebase has more than one UI surface writing to the same table more than once.
- **Accepted interim quirk: an officer's edit is session-only until reads migrate.** Since the grid still reads the untouched Sheet, a page reload shows the Sheet's stale value again -- the edit only persists in Supabase and in the existing local `_attendanceGrid` patch for the rest of that browser session. Confirmed acceptable with Kat: officer attendance workflows aren't moving onto this path in practice until the whole pipeline (including #223) is on Supabase; this PR exists to have the write half ready and waiting, not to be used for real edits yet.
- **`attendance.player_id`'s FK reconciled to `ON DELETE SET NULL`** (migration `20260709170000_attendance_player_id_set_null.sql`), matching `rclc_loot` and the decision #250 already called for but never actually migrated (the baseline dump still showed `ON DELETE CASCADE`). Column made nullable to support it; `check_team_id_matches_player()` already guards on `new.player_id is not null`, so this doesn't need a trigger change. Safety net only -- soft-delete via `archived_at` (#216/#258) is the only path roster removal takes today.
- **Audit action names and shapes carried over unchanged from GAS**: `'Attendance Status Set'` targets the player (`target_type: 'players'`, matching #216/#217's TARGET-durability reasoning), detail `"<old> -> <new>"` (matches the historical backfill's format for this exact action). `'Report Excluded'`/`'Report Exclusion Removed'` have no single player to target (they apply to a whole raid night), so `target_type`/`target_id` are `null` and the raid date goes in the detail string instead.

[Full discussion -> #218](https://github.com/katogaming88/WGA-Raid-Hub/issues/218)

---

## 2026-07-09 -- BiS list edits (#217): editor reworked to instant per-row writes; audit entries target the player, not the bis_items row

The old officer BiS editor (`js/tabs/tab-bis.js`) staged add/remove in a local array and pushed the whole list on one "Save" click, because the GAS `setBisItems` handler it called only ever supported rewriting a player's entire BiS column at once. `bis_items` supports true per-row insert/update/delete, and the issue itself flagged the editor's shape as an open design call rather than something to port as-is.

- **Reworked to instant writes, no staged state.** Picking an item, clicking `x`, and toggling the new "Obtained" checkbox each fire their own Supabase write immediately (one `audit_log` row apiece) instead of accumulating in `_bisListEditor.items` for a batched Save. Removes the "did I remember to hit Save" ambiguity the granular backend was meant to fix, and matches the instant-toggle pattern #216 already established for the Roster tab.
- **Audit entries use `target_type: 'players'` / `target_id: <player.id>`, not `'bis_items'` / `<bis_items.id>`.** `resolve_actor_name()`/`resolveAuditTargetNames()` (`tab-audit.js`) only ever resolve a TARGET by looking its primary key up in the live table. A `bis_items` id goes stale the instant "remove" runs (the row is gone), which would permanently blank TARGET for every remove entry and any add/obtain entry for an item later removed. `players.id` never disappears for an active roster member, so pointing at the player keeps TARGET showing the character name for all three actions, indefinitely. The action name and detail string (e.g. `"Chest Firelord's Vestments"`) already carry the item-level specifics; TARGET only needed to answer "which character."
- **BiS reads also moved to Supabase in the same PR**, ahead of what #217 literally scoped (writes only). Roster reads had their own migration issue before #216 shipped roster writes; BiS had no equivalent, so shipping writes-only would have made `DATA.bisList` (sourced from the Apps Script heavy chunk) go stale the moment any write landed -- a reload would show wrong BiS counts/contents everywhere the list is used (roster tab, contested items, profile checklist). `fetchSupabaseBisItems()`/`mapSupabaseBisItems()` (`js/common.js`) replace `heavy.bisList` when the Supabase read succeeds, keyed by the same raw-firstName convention `mapSupabaseRoster()` uses (`tab-conflicts.js`/`tab-priority.js` index `DATA.bisList[firstName]` directly, bypassing the normalised-lookup `getBisItems()` does).
- **Item ids resolved by exact `items.name` match at write time** (`resolveItemId()`), same approach #216 used for `classes_specs` -- no client-side id cache exists yet for either lookup table.

[Full discussion -> #217](https://github.com/katogaming88/WGA-Raid-Hub/issues/217)

---

## 2026-07-09 -- Roster edits (#216): Role dropdown dropped, Class+Spec write together

The old Player Settings panel (`js/common.js`) had three independent controls -- Role, Class, Spec -- each firing its own write, matching the old sheet's three separate columns. The migrated `players` table only has `class_spec_id` (a single FK into `classes_specs`, which pairs each class+spec with exactly one `role`); there's no column an independent role write or a class-only write could land on.

- **Role select removed entirely, replaced with a static read-only display of the derived value.** An independent role override doesn't fit the schema -- role always follows from whichever class_spec_id is set, so a selectable Role dropdown could only ever silently disagree with Class/Spec or do nothing.
- **Class and Spec stay as two dropdowns, but only Spec's onchange fires a write.** Picking a new Class only repopulates the Spec dropdown client-side (`officerUpdateClass`); the write (`officerSaveClassSpec` -> `updateClassSpecSupabase` in `js/tabs/tab-roster.js`) fires once a Spec is chosen, reading Class's current DOM value at that point and resolving both to one `classes_specs` row before updating `class_spec_id`. This mirrors the only state that's ever actually valid to write: a complete (class, spec) pair.
- **Audit label reuses `'Spec Changed'`** (not a new `'Class/Spec Changed'` label) since the historical backfill (`20260709140000_backfill_audit_log_detail.sql`) already maps `Spec Changed`/`Class Changed`/`Role Changed` to the same `'Changed to ' || to` summary shape -- one combined write reusing an existing label keeps the Audit Log tab's convention intact without adding a fourth near-duplicate action name.
- **Roster reads now include `players.id`** (`js/common.js` `fetchSupabaseRoster`/`mapSupabaseRoster`) so writes can target a row by primary key instead of `name_realm`, matching the `.eq('id', playerId)` pattern #216 called for.

[Full discussion -> #216](https://github.com/katogaming88/WGA-Raid-Hub/issues/216)

---

## 2026-07-09 -- anon/authenticated need USAGE on sequences too, not just table DML

#312 granted base table DML (`select/insert/update/delete` on all `public` tables) to `anon`/`authenticated` so RLS policies would actually get consulted on a write. Found while testing #216's Add Player flow: inserting into `players` still failed with `permission denied for sequence players_id_seq`, even though the row-level `"Officers write players"` policy permits the insert.

- **A serial/identity column's `nextval()` checks `USAGE` on its backing sequence before RLS is ever reached.** #312 only covered tables; nothing had exercised an `INSERT ... DEFAULT` through PostgREST until now, so the gap sat unnoticed. Same class of issue #332 flagged for `service_role` -- this is the `anon`/`authenticated` half of it.
- **Fix mirrors #312's shape exactly:** one additive migration (`20260709150000_sequence_grants.sql`, #383), `grant usage, select on all sequences in schema public to anon, authenticated` plus the matching `alter default privileges` so future sequences pick it up automatically. Doesn't loosen anything -- RLS still gates every row.
- **No dbdoc/RLS.md update needed** -- grants don't appear in either (confirmed against #312's precedent), so this is a schema-docs-CI no-op.

[Full discussion -> #383](https://github.com/katogaming88/WGA-Raid-Hub/issues/383)

---

## 2026-07-09 -- Historical audit_log.detail backfilled in place, legacy changed_by dropped rather than preserved

The Stage C import (#320) wrote the raw `{target, from, to, changed_by}` shape into `audit_log.detail` for every historical row; `write_audit_log()` (#214) and the Audit Log tab rewire (#378) both expect a single human-readable summary string instead. Migration `20260709140000_backfill_audit_log_detail.sql` (#377, split from #215) converts existing rows in place via `UPDATE ... WHERE jsonb_typeof(detail) = 'object'`.

- **One-time SQL backfill over fixing the importer and re-importing.** `scripts/import/tables/audit.js` doesn't need to change -- its own idempotency guard (`NOT EXISTS` on `(team_id, created_at, action)`) has nothing to do with this conversion, and a wipe-and-reimport would touch production data via delete+reinsert for no benefit over an in-place `UPDATE`.
- **Rerun-safe by construction, not by a migration-tracking table.** The `jsonb_typeof(detail) = 'object'` scope means a row already converted to a plain string is left alone on a second run, and any future write through `write_audit_log()` that happens to pass a jsonb object as `p_detail` would also need this same guard kept in mind if this migration ever needs to be edited.
- **Legacy `detail.changed_by` (a free-text Discord username, not an `auth.users` link) is dropped, not preserved.** Every historical row already has `actor_id = null` and always will (the sheet's Changed By was never an account link) -- these rows were never going to resolve a CHANGED BY through `resolve_actor_name()` (#376) regardless of what happens to `detail`, so keeping `changed_by` around in some structured form would only complicate the tab (#378) for a display gap that already existed. Confirmed with Kat rather than assumed.
- **Two corrections to the conversion map** as originally proposed in #215's comments, found by reconciling against the real distinct-action list in production (not just the `gs/wgaWebApp.gs` call sites): `Trial Status Changed`/`Bench Status Changed` store `to`/`from` as the literal strings `"TRUE"`/`"FALSE"`, not booleans; `Officer Granted`/`Officer Revoked`'s `to` is a raw Discord snowflake id, not human-readable, so both were moved from "use TO directly" into the empty-detail bucket -- TARGET (the username) already carries the meaningful part.

[Full discussion -> #377](https://github.com/katogaming88/WGA-Raid-Hub/issues/377)

---

## 2026-07-09 -- Actor-name resolution reads auth.users PII, so it's gated like a read policy, not just an execute grant

`resolve_actor_name(p_actor_id uuid, p_team_id integer)` (migration `20260709130000_resolve_actor_name.sql`, #376, split from #215) resolves `audit_log.actor_id` to a display name for the Audit Log tab's CHANGED BY column.

- **Internal authorization check, not just a GRANT restriction.** Every other SECURITY DEFINER function so far (`write_audit_log`, `claim_character`) only ever exposes or attributes the _caller's own_ data. This one is different: its Discord-display-name fallback path reads `auth.users.raw_user_meta_data` for an arbitrary other person (the case where a site admin acted on a team they don't belong to, so no `team_members` row exists to resolve a name from). Restricting `EXECUTE` to `authenticated` alone would let any raider harvest other people's Discord display names by probing actor uuids across teams they have nothing to do with. The function therefore re-checks the same `my_team_role(p_team_id) in ('officer','team_leader') or is_site_admin()` gate `"Officers read audit_log"` already enforces at the table level -- callers who couldn't read a team's audit log can't resolve names on it either.
- **Resolution order mirrors `resolveDiscordSession()`'s existing client-side priority** (`js/discord.js`): linked player's `nickname`, then the character-name part of `name_realm` (preferring the linked `players` row over `team_members.name_realm`'s legacy bridge column, same precedence `resolveDiscordSession()` uses), then the Discord display name, then `null`.

[Full discussion -> #376](https://github.com/katogaming88/WGA-Raid-Hub/issues/376)

---

## 2026-07-09 -- Audit log write path: security-definer writer is the only insert path

`audit_log` grants anon/authenticated only `REFERENCES,TRIGGER,TRUNCATE,MAINTAIN` -- no `INSERT` -- so a Phase 5 officer write feature has no direct path to log an action. `write_audit_log(p_team_id, p_action, p_target_type, p_target_id, p_detail)` (migration `20260709120000_write_audit_log.sql`) is the one function meant to ever insert into that table.

- **Same SECURITY DEFINER shape as `is_site_admin()`, `link_auth_user_to_member()`, `claim_character()`:** `plpgsql`, `set search_path to 'public'`, identity read directly from `auth.uid()` rather than a passed-in parameter, so a caller can't attribute an action to someone else.
- **`actor_id` is always `auth.uid()`**, never a caller-supplied value -- matches the column's FK to `auth.users` and keeps attribution trustworthy regardless of what the caller passes as arguments.
- **Gate is officer/team_leader-or-site-admin**, via `my_team_role(p_team_id) in ('officer', 'team_leader')` or `is_site_admin()` -- the same pair every other officer-tier policy in this schema checks (post-#294 rename; the value is no longer `admin`).
- **Every future Phase 5 officer-write RPC should follow this same shape** (security definer, `auth.uid()`-derived actor, officer/team_leader-or-site-admin gate) instead of re-deciding the pattern per call site. Wiring existing write flows (roster edits, BiS approvals, loot marks, still on the legacy Apps Script backend) onto this function is out of scope for #214 and left for those flows' own migration issues.

[Full discussion -> #214](https://github.com/katogaming88/WGA-Raid-Hub/issues/214)

---

## 2026-07-08 -- Loot attributes to characters; unknown loot names become archived stubs

The loot importer previously kept rows whose player name no longer matched the Roster with `player_id` null (67 of phoenix's 156 imported rows, spanning 24 departed characters). Any player-keyed view drops such rows, and the Supabase loot read (#209) is player-keyed, so those rows would have vanished from the site's loot totals and Recent Loot feed.

- **Unknown loot names now become archived stubs**, through the same `registry.resolveOrStub` path attendance and scoring always used: a departed character gets a `players` row with `archived_at` set and no class/spec, and the loot row points at it. A one-time relink script backfilled the pre-stub prod rows (stub inserts, then `player_id` updates keyed on `dedupe_key`, which embeds the normalized name-realm).
- **Layering principle:** `players` rows are characters; `team_members` is the person (Discord) layer; `players.team_member_id` links them, many characters to one person. Loot attribution stays character-level -- the historical fact of who the item dropped to. Person-level grouping (mainswaps, alts, same-name characters played by one human) is a `team_member_id` linking exercise through the claims flow and officer tooling, never a loot-schema change.
- The Snarge precedent holds: two characters sharing a first name stay two rows; whether one human plays both is person-layer information.

[Loot read switch -> #209](https://github.com/katogaming88/WGA-Raid-Hub/issues/209)

---

## 2026-07-07 -- Loot columns store item track, named and valued as track (Champion/Hero/Myth)

The `difficulty` columns on `rclc_loot`, `self_received_requests`, and `priority_order` were renamed to `track` with values `Champion`/`Hero`/`Myth` (migration `20260707221243_track_vocabulary`).

- **The semantic was always the item's upgrade track, not the raid difficulty.** The GAS app translated Normal-difficulty drops to "champion", and `self_received_requests` uses the same values for M+ vault, crafted, and catalyst items that never dropped at any raid difficulty. The #320 B2 decision kept "Heroic"/"Mythic" as convenience labels ("lines up with the instance difficulty made it easier"); #343 finished the thought by adopting the real track names, and kat confirmed the column "was only called difficulty because of it being derived from the Instance column."
- **RCLC input maps deterministically for raid drops** (Normal -> Champion, Heroic -> Hero, Mythic -> Myth, from the instance string's suffix). The RCLC itemString's bonus IDs encode the track authoritatively and are the preferred source for the Phase 5 ongoing import (#219).
- **`priority_order` allows only Hero/Myth, permanently.** Champion loot drops in the first weeks of a raid and is handed out by loot council (via RCLC's roll column), never through the priority system.

[Full discussion -> #343](https://github.com/katogaming88/WGA-Raid-Hub/issues/343)

---

## 2026-07-06 -- Pending roster is a season_signups state, not a players flag

The old sheet's "Pending Roster" tab (approved applicants waiting for the roster add) needed a database home. The candidate designs were a marker column on `players` (`is_pending boolean` or `rostered_at timestamptz`, with the player row created at approve time) versus keeping the whole staging phase inside `season_signups`.

- **Chosen: no `players` row until the roster add.** Pending roster is exactly `season_signups` with `status = 'approved'` and `approved_player_id IS NULL`. The UI reads it through the `pending_roster` view (`security_invoker = on`, so the officer-only `season_signups` policies apply to callers). Promotion is `add_signup_to_roster(signup_id, is_trial, archive_player_id)`, a `SECURITY INVOKER` function that creates or unarchives the player, optionally archives a main-swap predecessor, and flips the signup to `added` in one transaction. A one-directional CHECK (`season_signups_player_only_when_added`) guarantees only `added` rows link to a player, while still tolerating the FK's `ON DELETE SET NULL`.
- **Promotion upsert has three cases** on `(team_id, name_realm)`: new character (plain insert, trial by default, `join_date = current_date`); returning archived character (unarchive the old row, refresh spec/trial/join_date, keep the same `players.id` so loot and attendance history stays attached); already-active member (link and update spec only, preserving their existing `is_trial` and `join_date`).
- **Rejected: marker column on `players`.** Four reasons. (1) `players` is public-read (`USING (true)`), so approve-time creation leaks applicant names to anonymous API callers unless the public policy is rewritten and every existing row backfilled; signup data is officer-only today. (2) It duplicates state `season_signups.status` already holds, and Postgres cannot enforce a cross-table invariant without trigger sync between two officer-writable tables, so the copies drift. (3) A pending player row can silently acquire attendance/loot/scoring rows through the name-matching importers. (4) A returning character's archived row collides with `UNIQUE (team_id, name_realm)` at approve time, and dismissing a pending player has no good answer (hard-delete contradicts #258's soft-delete, archiving pollutes history with characters that never raided). Deferring creation makes all of these unrepresentable.

---

## 2026-07-05 -- Schema documentation: generated with tbls, not hand-drawn

Triggered by losing a hand-arranged Supabase schema visualizer layout: the visualizer stores table positions in browser localStorage, per device, so it can never serve as documentation.

- **Generated over hand-drawn.** A hand-drawn diagram drifts from the migrations, and a stale diagram is worse than none. The migration SQL is already the source of truth, so the diagram is generated from it: `tbls` introspects the local stack and writes `dbdoc/` (markdown plus Mermaid ER), and a CI job fails any PR where `dbdoc/` no longer matches the schema. Regenerate with `npm run db:docs`.
- **Mermaid over SVG.** Renders natively on GitHub and diffs as text, so schema changes show up readably in PR review. SVG lays out prettier but commits unreviewable blobs.
- **RLS documented by hand.** tbls introspects structure, not policies, so `docs/RLS.md` carries the per-table policy matrix, with its own CI guard: a PR touching policy SQL must touch RLS.md.
- **Rejected: Supabase visualizer as documentation** (device-local localStorage) and **dbdiagram.io as source of truth** (canvas lives in their cloud; same one-browser trap, plus a second schema definition to keep aligned).

---

## #250 -- Schema audit: Phase 1 review

Shipped: `20260709170000_attendance_player_id_set_null.sql`, the attendance FK, the one bullet of the four that shipped (measured against production 2026-09-14: no `seasons` table, no `season_snapshots`, `team_settings` readable by `public`). The seasons table shipped as `20260914224520_seasons_table.sql` (#932, 2026-09-14), keyed by `code` rather than `slug`, with tiers refused from overlapping rather than only one left open-ended (its entry above says why). Never the `team_settings`/`season_snapshots` read lock: `20260711220932_drop_season_snapshots.sql` (#455) dropped that table, and `team_settings` is public-read on purpose, since the public pages read it. Never the auth-link trigger; `admin_grant_team_role()` (`20260904052807_team_role_grant.sql`, #910) resolves the account at grant time instead.

- **Seasons table.** Adding a `seasons` lookup table (`slug` PK, `name`, `starts_at`, `ends_at`) instead of a format CHECK on `season text` columns. A CHECK can't catch a well-formed typo (`MN11` vs `MN1`); only an FK against a canonical table can. `ends_at IS NULL` also gives "current season" for free, which the priority generator and #143 (archived seasons) both need.
- **team_settings / season_snapshots SELECT policy.** Locked down to team members only (`my_team_role(team_id) is not null`). Both tables carry data with no reason to be publicly readable, unlike roster/loot which the public site intentionally exposes.
- **attendance FK on-delete.** Changed `attendance.player_id` to `ON DELETE SET NULL` (was `CASCADE`), matching `rclc_loot`. Soft-delete (`players.archived_at`, decided in #258) is the primary path; this FK change is the safety net if a hard-delete ever happens anyway.
- **Auth-link backfill.** Added an `AFTER INSERT` trigger on `team_members` and `site_admins` that backfills `auth_user_id` immediately if the person already has an `auth.users` row (covers the case where someone logs in via Discord before an officer seeds their row).
  - **Correction, 2026-09-04 (#910): that trigger was never written.** `pg_trigger` on all five grant and roster tables carries only `updated_at` and one self-update guard, and no migration contains it. The trigger that does exist, `on_auth_user_created`, is `AFTER INSERT ON auth.users`, so it fires at account creation and covers the opposite case: a row seeded _before_ the person signs in. The case this bullet describes, a row seeded _after_, was never handled, which is why production carried an unlinked grant row that read as correct and granted nothing, and why `docs/supabase-setup-guide.md` claimed the column "fills itself on first sign-in". `admin_grant_team_role()` replaces the trigger by resolving the id in the grant statement itself.
  - **Two of this entry's four bullets have now been found unshipped.** The attendance FK was caught the same way in July and is recorded at the #218 entry above ("the decision #250 already called for but never actually migrated"). The seasons table and the `team_settings`/`season_snapshots` read rule have not been checked against the live schema. A decision log records intent: an entry describing a schema object is a claim to verify against `pg_trigger`, `pg_proc` or `pg_constraint` before anything leans on the behaviour it promises.

[Full discussion -> #250](https://github.com/katogaming88/WGA-Raid-Hub/issues/250)

---

## #257 -- Schema hardening (constraints, timestamps, triggers)

Umbrella issue. Original scope, later split into #262 (nullability/duplicate guards), #266 (updated_at), #267 (team_id consistency trigger):

- Unique constraints: `attendance(team_id, player_id, raid_date)`, `bis_items(player_id, item_id)`, `priority_order(team_id, season, item_id, difficulty, player_id)`, `priority_order(team_id, season, item_id, difficulty, rank)`, `item_bosses(item_id, boss)`, `classes_specs(class, spec)`, `teams.slug`.
- CHECK constraints on status/enum-like columns across `season_signups`, `attendance`, `self_received_requests`, `bis_requests`, `mplus_exclusion_requests`, `rclc_loot.difficulty`, `priority_order.difficulty`, `classes_specs.role`, `items.armor_type`.
- **Original updated_at table list:** `players`, `bis_items`, `priority_order`, `team_members`, `team_settings`, `season_signups`. (Note: this list drifted when #266 was spun out -- see that entry and #272.)
- **Original team_id trigger table list:** `attendance`, `rclc_loot`, `self_received_requests`, `bis_requests`, `mplus_exclusion_requests`, `priority_order` (six tables -- see #267/#271 for how `priority_order` got dropped along the way).

[Full discussion -> #257](https://github.com/katogaming88/WGA-Raid-Hub/issues/257)

---

## #258 -- Scoring, WCL data, and identity design decisions

Shipped: `20260704204411_initial_schema.sql` carries the tables and columns below. The `bis_items` half of the last bullet was reversed by `20260725135340_bis_items_item_preferences_season.sql` (PR #579); see its correction.

- **scoring table:** add `season text NOT NULL`, unique key becomes `(player_id, season)`. Additive per season instead of overwritten, for trend analysis and priority generation.
- **player_wcl_season_perf (new table):** separate from `scoring` -- different source (WCL character API vs. team reports), different update cadence (once per season vs. per raid import). Holds `best_perf_avg` / `median_perf_avg` fetched at season start, used as the heroic priority baseline until current-season `scoring` data accumulates.
- **Identity/lifecycle fix:** `players.team_member_id` (FK -> `team_members.id`, nullable) links a character row to the person/Discord account. `players.archived_at` (soft-delete) preserves character history across a main-swap instead of losing it to a hard-delete. `season_signups.approved_player_id` (FK -> `players.id`, `ON DELETE SET NULL`) links a signup to the character it produced.
- **Season-scoping of wipe-between-seasons tables:** `scoring` gets a `season` column (preserve history). `mplus_exclusion_requests` and `bis_items` do NOT -- both wipe between seasons on purpose (gear/tier resets the exclusion criteria and BiS lists are rebuilt fresh each tier), and that intent is written down here so it isn't mistaken for a bug later.
  - **Correction, 2026-09-14 (#943): `bis_items.season` exists.** `20260725135340_bis_items_item_preferences_season.sql` (PR #579) added it so Other Sources placeholder rows could expire with their season, and production holds 4 rows, all four carrying one season value. The `mplus_exclusion_requests` half stands. #935 retires `bis_items` altogether.
  - **Retired, 2026-09-20 (#935): the table is gone**, `20260920234054_retire_bis_items.sql`; see that entry.

[Full discussion -> #258](https://github.com/katogaming88/WGA-Raid-Hub/issues/258)

---

## #262 -- Nullability + duplicate-guard hardening

- `bis_items.item_id` and `mplus_exclusion_requests.player_id` set `NOT NULL` (both tables empty at the time, no backfill cost).
- `mplus_excl_one_pending_per_player` partial unique index (`(player_id) where status = 'pending'`) replaces the dropped `(player_id, week_of)` constraint -- one open request per player, resolved rows stay as history.
- **priority_order rank-reorder safety -- Option B (delete + reinsert).** The `(team_id, season, item_id, difficulty, rank)` unique constraint fails mid-statement on bulk re-rank updates (Postgres checks row-by-row). Decided to have the app delete + reinsert the full list per reorder, rather than making the constraint `DEFERRABLE`. **Scope note:** this decision applies only to the reorder app logic, which doesn't exist yet (the priority list feature is still GAS/Sheets-based) -- it does NOT apply to schema/trigger work on `priority_order`, which should proceed independent of when the reorder UI gets built. See [[project_priority_order_migration]] in memory and #271 for why this distinction matters.

[Full discussion -> #262](https://github.com/katogaming88/WGA-Raid-Hub/issues/262)

---

## #266 -- updated_at timestamps

- Added `updated_at timestamptz` + shared `set_updated_at()` BEFORE UPDATE trigger to six tables: `players`, `season_signups`, `bis_items`, `scoring`, `mplus_exclusion_requests`, `priority_order`.
- **Nullable, no default.** A freshly inserted row has `updated_at = NULL` until its first real update. None of these tables (aside from `season_signups`, which has `submitted_at`) have a separate created-at column, so leaving `updated_at` null at insert is what lets you tell "never edited since creation" apart from "edited at time X." (The original #266 write-up justified this as "no backfill needed," which isn't accurate -- `NOT NULL DEFAULT now()` backfills for free on `ADD COLUMN` -- the real reason is the one above; corrected in #272.)
- **Table list note:** this six-table list does not match #257's original list (`team_members` and `team_settings` were dropped, `scoring` and `mplus_exclusion_requests` were added). No comment anywhere explains the swap -- see #272, where the omission of `team_members`/`team_settings` was confirmed as unintentional and fixed.

[Full discussion -> #266](https://github.com/katogaming88/WGA-Raid-Hub/issues/266)

---

## #267 -- team_id consistency trigger

- Added `check_team_id_matches_player()` (BEFORE INSERT OR UPDATE) to five tables: `attendance`, `rclc_loot`, `bis_requests`, `self_received_requests`, `mplus_exclusion_requests`. Raises if the row's `team_id` doesn't match `players.team_id` for the given `player_id`; skips the check when `player_id` is null (allowed on `rclc_loot` after a player delete).
- `bis_items` intentionally excluded -- no denormalized `team_id`, derives team through the `player_id` FK by design.
- **`priority_order` was left off this list** despite being named in #257's original six-table scope. Confirmed a plain implementation oversight, not a deliberate exclusion -- fixed in #271.

[Full discussion -> #267](https://github.com/katogaming88/WGA-Raid-Hub/issues/267)

---

## #271 -- priority_order missing team_id consistency trigger

- Added `check_team_id_matches_player()` trigger to `priority_order` (table was empty, no backfill concern), bringing it in line with the other five tables from #267.

[Full discussion -> #271](https://github.com/katogaming88/WGA-Raid-Hub/issues/271)

---

## #272 -- updated_at coverage + nullable/default revisit

- **Coverage:** add `updated_at` + `set_updated_at()` trigger to `team_members` and `team_settings` too, matching #257's original scope. Both are clearly mutable (`role` changes, `auth_user_id` backfill, `name_realm` swaps on `team_members`; officer-edited `config` on `team_settings`) with no existing timestamp column, and no reason for the #266 omission was ever recorded.
- **Nullable/default:** confirmed keep nullable, no `DEFAULT now()` -- see the corrected rationale under #266 above.

[Full discussion -> #272](https://github.com/katogaming88/WGA-Raid-Hub/issues/272)

---

## #283 -- Roster "Priority" column's RL/Officer values are legacy, no migration needed

- The GAS Roster sheet's `Priority` column is documented as `1=RL, 2=Officer, 3=Tank, 4=Heal, 5=DPS, 6=Bench`, but every write path (`roleToPriority()`) only ever produces `3`/`4`/`5`/`6` -- nothing in the app has ever written `1` or `2`. Officer status is tracked entirely separately (Discord ID list today, `team_members.role` in the new schema).
- Confirmed with Kat: "RL" was never a distinct app concept, just a manual Sheet-only sort aid; a raid leader is almost always (not by rule) also an officer, and no dashboard permission or display logic has ever depended on it.
- **Decision:** no RL concept needs a home anywhere in the new schema. The already-migrated `players` table correctly has no equivalent column (role derives from `class_spec_id`, bench is its own `is_bench` boolean). Any leftover `1`/`2` in a live Sheet row is dead data with nothing to carry over.
- This also closes out this specific instance of the migration plan's open "does any officer hand-edit the Sheet in a way the dashboard can't do?" question -- no gap found.

[Full discussion -> #283](https://github.com/katogaming88/WGA-Raid-Hub/issues/283)

---

## #294 -- Permission tier names: raider / officer / team_leader, plus site_admin

- The word "admin" meant two unrelated things: the top per-team role in `team_members.role`, and the global `site_admins` table. No doc defined the difference, and `docs/supabase-setup-guide.md` lumped officer and admin into one tier even though three write policies separate them (`team_settings`, `team_members`, `season_snapshots`).
- **Decision:** the stored per-team role value `admin` is renamed to `team_leader`; the global tier is always written `site_admin`. Bare "admin" appears nowhere in docs or UI copy. The rename shipped as a migration that updates the stored values, the CHECK constraint, and all 20 policies that referenced the old literal (the three "Admins write ..." policies are now "Team leaders write ...").
- Live data confirmed the tier is load-bearing before renaming: each team has exactly one `team_leader` row, and two of the three are NOT site admins, so the role cannot be replaced by `site_admins` without over-granting.
- The UI will honor the officer/team-leader split when the frontend moves to Supabase; that scope (which Admin-tab panels tighten, which stay officer-level) is recorded in #317.

[Full discussion -> #294](https://github.com/katogaming88/WGA-Raid-Hub/issues/294)

---

## #580 -- bis_items/item_preferences: season column for Other Sources placeholder scoping

- Other Sources rows (`M+`/`Crafted`/`Catalyst`, used as BiS/Wishlist stand-ins for gear not from a raid drop) aren't tied to a raid zone, so `isItemInSeasonScope()` always treated them as in scope regardless of the viewed season -- an officer's "M+ - Head" pick from Season 1 kept showing up forever, even in a Season 2 view, unlike real items (scoped via `items.wcl_zone_id`).
- **Decision:** added a nullable `season` text column to both `bis_items` and `item_preferences`. New rows (any item, not just placeholders) are stamped with `resolveSeasonView()`'s current value -- the same `raid_zones.season`-format string ("Midnight Season 1"), not the short `priority_order.season`-style code ("MID1"). `isItemInSeasonScope(name, rowSeason)` gained an optional second parameter used only for placeholders; real items still resolve purely through `items.wcl_zone_id`, ignoring it.
- Existing rows were backfilled to each team's `team_settings.config->>'seasonName'` (the best available guess for "when was this tagged"), since neither table nor any other table records a per-team "current season" more precisely than that free-text field.
- Rows with no season stamped (backfill gap, or any future manual insert that skips the column) fail open -- shown regardless of season -- matching the existing fail-open convention for real items with no `wcl_zone_id`.
- **Follow-up not included:** `getIncompleteWishlists()`'s completeness check (`js/tabs/tab-priority.js`) still counts a raider's own stale-season Other Sources tag as "covering" a slot -- only the _display_ of these rows (BiS Lists editor, Wishlist's own Other Sources card) was season-scoped this pass.

[Full discussion -> #580](https://github.com/katogaming88/WGA-Raid-Hub/issues/580)

---

## #633 -- attendance.status: Late (with notice) / Late (no notice), 90%/50% weight

- Officers had no way to record a player showing up late without either marking them fully Present (overcounting) or as a harsher status like Excused/No Show that doesn't reflect "showed up, just not on time." Two new literal values were added to `attendance.status`'s CHECK constraint: `Late (with notice)` (90% weight) and `Late (no notice)` (50% weight) -- between `Present`/`Bench`/leave statuses (100%) and `Excused` (80%) on one side, and `No Show` (0%) on the other.
- `attendance.status` is a plain `text` column gated by a CHECK constraint, not a Postgres enum, so this is additive (`DROP CONSTRAINT` + re-`ADD` with the two new literals) -- no backfill needed, no existing rows affected.
- The weight/status list is duplicated client-side in ~6 places with no single source of truth (`ATTENDANCE_WEIGHTS_JS`, a separate and already-inconsistent `attendTrendValue`/`attendTrendColor` pair for the trend sparkline, `ATTENDANCE_STATUSES` in tab-attendance.js, two independently-declared `CARD_STATUSES` arrays in common.js for the profile card) -- all updated together this pass rather than consolidated, to keep the change additive and low-risk.
- Both new statuses count as "attended" for the trend chart's physical-presence tooltip (they did show up) but as "penalizing" in `mapSupabaseAttendanceDetails`'s below-threshold officer view (neither is full credit), same treatment as `Excused` already gets.
- **Follow-up not included** (tracked as a separate PR): tying the WCL attendance sync (`supabase/functions/wcl-sync`) into detecting probable lateness. Today the sync only determines report-wide presence/absence, not per-fight timing -- no raid-start-time-of-day is stored anywhere, and there's no "flag this row for officer review" concept in the schema. The agreed design for that follow-up: detect a player missing the raid's first logged pull but present in later ones, and flag the row via a new `source = 'WCL (Late?)'` value with `status` left empty (not set to `Present`), so it surfaces in the grid for an officer to manually classify -- the sync itself never guesses which of the two Late statuses applies.

[Full discussion -> #633](https://github.com/katogaming88/WGA-Raid-Hub/issues/633)

---

## #636 -- healer-only and tank-only trinkets filtered from wrong-role wishlist/BiS views

- Some trinkets' equip/on-use effect is entirely about healing/protecting allies (no damage, no self-buff a DPS spec could use) or entirely about reducing/absorbing damage the wearer takes (no throughput value outside a tank spec) -- but nothing in the catalog's stat data (`armor_type`/`main_stats`) rules either out, so the wrong-role specs saw them as options in the Wishlist and officer BiS grid. One of the four healer-only items (`Preternatural Antivenom`) isn't even Int-restricted -- its `main_stats` is `[]` (confirmed stat-less), so before this it showed to literally every spec in the game.
- **Decision:** two client-side denylists, not a schema column. `HEALER_ONLY_TRINKETS`/`TANK_ONLY_TRINKETS` (`js/common.js`) are Kat-curated `{itemName: true}` maps, same manual-per-tier-edit workflow already used for `CURRENT_SEASON`/`TOKEN_SLOT_KEYWORDS`. Rejected a new `items` column (manual curation via SQL Editor, or fragile tooltip-text parsing) since the affected set is expected to stay small. Every current-tier Intellect trinket (14) and every current-tier Strength/Agility/stat-less trinket (17) was checked live against Blizzard's/Wowhead's actual proc text before adding an entry -- not guessed from item names.
- Not a mechanical "must trigger off a specific word" rule -- `Soulcoiler Ritual Vessel` (healer) is a plain on-use ability, not gated behind a healing-spell cast, and `First Mate's Shellward` (tank) is a plain on-use shield, not a proc -- both still belong on their list since their only effect has zero value outside the intended role. `Idol of the Howling Nexus` (tank) was a genuine judgment call: its proc triggers off dodge/parry/block (tank avoidance stats), but has a guaranteed 15-second fallback trigger even at 0% dodge/parry/block, so it's not strictly _unusable_ by a DPS spec -- included anyway since Kat confirmed it as one of the two Season 2 tank trinkets. Judgment call each time, Kat-confirmed per item, not automated.
- Checked against the viewing player's `SPEC_ROLE` value (`'Heal'`/`'Tank'`), not their class -- so e.g. a Discipline Priest still sees a healer-only trinket while a Shadow Priest doesn't, even though both are the same class.

[Full discussion -> #636](https://github.com/katogaming88/WGA-Raid-Hub/issues/636)

---

## #609 -- items.weapon_subtype: filter Weapon/Off Hand rows by class-allowed weapon type

- `items.slot` only ever distinguished One-Hand/Two-Hand/Ranged/Off Hand -- no weapon subtype (Sword/Axe/Mace/Dagger/Staff/Polearm/Warglaive/Bow/Gun/Shield) was stored anywhere, so e.g. a Mage's Weapon wishlist row showed every class's Maces and Polearms mixed in with actual Mage-usable weapons, since neither `armor_type` (weapons carry none) nor `main_stats` (shared across many classes) rules out a wrong weapon type.
- **New nullable `items.weapon_subtype` text column**, populated by `scripts/fetch-item-stats.js` in the same pass as `main_stats`/`secondary_stats` -- zero extra network calls, since the subtype name (e.g. `"Sword"`, `"Shield"`) is already present in both the Blizzard API response (`preview_item.item_subclass.name`) and the Wowhead tooltip fallback (the `<!--scstartCLASSID:SUBCLASSID--><span>NAME</span>` marker), gated to item_class id 2 (Weapon) or id 4/subclass 6 (Shield) so an armor piece's item_subclass name (e.g. "Rings") never gets miscategorized as a weapon type.
- **Class -> allowed weapon-type table** (`CLASS_WEAPON_TYPES`, `js/common.js`) is Kat-curated static game-design data, keyed by handedness (One-Hand/Two-Hand/Ranged) since the subtype name alone doesn't distinguish them -- e.g. Mage gets One-Hand Sword but not Two-Hand Sword, while still getting Two-Hand Staff. A web reference was tried first and rejected as unreliable (came back self-contradictory on armor types, and conflated classic-era mechanics like the pre-Legion separate Ranged slot with current retail). Warrior/Rogue deliberately omitted from Ranged despite being technically able to equip it -- neither receives a ranged weapon as loot in current itemization.
- **Shield eligibility** (`CLASS_SHIELD_USERS`) is a separate flag (Warrior/Paladin/Shaman only) checked against `weapon_subtype === 'Shield'` on the Off Hand row -- non-shield Off Hand items (tomes/orbs) carry no `weapon_subtype` at all and stay filtered by main-stat only, same as before.
- Same null-safe convention as every other catalog filter here: a null/unbackfilled `weapon_subtype` shows the item to everyone rather than hiding it, so existing (pre-backfill) items aren't affected until `fetch-item-stats.js` is re-run.

[Full discussion -> #609](https://github.com/katogaming88/WGA-Raid-Hub/issues/609)

---

## #722 -- item_preferences.synced_bis: distinguish explicit vs. mirrored BiS tags on ring/trinket sibling slots

- A real ring/trinket is always unique-equip, so tagging it BiS on one numbered slot (Trinket 1, say) mirrors that same status onto the sibling row (Trinket 2) -- same physical item, can land in either socket. That mirror was previously indistinguishable from an explicit tag: both rows just read `status='bis'`, so the Wishlist card for _either_ slot showed "Already your Trinket 2 BiS pick" even on the slot the raider actually clicked.
- Surfaced by a raw SQL backfill that promoted 74 stale cross-rated rows to `bis` (correct data, done outside the app's normal write path), which exposed this display gap in the BiS List summary, the officer's read-only Wishlist view, and the raider's own interactive Wishlist cards.
- **New `item_preferences.synced_bis` boolean column** (default `false`). `false` = the row the raider explicitly clicked; `true` = the row the app wrote to keep the sibling slot in sync. `wishlistLockedBySibling()` (`js/wishlist.js`) now locks/shows the note only on the `synced_bis: true` side; the explicit side stays freely editable even though it too reads BiS.
- Considered inferring direction from `created_at` ordering instead of a schema column -- rejected as fragile: doesn't cleanly handle old/ambiguous data, and relies on the sync write always landing microseconds after the explicit one.
- Existing pairs backfilled by `created_at` ordering within each same-item Finger/Trinket pair (earlier row = explicit, later = synced) in the same migration, since every current dual-BiS pair in the live data matched exactly that shape.

[Full discussion -> #722](https://github.com/katogaming88/WGA-Raid-Hub/issues/722)

---

## #903 -- officer_set_rsvp(): the officer-correction path raid_rsvps was left without

The 2026-09-03 "raid_rsvps has no public or officer write policy at all" decision (above) deliberately left every write to `set_own_rsvp()`, but named the exact shape a future correction path should take if one ever became needed: "its own explicitly-named function/action later, not a blanket write grant." #903's per-day calendar view asked for exactly that -- officers correcting another raider's RSVP inline.

`officer_set_rsvp(p_team_id, p_player_id, p_raid_date, p_status, p_note)` is that function, SECURITY DEFINER, gated the same way as `set_team_officer_bios()` (officer/team_leader via `my_team_role()`, or `is_guild_officer()`, or `is_site_admin()`). `raid_rsvps`'s RLS is untouched -- still SELECT-only, no INSERT/UPDATE/DELETE policy for anyone; this RPC remains the only officer write path, same shape as `set_own_rsvp()` for raiders.

Two deliberate differences from `set_own_rsvp()`:

- Takes `p_player_id` as a parameter rather than resolving from `auth.uid()` -- an officer is acting on someone else's row, not asserting their own status, so there's no "own row" TOCTOU concern to design around here.
- No bench-on-a-normal-night gate on the target player. `set_own_rsvp()` blocks a bench raider from setting any status on a normal night because there's nothing for them to override there; an officer correction has no such restriction, since fixing a bench player's row (including on an optional night) is exactly the use case.
- A note is always required, even though the officer -- not the raider -- initiated the change, so the raider can see why their status was changed on their behalf.

[Full discussion -> #903](https://github.com/katogaming88/WGA-Raid-Hub/issues/903), part of #640.

---

## #924 -- players.is_rotator: a third roster status, officer-assigned per raid week rather than self-RSVP

Phoenix needed a roster status for a pool of players who rotate through a shared raid slot rather than each having a guaranteed spot: not automatically Present/Attending like a full roster member (same as Bench), but unlike Bench, individual rotators don't self-RSVP their own "in" status -- officers pick who's in for the week.

**New `players.is_rotator` boolean**, parallel to `is_bench`, set from the same roster-editing UI (`js/tabs/tab-roster.js`).

**Granularity: per raid week, not per raid night.** An officer thinks in terms of "who's rotating in this week," not clicking through each individual raid date -- picking a fixed number of slots or a day-level grain would have made the common case (assign someone for the whole week) require N separate actions. `raid_rsvps` stays per-date/per-player though (no new week-grain table): `officer_set_rotator_week(p_team_id, p_player_id, p_week_start, p_in)` recomputes the raid nights inside the Sunday-Saturday week containing `p_week_start` the same way `js/calendar.js`'s `computeRaidNights()` does client-side (an active `raid_schedule` weekday rule, minus a `cancelled` exception, plus an `added` one), and fans the single week-level call out into one `Rotator-In` `raid_rsvps` row per night (or deletes them all, for `p_in = false`). A `Rotator-In` row is picked up by the same per-date override lookup every other RSVP status already goes through, so the calendar UI needed no new read path -- only a new write one.

**Rotators can still self-RSVP.** `set_own_rsvp()` already only gates on `is_bench`, not `is_trial`/`is_rotator`, so a rotator can self-flag Late/Leaving Early/Tentative/Absent without any change to that function -- letting a rotator say "I can't make it" even on a night they weren't assigned. There is no rotator-facing way to self-mark "in"; that stays exclusively `officer_set_rotator_week()`.

**Loot priority:** `generate_priority_order()`'s `status_tier` sort (2026-07-31 decision, above) gains a fourth tier -- Rotator sorts below a full-status raider but above Bench, inserted between the existing Trial (1) and Bench (now 3) tiers, at 2. No score discount, same as the existing tiers -- purely a sort-order change.

[Full discussion -> #924](https://github.com/katogaming88/WGA-Raid-Hub/issues/924), part of #640.

## #956 -- boe_items.found_posted_at: a claim column rather than a dedup table

`boe-webhook` posted whatever its caller sent it, and that caller is the public report card, so the guild channel printed whatever reached the endpoint. The function takes a row id now and posts what the row holds, which needs one guarantee from the database: a find is announced once.

**A nullable column on the row, not a table of sent messages.** `update ... where id = $1 and found_posted_at is null returning id` is the whole mechanism: the winner of a race gets the row back, the loser gets nothing, and a refused post sets it back to null so a Discord outage does not cost a find its message. A separate table would carry a foreign key, a policy and a cleanup story for one boolean fact per row. `raid_signup_sheets.message_id` is the same shape one table over.

**No new policy and no new guard.** `check_boe_status_transition()` compares old and new with the metadata columns subtracted, so any column outside that list is already refused to `authenticated`, and the UPDATE policy already admits neither anon nor a plain raider. The service role bypasses both, which is what the Edge Function connects as. That is the argument #889 made for `finder_discord_id`, reused rather than re-litigated.

**No audit_log row.** `write_audit_log` needs `auth.uid()` and the service role has none. The column is the record.

**The first `*_at` here with no status coupling.** The other four are lifecycle facts carrying an `iff` CHECK against `status`; this one says a message was sent, which is true of a row in any state. The migration backfills existing rows from `created_at`, because rows left null would each be claimable once by anyone who guesses an id at an endpoint that takes no credentials.

[Full discussion -> #956](https://github.com/katogaming88/WGA-Raid-Hub/issues/956).

## #969 -- app_version(): the migration ledger head as a public fact

Shipped: 20260909170340_app_version_ledger_head.sql

The schema had no version anyone could ask for. The ledger holds one, `supabase_migrations.schema_migrations`, but it sits outside `public`, is owned by `postgres`, and grants nothing to any API role, so no client could read it and no page could tell whether the database behind it was the one its code expected.

**A function rather than a grant.** Opening the ledger to `anon` would answer the same question and hand over the applied statements alongside it, since that table stores each migration's SQL in a `statements` column. The definer function returns two scalars derived from it. The distinction is asserted rather than asserted-to: the test calls the function and selects from the table in the same transaction as the same role, and expects the second to be refused.

**`{head, count}` and nothing more.** The table has three columns and no timestamp, so an applied-at is not available to return, and the count is worth the extra field because it separates "behind by one" from "restored from a backup" at a glance. Anything richer would be describing migrations to a raider's browser.

**No `service_role` grant.** Nothing server-side asks this. The Edge Functions connect with a key that bypasses RLS and could read the ledger directly if one ever needed to.

[Full discussion -> #969](https://github.com/katogaming88/WGA-Raid-Hub/issues/969).

## #1050 -- migrations reach production from the deploy pipeline, ahead of the site

Shipped: no migration. Workflow and CI only; the read half is `app_version()` from #969.

A frontend release deployed the moment it merged, because GitHub Pages built from `main` on its own in about forty seconds, while `supabase db push` stayed a separate step someone ran in a terminal afterwards. Between those two the deployed site called RPCs the database did not have, and the failure surfaced as scattered errors at individual calls rather than as one statement about the system.

**Prevention rather than detection.** #970 proposed reading the ledger head at boot and showing a banner while it trailed `REQUIRED_SCHEMA`. That describes the window accurately and leaves it open. One workflow now applies the migrations and then publishes the site, with the publish depending on the apply, so after every successful deploy the two values agree by construction and there is nothing left for a banner to report. #970 closed as superseded.

**The credential already existed.** `SUPABASE_DB_URL` carries the ledger read in three workflows, and that read touches a table only `postgres` can see, so the deploy needed no new secret and no new trust.

**Applying is no longer a thing anyone remembers to do, so the ledger discipline stops being advisory.** SQL applied by hand in the dashboard leaves `supabase_migrations.schema_migrations` behind; that already failed a check, and now it blocks every deploy until `supabase migration repair --status applied` runs. The consequence lands on whoever can fix it rather than on raiders, which is the argument against the banner restated.

**The pull request check had to change meaning, because the normal state changed.** A committed and unapplied migration used to mean somebody forgot to push; it now describes every migration PR before its merge. The check takes `--pending-ok` there and passes those, while still failing the two shapes that describe a push which would refuse: a pending file sorting below the newest applied version, and a ledger row with no file behind it. The strict form runs in the deploy, straight after the push, where anything pending means the push silently did not take.

**Jekyll stays in the loop deliberately.** `build.json` carries empty front matter so that the deployed commit and build time are rendered into it, and that file is the only record of which commit is live. The workflow runs the same build container Pages ran, so switching the publishing source changed who invokes Jekyll rather than what it produces.

[Full discussion -> #1050](https://github.com/katogaming88/WGA-Raid-Hub/issues/1050).

## #1216 -- boss lineups: a standing group per boss, copied into each raid night

Shipped: 20260918005412_boss_lineups.sql

Phoenix runs 24 raiders into 20 seats per boss, and the seats rotate boss by boss and night by night instead of benching or rotating people for a whole night. Kat and the officers picked the grid layout on 2026-09-17: raiders down the side, the season's bosses across, a click puts a raider in or takes them out for that boss.

**What is stored is the plan the officers make: "this group kills boss 5".** Kat chose this on 2026-09-18, from Rex's review of the first draft on [#1231](https://github.com/katogaming88/WGA-Raid-Hub/pull/1231). Three tables: `boss_groups` holds the standing group per boss, kept once and changed only when the team changes; `raid_night_bosses` holds the bosses on one night's list; `raid_night_lineups` holds that night's plan, one row per raider in for a boss. A night is filled from the groups ahead of time and then edited for that night only. A change meant to stick is made to the group ("Save to the group" beside "Save tonight" on the page).

**Why not store only who sits out.** The first draft stored the sit-outs and worked out "in" from whoever was left on the roster that night. That is cheap when everyone fits, but on a 24-on-20 team it needs four rows per boss every night anyway, and it goes quietly wrong on every roster change: a raider who joins mid-week is in for every boss, over the cap, with no signal; a raider who is archived or swaps mains (`review_main_swap_request()` archives the old row) drops out of the plan; a raider who answers Absent vanishes and comes back if they clear it. And a night already played cannot be reconstructed, because "in" depended on the roster as it was then. With the plan written down, each of those becomes something an officer sees: a joiner is available until placed, an archived raider leaves a hole, "planned in, now Absent" is a conflict to re-plan, and a night nobody planned reads as not planned. The cost is about 160 rows a night against about 32, which is nothing to Postgres. Assignments without standing groups were weighed too; they need the officers to copy the plan by hand every week for a lineup that rarely changes.

**A night follows its groups until an officer saves it.** `fill_raid_night()` puts every boss of that night's season that has a group on the list, in pull order, with the group minus archived and bench raiders. Bench raiders are left out of every fill, even when they are in a group (Kat, 2026-09-18): everyone on the roster shows on the grid, a bench raider starts out on every boss, and an officer puts them in for a fight or the whole night. pg_cron runs it hourly for the coming week (`fill_upcoming_raid_nights()`), and only on nights with no plan, so a raid added mid-week is filled within the hour and nothing already planned is overwritten. Until an officer saves a boss for a night (`confirmed_at`), editing that boss's group also updates it on the coming nights, so a group changed on Tuesday reaches Thursday. Once saved, the night keeps what was saved. A boss the team is not pulling that night stays on the list as `skipped`, so "not tonight" is recorded and a night with every boss skipped is not refilled.

**Bosses by `raid_encounters.id`, not by name.** `wcl-progression-sync` upserts every encounter of a zone from Warcraft Logs on every run, before any report exists, and Season Settings' "Refresh from WCL" stamps each boss with its Warcraft Logs id, so a boss listed there has a row within a sync. A renamed raid or boss keeps its plan. `raid_zones.season` and `is_mini_raid` give the season and the seat cap. A hand-typed boss with no zone cannot be planned until the sync sees it.

**Two officers on one night.** Every write takes the same per-team `pg_advisory_xact_lock`, so overlapping saves queue instead of interleaving. Each save also sends the list the page last read (`expected_player_ids`), and the function refuses the save if the stored list has changed since, so an officer on a stale page reloads rather than silently undoing someone else's swaps.

**Functions, no table write grant.** `set_boss_group()`, `plan_raid_night()`, `set_raid_night_lineup()` and `set_raid_night_boss_skipped()`, each gated like `officer_set_rsvp()`, refusing raiders who are archived or on another team, and writing one audit entry carrying the full list. `boss_groups` and `raid_night_lineups` carry the `check_team_id_matches_player()` trigger like the other `(team_id, player_id)` tables.

**The team's raiders read it.** Each raider will see "your bosses tonight" on the night page, so the read covers anyone with an active character on the team, plus officers, guild officers and site admins. No public read.

**Not decided here:** whether the bot tells a raider when they are swapped out; whether bosses already killed this week grey out (that needs the progression sync to keep weekly kills, a separate change); and attendance taking the lineup as its reference, so a planned sit-out on the first boss is not flagged as late ([#1242](https://github.com/katogaming88/WGA-Raid-Hub/issues/1242)).

**Kills by week are kept (2026-10-02, #1246).** The progression sync now keeps every Heroic and Mythic kill in `team_raid_kills`, and `team_raid_kills_this_week` lists the bosses down since the Tuesday reset. Each kill now takes its boss off the team's later nights that lockout (`skip_killed_bosses()`, with the kill in `raid_night_bosses.skipped_for_kill_id`), and `fill_raid_night()` plans such a boss as skipped; showing them on the grid is the page's.

[Full discussion -> #1216](https://github.com/katogaming88/WGA-Raid-Hub/issues/1216).

## #1244 -- the boss lineup's per-boss cap and role targets come from data

Shipped: 20260918164633_boss_lineup_role_targets_and_caps.sql

The lineup grid (#1231/#1232) checked every boss against numbers typed into `app/src/calendar/lineup.ts`: 20 for a Mythic raid, 25 for a mini raid, from `raid_zones.is_mini_raid`, plus two tanks and four healers wanted. Kat's comment on the issue found the gap that forced this: Nymrissa Wavecaller and Kith'ix are flex bosses inside The Venomous Abyss that allow 25 on Mythic while the raid's other eight allow 20, and WCL lists all ten under one zone, so a cap that lives on the zone can never say that -- both grids read a 24-raider group on those two bosses as "4 over" when it is fine.

**The cap moves to the boss.** A nullable `cap` on `raid_encounters`, null meaning "use the raid's own cap" (today's `is_mini_raid` rule, unchanged). `set_encounter_cap()` sets or clears it.

**Role targets get their own table, not a column on anything shared.** Unlike the cap, tanks-wanted and healers-wanted are a team's own call, not reference data every team reads the same way, so they live in a new `team_lineup_settings`, one row per team, keyed by `team_id`. A team with no row uses today's 2 tanks / 4 healers -- nothing is seeded for the four teams that already exist, matching how the app already treats a missing `team_settings` key. `set_lineup_role_targets()` upserts.

**Two different gates, because the two writes are not the same shape of thing.** `raid_encounters` is shared across every team -- one row per zone and season, upserted by whichever team's `wcl-progression-sync` run reaches it first -- so there is no team to check a plain officer against; `set_encounter_cap()` is gated on `is_guild_officer()` or `is_site_admin()` alone, the same way other guild-wide reference writes are. `team_lineup_settings` is per-team, so `set_lineup_role_targets()` takes the same gate `set_boss_group()` does: the team's own officers and leader, a guild officer, or a site admin.

**The sync cannot clear a cap by accident.** `wcl-progression-sync`'s `upsertEncounters()` sends only `zone_id, wcl_encounter_id, name, sort_index` in its upsert payload; Postgres only overwrites the columns a caller actually sends, so a nightly sync run leaves a hand-set `cap` alone.

**Not in this migration:** unifying the buff list `js/common.js` (RAID_BUFFS/BOSS_DEBUFFS/RAID_UTILITY) and the app's own curated 13-buff subset read -- the third piece #1244 named. That is a bigger, cross-codebase change (one data source both the current site and the new app fetch from, and a decision about which buffs the lineup check itself cares about versus the roster page's fuller coverage widget) than the two schema pieces here, so it stays open on the issue rather than riding along.

**The buff list stays out of the database (2026-10-01).** Kat ruled on the issue on 2026-09-19 that the list is built in the new app and that `js/common.js`'s copy retires at cutover, so there is no table and no file both sites fetch. The app keeps one list, `app/src/roster/buffs.ts`, holding all 21 entries the current Roster tab's coverage panel shows, each with its Wowhead spell and Mass Grip limited to Blood. The lineup checks every raid buff and boss debuff plus the two utilities marked must-have, lust and a battle res, which are the 13 it checked before; the rebuilt Roster pages read the full list. Until cutover, `tests/frontend/buff-list-drift.test.js` fails whenever the site's copy and the app's disagree. A table would have changed through a migration, a PR either way, and the current site would have had to be rewired to read it.

[Full discussion -> #1244](https://github.com/katogaming88/WGA-Raid-Hub/issues/1244).

## #944 -- team_id on scoring and player_equipped_gear; the guard on every two-key table

Shipped: 20260918165131_team_id_on_scoring_and_equipped_gear.sql

Every table that files a row against a player also names the player's team, so a team's rows are read by filtering on the row and the RLS policy can scope on the row. `scoring` and `player_equipped_gear` were the last two keyed by player alone: a team-wide read of either joined through `players`, the shape the #694 row-cap sweep came from, and `scripts/ci/team-wide-read-check.js` cannot see a `players.team_id` join at all, so the equipped-gear read on the current site sat outside the check with no paging. Three two-key tables (`player_wcl_season_perf`, `raid_rsvps`, `raid_rsvp_reminders_sent`) carried both columns with no trigger. Measured on prod 2026-09-05: zero rows disagreed across every table that had both columns.

**The column, backfilled and `not null`, with the trigger on all twenty.** `team_id integer not null references teams(id) on delete cascade` on both tables, filled from `players.team_id` (itself `not null`, so the backfill leaves no gap), and `check_team_id_matches_player()` on the five tables that lacked it. The acceptance query (triggers whose function names both columns) answers 20; the eighteen two-key tables at the time of the build had fifteen guarded. No index on `team_id`: both unique keys lead with `player_id`, the tables are one row per player per season and per equipped slot, and half the two-key tables carry none.

**A write to either table names the team.** With `not null`, every writer sends `team_id`: the three score commits on the current site (attendance scores, performance scores, the season-perf seed), the `blizzard-gear-sync` Edge Function's upsert, the #320 import generator and the seed. The team is in scope at every one already, so nothing looks it up. A row filed under the wrong team is refused where it is written rather than found later.

**The team-wide reads filter on the column and page.** The current site's equipped-gear read and the new app's roster gear read filter on `team_id` and page (`fetchAllPaged`, `readAll`), which puts the first in front of the read check. Reads keyed by one player, and the database functions that join `scoring` per player (`generate_priority_order()` and its kin), are unchanged: they were never team-wide.

**Not decided here:** the write policies on both tables still resolve the team through the `players` subquery (`Officers write scoring`, `Officers write player_equipped_gear`); every other two-key table's policy reads `team_id` directly, and moving these two is a separate RLS change with its own cases. `bis_items` stays keyed by player alone until [#935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935) retires it.

[Full discussion -> #944](https://github.com/katogaming88/WGA-Raid-Hub/issues/944).

## #757 -- submit_self_received() and direct_mark_received(): one live report per character, item, slot and track

Shipped: 20260918214304_self_received_duplicate_guard.sql

A raider who did not see the confirmation clicked Mark Received again and both rows landed; with auto-approval both were approved with no officer in between (8 exact duplicate approved rows across 4 players on prod, measured 2026-08-25, cleaned up by hand through #756's Delete). `submit_bis_link()` had the same hole until `20260810224022` added its pending check.

**The key is character, item, slot and track.** Character and item alone would refuse legitimate reports: a placeholder item (M+, Crafted, Catalyst) repeats across several slots for one character, and a dual-slot item sits in both sibling slots. Slot and track compare with `is not distinct from`, so a row from before #386 with no slot matches a report sent with none and not one sent with a slot. Source and note are outside the key: a resubmit that changes the note is still the same report, and the officer reads the pending row's note.

**Pending and approved block; rejected and deleted do not.** Rejection means "not this one, try again if things change", and a deleted row is gone, so `delete_self_received_request()` is also the way to a second row when an officer truly wants one. The sentence names the state of the row found: waiting for an officer, or already marked received for the character (the approved row may be the officer's own, so the raider's sentence does not say who reported it), and the difficulty of that row (at Mythic, at Heroic, on the Champion track; left out when the row carries no track). The difficulty is there because the row keeps its Mark received button until the higher track is on file, so a refusal that named none read as "you cannot mark this at all" when picking Mythic would have worked. Both forms on the current site show the sentence as it is; the new app's form already did.

**The officer path carries the same guard.** An officer misclick makes the same pair, and the corrections UI deletes the survivor when a second row is wanted. `direct_mark_received()`'s sentences point at the pending report ("approve or reject that one") rather than a second row.

**A row lock rather than a partial unique index.** The character lookup in both functions takes the `players` row `for update` (the lock `delete_self_received_request()` and `add_signup_to_roster()` already use), so two submissions for one character serialise and the second's check runs on a fresh snapshot that holds the first's committed row. A partial unique index over the live statuses would say the same thing, and `main_swap_requests` has one, but prod still carries duplicate pairs the index would refuse to build over, and deleting them belongs to the audit-logged Delete rather than a migration. The index is the follow-up shape once the table reads clean; the existing duplicates are left where they are.

[Full discussion -> #757](https://github.com/katogaming88/WGA-Raid-Hub/issues/757).

## #1264 -- team invite links: schema, reset, resolve

Shipped: 20260922152211_team_invite_links.sql

First slice of #1264 (join a team, and its guild, straight from a link): the code, its expiry, and reset. The officer panel that surfaces it, the `/join/<code>` page that lets someone act on it, and everything past the character limit and the guild-only front page stay open (#1259, #1226 are both unbuilt, so the over-limit flag and the teamless/front-page states aren't buildable yet either).

**One row per team, not a link history.** `team_invite_links` is keyed on `team_id`: generating or resetting a link is `INSERT ... ON CONFLICT (team_id) DO UPDATE`, which overwrites the code and expiry in place. The issue's decided shape ("officers can reset it, which stops the old one working") never asks for more than one live link per team, so a log table of every code ever issued would be tracking history nobody reads.

**No public read on the table itself.** Every other team-scoped lookup table in this schema (`teams`, `team_settings`, `team_seasons`) is `Public SELECT`, but a code is a bearer credential, not a lookup value -- reading the table would let anyone enumerate every team's current invite code. The officer-only `SELECT` policy (officer/team_leader via `my_officer_team_ids()`, `is_guild_officer()`, `is_site_admin()`) is for team settings to display and copy the link; the public `/join/<code>` page instead calls `team_invite_link_resolve(code)`, a `SECURITY DEFINER` function grantable to `anon` that returns the team and guild a live code belongs to and nothing else -- no code enumeration, no table scan.

**No table INSERT/UPDATE/DELETE policy.** `team_invite_link_reset()` is the only write path (same officer/team_leader/guild-officer/site-admin gate as the read policy), so a code is always the concatenation of the team's slug and `new_url_code()` (added by #1114) rather than something a client could set to an arbitrary or guessable value.

**Expiry is a plain nullable timestamp, not a duration enum.** The issue's four options (1/7/30 days, or none) are a UI concern -- the officer panel computes `now() + interval` and passes the resulting timestamp (or null) to `team_invite_link_reset()`. Storing a duration string in the database would mean re-deriving "still active" against whatever moment the link was last reset from, for no reader that needs it.

**`team_invite_link_reset()` writes an audit entry.** A reset is the moment the old code stops working and a new one starts -- the same shape as `set_team_season()` (#939) and #770's BoE lifecycle writes, both of which call `write_audit_log()` from inside the function rather than leaving it to the caller.

**Deferred to the next PR:** everything that turns a resolved code into guild + roster membership -- `/join/<code>`'s Battle.net sign-in and character pick, and the actual `team_members`/`players` writes. There is no `guild_members` table to write to separately: today, joining a team's roster (a `team_members` row) already is the guild membership, since every team belongs to exactly one guild (`teams.guild_id`, #1114) and #1045's multi-guild-per-person question is still open.

[Full discussion -> #1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264).

## #1166 -- items say where they come from

Shipped: 20260924203209_item_source.sql

The catalog held raid loot only, so the new app's wishlist could only offer the generic `M+` and `Crafted` stand-in picks. Real M+ dungeon items and crafted gear go in the same table, told apart by a new `source` column on `items`, with the seasons each is offered in in a new table, `item_seasons`.

**A `source` column, not a new table.** `items.source` is `raid` (every existing row), `dungeon` or `crafted`, checked by `items_source_check`. A dungeon trinket is picked, marked BiS, received and shown the same way as a raid one, so it wants the same foreign keys from `item_preferences`, `self_received_requests` and `rclc_loot`; a second table would make each of them point at two places. Only raid items are ranked or exported to RCLootCouncil.

**A list of seasons per item, not a `season` on the item.** A raid item reaches its season through its raid (`items.wcl_zone_id` to `raid_zones.season`). Dungeon and crafted items have no raid, and they come back: old dungeons return to later M+ pools and crafted gear carries over, with nobody knowing in advance when. `item_seasons (item_id, season)` holds one row per pair, so a returning item gets a new pair from the same yearly import (`scripts/dungeon-items-sql.js` keeps the existing item and adds the season) and never a migration or an edit to each of a dungeon's 20 to 30 rows. A single `season` column would have made the second season's import skip the item and leave it unoffered. Public read like `items`; no write path for clients. A raid item has no row, and nothing in the database refuses one: the new app reads raid items by their zone and everything else through this table.

**The stand-in rows do not change.** `M+`, `Crafted` and `Catalyst` keep `is_placeholder = true` and `source = 'raid'`. They and their special cases go at cutover (#1105) with #1032, when raiders re-mark the real item.

**Where the raid-only rule is enforced.** `build_rclc_export()` and `bis_demand_vs_awards` each gained `i.source = 'raid'` next to their existing `not i.is_placeholder`. `generate_priority_order()` is only ever called for raid items and has no placeholder path, so it is untouched. The new app's own skips (`lootPriority.ts`, `wishlist.ts`) follow in the same PR.

**Crafted quality is not a column.** Mark Received keeps the Champion, Hero or Myth track for a crafted piece, read as the crest level it was crafted at. Raiders already do this (44 of 51 crafted receipts on prod say Myth), so `self_received_requests` does not change.

[Full discussion -> #1166](https://github.com/katogaming88/WGA-Raid-Hub/issues/1166).

## #1185 -- the app preview stays on the live database; database tests use a sandbox team

Decided 2026-09-26. No migration in this entry.

The preview at `wga-raid-hub-app.pages.dev` reads and writes the production database, and from Revamp 3 its officer buttons are real actions. The options were a second Supabase project (Option 1), a read-only preview (Option 2), or one project with testers told (Option 3).

**Chosen: Option 3.** The preview keeps the one production database and testers are told plainly that a click on it is a real edit. Rex agreed on review.

**Testing that touches the database happens on a sandbox team.** Anything we test that writes to the database (officer tools, functions) is tried on a separate team seeded from one real team's data, with tester accounts that are officers of that team only. Row Level Security checks the signed-in account, so a tester with rights on the sandbox team alone cannot write another team's rows, even if a screen has a bug. Discord notices from it go to the test channel.

**What the sandbox team does not do.** It is a testing habit, not a guarantee. Rex's point on review: the old site and the new app share one database, so a bug in a new interface can still reach a live team through a shared function with a wrong access check, a table not owned by one team, or a real officer testing on their own account. Tester accounts must never be guild officers, site admins or officers of a real team.

**Why not a second project.** It means a second migrate job that can fail on its own, the Battle.net and Discord providers, redirect URLs and every function secret set up again by hand, its own seed data, and a second account (the free plan allows one database each). Not worth it for a short list of invited testers.

**Why not read-only.** Revamp 3 is officer tools that write. A preview that cannot write cannot be used to review them.

[Full discussion -> #1185](https://github.com/katogaming88/WGA-Raid-Hub/issues/1185).

## #1243 -- rotator is retired app-wide; bench stays

not yet, #1352 will ship it

Decided 2026-09-27. Once Phoenix plans by boss (#1216) nobody on the team is bench or rotator, which raised the question for every team: do the two statuses still earn their keep, and what happens to the tools built on them (`players.is_bench`/`is_rotator`, `officer_set_rotator_week()`, the priority-order tier, the optional-night reminder skip, the attendance sync's bench write).

**Chosen: Option 2 -- retire rotator, keep bench.** Rotator (`players.is_rotator`, #924) was built ten days before the per-boss lineup for the same need, an officer choosing who plays for a stretch of time; the lineup replaces it directly, boss by boss. Bench keeps every tool built on it -- it serves any team that keeps a standby list, and #1216 doesn't replace it.

**Not Option 1 (keep both, clear on Phoenix).** Would have left two statuses in the roster editor Phoenix officers must never use, for a feature nothing else needs.

**Not Option 3 (retire both, everywhere).** Assumes every team adopts the per-boss lineup; no other team has asked for it.

[Full discussion -> #1243](https://github.com/katogaming88/WGA-Raid-Hub/issues/1243). Removal tracked on [#1352](https://github.com/katogaming88/WGA-Raid-Hub/issues/1352).

## #1242 -- attendance's "on time" reference moves to a raider's own first assigned boss

Shipped: 20260927131404_raid_night_participation.sql

Once a night has a per-boss lineup (#1216), the attendance sync's "was this raider on time" question moved off the raid's first pull and onto each raider's own first assigned boss -- someone planned out of boss 1 is not late for showing up at boss 2. `raid_night_participation` is the new table this reads and writes to answer it: one row per raider actually present for a real pull of one boss, the same shape as `raid_night_lineups` but recording what happened instead of what was planned.

**A new table, not a column on `raid_night_lineups`.** The plan and the record disagree by construction (that's the whole point of comparing them later for #1247), so folding "actually there" onto the planned row would make one row mean two different, sometimes contradictory things.

**No new attendance status.** A raider who came and was assigned to no boss all night (a full night's rest in a 24-on-20 rotation) reads Present, not a new "available, not assigned" status -- Kat's call on #1242, to avoid adding vocabulary for something that already scores 1.0 either way.

**Written only by `record_raid_night_participation()`**, called from `wcl-sync`'s attendance refresh with the officer's own forwarded session (no service-role key, matching the rest of this function). A no-op, not an error, when the boss isn't on the night's list -- one boss with no plan (an older report, or a team not using lineups yet) shouldn't fail the whole sync run.

[Full discussion -> #1242](https://github.com/katogaming88/WGA-Raid-Hub/issues/1242).

## #1561 -- what gets counted as loot received: officers list their RCLootCouncil buttons

Shipped: 20261019215457_loot_responses_officer_write.sql

Decided with Kat 2026-10-18 and 2026-10-19. Whether a win counts was guessed from the response text: off spec when it contains "OS" or "M+" (the app's `isOffSpec()` and the same two patterns in `generate_priority_order()`), and five responses (Disenchant, Bonus Loot, Personal Loot, Xmog, Pet) left out of the new app's reads entirely (#1584). A team whose buttons say "Offspec/Greed" (Hellfire Rollers, on prod) had off-spec wins counted as main spec. Officers now list their buttons as spelled in game, in the in-game order, each one Main spec, Off spec, Not handed out or Hidden, with RCLootCouncil's per-item button groups (Armor Token and the like) each listing their own.

**On `team_settings.config`, not a table.** The list is one small document per team, read whole and written whole, like the other per-team settings; nothing queries a single button. A key on the existing config row needs no table, no backfill and no new read rule.

**Its own SECURITY DEFINER writer, `set_loot_responses()`.** `team_settings`' write rule is team-leader-only, and the officers run the imports, so the list gets an officer gate the way the officer bios did (`set_team_officer_bios()`): officer or team leader of that team, or a site admin. Guild officers are left out, as they are from loot import. The function checks the shape (buttons and groups as lists, each button's text and a counts-as it knows) so a reader never meets a half-formed list.

**Matched by text, ignoring case.** RCLootCouncil records the response text on each award, and the button's position does not say what it means (Kat: in her Armor Token group the first three buttons are all upgrades). Upper and lower case differ across Phoenix's imports ("Track upgrade", "Track Upgrade"), so matching ignores it.

**No list means today's rules.** A team that never saves one keeps the guessed rules above, so nothing moves until an officer saves. Once a list exists, a response it does not name counts as Hidden (Kat, 2026-10-19, replacing the issue's Off spec): leaving a response off is how officers hide RCLootCouncil's own status lines ("Candidate is not in the instance") and old one-offs, with no separate ignore list. The settings card offers every unlisted response to add, and a removed row goes back there. This migration only adds the writer; the readers move over in later parts of #1561.

[Full discussion -> #1561](https://github.com/katogaming88/WGA-Raid-Hub/issues/1561).

## #1561 part 3 -- Suggest order and the export follow the button list

Shipped: 20261020123059_loot_responses_priority.sql

Suggest order (`generate_priority_order()`) and the RCLootCouncil export (`build_rclc_export()`) count an award as "already has it" only when the team's saved list says its response is Main spec. The new app's readers moved over in part 2 (#1589).

**One helper, `loot_response_counts_as(team_id, response)`, matched the way the app matches.** It reads the list from `team_settings.config -> 'lootResponses'` and answers main, off, none or hidden: button text ignoring case and outer spaces, normal and group buttons alike, an award with no response as main, Personal Loot and Disenchant always none, a response the list does not name hidden. It mirrors the app's `awardCountsAs()` so the Priority page and Suggest order agree. A plain SQL function, not SECURITY DEFINER: `team_settings` is public to read, so it needs no extra access. EXECUTE goes to `authenticated` only, like the two functions that call it.

**Null for no list, and each caller keeps its own old rule.** The two functions disagreed before this change: Suggest order skipped OS and M+ rolls, while the export counted every award, OS included. Unifying them for teams with no list would have moved numbers nobody asked to move, against the "nothing changes until an officer saves" rule from part 1. So the helper answers null when there is no list, and each caller falls back to exactly what it did. Once a list is saved, both use Main spec only and agree. No team had saved a list when this shipped.

[Full discussion -> #1561](https://github.com/katogaming88/WGA-Raid-Hub/issues/1561).

## #1465 -- a season signup records who signed up and which of their characters

Shipped: 20261023114714_season_signup_person.sql

Decided with Kat 2026-09-28 (#1342) and 2026-10-23. A signup was a name typed on a sheet: `signup_name_realm` as text and the signer's account id. It now carries the person (`person_id`) and the saved character they picked (`character_id`), and `declare_season_signup()` is how the new app signs someone up. In the new app a signup goes straight onto the Projected Roster with no approval step (Kat); the current site keeps `submit_season_signup()`, the Signups tab and Pending Roster until cutover, so a declared signup is stored as `pending` and shows there like any other.

**One signup per person per team per tier, while not rejected.** A partial unique index on `(person_id, team_id, season) where status <> 'rejected'`. It covers rows with a person, which is every declared signup. Rows the current site wrote have no person and are not filled in: two signers on Hellfire each have two `added` MID2 rows from June and July, and backfilling would break the rule. `declare_season_signup()` still finds such a row by the signer's account, so signing up again replaces it.

**Signing up again replaces, unless it is already on the roster.** The replaced row goes back to `pending` with the new character, spec, off-specs and note; the officer's note and flags stay. A signup an officer has already put on the roster is refused rather than rewritten, since it is linked to a roster character. In practice that is only this tier's current-site rows.

**For the coming tier only.** Signups are for the next tier and close before it starts (Kat, 2026-10-23), so the function refuses a tier whose `starts_at` is today or earlier (Eastern), even while its `team_seasons` switch is on. MID2's switch is still on for Phoenix and Hellfire.

**Ownership is proved by the character row**, as in `request_main_swap()`: the character id must be one of the caller's saved characters, and the spec must be its class. When the signer already has a different character on the team's roster, the signup is stored as a main swap from it (`main_swap`, `swap_from_name_realm`, `swap_class_spec_id`), the shape `submit_season_signup()` writes, so the current site reads both alike.

**`character_id` empties if the character row goes** (`on delete set null`), for example when the person chooses alts again (#1430); `signup_name_realm` stays the name of record. `person_id` empties the same way.

**The officer's Trial and backup flags live on the signup** (`is_trial`, `is_backup_tank`, `is_backup_healer`), set on the Projected Roster (#1342) and applied when signups close (#1467). `is_trial` is null until an officer sets it. Officers write them through the table's existing officer update rule.

**`add_signup_to_roster()` links a declared signup's character to the signer.** The signer is the signup's person when it has one, else the account as before. A new roster row from a declared signup that nobody holds takes the signer's membership; a row someone else holds is left alone. The add checks the character again rather than trusting the signup: it must still be the signup person's, under the roster row's own name. The signer can still retype `signup_name_realm` through `update_own_signup()`, and without that check a retyped name would hand an unclaimed row, with its loot and attendance, to the signer (found in the fresh-agent review). A typed signup's character still waits for a claim or the Battle.net link.

[Full discussion -> #1465](https://github.com/katogaming88/WGA-Raid-Hub/issues/1465).

## #1467 -- closing signups puts the declared mains on the roster and takes non-signers off

Shipped: 20261023122233_season_signup_promotion.sql

Decided 2026-10-06 (#1342): closing signups archives the rostered raiders who did not sign up, behind a confirm that says what will happen and lets the officer keep anyone by unticking them. Promotion ties to closing signups, not to `close_season()`. Only roster characters are archived, never the membership; a first main (#1463) brings them back with an officer's approval.

**Two functions, a preview and the act.** `preview_signup_promotion()` lists by name who stays, joins, swaps (and from which character), starts a first main, is skipped and why, and which roster characters will be archived. `promote_season_signups()` takes back the preview's `expected` (an md5 of the plan) and the characters left ticked, and refuses with nothing changed when the plan reads differently now or a ticked character is not in it. Both read one plan, `signup_promotion_plan()`, so they cannot disagree.

**Who goes where is decided from the roster now, not from what the signup recorded.** The signer is the signup's person, or the account for a current-site signup. A signup naming a character on the roster stays; a signer with one roster character swaps from it; with none, a first main if they are on the team, else a join. A signer with more than one roster character who names another is skipped, for the officer to settle by hand. A current-site signup whose signer has no linked character swaps from the character it named, only if that character is unlinked or theirs. Two signups that would use the same character (both swapping from it, or one swapping from a character another names) are both skipped as `character_taken` (fresh-agent review: a typed swap-from name could otherwise archive another raider's character they had signed up to keep).

**Signed up** means a signup names the character, by name or as the one it swaps from (as Missing Signups matches today), or its person sent a signup. Rejected signups do not count; added ones count but are not promoted again.

**Trial when unset.** `is_trial` null means a trial, `add_signup_to_roster()`'s own default. A character already on the roster keeps its flags, as an add always has.

**`no_signup`, "Did not sign up"**, is the seventh removal reason, with the season's display name as the detail, in both checks, `archive_team_member()`, the current site's Remove list and the new app's.

**Lock order:** the season's signups `FOR UPDATE`, then every membership on the team with an active character or a signup `FOR SHARE`, lowest id first, then every active character on the team `FOR NO KEY UPDATE`, lowest id first (#1607), then the plan, then the adds and archives, then the `team_seasons` row. Every membership is held before any character, the order `archive_team_member()` takes (#1432). Not closed: a signup committed in the same instant by a caller that read signups as open stays pending after they close; it shows on the Projected Roster.

**Only the team leader and site admins** run either, as for opening signups.

[Full discussion -> #1467](https://github.com/katogaming88/WGA-Raid-Hub/issues/1467).

## #1342 part 1 -- every signup on the Projected Roster, and closing signups from two weeks out

Shipped: 20261023131302_projected_roster_signups.sql

Decided with Kat 2026-10-23.

**The team sees its Projected Roster; officers get its controls.** In the new app a signup has no approval step, so it stays `pending` until signups close. The `incoming_roster` view listed only `approved` signups and would never have shown one. It now lists `pending` ones too, with a `status` column, but only to the team's own members, guild officers and site admins: who has signed up is the team's business, not anyone's (Kat). Approved ones stay public until cutover, so the current site's public roster, which filters to `approved`, shows what it did. At cutover they become members-only too.

**Closing signups opens 14 days before the season starts (#648).** `promote_season_signups()` refuses before then, so picks made months early are not locked in while raiders still change their minds. From then on the team leader can close any time.

**Signups also close by themselves when the season starts,** archiving everyone who did not sign up, as a leader closing with every tick left on would (Kat). That is #1608: it runs with nobody signed in, and it must not act on a season that started before it ships (Midnight Season 2's signups are still switched on for Phoenix and Hellfire).

[Full discussion -> #1342](https://github.com/katogaming88/WGA-Raid-Hub/issues/1342).

## #1609 -- a new main or swap fills in next season's wishlist before signups close

Shipped: 20261023154954_signup_wishlist.sql

Decided with Kat 2026-10-23: with signups closing as late as the season's start (#1608), someone signed up on a character that is not on the roster yet would start the season with no wishlist.

**A table of its own, not a nullable `player_id`.** The signup's picks live in `signup_item_preferences`, keyed by the signup, with the same mark, slot and note columns as `item_preferences` and no season column (a signup is for one season). Letting `item_preferences.player_id` be null would have put rows with no roster character in front of every reader of that table: priority, the RCLootCouncil export, BiS demand, setup status, five current-site tabs and the new app. None of them should see a signup's picks before the season starts, and a separate table means none of them changed.

**Who can edit.** The signer, by person or (for a current-site signup) by account, while the signup is pending or approved and its character is not on the team's roster; a character already there has its own wishlist. Writes need the team's wishlist switch for the season, refused out loud by a trigger as on `item_preferences`. Nobody else reads them, officers included: nothing uses a signup's picks until it is on the roster.

**They move when the signup is added.** A trigger on `season_signups` moves the rows onto `approved_player_id` for the signup's season when the status becomes `added`, so every path that adds a signup carries them: the team leader closing signups, an officer's single add, and the automatic close (#1608). They move only when the character holds no wishlist for that season. The character can join the roster before signups close (an approved main swap, the invite link, an officer's add), and from then on the raider edits its own wishlist, which is newer, so the signup's picks are dropped instead of replacing it (fresh-agent review). They move only onto the character the signup names: on its team, on the roster, and held by the signer or by nobody yet. An officer can set any signup's `approved_player_id`, and must not rewrite another raider's wishlist, or an archived character's, that way (fresh-agent review and CodeRabbit). A swap's old character keeps its own. Turned down, or moved to a different character (the name key changes), the rows go; deleting the signup takes them by cascade.

[Full discussion -> #1609](https://github.com/katogaming88/WGA-Raid-Hub/issues/1609).

## #1608 -- signups close by themselves when the season starts

Shipped: 20261023205911_season_start_closes_signups.sql

Decided with Kat 2026-10-23.

**What it does.** Every hour, `close_started_season_signups()` (pg_cron, `close-started-season-signups`, at 20 past) finds each team whose signups are still open for a season that has started (on or before today's Eastern date) and closes them as the team leader closing them with every tick left on would (#1467): the plan's stays, swaps, first mains and joins go on the roster with their Trial and backup flags, every character the plan lists to archive is archived as `no_signup` with the season's name, and `signups_open` goes off. A signup the plan skips stays pending for an officer. A team already closed is passed over, so a second run does nothing. One team failing is rolled back alone, with a warning, and tried again the next hour.

**Nobody is signed in,** so the officer-only steps are done in the function itself, in the leader's lock order: signups, then memberships, then the `team_seasons` row (checked again there, in case the leader closed them meanwhile), then characters (#1432). Locking the `team_seasons` row first would deadlock with a leader closing by hand at the same moment (CodeRabbit). Not closed: the signup rows are what the two queue on (the membership locks are shared), so for a team with no signups a hand close in the same instant can still deadlock; Postgres stops one side, and the job retries the next hour (fresh-agent review). An archived signer is brought back as a raider before their add, as `restore_team_member()` does for an officer. Nobody can call it from the site; only the scheduler runs it.

**`audit_log.automatic`.** Its audit rows carry no actor and `automatic = true`, and both Audit Log pages show "Automatic" as who made them. The flag, not a null `actor_id`, decides: 325 of production's 3,999 audit rows (2026-10-23) have no actor, and they are officers' changes from before actors were recorded.

**No cutoff date.** A season already started when this ships closes on the first run. Kat closes Midnight Season 2's signups by hand before this merges (it would otherwise archive 13 raiders on Phoenix and Hellfire). The Discord notice to officers is its own issue.

[Full discussion -> #1608](https://github.com/katogaming88/WGA-Raid-Hub/issues/1608).

## #1616 -- a character re-added from a signup starts without last stint's exceptions

Shipped: 20261023213820_signup_readd_resets_exceptions.sql

Found by CodeRabbit on #1614. `add_signup_to_roster()` brought an archived character back with `wishlist_allowed` and `bis_allowed` still on from its last stint, so a returning raider could edit a closed wishlist or send a BiS link with no officer having allowed it this time. It now turns both off when it revives a character, as `team_invite_link_join()` already did; a character already on the roster keeps them. Every way a signup is added goes through this function: an officer's add, the team leader closing signups (#1467) and the automatic close (#1608).

[Full discussion -> #1616](https://github.com/katogaming88/WGA-Raid-Hub/issues/1616).

## #1622 -- a raider says on their signup whether they can backup tank or heal

Shipped: 20261024110959_signup_backup_role_answers.sql

Decided with Kat 2026-10-24.

**What it does.** `declare_season_signup()` takes two more answers, "I can backup tank" and "I can backup heal", and writes them to `is_backup_tank` and `is_backup_healer`: the same flags the officer boxes on the Projected Roster set, and that closing signups carries onto the roster (#1467). They are written on a new signup and again on every change to one, so an officer's tick stands until the raider next changes their signup.

**When an answer is stored as false.** When the picked character's class has no spec in `classes_specs` with that role: a Blood Death Knight who ticked backup tank and changes to a Demonology Warlock loses it. And when the main spec is that role, since a main tank is not a backup tank (my addition; Kat can strike it). The class is the character's, not anything the browser sends; for a character with no class on file it is the picked spec's.

**Left alone.** `is_trial` and the officer's note. The current site's `submit_season_signup()` and `update_own_signup()` do not change. The old six-argument function is dropped, not kept beside the new one; only the new app, not yet shipping, calls it.

[Full discussion -> #1622](https://github.com/katogaming88/WGA-Raid-Hub/issues/1622).

## #1624 -- editing a signup shows the raider's backup tank and heal answers

Shipped: 20261024114519_own_signup_backup_answers.sql

Decided with Kat 2026-10-24.

`get_own_signup()` also returns `is_backup_tank` and `is_backup_healer`. The new signup page fills its edit form from it, and without them an edit would show both ticks empty and saving would clear the answers the raider gave on their signup (#1622). Raiders have no read on `season_signups` itself, so this is the only way to them. The officer-only columns stay out. Its return shape changed, so it was dropped and created again with the same grants; the current site's signup page ignores the two extra columns. Kept as its own database PR ahead of the page (#1466), as #1622 was.

[Full discussion -> #1624](https://github.com/katogaming88/WGA-Raid-Hub/issues/1624).

## #1094 -- the equipped gear column says it holds Blizzard's item id

Shipped: 20261024132254_equipped_gear_wow_item_id.sql

Follows #1091 and #1092. Decided with Kat 2026-10-24 to keep this to the rename (the enchant, gem and embellishment details come with #1261).

**The catalog keeps two item ids on purpose.** `items.id` is the site's own row, and `items.wow_item_id` is Blizzard's number for it. Measured on production 2026-09-13: of 323 catalog rows, 3 have no Blizzard id (`M+`, `Crafted` and `Catalyst`), because they name a loot source rather than a piece of gear, and 278 wishlist marks and 72 approved self-received items point at them. All 11 foreign keys onto `items` point at `id`.

**What went wrong was a name.** Everywhere else a column named `item_id` holds an `items.id` and has a foreign key to it. `player_equipped_gear.item_id` held Blizzard's id, and the one reader written purely in SQL, `generate_priority_order()`, compared it with an `items.id`, so a raider wearing the item still counted as needing it (#1091). The column is now `wow_item_id`, and `tests/ci/item-id-space.test.js` fails any `item_id` column that neither points at `items.id` nor is listed as named for the id it holds (today `items.wow_item_id`, `boe_listings.boe_item_id` and `player_equipped_gear.wow_item_id`).

**Look the item up when reading, never store it.** `generate_priority_order()` finds the target item's Blizzard id at the time it runs rather than the gear row storing a matching `items.id`. Measured 2026-09-13, only 413 of 939 equipped rows on production matched a catalog item (1,294 of 1,463 on 2026-10-24, as the catalog grew); a stored match would be empty for the rest and go stale as soon as an item was added to the catalog.

**Alias every column a CTE projects when a correlated name could catch it.** An unaliased `wow_item_id` projected from a CTE and read downstream as `item_id` does not error: Postgres takes the bare name as the outer query's column, and `peg.item_id in (select item_id from ...)` matched every candidate (caught in #1092). After the rename an unaliased one errors instead, since the gear row has no `item_id` any more, but nothing in CI catches the shape in general.

[Full discussion -> #1094](https://github.com/katogaming88/WGA-Raid-Hub/issues/1094).

## #1643 -- guild officers add, rename, archive and unlist their guild's teams

Shipped: 20261025104727_guild_officers_manage_teams.sql

Decided with Kat 2026-10-24, as the database half of #1644's Teams page.

**A guild officer of the team's own guild, not Staff.** `create_team()`, `update_team()`, `set_team_archived()` and `set_team_unlisted()` each check `is_guild_officer_of(guild)`: a `guild_officer` grant whose `guild_grants.guild_id` is the team's guild. `is_guild_officer()` answers "a guild officer anywhere" and would let one guild's officers run another's teams once there are two (#1324). Staff are left out on purpose (Kat: Staff will not have access to every guild and team in future); a site admin with no grant for the guild is refused. The current site's `admin_create_team()`, `admin_update_team()` and `admin_set_team_archived()` keep their site-admin check until the old site goes (#1105).

**A new team starts the way a new guild's first team does.** `create_team()` takes only a name: the address comes from `new_url_code()`, the `team_settings` row is made empty, and the caller joins as `team_leader`. Like `create_guild()`, it needs the caller's Discord id, since `team_members` is keyed on it.

**Unlisted is a flag the lists read, not a read rule.** `teams.unlisted` keeps a team off the switcher, the cold-landing picker and the guild's pages for anyone not on it (#1644 filters them), and `also_on_teams()` and `earlier_characters()` leave it out, so #1347's testers show nothing new on their real team, not even after they leave the Sandbox (caught in the fresh-agent review). The row stays readable to everyone: `resolve_address()` reads `teams` as the visitor, so hiding the row would also close the address, and an unlisted team has to open by its address. Team names were already public. Wrathless is unlisted here, matching the `hidden: true` the current site uses in `js/common.js`.

**One function for the name and the address.** `update_team()` takes both, as `admin_update_team()` did, and says in words why a key is refused (the `teams_slug_format` shape, or another team's key) instead of surfacing the constraint. The existing `teams_retire_url_key` trigger keeps the old key resolving.

[Full discussion -> #1643](https://github.com/katogaming88/WGA-Raid-Hub/issues/1643).

## #1355 -- a member makes their own Name; officers see who Assign can reach; the invite link joins before a character

Shipped: 20261026115908_own_member_and_assign_pool.sql

Decided with Kat 2026-10-26.

**A member can make their own Name.** `create_own_name()` lets someone already on a team, with no Name there, make one, claimed by them at once, so nobody waits on an officer who has not listed them. It needs a current membership: joining is the invite link's job or an officer's, so this cannot put a row on a team the caller is not on. Unlike `claim_name()`, it never creates a membership. A wrong or duplicate Name is fixed the way a wrong claim is, by an officer (rename, Remove claim, Delete). The unique indexes on `names` decide a race, and the refusal says which one it hit: a label the team already has ("claim it instead") or a second Name for the same person. A raider-typed label is held to one line of at most 40 characters, since anyone can read `names` (fresh-agent review).

**Who Assign can reach, and their names.** `team_unnamed_members()` lists a team's current memberships with no Name, for an officer's Assign. Each row carries the Discord name and BattleTag from `auth.identities`, which only the sign-ins write, rather than user metadata the account holder can rewrite (Rex's finding 2 on #1355), plus their active roster character. A guild officer gets in only for a team in their own guild (`is_guild_officer_of()`, as #1643's functions check), since these are sign-in names; #1647 later moves every such check to guild ranks. Assign stays a plain officer write to `names`, as Remove claim is.

**The invite link joins the team first.** `team_invite_link_join()` takes a null character: the person joins as a raider with no roster character, claims or makes their Name, then picks a character, which calls the same function again with it. With a character it does what it did before. The no-character join logs `Joined via Invite Link` against the membership, only when the membership was made or brought back, so the page's second step and a member reopening the link add nothing (fresh-agent review).

[Full discussion -> #1355](https://github.com/katogaming88/WGA-Raid-Hub/issues/1355).

## #1434 -- a character leaves the roster and comes back only through its functions

Shipped: 20261026134825_players_archived_through_functions.sql

**The same guard a membership has.** The officer write rule on `players` let an officer, a guild officer or a site admin change `archived_at` directly. A character brought back that way kept its membership archived, which breaks the rule that any officer action brings the person back (Option 2 on #1355), and one taken off that way recorded no reason. No page did either, but anything calling the API as an officer could. A trigger, `players_archived_at_through_functions`, now refuses a direct change from the site in either direction, as `team_members_archived_at_through_functions` does for `team_members.archived_at`. It tells a function from a direct write by who is running: `authenticated` is refused, a function running as its owner passes, and so does the service role (imports, scripts).

**Three functions move to running as their owner.** `archive_player()` and `restore_player()` already checked their caller and only change how they run. `add_signup_to_roster()` had no check of its own and leaned on the `players` and `season_signups` rules, so it takes the narrower of them, the `season_signups` read and update rules: the team's officers and team leader, or a site admin. Not a guild officer: those rules never let one in, and including `is_guild_officer()` would have let any guild's officer add any team's signups (caught in the fresh-agent review). The check runs before the signup is locked, so a refused caller locks nothing and learns nothing about which signups exist. With nobody signed in it still runs, since the season-start job (`close_started_season_signups()`) and scripts call it that way; anon has no execute grant. A raider or another team's officer is now refused with "Not authorized" instead of finding no signup.

**Tests that archived directly.** Four test files used an officer's direct write as the way to archive a character for some other check (removal reasons, a cancelled main swap, dropped priority ranks). They now archive through the functions, the database owner or the service role, so they test the same reactions.

[Full discussion -> #1434](https://github.com/katogaming88/WGA-Raid-Hub/issues/1434).

## #1674 -- the "Character Added to Roster" notice comes from the member's own Audit Log row

Shipped: 20261027014831_my_recent_own_add.sql

**Read as the member, not with the service role.** `discord-bot-webhook` builds the officers' notice of an Add character from the add's own Audit Log row instead of text the page sends, so nobody can post a made-up one. `audit_log` is readable by officers only, and the repo's rule for Edge Functions is that the service role never makes a read the caller could not make themselves (CodeRabbit on #1677; Kat chose to follow it). So `my_recent_own_add()` is a `SECURITY DEFINER` function the relay calls with the member's own token. It returns at most one row: the caller's (`auth.uid()`) newest `Player Added` row ending in ", added by the member" on the named team, with the Member name, character and spec label the notice shows. An officer's add of someone else, another team's add, and anyone else's add never come back. The row must also be about a character on the caller's own account: an officer can write any audit row through `write_audit_log()`, wording included, so the wording alone does not prove `add_own_character()` wrote it (CodeRabbit on #1677). The character must also be on the row's team: a guild officer can write `write_audit_log()` rows on any team, so without that check one could post a made-up notice about their own character from another team, with any spec text, to a team they are not on (fresh-agent review on #1677). A character or Member taken off the roster since the add is not announced (CodeRabbit on #1677). `write_audit_log()` itself is left alone; what is left, a made-up row about the officer's own character on its own team, only re-announces that character to that team's officers.

**The five-minute window is in the function.** The page calls the relay right after `add_own_character()` returns, so seconds is the usual gap. Holding the window in the database, not as a parameter, means a caller cannot ask for an older add again and re-post it after the bot (which posts each audit id once, in memory) restarts.

[Full discussion -> #1674](https://github.com/katogaming88/WGA-Raid-Hub/issues/1674).

## #1618 -- a character brought back by an approved main swap starts without last stint's exceptions

Shipped: 20261027124211_approved_swap_revive_resets_exceptions.sql

Found by the fresh-agent migration review on #1617. `review_main_swap_request()` brought an archived character back with `wishlist_allowed` and `bis_allowed` still on from its last stint, so a raider swapping back to an old main could edit a closed wishlist or send a BiS link with no officer having allowed it this time; the officer approved a swap, not the exceptions. It now turns both off when an approved swap revives a character, as `add_signup_to_roster()` (#1616), `team_invite_link_join()` and `add_own_character()` (#1463) already do. A character already on the roster keeps whatever an officer set.

**`restore_player()` keeps them.** An officer restoring a character is deliberately undoing an archive, so its exceptions coming back with it is what they asked for. That is the one way back onto the roster from the site that keeps them. The old sheet import (`scripts/import/tables/players.js`, service role) also brings a character back without touching them; it predates both flags being used and is not changed here.

[Full discussion -> #1618](https://github.com/katogaming88/WGA-Raid-Hub/issues/1618).

## #1712 -- a team's Discord settings: a row per kind of post, signup sheets and quiet hours, changed by its officers

Shipped: 20261031095545_team_discord_settings.sql

**Three tables, no direct access.** `team_discord_posts` holds one row per kind of post (officer requests, M+ requests, RSVP changes, with main swap requests and more joining the kind list later), each with its own channel, optional ping role and when it last posted. `team_discord_signup_sheets` holds any number of sheets per team. Both revoke everything from `anon` and `authenticated`: the six functions are the only way the site reads or writes them, and the posting function reads them with the service key. Both reference `team_discord_config`, so a team picks its server before anything else.

**The officers pick the server, not site admins** (Kat, 2026-10-29). Only from servers they share with the bot: the function that reads Discord (#994's other half) records each server it finds the bot and the signed-in person both in, in `discord_server_access`, and `set_team_discord_server()` refuses a server not recorded for the caller in the last hour. CodeRabbit found the gap on PR #1715: the page lists only shared servers, but anyone with the permission could call the function from the browser console with another guild's server, and the bot, which sits in many guilds' servers, would post the team's applications and RSVPs there (Kat chose the recorded list, 2026-10-31). Channels and ping roles are only checked to look like Discord ids (17 to 20 digits); the posting function (#959) refuses one outside the team's server. A new team permission, `change_discord_settings`, gates all six, on for Officers by default.

**Changing the server clears the posts and removes the sheets.** Channel ids are global in Discord, so a channel left over from the old server would keep the bot posting there.

**A day on one sheet only, checked in the save.** The save takes the team's `team_discord_config` row lock, so two saves cannot both claim a day, and refuses a clash with the day named in the message and the other sheet's channel id in the error's detail, for the page to name the channel. No exclusion constraint: nothing else writes the table.

**Quiet hours carry their own time zone.** A team has no time zone of its own (each `raid_schedule` row has one), so the start and end are stored with an IANA zone name, checked against `pg_timezone_names`.

**The old bot keeps working.** Saving officer requests, M+ requests or RSVP changes also writes the old columns (`officer_channel_id`, `attendance_channel_id` and the three ping roles) until #959 and #960 move posting into the site. The old bot has no "off": turning officer requests off leaves its officer channel as it was, and RSVP changes with no channel fall back to the officer channel there. The three one-team-per-channel unique constraints are dropped, since teams in one server may share a channel now, and `officer_channel_id` may be empty for a team that has only picked its server. Today's rows were copied into `team_discord_posts`, so the page opens on what the bot posts now. From the fresh-agent review: the old bot fell back to the officer channel for RSVP changes and its signup sheet, so the backfill writes that channel into the empty RSVP and signup columns, and moving officer requests later moves nothing else. `old_bot` marks the teams the old bot served when this shipped, and the bot reads only those rows: a team that picks its first server on the new page is not picked up by the old bot, which would list it in slash commands and fall back to its officer channel. Changing an old-bot team's server takes it off the old bot, since its channels are cleared. The first pick's insert skips a row another officer made a moment before and changes that row instead, and removing a sheet takes the same team lock as a save.

[Full discussion -> #1712](https://github.com/katogaming88/WGA-Raid-Hub/issues/1712).

## #1717 -- a season can be on file before Blizzard dates it, and signups close any time

Shipped: 20261031114741_undated_seasons.sql

**Undated seasons, added an expansion at a time** (Kat, 2026-10-30, #1714). Blizzard dates a season about two weeks ahead, which left no window to collect signups early. `seasons.starts_at` may now be empty. An undated season also has no end (`seasons_window_check`), and `seasons_no_overlap` skips undated rows, so it is never the current season and matches no raid date. Dating one stays a short migration: the running season's end first, then the next season's start the day after, in that order. The other way round, the new start overlaps the open-ended running season and `seasons_no_overlap` refuses it (fresh-agent review).

**`position` orders them.** Dated seasons sort by date; undated ones come after every dated one by `position`, so the next season is the first undated one. Existing rows are numbered by date, and a new row takes the next number from an identity unless its migration names one, so an expansion's seasons inserted in order land in order.

**No undated season in this migration.** Midnight Season 3 goes in with #1714. Today's current site lists seasons newest date first, and an empty date sorts to the top of that list, so the row waits for the pages that know how to show it.

**The eight functions that read `starts_at`.** Five were already right, because a comparison with an empty date is never true: `current_season`, `close_started_season_signups`, `fill_raid_night` and `declare_season_signup` skip it or take signups for it, and `team_season_start` returns no start. Three change. `close_season` refuses an undated season, which had slipped past "has not ended" for that same reason. `promote_season_signups` drops the 14-day rule (#648): a leader closes signups whenever they choose. `wishlist_setup_status` counts an undated next season's open wishlist, as it does a dated future one's, and sorts it last.

**Tests that close "the running season".** Several test files ended the open-ended season with `where ends_at is null`, which now also matches an undated row. They name `starts_at is not null` too, as a migration dating the next season will.

[Full discussion -> #1717](https://github.com/katogaming88/WGA-Raid-Hub/issues/1717).

## #1714 -- Midnight Season 3 on file before Blizzard dates it

Shipped: 20261031125349_midnight_season_3_undated.sql

**One row, undated.** `MID3` goes in with no start, as #1717 allows, so teams can open signups for it now. It lands with the pages that know how to show an undated season: the current site and the new app list every started season plus only the next one, and the next one leads. The insert names no `position`, so the identity numbers it after every season on file.

**Dating it later** is one migration in the order #1717's review found: end `MID2` the day before launch, then set `MID3`'s start, then its six track floors (docs/updating-fetch-items-for-new-tier.md).

[Full discussion -> #1714](https://github.com/katogaming88/WGA-Raid-Hub/issues/1714).

---

## #959 -- the site's Discord notices post as the bot, from a function, and the VM bot stands down

Shipped: no migration. `discord-bot-webhook` and `optional-rsvp-reminders`.

**Supersedes the runtime paragraph of 2026-09-06 (#953).** That entry kept the bot on the VM because it needed a host that never exits. From here the notices don't: the relay posts each one itself with `DISCORD_BOT_TOKEN`, to the channel and ping role the team picked on Settings › Discord (#994, #1712). Kat removed the old VM bots from WGA's Discord on 2026-11-01, so nothing forwards to them any more and `BOT_WEBHOOK_URL` / `BOT_WEBHOOK_SECRET` are retired. The new bot shows offline in Discord's member list, since nothing holds a gateway connection for it; Settings › Discord says that is normal.

**Who may ask, by caller class.** The relay stays `verify_jwt` off, so it carries its own gate:

| Class | Actions | Gate |
| --- | --- | --- |
| The reminders job | `optionalReminder` (a DM) | `x-cron-secret` matching `OPTIONAL_RSVP_REMINDERS_SECRET`; an unset secret refuses |
| Signed in | `signup`, `addCharacter`, `rsvp`, `signupSheetSync`, `verifyChannel` | a signed-in user's token; `verifyChannel` also needs Change Discord settings on the team |
| Signed out | `selfreceived`, `bis`, `mplus` | none (these forms work signed out on the current site) |

On top of that, every post about a character needs that character's row on that team from the last minute: `season_signups` for a signup (by `signup_name_realm`), `raid_rsvps` for an RSVP (by when it last changed), and `self_received_requests`, `bis_requests` or `mplus_exclusion_requests` for the three requests. A sign-in alone would let any account post a signup or an RSVP for any team (CodeRabbit on #1727); the row ties the post to that team and to something that really happened. For a signed-in action the row is the caller's own, read as the caller (their RSVP, or their signup through `get_own_signup()`), so the answer never reveals another person's activity; only the signed-out forms' proof is read with the service role.

**The posting rule, as far as this goes.** Every post names `allowed_mentions` with `parse: []`, so text that says "@everyone" stays text, and only the team's own ping role may notify. The bot holds Mention Everyone (Kat, 2026-10-29), so that line is the only guard, and a test fails on any post without it. The 2026-09-06 rule's first line, "a post says what the database holds", holds for `addCharacter` (the Audit Log row) and for whether the others are real (their row); the text of those posts still comes from the caller, inside the minute the row proves. Reading every field back from its row, and posting each row once (today a row can be replayed inside its minute), are #962's outbox, next after this (Kat, 2026-11-01, on CodeRabbit's notes on #1727).

**Each post stays inside its team's server.** The channel is fetched and must belong to `team_discord_config.guild_id`, and the ping role must be one of that server's roles, before anything is sent: ids are global in Discord and the bot sits in many guilds' servers, and the database only checks the ids' shape (#1712). A role from elsewhere is dropped and the notice posts without it; a channel from elsewhere is refused.

**Left for later, on purpose.** Quiet hours don't hold posts yet: holding needs a queue, which is #962 (Kat, 2026-11-01). `signupSheetSync` answers OK and posts nothing until the sheet moves into a function (#960). A local stack posts every notice to `DISCORD_TEST_WEBHOOK_URL` marked `[local]`, never as the bot.

[Full discussion -> #959](https://github.com/katogaming88/WGA-Raid-Hub/issues/959).

---

## #998 -- the bot's slash commands arrive at a function, and /nudge-missing's cooldown moves into the database

Shipped: `20261102093745_discord_nudges_sent.sql`. `discord-interactions`.

**Discord sends each command to a function now.** The Raid Hub bot's Interactions Endpoint URL points at `discord-interactions`, so a command arrives as a signed POST and nothing holds a gateway connection open. The function is deployed with `verify_jwt` off, since Discord carries no Supabase login; its gate is Discord's Ed25519 signature, checked against `DISCORD_PUBLIC_KEY` before anything is read. A bad or missing signature is a 401 with no body. A command that does work answers "thinking" at once and does the work after, under `waitUntil`, then edits that answer.

**Commands register once for the whole bot, not per server** (Kat, 2026-11-02). The bot serves every guild using Raid Hub, so a server that adds it has the commands with nothing re-run. `npm run discord:register` replaces the set when `commands.ts` changes.

**`/nudge-missing` asks for a team only when its server has more than one** (Kat, 2026-11-02). The choices are the teams whose `team_discord_config.guild_id` is the server the command was typed in, and a team id from another server is refused, whatever was typed. The old fixed list of every team would not survive a second guild.

**Only the team's loot managers may nudge** (Kat, 2026-11-02, after CodeRabbit on #1743). Discord's "Manage Server" setting on the command is only a default a server admin can open to any role, so the function checks again: the caller's Discord account must belong to a Raid Hub person whose rank on that team holds `manage_loot` and `view_loot` (officers by default; owners hold every permission; the summary names who is missing loot setup, a `view_loot` read), read from `team_members` and `team_rank_permissions` the way `my_permission_team_ids()` reads them. Anyone else gets a refusal and nothing is read or sent.

**`discord_nudges_sent` holds the cooldown.** One row per Discord id and category, overwritten on each DM. The VM bot kept a JSON file per process, so a raider on two teams could be nudged twice for the same thing; one table makes the 24-hour window hold across every team, on purpose. The row is written after the DM went out: the file was stamped before the send, so a DM that failed used up the day. Service role and `claude_readers` only, the `raid_rsvp_reminders_sent` shape, with the grants in the migration.

**Left for later, on purpose.** The other nine commands move here in #961. The signup sheet's Refresh button comes with the sheet in #960: a button routes to the application that posted its message, and this bot has posted no sheet yet. `bot/` stays until #999.

[Full discussion -> #998](https://github.com/katogaming88/WGA-Raid-Hub/issues/998).

---

## #1211 -- a main swap request tells the officers in Discord

Shipped: `20261102223728_main_swap_officer_notice.sql`. `discord-bot-webhook`.

**The request queues its own notice.** `request_main_swap()` adds an `officer_requests` row to `discord_post_queue` (#962) after the request is saved, the way `submit_self_received()` and `submit_mplus_exclusion()` do. The issue was written for the VM bot's `/mainswap` route and a call from the page; since #959 and #962 the write queues the notice and `discord-bot-webhook`'s drain posts it, so neither exists. The page changes nothing, and the request saves whatever Discord does.

**Built from what was saved.** The payload holds the roster character the swap is from (the one the request's `from_player_id` names), the character asked for, the spec picked as "Spec Class", and the trimmed note. The post pings the ping role the team set for officer requests, like the other requests, and uses the same `allowed_mentions` guard, so an "@everyone" in a note stays text.

**`mainswap` joins `discord_post_queue.action`'s check.** The constraint is dropped and added again with the new value.

**Left for later, on purpose.** Approving or declining stays on the Roster page; a Discord button for it would be its own issue.

[Full discussion -> #1211](https://github.com/katogaming88/WGA-Raid-Hub/issues/1211).

## #960 -- the signup sheets are posted by discord-bot-webhook, on a 15-minute schedule

Shipped: `20261103090746_signup_sheets_schedule.sql`. `discord-bot-webhook`, `discord-interactions`.

**A schedule, no table change.** The bot process posted each raid night's sheet from a timer of its own. A pg_cron job, `discord-signup-sheets`, now calls `discord-bot-webhook`'s `signupSheets` action every 15 minutes with the same job secret as the post queue's drain. `raid_signup_sheets` and `claim_raid_signup_sheet()` keep the message ids as they did for the bot, and the table's comment names the functions now. A second race test pins what the claim function's comment says: two first-ever claims for one night leave one row.

**What a sheet posts comes from Settings › Discord (#1712)**, not the old 48-hour setting. Each sheet covers its raid days and either keeps the next 1 to 4 raids posted or posts each raid a set number of hours before it starts. A raid counts as passed four hours after it starts; its sheet stays in the channel and stops being updated (Kat, 2026-11-03), and on a "keep raids posted" sheet the next raid goes up. Each run also edits every posted sheet of a raid not yet passed, so answers changed anywhere show within 15 minutes, not only those that send `signupSheetSync`.

**A sheet the bot cannot edit is replaced.** Discord answers 403 to an edit of a message another application posted, which is every sheet the old bots left. The function forgets that message id, deletes the message where it may, and posts a fresh sheet, the path it takes for a night it never posted. No data fix. Teams set their sheets on the new Settings › Discord by hand; nothing is copied from the old settings (Kat, 2026-11-03).

**Quiet hours hold a new sheet, not an edit.** A new sheet pings its role; an edit pings nobody.

[Full discussion -> #960](https://github.com/katogaming88/WGA-Raid-Hub/issues/960).

## #983 -- a raider sets their own RSVP from the Discord signup sheet

Shipped: `20261104100028_discord_set_rsvp.sql`. `discord-interactions`, `discord-bot-webhook` (the sheet's dropdown).

**A fourth way into `raid_rsvps`: `discord_set_rsvp()`.** The sheet's "Set your status" dropdown saves through it. It is `set_own_rsvp()` for the Discord account that pressed it: the same checks (an active roster character on the team, the bench only on optional nights, Attending only on optional nights), the same upsert, a null status that clears the answer, and the same `rsvp_changes` notice through `queue_discord_post()`. It finds the raider by `people.discord_id`, as `discord-interactions`' permission check does, since nobody signs in to a button press.

**Service role only, and SECURITY INVOKER.** It takes the Discord id as an argument, so a signed-in raider holding it could change anyone's answer: it is revoked from `public`, `anon` and `authenticated`. SECURITY DEFINER functions take identity from `auth.uid()`, never a parameter, so this one runs with the caller's rights, which only the service role has. Discord's request signature, checked before anything else, is what stands in front of the service role, as for the other buttons.

**The service role may call `queue_discord_post()` and `is_optional_raid_night()`.** `queue_discord_post()` was revoked from every role so only the writes that post could call it; this write runs as the service role, so the service role gets it. That adds nothing: the service role may insert into `discord_post_queue` directly.

**A note is required for Late, Leaving Early, Tentative and Absent**, as on the site: the pop-up's text box is required, and `discord_set_rsvp()` refuses a missing or blank note itself (CodeRabbit on #1758), a check `set_own_rsvp()` leaves to the page. Attending and Clear save at once. A raid that has passed is refused before anything is saved: its sheet stays up but no longer changes.

**Left for later, on purpose.** The sheet as a drawn picture is #983's second PR. Officers still change other raiders' answers on the site only.

[Full discussion -> #983](https://github.com/katogaming88/WGA-Raid-Hub/issues/983).

## #1724 -- a below-max-level character joins with its spec, and a raider sets a missing one once

Shipped: `20261104105758_set_own_missing_spec.sql`. `battlenet-characters`.

**The join reads the picked character in full.** `battlenet-characters` asked Blizzard for a character's spec only at max level, to keep the calls down for accounts with dozens of alts, so a level 84 Death Knight was saved with no spec and `team_invite_link_join()` put it on the roster with none. A save now reads each character it keeps below max level too, the picked ones and the raider's own roster characters (CodeRabbit on #1759): one call per character saved, so the extra calls stop at the characters a raider chose to keep. No change to `team_invite_link_join()`: it already takes the spec from the saved record.

**`set_own_missing_spec()`: the raider sets the spec of their own character while it has none.** For a character still saved with no spec (Blizzard had none, or it joined before this fix). `SECURITY DEFINER`, identity from `auth.uid()` through `is_own_player()`, EXECUTE for `authenticated` only. The update itself is `where class_spec_id is null`, so once a spec is set it is locked like any other (Kat, 2026-11-01): only an officer changes it, in Player settings, except while signups are open, when the raider changes it through their signup as before. When the raider's own saved Battle.net character names the class, the spec has to be that class's; without one any spec is taken, and an officer fixes a wrong pick. It writes a "Spec Set by Raider" audit row.

**The Roster lists a character with no spec** in a "No spec yet" row below the role groups, under its claimed Member's label, instead of hiding it and its Member both. A frontend change only; no read changes.

[Full discussion -> #1724](https://github.com/katogaming88/WGA-Raid-Hub/issues/1724).

## #1709 -- the weekly boss lineup post

Shipped: `20261104132355_weekly_lineup_post.sql`. `discord-bot-webhook`, `discord-interactions`, `discord-settings`.

**A fourth kind of post, with a schedule of its own.** `team_discord_posts` takes `weekly_lineup`, and only that kind carries `post_weekday` (0 is Sunday), `post_time` and `post_timezone`, all three or none, by a check. The team picks the time zone on the dialog, the way quiet hours do, since a team has no time zone of its own. `set_team_weekly_lineup_post()` sets it with `set_team_discord_post()`'s checks plus the day, time and a real zone; no channel turns it off and clears the three. The same values again change nothing and log nothing. `team_discord_settings()` lists it fourth.

**`team_lineup_posts` keeps each week's message,** one row per team and week, keyed on the date the post was due in the team's zone, so later runs edit the message rather than post again. `content_key` is what the message shows (every boss and who is in for it), so a run tells an unchanged lineup apart without asking Discord, for a picture or a text post alike. A lineup emptied after the week posted takes the message down and keeps the row with no message, so the lineup coming back posts again without a ping (CodeRabbit on #1761). Service role and `claude_readers` only, with its own grants. The primary key settles two runs posting at once: the loser takes its message back down.

**Posted by the signup sheets' 15-minute run,** not a schedule of its own: once the week's time has passed, the run posts the lineup for every raid night starting in the seven days after it, a drawn grid per night (Kat picked the look, 2026-11-04), pinging the role. Each later run edits the posted message, pinging nobody, only when the lineup it shows has changed, which the week's stored key tells without reading Discord. A week with no lineup saved posts nothing; a week whose nights have all started is not posted late; quiet hours hold the post. When the day or time moves after a week posted, the first post under the new schedule leaves out the nights the last one covered (the seven days from that post's date), so no night is posted and pinged twice and none is missed (Kat, 2026-11-04). A message an officer deletes by hand comes back only when the lineup next changes, since an unchanged week asks Discord nothing. `/officer post lineup` posts one night's now, for whoever holds Edit schedule, and is not recorded as the week's.

[Full discussion -> #1709](https://github.com/katogaming88/WGA-Raid-Hub/issues/1709).

## #1710 -- when RSVP changes post

Shipped: `20261105075606_rsvp_post_timing.sql`. `discord-bot-webhook`.

**The timing lives on the RSVP changes row of `team_discord_posts`,** in four columns of their own (`rsvp_when`, `rsvp_time`, `rsvp_timezone`, `rsvp_hours`), not in the weekly lineup's `post_*` columns: those stay the lineup's alone and keep their check. No `rsvp_when` means as it happens, as before. `daily` needs a time and a zone, `before_raid` needs 1 to 168 hours, and only the `rsvp_changes` kind may hold any of it. The check ignores the channel, since changing the server clears every channel and the timing is simply ignored while the post is off. `set_team_rsvp_post()` saves the channel, ping role and timing together; it calls `set_team_discord_post()` for the first two, so the checks, the old bot's columns and that audit row are unchanged, and writes its own audit row only when the timing changed. Off clears the timing.

**The queue does not change.** `set_own_rsvp()` and `discord_set_rsvp()` still queue a row at once. The drain decides, from the row's `created_at`, the team's timing and the raid's start (`raid_night_info()`), when it is due: the next daily time after the change, or the raid start minus the hours. A change for a raid that starts before that time is due when it was made and posts on its own. A change not yet due is put back with its due time as `next_try_at`, and gives back the try its claim counted; one that is due joins the team's batch, one message with a field per raid night and a line per raider (a raider's last answer wins). A waiting change is looked at again at least hourly, so a raid moved earlier is noticed within the hour. Batches post before changes on their own, since within one run a change on its own for a night was made after any change waiting for the batch, so the newest answer posts last. A batch that failed and tries again can still post after a newer answer; we accept that, since Discord keeps both and the signup sheet shows the current one.

**Changing the timing brings waiting changes forward.** `set_team_rsvp_post()` sets `next_try_at` to now on the team's waiting rows when the timing changes, so the next run decides them again. A row waiting after a failed try keeps its wait. Left alone, a team that moved to "as it happens" would see an old answer weeks later, with a ping (fresh review on #1763).

**A batched post cannot be too long for Discord.** Discord refuses a whole message over 6000 characters, on every try, which would lose every change in it. A claim is at most 25 rows, so at most 25 lines; a note shows its first 100 characters and a name its first 64, which keeps the fullest claim under the limit. A night too long for one field carries on in another, "(continued)", so no raider is cut. The full note stays on the site.

**`zonedTimeToUtc()` reads the offset again after correcting.** On a day the clocks change, its first guess could sit on the other side of the change from the answer, so a morning time came out an hour off (9 AM Pacific on the spring change day, 3 AM anywhere in the US). Evening raid times in US zones were not affected; a zone like Sydney's was. Fixed in the shared helper, so raid times and reminders get it too (CodeRabbit and the fresh review on #1763).

**`set_team_discord_server()` clears the weekly lineup's day, time and zone.** Since #1709 it failed for any team with that post on, because it cleared the channel and the check refuses a lineup with no channel that still holds the three. It clears the RSVP timing too, and marks the team's waiting RSVP changes skipped, so they are never posted in the new server (Kat's OK to fix here, 2026-11-05; CodeRabbit and the second fresh review on #1763).

**The rest of the queue's decision.** A failed batched post keeps every change for a later try. An added night can have no start time: before each raid has nothing to count back from, so it posts at once, and a daily post counts from the first moment of the raid's date, so earlier days wait for the batch and a sign-off on the day is never held back (CodeRabbit on #1763, narrowed).

[Full discussion -> #1710](https://github.com/katogaming88/WGA-Raid-Hub/issues/1710).

## #990 -- /officer missing-signups and its reminder cooldown

Shipped: `20261104170614_nudges_signup_reminder.sql`. `discord-interactions`.

**The reminder shares `discord_nudges_sent`, with a fourth category, `signup-reminder`.** The button DMs each raider at most once a day, the same one-row-per-Discord-id-and-category cooldown `/officer nudge-missing` keeps, so no second table. The category check is widened and nothing else changes: same columns, same service-role-only grants. As with the wishlist nudges the window is guild-wide, so a raider on two teams is reminded once a day, and a row is written only after the DM went out. A signup reminder does not use up a wishlist nudge, or the other way round, since the category is part of the key.

**"Signed up" is read as the site's missing list reads it,** with no new view: a live (not rejected) `season_signups` row for the soonest season open for signups covers the character it names and, for a main swap, the one it replaces. The list is the team's unarchived `players`.

[Full discussion -> #990](https://github.com/katogaming88/WGA-Raid-Hub/issues/990).

## #1711 -- Discord activity: what the bot posted for the team

Shipped: `20261105102909_discord_activity.sql`.

**The log is `discord_post_queue`, read through one function.** `team_discord_activity()` gives a team's officers (Change Discord settings, or a site admin) the count, the last posted time and the newest rows, so the table stays service role only. It lists the queued notices only: signup sheets and the weekly lineup keep just a "last posted" time and are not in it (Kat, 2026-11-05).

**No "bot last checked" line.** Nothing records when the bot last verified it can post everywhere, so the issue's third summary item waits for a check job to exist. The channel shown on a row is the one its kind posts to now, since a row does not keep the channel it used.

[Full discussion -> #1711](https://github.com/katogaming88/WGA-Raid-Hub/issues/1711).

## #1650 -- the Members tab as a table: teams, last sign-in, characters

Shipped: `20261106101250_guild_members_teams_and_sign_in.sql`.

**`guild_members()` grew three columns instead of a second function.** Each person comes back with their current teams in the guild and their rank on each (`teams`, jsonb), when they last signed in (`last_sign_in`, from `auth.users`) and their characters' names (`characters`, for the search box). The return type changed, so the function was dropped and made again with the same checks and grants; the first migration is untouched.

**Who may see sign-in times.** The same people who already read the list: the Owner and anyone whose rank has `edit_guild_profile`. Search and the rank filter run in the browser over the whole list, since a guild is about a hundred people.

[Full discussion -> #1650](https://github.com/katogaming88/WGA-Raid-Hub/issues/1650).

## #1652 -- the guild's rank permissions grid

Shipped: `20261106222127_guild_rank_permissions_grid.sql`.

**The save sends changes, not the whole grid.** `set_guild_rank_permissions()` takes a list of `{rank, permission, on}`, so a permission the page doesn't show stays as it is. **Export guild data** is the first of those: its row stays in `rank_permissions`, but the page leaves it out until a guild export exists, because the switch would do nothing (Kat, 2026-11-06). One save is one transaction and one audit row, listing only what really changed as flat keys ("Admin record boe: Off"). The audit formatters spell those out, where a list would show only as a count or as `[object Object]`. The row has no team, so today only the Staff log in `js/admin.js` shows it, like `Guild Rank Changed`.

**Member stops stacking under the higher ranks.** `has_guild_permission()` counted anyone on a team as a Member as well as their own rank, so a Member tick would have reached an Admin whose own box was off, and the grid would have shown the wrong answer. A person holds one guild rank (#1517), so Member now answers only for someone on a current team of the guild with no higher rank there. A leftover `member` row in `guild_ranks`, which the current site's Revoke Guild Officer leaves behind, no longer counts. Member holds nothing by default, so no one's access changed when this shipped.

**Owner only, with no Staff override,** as with `set_guild_rank()` and `transfer_guild_ownership()`. Admins read the grid; the tables were already public reads.

[Full discussion -> #1652](https://github.com/katogaming88/WGA-Raid-Hub/issues/1652).

## #1653 -- the team's rank permissions grid

Shipped: `20261107101124_team_rank_permissions_grid.sql`.

**Same shape as the guild grid.** `set_team_rank_permissions()` takes a list of `{rank, permission, on}`, applies all of it or none, leaves unnamed permissions alone, and writes one `Team Permissions Changed` audit row (flat keys, only what really changed) on the team. Team Owner only, no Staff or guild override, and an archived team is refused. **Claim and edit own character** stays off the page: nothing asks `own_character` yet, so the switch would do nothing.

**"Edit own wishlist" is now enforced.** Nothing read it before. The two wishlist triggers (`item_preferences`, `signup_item_preferences`) refuse a member whose rank has it off, ahead of the open-season check, so `players.wishlist_allowed` can't reopen a locked wishlist. A signer with no place on the team has no rank to ask and is left to the season check. The signup trigger asks `signup_wishlist_rank_locked()` (SECURITY DEFINER, like `signup_wishlist_open()`), because a raider cannot read their own `season_signups` row and a plain lookup would have skipped the lock (found in CodeRabbit's review). A save that sends a switch off then on logs nothing for it.

[Full discussion -> #1653](https://github.com/katogaming88/WGA-Raid-Hub/issues/1653).

## #1543 -- recruiting reminders: whose turn it is, and the trial heads-up

Shipped: `20261111202918_recruit_reminders_cron.sql`.

**A cron job only; the tables were already there.** `recruit_applications` already kept the last-message times and the applicant's time zone, `team_recruiting` the timings, and `recruit_reminders_sent` the once-each record (#1535, #1539). The migration schedules the `recruit-reminders` Edge Function every 15 minutes with the `optional_rsvp_reminders_secret` vault value, as `discord-signup-sheets` does, so no new secret is owed.

**Whose turn is read from Discord, not heard.** With no gateway process (#997), each sweep reads every open ticket's newest 50 messages, ignores bots, and writes the last-message times onto the record; the record's trigger moves the status. Only the ticket channel is read, so an officer-only thread never counts. A team without a ticket gets only the officer-side pings, counted from the newest history row that isn't a reminder (status changes and notes both write one).

**One reminder per turn, keyed on the turn.** `due_for` is the applicant's last message (or when they applied) for both sides' turn reminders, so more officer messages in the same turn don't send a second DM, and the applicant answering starts a new round. The trial heads-up is keyed on the trial's end, so an extension gets its own. A sweep that missed a step sends only the latest one due. A reminder is claimed before it goes and the claim is dropped only if Discord failed before anything went out, so nobody is pinged twice.

**Times.** A trial "ends" at noon Eastern on its end date, the one zone the RSVP reminders also use. DMs wait out 1 to 9 AM in the applicant's time zone (Eastern when unknown). Closing at 5 days is #1544's.

[Full discussion -> #1543](https://github.com/katogaming88/WGA-Raid-Hub/issues/1543).

## #1544 -- closing, saving and deleting recruit tickets

Shipped: `20261111212335_recruit_ticket_close.sql`.

**The 15-minute sweep does it, in three steps written onto the record.** `ticket_closed_at` (the applicant can read but not post, the closing message is in, the officer thread is locked), `ticket_saved_at` (every message in the ticket and the thread saved to `recruit_messages`, 100 at a time) and `ticket_deleted_at` (`delete_closed_after_hours` after it was locked). Each step is written once done, so a failed one is tried again next sweep. "Locked right away" means by the next sweep, within 15 minutes, rather than from each button: one place closes every kind of close (a button, the site, a withdrawal, No reply).

**Save first, delete second.** A ticket that hasn't saved is never deleted, and it is saved again just before the delete, so anything an officer wrote during the wait is kept. The delete is claimed on the record first (`ticket_deleted_at`, only while the record is still closed), so a reopen during the sweep keeps its ticket. A ticket deleted by hand is just missing: its officer thread still goes through every step. The close is written onto the record before the closing message posts, so a step tried again never posts it twice, and an officer thread archived after a quiet week is un-archived as it locks (fresh-agent review). A saved message keeps an embed's title and text, so the bot's card reads as the card rather than its mentions. An archived team's records stay out of the sweep, and so do a never-delete team's saved closed tickets. `ticket_save_failures` counts the sweeps in a row the save failed; at 3 the officer channel is told once. Attachments keep only their names and types, as #1539 chose, since Discord's links expire.

**The officer thread's messages are marked.** `recruit_messages.in_officer_thread`, returned by `recruit_record()`, so the Recruits page (#1549) can show the ticket and the officer-only talk apart. `recruit_record()`'s earlier applications now carry their id, for the second part's link from a fresh ticket's card to the saved conversation.

**No reply closes in the database, not the function.** `bot_close_no_reply()` checks again under the row lock that the record is still waiting on the applicant and that the team's `close_no_reply_after_hours` has passed since the officers' last saved message or a reopen, so an answer or a newer officer message saved by an overlapping sweep keeps it open (CodeRabbit). It has no actor (the audit row's actor is empty) and is the service role's only. The sweep decides when, from the officers' last message (or a reopen) plus `close_no_reply_after_hours`, and holds it 1 to 9 AM in the applicant's time zone like the other DMs, since it sends one.

**A reopen before deletion is the sweep's to undo.** `recruit_reopen()` is unchanged: an open record with `ticket_closed_at` still set tells the sweep to let the applicant post again, open the thread and clear the steps. After deletion, the second part (no migration) gives the record a fresh ticket: each sweep finds open records with `ticket_deleted_at` set and calls `recruit-ticket` with the cron secret in place of a sign-in. `recruit-ticket` makes a new ticket despite the old ids, links the card's **Reopened** field to the record's own saved conversation, DMs "Your application to Phoenix is open again", and clears the four `ticket_*` columns as it saves the new ids. The fresh ticket is claimed first, as a `fresh_ticket` row in `recruit_reminders_sent` keyed on `ticket_deleted_at`, whose unique key lets only one call win: the sweep, a second sweep or the applicant's own call can't make two. `ticket_deleted_at` itself stays set until the new ids are saved, so every caller in the meantime still sees a reopen and meets the claim (CodeRabbit: clearing it as the claim let a second caller miss it). A Discord failure with nothing made hands the claim back; something made is saved as it's made (an officer thread's id the moment Discord creates it), and something made but not saved keeps the claim, so nothing is made twice. An applicant who has left the server hands it back, so each sweep checks again and makes the ticket once they rejoin, and the officers are told once (a `fresh_not_in_server` row, handed back if the notice didn't post). A team that has stopped making tickets clears `ticket_deleted_at`, so the sweep stops asking. The secret makes only a reopened record's ticket, its history row names no one, and an archived team's reopened records wait (fresh-agent review, standing in for a rate-limited CodeRabbit). For that call to reach it, `recruit-ticket` is deployed with `verify_jwt` off, like the cron-called functions; a signed-in call is still checked against the caller's own token. A new application from someone who applied before gets **Applied before** linking their latest earlier record with the team.

[Full discussion -> #1544](https://github.com/katogaming88/WGA-Raid-Hub/issues/1544).

## #1545 -- ticket access kept in step with Raid Hub

Shipped: no migration; `recruit-ticket` and `recruit-reminders` only.

**The sweep compares and fixes, every 15 minutes.** After closing tickets and making fresh ones, `recruit-reminders` calls `recruit-ticket` once with `{ action: 'sync' }` and the cron secret. For every open record whose ticket or thread isn't closed or deleted, `recruit-ticket` works out who should see it the same way it did when it made it (`viewerIds()`, the team's roles) and changes Discord to match. No trigger on roster or settings changes: a change shows within 15 minutes, and comparing rather than reacting also mends anything Discord dropped or someone edited by hand.

**Only Raid Hub's own access is ever taken away.** On a ticket channel, Raid Hub's overwrites are the ones it gives people and roles, exactly `PEOPLE` allowed and nothing denied; only those are removed, and someone with any overwrite already isn't given a second, so a hand-made one stays as it is. The applicant's, the bot's and @everyone's are never touched. Recording which overwrites Raid Hub made would need a column; the exact allow is the record instead. In an officer thread, only people linked on Raid Hub are removed; anyone else an officer added stays.

**Roles in officer threads go person by person.** Discord lets a role into a private thread only by mentioning it, and a mention can't be checked afterwards without remembering it. Instead the sweep reads the server's members once per run and adds each holder of a listed role as a thread member, with no ping. Reading the member list needs the bot's Server Members switch (a privileged intent) in the Developer Portal, which Kat chose to turn on (2026-11-12). If Discord won't list members, roles are left to the mention that made the thread, and nobody is removed from the threads of a team that lists roles, since a role holder can't be told apart.

**An archived thread is brought back only when something changes.** Discord changes no members of an archived thread; one with nothing to change stays archived.

[Full discussion -> #1545](https://github.com/katogaming88/WGA-Raid-Hub/issues/1545).

## #1817 -- what the Recruits page reads from team_recruits()

Shipped: `20261112175011_team_recruits_page_data.sql`.

**One read, for everyone the page lets in.** `team_recruits()` now also returns the team's `min_item_level` and `needs` (its open spots, as `team_recruiting_spot_list()` gives them), so an assistant or a guild Admin who may see tickets is shown the low item level and "Not on your needs list" too. `team_recruiting_settings()` stays Edit recruiting only; nothing else of the settings is handed out.

**`reminded` is this turn's reply reminder.** True while it's the applicant's turn and `recruit_reminders_sent` holds a `reply_reminder` for the turn the sweep keys it on (`due_for` = the applicant's last message, else `applied_at`). The "the officers replied" DM (`reply_dm`) doesn't count. Until the applicant writes, more officer messages are the same turn, so it stays true and the sweep sends no second reminder; only an applicant message starts a new turn, and it reads false until that turn's reminder goes. A record closed as No reply and reopened in the same turn still reads true, since the sweep won't remind that turn again (fresh-agent review): the Recruits page shouldn't imply a fresh reminder after a reopen.

**`ticket_url` while the channel exists.** Built as `my_applications()` builds the applicant's (#1810), from `team_discord_config.guild_id`, which officers can't read, and the record's ticket channel. Unlike the applicant's, a closed record keeps its link until the bot deletes the channel, so officers can read the locked ticket. Every access level gets it: a link is useless to anyone not in the server.

[Full discussion -> #1817](https://github.com/katogaming88/WGA-Raid-Hub/issues/1817).

## #1550 -- a recruiter reads their own code and notes

Shipped: `20261113103247_my_recruiter_code.sql`.

**Their own code, with no permission.** `guild_recruiter_list()` is the Members tab's read and needs `manage_recruiters`, which a recruiter who is not an Admin doesn't have, so the My recruits page had no way to show them their links. `my_recruiter_code(guild_id)` returns only the caller's own code, and only while they are switched on and still in the guild (the test the apply form uses to credit a link); otherwise null. The page reads null as "not a recruiter" and hides itself and its sidebar item, so one call answers both. It takes a guild id, never a table or column, and reads no one else's row.

**My recruits is one read.** `my_recruits()` gains `guild_id`, `class_name`, `spec_name` and the caller's own notes on each person (`recruit_notes` where they are the author), so the page doesn't call `recruit_record()` once per person. It never returns an officer's note, as before. Notes stay append-only: a recruiter adds another note rather than editing one, as `add_recruit_note()` has always worked.

**Recruiter is a switch, not a rank.** A person holds one guild rank, and a recruiter may be an Admin or a Member, so the Members tab shows Recruiter as its own On/Off column beside the rank, calling the existing `set_guild_recruiter()`. No schema change.

[Full discussion -> #1550](https://github.com/katogaming88/WGA-Raid-Hub/issues/1550).

## #1826 -- officers reword a starter question in place

Shipped: `20261114213909_reword_starter_questions.sql`.

**Reverses #1536's "switch it off and write your own".** Rebuilding a starter as a team question lost its place, its group and, for Raid nights and Who sent you?, its choices and recruiter picker. `team_application_starters` gains `prompt`, the team's wording or null for the starter's. Only the wording: answer type, choices, group and place stay the starter's, so a reworded choice question keeps Every week / Most weeks / Not really. Same limits as a team's own question (one line, 1 to 300 characters).

**Still only what differs is stored.** A row stays when on, required or the wording differs from the starter. The save trims the wording and stores the starter wording itself as null, so Reset (sending the starter wording, or null) leaves no row and a later change to the starter's wording reaches the team. A starter in `p_starters` without `prompt` keeps the team's current wording, so a caller that only flips on or required doesn't wipe it.

**Sent applications keep what was asked.** `send_application()` already copies each question's `prompt` from `team_application_question_list()` into the answers, so it now copies the team's wording; a later reword or Reset doesn't touch it. The list also returns `starter_prompt` for the settings page (Reworded, Reset); `team_application_form()` leaves it out.

[Full discussion -> #1826](https://github.com/katogaming88/WGA-Raid-Hub/issues/1826).

## #1633 -- the roster audit's season settings

Shipped: `20261114230843_audit_season_settings.sql`.

**Reference rows per season, like `tier_token_map` and `season_track_floors`.** Four tables, added to by the migration that adds a season and never edited by a team, so a past week is checked against what was true that week: `season_enchant_slots` (with `counts_from` for a slot added mid-season), `season_enchants`, `season_gems` and `season_crests`. Anyone reads them; nothing writes them but migrations (`revoke all`, then `select`).

**Enchants by Blizzard's enchantment id, not the scroll's item id.** The profile API reports an applied enchant by `enchantment_id`, which is what #1634 will store, and each rank has its own. Midnight's come from the game's SpellItemEnchantment table (the "Quality-12" names, both ranks): permanent ones only, so oils, whetstones, tool enchants and Illusory Adornments are left out and count as none. `top_rank` marks the higher rank; `tertiary` marks speed, leech or avoidance only (stamina alongside allowed, a proc ignored), which the Lenient rule takes at any rank. Weapon enchants are never tertiary.

**Gems by Blizzard's item id, `wow_item_id`.** Gems aren't in the `items` catalog, so the column is named for the id space, like `player_equipped_gear.wow_item_id`. Each gem comes in two crafting ranks, both listed (CodeRabbit caught the lower ones missing). `top_rank` is the best there is: the higher rank of a Flawless gem or an Eversong Diamond. A Heliotrope is epic but never top: it's the PvP gem, weaker than a Diamond (+23 primary against +32), so the Strict rule flags it. A non-Flawless gem is never top, at either rank. The Diamonds and Heliotropes are the epic gems.

**Crests: a cap that adds up, and one lift date.** `season_crest_cap(season, track, week)` returns `weekly_increase` for each week from `first_week` through that reset Tuesday (so a missed week carries over, as in game), 0 before it, and null for an uncapped crest or any week from `caps_lifted_on`. The Mistcrests' 100 a week is the game's currency table and the lift (2026-10-20 hotfix) is from the season's notes. The first week is 2026-08-11, the season's start: Blizzard's posts say Season 2 began August 18, but a raider's real totals on 2026-10-04 (Veteran 720, Myth 750, #1261) only fit a cap that started a week earlier (the fresh-agent review's catch). `uncapped_sources` holds Azta'rec (the Nemesis delve boss) on the Hero Mistcrest, the one source shown not counting toward a cap (CodeRabbit's find); the caps were lifted on 2026-10-20 anyway. `statistic_id` (62912 to 62916) is the character statistic that counts each crest earned this season, which is where #1636 reads them: the profile API has no currency read. `currency_id` (3442 to 3446) is the in-game currency, for the addon. Both change every season. `uncapped_sources` is free text for now; working out the cap the way #1261 describes (the total less what a one-off quest gave) needs a structured shape (a quest or achievement id and its crests), which replaces it if uncapped rewards come off the backburner.

**Midnight Season 2's rows, not Season 3's.** The issue named Season 3, but Season 3 is undated and its crests and any new enchants aren't known yet; Season 2 is the season being raided. Season 3 gets rows in the migration that dates it.

**OFF_HAND is listed; the audit decides whether it counts.** It takes a weapon enchant only when the item there is a weapon, which only the item says.

[Full discussion -> #1633](https://github.com/katogaming88/WGA-Raid-Hub/issues/1633).

## #1635 -- the roster audit's weekly row

Shipped: `20261114234825_character_weeks.sql`.

**One row per character per week, as #1261 decided (2026-10-24).** `character_weeks` is keyed on `name_realm_key`, generated from `name_realm` by the same formula `players` and `characters` use (so a sync can't save a key that matches no character, the fresh-agent review's catch), so a raider on two teams is one row and a roster character whose person never imported is still covered; and on `week_of`, the reset Tuesday (a check refuses any other day). The syncs update the current week's row; last week's stays as last written.

**Lists as jsonb, counts as columns.** Raid kills, M+ runs, delves by tier, crests by track and the vault are jsonb (each checked to be an array or an object), since their shape follows the season and #1636 and #1637 fill them; the gear counts (missing enchants, empty sockets, epic gem, embellishments, sparks) are plain columns the Summary sorts and totals. Each part has its own `*_at`, so the page can say how fresh it is and a part never synced reads null rather than zero. Delves, like crests, are season running totals from the character statistics; a week's count is that row less the week before.

**Who reads it.** `my_audit_character_keys()` (security definer, empty when signed out) lists the keys of active roster characters on any team the caller is an active member of, on any team their guild rank sees (`view_every_team`), and of their own characters, imported from Battle.net or a roster row of theirs. The rule is that list or a site admin. A character that leaves the roster drops out of its old team's audit; its owner still sees it. Membership comes from `team_members`, not the caller's own roster rows, so an officer with no character on the team still reads it.

**US only, for now.** The Tuesday check and a key with no region fit a US guild; an EU guild (Wednesday reset, and realms like Stormrage in both regions) needs both changed.

**Older weeks behind the team plan (#1642) are the page's job for now.** The rule lets anyone who reads a character read all its weeks. If #1642 wants the line held in the database, it adds it here, and a character on one team with the plan and one without needs a decision then.

**Only the syncs write it.** `revoke all`, then `select` to authenticated and `select, insert, update` to service_role; no delete for anyone. Signed-out callers have no grant at all.

[Full discussion -> #1635](https://github.com/katogaming88/WGA-Raid-Hub/issues/1635).

## #1634 -- the gear sync keeps each slot's enchant, gems, embellishment and upgrade step

Shipped: `20261115095516_equipped_gear_enchants_gems.sql`.

**New columns on `player_equipped_gear`, current gear only.** `enchantment_id`, `gem_wow_item_ids`, `embellished`, `crafted`, `upgrade_rank` and `upgrade_max`, filled by `blizzard-gear-sync` from the same Character Equipment Summary reply it already read. Past weeks keep counts on `character_weeks` (#1261's decision), not each slot's history. Rows on file take the defaults until the next sync.

**Only the permanent enchant.** The reply lists every enchant with its slot; the sync keeps the one in the PERMANENT slot, the key of `season_enchants`. Oils, whetstones and Illusory Adornments sit in a temporary slot and are dropped, so a weapon with only an oil reads as no enchant.

**Sockets as an array, read from the item.** One entry per socket the item has, in order, null for an empty one, `[]` for none. A head, wrist or waist socket exists only when the item has one, so a raider who hasn't added a socket is never counted against. Named `gem_wow_item_ids` for its id space (`season_gems.wow_item_id`), outside `tests/ci/item-id-space.test.js`'s `item_id` rule.

**Embellished and crafted are read from text.** The reply has no flag for either (checked live, 2026-11-15): an embellished item shows the equip limit "Unique-Equipped: Embellished (2)", and a crafted one carries the stats its crafter picked (`modified_crafting_stat`) or a "... Crafted" label.

**The upgrade step comes from the track bonus id.** The reply has no upgrade field; `track_bonus_ids.rank` already says which step a bonus id is. `upgrade_max` is the end of the track's unbroken run of ranks from 1 in that bonus id's season, stored beside the rank so the page shows "4/6" without a lookup. Not simply the highest rank: Season 2's Myth has a lone rank 9 (13848, the last two Mythic bosses' special drop), which would have made every Myth item read x/9 (CodeRabbit's catch). That drop reads 9 of 6, as the game shows it, so the table checks only that both are set or both are null, not that the rank is at most the top. Both null when no track bonus id matched, including the item-level fallback, which can guess a track but not a step.

[Full discussion -> #1634](https://github.com/katogaming88/WGA-Raid-Hub/issues/1634).

## #1637 -- the Great Vault, worked out from the weekly row

Shipped: `20261115112744_great_vault.sql`.

**Worked out in the database, on every write.** A trigger on `character_weeks` fills `vault` and `vault_at` from the row whenever the sync writes it, through `season_vault(season, raid_kills, mplus_runs, delves)`. Each row (raid, dungeon, world) is a list of its three slots: `{needs, done}` plus the weakest reward among the runs the slot counts (`{track, rank, item_level}`), or `{left}` when it isn't filled. The page reads the stored row; the addon's exact vault (#1440) wins over it when it arrives.

**Season settings, not code.** Four reference tables, added per season by migration like `season_crests`: `season_track_steps` (each step's item level, e.g. Hero 4/6 = 315), `season_vault_slots` (2/4/6 bosses, 1/4/8 keys, 2/4/8 delves), `season_vault_rewards` (a raid kill by difficulty, a key from a level up, a delve from a tier up) and `season_vault_raids` (the raids whose kills count). Season 2's rows come from Kat's in-game chart (2026-11-15). Guides disagreed: Method had Hero 3/6 and 4/6 both at 311; the chart has 4/6 at 315.

**Raid kills by Blizzard journal id.** The profile API's ids aren't the WCL ids in `raid_encounters`, so the vault names its raids by journal instance id, and the sync now saves each kill's `instance_id` (#1636's rows from before it have none, and the Raid row reads unknown until the next raids read adds it). Both The Venomous Abyss and The Tidebound Grotto count (Kat). A boss with its own reward has a row with its `encounter_id`: Mythic kills of The Coiled Altar and Ula'tek offer Myth 9/6 (344) where other Mythic kills offer Myth 6/6 (334) (Kat: count it). A slot offers 344 only when every kill it counts is one of them.

**World is delves only.** Prey hunts and other world activities aren't in Blizzard's API; the addon adds them (Kat). Heroic and Mythic 0 dungeons, which also fill Dungeon slots, aren't in it either, and the M+ profile lists only the best key per dungeon, so a row can show fewer slots than the game.

**A week's delves are the row less exactly the week before's, both read.** With no row for the week before (a character's first synced week, or a skipped week), or when either week's statistics read never worked (`delves_at` null, so `delves` is the empty default), the World row is null (unknown): not two weeks' delves counted as one, nor every delve the character ever did (CodeRabbit's catch). Delves done after the last sync before the reset count in the next week.

**A boss counts once a week**, at its best reward, however many difficulties it was killed on, as the game counts it (CodeRabbit's catch). And while any saved kill lacks its `instance_id` (saved before this migration), the Raid row is null rather than empty; the next raids read adds it.

**Only the trigger calls `season_vault()`**, as service_role; it isn't granted to the site (a signed-out call with a huge delve count built millions of rows, the fresh-agent review's catch). A delve count or tier that isn't a whole number is skipped rather than failing the whole weekly write.

**The addon's vault (#1440) needs its own column.** This trigger rewrites `vault` on every write, so "the addon's exact vault wins" means a separate column the page prefers.

[Full discussion -> #1637](https://github.com/katogaming88/WGA-Raid-Hub/issues/1637).

## #1638 -- team audit rules: how strict the enchant and gem check is, and an optional vault rule

Shipped: `20261115124701_set_team_audit_rules.sql`.

**On `team_settings.config`, not a table.** `enchantCheck` is `strict`, `lenient` or `casual`; `vaultRule` is the fewest slots each Great Vault row must have filled that week, `{raid, dungeon, world}` with 0 to 3 each, or null for no rule. One value per team, read like every other team setting (public read), so everyone on the team sees the rule in force.

**A team that never saved is Lenient with no vault rule.** Readers default it; nothing is backfilled. All three rows at 0 is stored as null, so the audit shows and counts a vault rule only once one is set.

**Officers, not only the Team Owner.** `set_team_setting()` follows `team_settings`' write rule (Team Owner), so the audit rules get their own SECURITY DEFINER function, `set_team_audit_rules()`, like `set_loot_responses()`. It asks `promote_assistants`, the permission that opens Settings in the new app (Officer by default). The issue also named the guild's officers; since #1647 (Kat, 2026-10-28) a guild officer reads every team but writes only on a team they hold a rank on, so this follows that.

**Per team only.** #1261 called the vault rule "a team or guild setting". There is no guild-wide default yet; a guild that wants one rule sets it on each team.

[Full discussion -> #1638](https://github.com/katogaming88/WGA-Raid-Hub/issues/1638).

## #1639 -- the audit page's item level: the highest ever, kept by the database

Shipped: `20261115174722_audit_item_level.sql`.

**Two columns on `character_weeks`.** `item_level` is the equipped item level at the week's last read; `best_item_level` is the highest `item_level` the character has had in any week of the same season, and it starts over with each season (Kat, 2026-11-15, on the fresh review's catch: an item level squish at a new expansion would otherwise leave every mark stuck at the old scale). The default on the audit page is the highest ever (#1261, 2026-10-24), because some raiders log out in PvP gear and would otherwise show far below their real raid gear; a switch shows what they wear now.

**A trigger keeps the mark, not the sync.** `character_weeks_keep_best_item_level()` runs before every insert or update and sets `best_item_level` to the greatest of the new read, the mark the row already had, and the best of the character's other weeks in the same season (`greatest()` ignores nulls; seasons by `current_season(week_of)`). The sync sends only what it read, a re-read in lower gear cannot lower the mark, and a week the sync skips leaves the mark on the last row, which is the one the page reads. No new access: the table's existing read rule and service_role-only writes cover both columns.

**Null until the first read after this lands.** Nothing is backfilled; the page falls back to the gear it already has until a weekly read supplies a level.

[Full discussion -> #1639](https://github.com/katogaming88/WGA-Raid-Hub/issues/1639).

## #1641 -- boss and dungeon names for the audit's Raids and Dungeons tabs

Shipped: `20261115231709_audit_boss_and_dungeon_names.sql`.

**The weekly row stores ids, so the tabs need names.** `character_weeks` keeps each boss kill by Blizzard's journal encounter id and each M+ run by Blizzard's dungeon id (#1636). Two plain reference tables say what they are called, added by migration and read by anyone, like the other season settings. Neither is written from the site.

**`season_raid_bosses`: the bosses of each season's counted raids, in the game's order.** Keyed by (season, encounter id), with a foreign key from (season, instance id) to `season_vault_raids`, so a boss can only belong to a raid the vault counts. The Raids tab's columns are these rows, so the list is a season setting, never hard-coded in the page. Midnight Season 2 holds The Venomous Abyss's eight bosses, The Tidebound Grotto's one and Kith'ix, ten in all. A boss place is unique within a season. Ids and names are from Blizzard's JournalEncounter table (wago.tools), checked against the ids the vault tests already use.

**`mplus_dungeons`: every Mythic+ dungeon's name by the id the profile API uses (Blizzard's MapChallengeMode id), not per season.** A dungeon keeps its id from season to season, and the season's pool is simply the dungeons its runs name, so there is no pool to maintain and a rotation needs no migration. The 87 rows are every challenge mode in the table, old ones included.

**Kith'ix counts for the vault (the fresh review's catch, Kat's answer 2026-11-16).** The Unbinding of Kith'ix is the tenth Season 2 boss, a raid of its own (journal instance 1324) that unlocks after Ula'tek, and production already held Heroic and Normal kills of it. #1637 left its raid out of `season_vault_raids`, so those kills filled no Raid slot. The migration adds instance 1324 to `season_vault_raids` as well as the boss here. No weekly row is rewritten: the vault trigger recomputes a row on its next write, and the sync writes the current week every run. Its Mythic reward follows the default rule (one difficulty up); no per-boss reward row is added for it.

**No access beyond reading.** Each table grants select to anon, authenticated and service_role and nothing else (the new-table grants check), with a public read rule and one for the Claude readers; nothing writes them but migrations.

[Full discussion -> #1641](https://github.com/katogaming88/WGA-Raid-Hub/issues/1641).

## #1845 -- attendance refreshes from Warcraft Logs every hour, and commits when nothing needs a look

Shipped: `20261116111721_attendance_scheduled_sync.sql`.

**Officers no longer have to press Refresh.** A pg_cron job calls `wcl-sync` at minute 23 of every hour with the secret header the gear sync's job uses (`wcl_sync_secret` in Vault, `WCL_SYNC_SECRET` in the function's secrets). The function runs the same refresh the button runs for every team with a Warcraft Logs guild, one after another, on the service role. `wcl-sync`'s JWT gate is off (`config.toml`) so the job can reach it; an officer's call still has its JWT checked by PostgREST on every read.

**What needs a look is the attendance rows themselves, not a second table.** Late? was already a row with a blank status and source `WCL (Late?)`. A rostered raider who is not in the log and has no status now gets the same, under a new source `WCL (Absent?)` (the source check gains it). Both clear the moment an officer picks a status, because the grid writes source `Officer`, and a run never touches an Officer row. `attendance_items_waiting(team)` counts them for the live season (from `team_season_start()`), excluded nights left out.

**Someone in the log who is not on the roster goes in `attendance_log_names`, and never holds anything back** (Kat, 2026-11-16: pugs every night must not freeze priority). One row per team, night and lower-case first name (how the sync matches names). Read and written by the team's `attendance` permission, guild officers and site admins; the service role writes too. New table, own grants.

**One copy of the score math: `commit_attendance_scores(team)`.** It was in both browsers (`executeCommitScores` on the current site, `commitScores` in the new app). Now both buttons and the hourly run call the function, so the schedule can only give what the button gives. Same rules: every non-excluded row with a weighted status, averaged per raider, score `least(round(avg * 10, 2), 10)` and percentage `round(avg * 100, 1)`, written for `current_season()`. SECURITY INVOKER, so the caller's own access to `scoring` decides, as the direct upsert did. An officer's commit writes its "Attendance Scores Committed" audit entry inside the function (moved from the two browsers, so the score and its entry land together); the hourly run has no signed-in user and writes none, its record is the last-run column. Exact numeric average, where the browsers summed floats; the two can differ only in a last digit that a float sum rounded the other way.

**The hourly run commits only at zero waiting.** Otherwise it commits nothing, and the count is on the team's last-run record. Committing by hand stays. On the day this shipped, Hellfire Rollers had 20 old Late? rows and Immolation 7, so those two wait until an officer fills them in; Phoenix had none.

**The last run is on `team_settings.attendance_sync_last_run`**, the gear sync's shape (#1174): started_at, finished_at, main_nights, excluded, waiting, committed, error. One team failing does not stop the next.

**An officer's row stays an officer's row, in the database** (CodeRabbit on PR #1858). The sync skips officer rows it read when it started, but an officer could save one while a run was in progress and the run's upsert would then blank it. A trigger on `attendance` (`keep_officer_attendance()`) leaves any update that would turn a source `Officer` row into another source as it was. An officer changing their own status, or excluding the night, is unaffected; nothing on either site turns an officer row back into a sync row.

**A run that can't read a report writes nothing for it.** If Warcraft Logs' list of who was in a report fails, the run stops before any attendance row, so the report stays new and the next hour tries again, rather than marking the whole roster Absent? and never reading it again. The not-on-roster names are saved before the attendance rows for the same reason.

**What the fresh review caught.** The service role could not run `team_season_start()`, which the waiting count reads, so every hourly run would have recorded "permission denied" and never committed; the migration grants it. The refresh's reads of the team's saved reports, statuses and per-boss nights now page by id: unpaged they stopped at 1000 rows (team 1 already had 1785 attendance rows), and once the saved reports passed 1000 an old report would look new every hour. The commit skips rows whose player was deleted (`scoring` would refuse them and fail the whole commit), archived teams are not synced, and the current site's profile-page status edits now save source `Officer` like the grid, so the trigger protects them too.

**`record_raid_night_participation()` admits the service role**, which is who the hourly run is (`auth.role() = 'service_role'` skips the signed-in and permission checks; the raider checks still run). EXECUTE granted to `service_role` alongside `authenticated`.

[Full discussion -> #1845](https://github.com/katogaming88/WGA-Raid-Hub/issues/1845).

## #1846 -- a Calendar RSVP fills in attendance on its own

Shipped: `20261116193518_attendance_rsvp_fill.sql`.

**Notice means an RSVP made before the raid started** (Kat, 2026-11-16). `attendance_rsvps_before_start(team, nights)` returns the team's `raid_rsvps` for those nights whose `updated_at` is before the night's start, read from `raid_night_info()` (the Calendar's own answer for a night, at the team's time zone). A cancelled night, or one off the schedule, has none that count. An RSVP changed after the start reads as no RSVP, so nobody marks themselves Absent the next morning to dodge a No Show. The start is today's schedule for that weekday: a schedule changed since the night would move it, which only matters for an RSVP made between the two start times. **A team with no weekly schedule gets no fill** (Kat, 2026-11-16, after the fresh review): on production only Immolation and the Sandbox had one, so Phoenix and Hellfire Rollers need a weekly schedule before their RSVPs count. Falling back to the log's start was offered and declined.

**Its own gate, not the caller's RSVP access** (fresh review). SECURITY DEFINER: the service role, the team's `attendance` permission (what the Refresh button needs) or a site admin. Read as the caller, a rank with attendance but not RSVPs would refresh nights unfilled, and a saved report is never read again. It returns who, which night and which RSVP, never the raider's note. The sync also ignores a saved Tentative value `set_team_attendance_tentative()` would refuse, since `set_team_setting()` can write the key too.

**Only a flag is filled in; the log wins.** In `wcl-sync`, after the log decides a raider's night: a Late? with RSVP Late becomes `Late (with notice)`, an Absent? with RSVP Absent becomes `Excused`, and an Absent? with RSVP Tentative becomes the team's choice. A raider the log already settled (present on time, bench, not yet on the roster) stays as the log says, and an officer's row is never touched (`keep_officer_attendance()` still applies). No RSVP and not in the log stays Absent?: it could be a wrong character name in the log (Kat).

**A filled row has its own source, `Calendar (RSVP)`** (the source check gains it), so the grid says where the status came from. It has a status, so it never counts as waiting.

**Tentative is the team's call** (Kat: "up to the guild/team"). `team_settings.config.attendanceTentative` holds the status a Tentative no-show becomes: Present, Bench, Late (with notice), Excused, Late (no notice) or No Show, or null for Needs a look, the default. The leave statuses are left out (leave is #1860). It picks an existing status rather than a new percentage, so the score math does not change. Saved by `set_team_attendance_tentative(team, status)`, gated like `set_team_audit_rules()`: `promote_assistants` (Officer by default, which opens Settings) or a site admin. Writes its own audit entry.

[Full discussion -> #1846](https://github.com/katogaming88/WGA-Raid-Hub/issues/1846).

## #1847 -- the bot posts each raid night's attendance problems to the officer channel

Shipped: `20261116224851_attendance_officer_posts.sql`.

**`team_attendance_posts` keeps each night's message,** one row per team and raid night, so later hourly runs edit it rather than post again (`team_lineup_posts`' shape). `content_key` is what the message lists, so an unchanged night asks Discord nothing; it reads `all set` once every item has a status. A night at `all set` that needs a look again within the week edits its own post (CodeRabbit on PR #1862). If the team picks another officer channel, a night with items left is posted there and the old post taken down. Service role and `claude_readers` only, with its own grants.

**Only new nights post** (Kat, 2026-11-16: "old nights already waiting never post"). The run looks at nights with items from the last seven days and on or after 2026-11-17, the day this shipped, plus any night whose post still lists items. The backlog already waiting (100 or more items per team, Phoenix's Nov 12 night among them) never posts; without the ship-day floor the first run would have posted it (fresh review). A week rather than "the nights this run read first" so a night an officer refreshed by hand still posts.

**Fixes edit the post down** (Kat). Each run edits a night's post to what is left, and to "all set" when nothing is. A post deleted in Discord is posted again the next time its list changes, while items are left. A night's first post is an insert, so two runs at once can't both keep a message: the loser takes its own back down.

**The lines are the site's** (Kat): the Needs a look list's reason (#1846), the boss name from the night's lineup, and the not-on-roster names. Names are plain text, nothing is pinged, and the link is the new app's Manage attendance page (Kat).

**No officer channel, a channel outside the team's server, or a local stack: no post.** A failed post is logged and tried again next hour; it never fails the attendance run.

[Full discussion -> #1847](https://github.com/katogaming88/WGA-Raid-Hub/issues/1847).

## #1484 -- officers see which Battle.net and Discord account each member connected

Shipped: `20261117002741_team_member_accounts.sql`.

**`team_member_accounts(team)` names the accounts,** one row per current team member: whether Battle.net and Discord are linked, the BattleTag and the Discord username. The names live in `auth.identities`, which no client role reads, so it is SECURITY DEFINER with `team_battlenet_connections()`' check: `edit_roster` on the team, or a site admin. A raider, another team's officer and a guild rank are refused.

**The Discord username, not the display name.** The issue asked for the username, which stays put while display names change, so a wrong link is easier to spot. It is the sign-in's `full_name`, or `name` with Discord's `#0` taken off. `team_unnamed_members()` (#1355) keeps the display name first for Assign. Discord counts as linked by `team_members.discord_id`, as the Roster already read it, and the username is that same Discord account's (the sign-in matched on `provider_id`), so a person who later signed in with another Discord account never shows that one's name beside this link (fresh review). A link with no sign-in on record shows the logo lit with no name. Battle.net is the person's newest Battle.net sign-in.

**`team_battlenet_connections()` stays** for the current site's roster tab; the new app reads only the new function.

[Full discussion -> #1484](https://github.com/katogaming88/WGA-Raid-Hub/issues/1484).

## #1825 -- the bot finishes or deletes a raid's Discord posts once it has passed

Shipped: `20261117161755_finished_raid_posts.sql`.

**One choice per team, on `team_discord_config.after_raid`:** `finish` (the default) or `delete`. It covers both the signup sheets and the weekly lineup post, as the issue asks, so it lives on the team's Discord row rather than on each sheet. A team that never chose gets `finish`, since it loses nothing; WGA's teams pick `delete` on the page. `set_team_discord_after_raid()` saves it with the other `set_team_discord_*` functions' check (`change_discord_settings` or a site admin) and one audit row per change.

**`finished_at` on `raid_signup_sheets` and `team_lineup_posts` makes it happen once.** The scheduled sweep finishes a sheet 4 hours after its raid starts (`PASSED_AFTER_MS`, where the bot already stops updating it), and a week's lineup post once every raid night it covers is that far past, so a Tuesday-and-Thursday week keeps its post through Thursday. A finished week is never edited or posted again, even if the lineup changes after. A sheet whose raid was cancelled after it went up is finished two days after its date. `team_lineup_posts.covers_until` keeps where the week ended as it was posted (the next post's time then), so moving the posting time can't finish a week that is still up before its last raid (CodeRabbit on PR #1866); each edit of the week's post updates it with what the post shows.

**Finish edits; delete deletes; neither pings.** Finishing replaces the message's text with "This raid has finished." (or "This week's raids have finished.") and takes the dropdown and buttons off; the roster picture and counts stay. A post the bot can no longer reach (403 or 404: deleted by hand, channel gone, permission lost) is let go and marked finished. Anything else is tried again next run, and the other posts carry on (CodeRabbit).

**No Manage Messages warning.** The issue asked the page to say when Delete lacks the bot's Manage Messages. Discord lets a bot delete its own messages without it (it is needed only for other people's), so there is nothing to warn about; a channel the bot can't reach at all is already marked on the page.

**Nothing backfilled.** Production had eight posted sheets and no lineup posts when this shipped (fresh review): team 5's 2026-11-17 sheet, finished on the first run after its raid, and seven of team 1's from the old bots (2026-09-07 to 10-31). The sweep reads only teams with a sheet set, so team 1's wait until it sets one. Then Delete takes them down where the bot has Manage Messages (deleting another application's message needs it; `syncSheet` already does the same for an old bot's sheet), and Finish lets them go, since no bot can edit another's message (403). Either way the channel stops showing them as live once Delete is picked.

**Left as is (fresh review).** Finishing runs for teams that still have a sheet set or the weekly lineup post on: a team that removes its last sheet or turns the lineup post off leaves the posts already up as they are. A raid night added to a week after that week's post was finished shows in no weekly post; the night's own sheet still covers it.

[Full discussion -> #1825](https://github.com/katogaming88/WGA-Raid-Hub/issues/1825).

## #1681 -- each person's Boss Lineup cell style is remembered on their account

Shipped: `20261118001559_account_preferences_lineup_cell_style.sql`.

**A new key in `account_preferences`, `lineup_cell_style`,** not a table or a team setting. The Boss Lineup grid draws its cells two ways, Names and Solid bars, and the choice is a view setting for one person (an officer or a raider) that never changes anyone else's screen (#1681). Kat picked per account over per browser (2026-11-18) so it follows them to their phone; it is the store #940 built for exactly this.

**Guild-wide (`team_id` null),** so someone reading two teams' lineups sees one look. **The value is held to `"names"` or `"bars"`** by the same `account_preferences_known_key` CHECK, so a typo fails at the write instead of quietly showing the default. No row means Names. The own-rows rule already covers it: anyone signed in sets their own row and reads only theirs.

[Full discussion -> #1681](https://github.com/katogaming88/WGA-Raid-Hub/issues/1681).

## #1580 -- a boss lineup records which character and spec each raider plays

Shipped: `20261118100049_raid_night_lineups_character_spec.sql`.

**Two nullable columns on both lineup tables, not a new table.** `raid_night_lineups` and `boss_groups` gain `character_id` (an alt from `characters`) and `class_spec_id` (a spec from `classes_specs`). Null means the raider's roster character in its usual spec, so every row already saved keeps its meaning and nothing is backfilled. `player_id` stays the person on the roster, which is what attendance and loot read, as the issue says.

**The usual group carries picks too.** Kat's #1680 design saves a swap with the same "just this night / every night after" choice, and "every night after" saves the group, so a raider who always plays Destruction on one boss is filled that way each week. Every path that copies a group onto a night copies the picks: `fill_raid_night()`, `set_boss_group()`'s coming nights, and `set_raid_night_boss_skipped()` putting a boss back.

**One spelling for "the main in its usual spec".** `lineup_picks_norm()` stores a pick naming the raider's own roster character, or the roster character's usual spec, as null. An alt's spec is always kept as picked: its "usual" is whatever Battle.net said at the raider's last save, so storing it as null would let the pick change spec on its own (fresh review). The rule exists so comparing a night with its group and a save with what it read stay exact. `check_lineup_picks()` refuses a pick for someone not in the lineup, two picks for one raider, a character that isn't one of the raider's own (through their membership's person), or a spec the character's class doesn't have.

**Both save functions take the picks and what was read.** `set_raid_night_lineup()` and `set_boss_group()` were dropped and recreated with `p_picks` and `p_expected_picks`. The new app is their only caller and ships with this. A save made after someone else changed the picks is refused like one made after a change to who is in. The Boss groups page, which doesn't edit picks, sends each group's picks back unchanged.

**A deleted alt takes its picks with it.** A `before delete` trigger on `characters` clears both columns wherever the alt was picked, so the raider goes back to their main in its usual spec. The foreign key's own `on delete set null` would have left the alt's spec on the main.

**Held together under concurrent writes (CodeRabbit on PR #1874).**

- A save locks the picked characters before checking them, so removing an alt waits for the save, or the save is refused if the removal came first.
- The cleanup takes each team's lineup lock in team order before touching either table, the order the saves use, so the two can't deadlock.
- An alt that moves to another person's list (`save_battlenet_characters()` keeps its id) is cleared the same way.
- A spec is checked against the class of the row it is stored on, so a character with the roster row's own name can't carry another class's spec onto it.
- One lock order everywhere: a team's lineup lock first, then any character. `save_battlenet_characters()`, the one writer of `characters`, now takes the lineup lock of every team its change reaches before removing or moving a character, so its cleanup never holds a character that a save, a fill or putting a boss back is waiting for.
- A save naming an alt that is already gone asks for a reload.
- Nothing that writes a lineup waits on a character while holding the lineup lock: the saves, a fill and putting a boss back take their character locks with `nowait`. If an alt is being removed at that moment, a save asks for a reload, putting a boss back asks to try again, and a fill leaves the night for the next fill. The removal waits only for the team locks it took before touching a character; its cleanup never waits for one, so a team that gained a pick of that character in the meantime and is busy stops the Battle.net save with a "try again". No two writes can wait on each other. A save that picks an alt also holds that raider's roster row (`for share nowait`), so a change of person either waits for the save, whose pick the cleanup then clears, or makes the save ask for a reload. The roster trigger takes the lineup lock only when the row has an alt picked, so claims and joins elsewhere never wait on the Boss lineup.
- Both cleanup triggers run as their owner (`security definer`): the current site's Roster tab clears `players.team_member_id` with a direct update as the officer, and nobody may update the lineup tables directly, so a trigger running as the officer would change nothing (fresh review). A refusal names the raider whose pick it is.
- A roster row that moves to another person (`add_signup_to_roster()`, `claim_character()`, the joins) drops its alt picks through a trigger on `players.team_member_id`; a spec pick on the row's own class stays.
- `p_picks` defaults to null rather than an empty list. A save that leaves picks out, as a page loaded before this shipped would, is refused when the boss has picks; an explicit empty list clears them.

**Teammates read a picked alt (Kat, 2026-11-18).** A new read rule on `characters` lets a raider read an alt picked in their own team's lineups or groups, so the team's read-only grid names it. No other alt becomes readable.

**Left for later.** The Discord lineup post naming the character and spec is its own issue (Kat). Attendance still matches Warcraft Logs names to the roster character (#1242), so a raider who brings an alt can read as absent until that issue is done.

[Full discussion -> #1580](https://github.com/katogaming88/WGA-Raid-Hub/issues/1580).

## #1871 -- a character change at season signup keeps the raider's own Trial status

Shipped: `20261118185319_promote_season_signups_swap_keeps_trial.sql`.

**A blank Trial on a character change takes the old character's Trial status.** A signup's Trial is blank until an officer sets it, and both ways of closing signups (`promote_season_signups` by hand, `close_started_season_signups` when the season starts) read blank as Trial. So a raider who wasn't a Trial and signed up on another character went onto next season's roster as one, losing loot priority. Now blank on a swap reads the Trial status of `from_player_id` (the character being left), the way `review_main_swap_request` copies it on an approved main swap during the season. New people and first mains, with no character being left, still start as Trial, and an officer's tick or untick still wins. The Projected Roster's Trial box shows the same default for a row it labels "Changing from" (a signup naming the character it leaves); a current-site signup that left that name blank, from a raider with one character, still shows as new and ticked there, though the close keeps the old character's status.

**The functions read it at close, not the signup at submit.** Copying the old character's status onto the signup when it is made would freeze it; an officer who promotes the raider out of Trial before signups close should see that carried over.

[Full discussion -> #1871](https://github.com/katogaming88/WGA-Raid-Hub/issues/1871).

## #1679 -- officers set the order a team pulls its bosses in

Shipped: `20261118234427_team_boss_order.sql`.

**A night's order stays on `raid_night_bosses.position`; a new table, `team_boss_order`, holds the team's order.** Each night already kept a pull order, filled once in the game's order. Officers now move bosses on Boss Lineup (Kat's #1680 board D), and the save asks, as the lineup's does: just that night, or that night and every night after. The second needs an order to fill later nights from, and no table was keyed by team and boss, so `team_boss_order` holds one row per team and boss. `fill_raid_night` fills in that order; a boss with no row (a new season's) comes after, in the game's order.

**"Every night after" reorders every coming night already filled, including one set by hand for that night alone** (Kat, 2026-11-18). Unlike a group save, which leaves a night an officer saved alone, there is no per-night "set by hand" flag to check; the officer asked for every night, so every night follows.

**Saved through one function, `set_raid_night_boss_order`**, which takes the whole night's order and the order it was read as, and refuses when someone else changed it meanwhile, like the lineup saves. No one on the site reads `team_boss_order` directly: each night's order is on `raid_night_bosses`, which the team already reads.

[Full discussion -> #1679](https://github.com/katogaming88/WGA-Raid-Hub/issues/1679).

## #1682 -- officers set what each boss needs

Shipped: `20261119123705_team_boss_role_targets.sql`.

**A boss's own targets live in a new table, `team_boss_role_targets`, one row per team and boss; `team_lineup_settings` stays the team's default.** Each of tanks, healers, melee and ranged is optional. A null tanks or healers means the team's target, so a boss that only wants a third tank still follows the team when the team changes its healers. A null melee or ranged means no target ("Any"), as today. A boss with nothing of its own has no row (a check refuses an all-null row).

**Tanks and healers are an exact count, short or over; melee and ranged are a minimum** (Kat, 2026-11-19): a fight set to 3 healers flags a 4th, but one set to 6 ranged only flags 5 or fewer. A target of 0 still means the role isn't counted, as for the team's targets.

**A standing setting, saved at once through `set_boss_role_targets`** (Kat, 2026-10-27): every - or + on Boss Lineup writes it, for every night, on any device (Kat, 2026-11-19), and it is never part of the lineup's Save. No stale check: the last press wins, as for the team's targets. Gated like `set_lineup_role_targets` (`edit_schedule` or site admin). The table is read by whoever reads the team's raid nights (`raid_night_bosses`' rules), not publicly like `team_lineup_settings`: since #1469 a new table is not public until #1286 sets the rule.

[Full discussion -> #1682](https://github.com/katogaming88/WGA-Raid-Hub/issues/1682).

## #1683 -- officers order raiders within each role section

Shipped: `20261120093742_team_raider_order.sql`.

**The order is a per-team table, `team_raider_order`, one row per team and raider, with a position within the raider's role.** The issue allowed a list of ids per section or a position per raider. A row per raider wins because a raider who joins later simply has no row and lists after the placed ones, A-Z, with nothing to repair; a list per section would need every join, leave and spec change to edit it. A section with no rows is A-Z, so "never ordered" needs no marker.

**Saved through one function, `set_lineup_raider_order(team_id, role, player_ids)`, which takes the whole section in its new order.** Every raider has to be on the team and in that role, so the function cannot place a raider in a section they are not in. It deletes the section's rows and writes the new ones in one step, and an empty list is "Sort A-Z". One who is archived since just stops showing.

**The row keeps the role it was placed in**, so a raider who later changes role is not read against their new role; the page ignores a place saved in another role, and the next save of either section clears it. Archived raiders are refused.

**One order for the whole team, saved at once** (Kat, 2026-10-27): never part of the lineup's Save, and no stale check, so an officer on an old page can undo a move made a moment before. Two officers saving at the same moment queue on this function's own lock and the later whole list wins. Gated like the other lineup writes (`edit_schedule` or site admin); read by whoever reads the team's raid nights, like `team_boss_role_targets`.

[Full discussion -> #1683](https://github.com/katogaming88/WGA-Raid-Hub/issues/1683).

## #1688 -- a Heroic plan and a Mythic plan

Shipped: `20261121160423_lineup_heroic_mythic_plans.sql`.

**A `plan` column, `heroic` or `mythic`, on `boss_groups`, `raid_night_bosses`, `raid_night_lineups` and `raid_night_participation`, and in each of their keys** (Kat, 2026-11-21). A team keeps one usual group per boss per plan, and a night holds one lineup per boss per half. Normal nights use the Heroic plan: both take 10 to 30, and few teams plan Normal on its own. A column on the existing tables rather than new tables, so every reader, rule and trigger keeps working and only the keys widen.

**A night copies the plan for its difficulty, read by `raid_night_plans()`:** Heroic the Heroic plan, Heroic into Mythic both (two lineups per boss, Kat's pick over planning the Mythic half only), anything else, a night with no difficulty included, the Mythic plan. It reads the night's own difficulty rather than `raid_night_info()`, which reports Heroic into Mythic as Mythic.

**Every row already there became `mythic`, and `mythic` stays the default**, so nothing changes until an officer fills a Heroic plan, and a write that names no plan is the Mythic one, as before. The other plan starts empty (Kat's pick over copying the groups).

**The pull order, role targets and raider order stay one per team, shared by both plans.** A night's pull order is shared by its halves: `set_raid_night_boss_order()` moves a boss on both.

**A kill skips the boss on the half run at its difficulty only**, through `kills_before_night(..., plan)`. A Heroic into Mythic night used to check only Mythic kills; now a Heroic kill skips its Heroic half. A night with no difficulty set is still never skipped.

**Who was actually in is kept per half:** on a Heroic into Mythic night `wcl-sync` sends a Mythic fight to the Mythic half and any other to the Heroic half; on a night with one half every pull of the boss counts toward it, as before (a Heroic farm pull on a Mythic night still counts). It judges lateness against a raider's first boss across both halves, the Heroic half first.

[Full discussion -> #1688](https://github.com/katogaming88/WGA-Raid-Hub/issues/1688).

### Part 2: a night gains a missing half (`20261122093224_lineup_fill_missing_half.sql`)

**Each half is filled while it has no rows**, not the night as a whole. A team that fills its Heroic plan after its Mythic one, or moves a night to Heroic into Mythic, gets the Heroic half on nights already filled within the hour (the pg_cron fill), or at once from "Fill from the groups", instead of only by saving each boss by hand (the fresh-agent review on PR #1885). A half added beside one already there follows its pull order; a boss new to the night goes after the rest in the team's order. `fill_raid_night()` returns bosses, not rows, so a night with both halves isn't counted twice in "Filled 10 bosses" or the Plan Raid Night audit entry.

**A pull-order save is one half's**, because Boss Lineup shows one half at a time: `set_raid_night_boss_order(..., p_plan)` takes that half's bosses, and they swap places among the places they hold, on both halves. A boss only on the other half keeps its place, and with "every night after" the team's order is the whole night's after the save, so it keeps its place on later nights too (CodeRabbit on PR #1887). Asking for every boss on the night, as before, would have refused a save from a half missing one of the other half's bosses as stale.

**The site reads each half apart.** Boss groups and Boss lineup read one plan at a time; Attendance's "first boss" reason and the Boss lineups report key every row by its half, the Heroic half first, as the logs sync does.

## #1560 -- who can open loot history and who can import

Shipped: `20261122155302_loot_access_settings.sql`.

**Two team settings in `team_settings.config`, saved by the team leader through `set_team_setting()`:** `lootHistoryAccess` (`team`, the default, or `officers`) and `lootImportAccess` (`officers`, the default, or `leader`). Every team, We Go Again's included, starts on today's access (Kat, 2026-11-22). Any other value reads as the default.

**"Officers only" locks the Loot history page, not the loot rows** (Kat, 2026-11-22). The page reads through `team_loot_history()`, which refuses a caller `loot_history_open()` says no to: anyone without the team's `view_loot` or `manage_loot` (the app's `viewLoot` ability; a guild "See every team" reader holds `view_loot` already) or site admin. `rclc_loot` keeps its public read, because Home's Recent loot, profiles and the Priority page read the same rows; locking those would have meant reworking each for raiders. Someone technical can still count raw rows, as anyone can today. `team_loot_history()` is security invoker and returns no player column.

**"Team leader only" is enforced on the rows.** The officers' write rule on `rclc_loot` covered every command; it is split into update and delete (unchanged, `manage_loot`) and an insert rule that asks `my_loot_import_team_ids()` (argument-free, so it runs once per query): `manage_loot` while the team allows officers, and the team leader and site admins always. `import_rclc_loot()` is security invoker and the only thing that adds loot rows, so an officer's import is refused as a whole (`42501`) without changing the function. Reassign and row fixes stay with officers. A row rule sees only the new row, so it couldn't stop an officer on two teams adding a row on one team and moving it into a leader-only one (CodeRabbit on PR #1898): `rclc_loot_team_id_fixed()`, a `BEFORE INSERT OR UPDATE` trigger (on an update it compares the old and new team; an insert is left to the insert rule), refuses a team change from anyone signed in but a site admin. Nothing moves loot between teams; Reassign changes the player.

[Full discussion -> #1560](https://github.com/katogaming88/WGA-Raid-Hub/issues/1560).

## #1442 -- the Sync app's loot upload

Shipped: `20261124113716_upload_rclc_loot.sql`.

**`upload_rclc_loot()` hands the entries to `import_rclc_loot()` rather than copying it.** The officer check, the team's import setting (#1560), the track parsing and the duplicate skip stay in one function, so the paste and the upload can't drift apart, and sending the same night twice adds nothing. Security invoker, like the import: the caller's own access decides, and a caller who may not import is refused up front, even when no entry is on the roster. That check names the team's import setting itself (`my_loot_import_team_ids()`), because the setting is otherwise checked only by the loot table's insert rule, which an upload with nothing to insert never reaches: an officer on a "Team leader only" team would have been told it worked (the fresh-agent review on PR #1913).

**An entry whose player isn't on the team's roster is left out**, where the paste adds an archived stub for it. RCLootCouncil's saved history also holds raids from the officer's alts and other teams, and the Sync app sends all of it. "On the roster" means an unarchived character on the team, matched as the import matches (name and realm, ignoring case and spaces). The count comes back as `skipped_not_on_roster`.

**Built before the Sync link (#1452)** (Kat, 2026-11-24). The function takes the caller from the session like every other write; how the Sync app's device key turns into that session is #1452's to settle.

[Full discussion -> #1442](https://github.com/katogaming88/WGA-Raid-Hub/issues/1442).

## #1443 -- raiders' droptimizer sims

Shipped: `20261124123057_character_sims.sql`.

**The page reads the report, not the database.** Raidbots (`/reports/<id>/data.json`) and QE Live (`getUpgradeReport.php`) both let a browser read a report (checked 2026-11-24), so the app fetches and parses it and sends the results to `save_character_sim()`. No Edge Function. The results are what the raider's browser sent; a raider could send made-up gains, the same trust as a pasted RCLootCouncil export.

**One sim per character per difficulty, a new one replacing the old** (Kat, 2026-11-24): `unique (player_id, difficulty)` and an upsert, so what officers see is always the latest. A QE Live report covering two difficulties saves as two sims. #1888's named setups (single target, several targets) may widen the key.

**Every result is kept** (Viserio's lesson): one row per slot a ring, trinket or weapon was simmed into, one per item level QE Live gives (as dropped and fully upgraded; "bonus roll" is the same as fully upgraded and is dropped), and a catalyst piece names the item it is made from (`catalyst_from`). The app shows each item at its highest item level, which is QE Live's fully upgraded gain (Kat, 2026-11-24), and its best slot. The gains show beside each item on the Wishlist tab, one per difficulty, rather than on a Sims tab of their own (Kat, 2026-11-24); a Loot council team, which has no Wishlist tab, keeps a Sims tab. Results are keyed by Wowhead item id, not `items.id`: a sim names items the hub may not know (crafted, last season's), and the item name Raidbots sends is kept for those.

**When a sim goes out of date is `simStaleDays` in `team_settings.config`**, 14 until the team leader changes it on Settings > Loot, saved by `set_team_setting()` like the other loot settings. Nothing expires in the database; readers compare the sim's date.

**Raiders and officers both write** (Kat, 2026-11-24): the character's own raider (`is_own_player()`), an officer with `manage_loot`, or a site admin, through the two SECURITY DEFINER functions. An officer can't add or remove a sim on the team leader's character; the leader manages their own (CodeRabbit on PR #1914, the repo's rule that an officer must not act on the team leader). Every change is logged through `write_audit_log()`; only when it refuses the caller (a raider with no officer permission, changing their own sim) is the row written directly, as `set_own_missing_spec()` does. The functions ask `write_audit_log()` rather than copying its permission list, so the two can't drift apart (CodeRabbit on PR #1914).

**Anyone reads sims**, like the rest of a profile and unlike `item_preferences`: a sim is a public link on Raidbots or QE Live already.

[Full discussion -> #1443](https://github.com/katogaming88/WGA-Raid-Hub/issues/1443).

## #1916 -- one sim per spec

Shipped: `20261125090858_character_sims_per_spec.sql`.

**One sim per character, difficulty and spec** (Kat, 2026-11-24): `character_sims.class_spec_id` and `unique (player_id, difficulty, class_spec_id)`, so a raider who plays three specs keeps three Mythic sims, and a new one replaces only its own spec's. `save_character_sim()` and `delete_character_sim()` take the spec. The page reads it from the report (Raidbots' SimulationCraft profile `spec=` line, QE Live's `spec`) and turns away a report that names none. The function refuses a spec of another class than the character's roster spec, so a sim can't be filed under the wrong character's class. A character with no roster spec takes no sims until an officer sets one, since there is no class to check (CodeRabbit on PR #1920).

**The report's character is checked in the database too** (Kat, 2026-11-25). The page sends the name and realm it read from the report, and `save_character_sim()` refuses them unless they are this character's, realm included, compared as the page compares (ignoring case, spaces, underscores, dashes and apostrophes). A report with no realm is refused, since a name alone could be another realm's character. The page reads the report, so this catches a page bug or a link pasted on the wrong profile, not someone forging what the page sends; only the database reading the report itself could, which #1443 chose against.

**The roster spec's sim is the one that counts, and the page picks it.** The Priority page's gain and its sort, and the Missing sims tab, use the sim whose spec is `players.class_spec_id`; other specs' gains show greyed and named, never sorted by, since loot follows the spec a raider is on the roster as (Kat, 2026-11-24). Nothing in the database marks a sim as the main one, so when an officer changes a character's spec the new spec's sim counts from then on and the old one stays as an extra.

**Sims saved before this are taken as the roster spec**, filled from `players.class_spec_id` in the migration; a sim whose character has no spec is removed. Production had none when this was written (2026-11-25), a day after #1443 shipped.

[Full discussion -> #1916](https://github.com/katogaming88/WGA-Raid-Hub/issues/1916).

## #1888 -- sim setups (part 1 of 2)

Shipped: `20261125101552_sim_setups.sql`.

**One sim per setup.** A team names its sim setups on Settings > Loot > Sims (Single target, Several targets), each a fight style, number of targets and fight length with a weight, and the gain officers see is the average by weight; a setup a raider hasn't added, or whose sim is out of date, counts as no gain (Kat, 2026-10-18). So `character_sims` gains `fight_length` (seconds) and its key becomes `unique nulls not distinct (player_id, difficulty, class_spec_id, fight_style, target_count, fight_length)`: a raider keeps one sim per setup, and a new sim replaces only the one run the same way. `delete_character_sim()` now takes the sim's id, since difficulty and spec no longer name one. **At most ten sims per character, difficulty and spec** (the fresh-agent review on PR #1921): with no limit, one raider could save sims at endless fight styles and target counts, each with up to 2000 results, and slow the team's Priority page, which reads them all. `save_character_sim()` refuses an eleventh setup, and the settings page allows ten setups. The audit text names each sim's setup in words (`sim_setup_label()`).

**A QE Live sim counts as every setup** (Kat, 2026-11-25): healers can't choose a fight style or targets, so their sim has none (all null) and stands in for each setup, unweighted. Nulls count as equal in the key, so it stays one per character, difficulty and spec.

**The settings are `team_settings.config` keys, not a table**: `simGainMode`, `simDifficulties`, `simUpgrade`, `simEquipped`, `simSetups`, `simChecks`, beside #1443's `simStaleDays`, saved by `set_team_setting()` (team leader or site admin) like the other loot settings. The page matches a sim to a setup when it reads it, so changing a setup needs no rewrite: a sim that no longer matches one stops counting until the raider adds one that does. A Raidbots sim saved before lengths were kept matches no setup until the raider adds it again (none on production).

**The checks run on the page.** A team's "every sim must" switches (raid buffs on, no Power Infusion, default rotation, sockets added, the nightly SimulationCraft, high precision), its upgrade level per difficulty (fully upgraded or as it drops, read from the Raidbots report's title, Kat 2026-11-25), whether equipped gear is simmed as it is or fully upgraded (Kat, 2026-11-25), and its setups are all read from the Raidbots report by the page, which turns a sim away with the reason. QE Live reports carry none of these and always pass. A Raidbots report the page can't read is turned away rather than let through: one with no fight style, targets or length, or whose title doesn't name its upgrade level; and only a QE Live sim counts as every setup (the fresh-agent review on PR #1921). The database trusts the page here as it does for the gains (#1443): it can't read the report itself.

[Full discussion -> #1888](https://github.com/katogaming88/WGA-Raid-Hub/issues/1888).

## #1888 -- sims out of date (part 2 of 2)

Shipped: `20261125172814_sim_gear_level.sql`.

**A sim goes out of date when the raider's gear goes up** (Kat, 2026-10-18): N or more item levels (3 or 6, or never; 3 to start, as in the mockup) above their average equipped item level when the sim was added. So `character_sims` keeps `gear_item_level`, which `save_character_sim()` reads itself from the daily gear read (`player_equipped_gear`, shirt and tabard left out), not from the page. The page compares it with the same average today. A sim saved before this, or with no gear read, is never out of date by gear.

**The rest is page-side, in `team_settings.config`**: `simStaleMode` (after `simStaleDays`, or on `simStaleWeekday` each week at the weekly reset's hour, 15:00 UTC), `simGearRise`, `simStaleThen` (grey out, today's behaviour and the default, or hide) and `simNeedEach`. **Hiding keeps the row** (Kat, 2026-11-25): a hidden sim counts as no sim and its gains disappear, but it stays until the raider adds a new one, and switching back to grey brings it back; no scheduled job. With `simNeedEach` off, an up-to-date sim for every setup at any needed difficulty on the Priority page keeps a raider off Missing sims.

[Full discussion -> #1888](https://github.com/katogaming88/WGA-Raid-Hub/issues/1888).

## #1470 -- every boss pull kept, and the progression card rebuilt from them

Shipped: `20261126231830_team_raid_fights.sql`.

**One row per Heroic and Mythic boss pull** in `team_raid_fights`, keyed `(team_id, report_code, fight_id)` with `(team_id, report_code)` a foreign key to `team_raid_reports` (#1469). Each row keeps the boss, the difficulty, the kill, the boss's health left (`bossPercentage`), the fight's own completion (`fightPercentage`), when the pull started and ended, and the phase it ended in. Pulls on Normal and Raid Finder are not kept, as the card has never counted them. The sync writes a raid's pulls from the start of the tier it is filed under, as the card counted them, so the table needs no window of its own. Measured 2026-10-06: about 1,800 pulls for Phoenix's whole report list, and no extra Warcraft Logs points (the ten fields fit at 25 reports a page).

**`team_raid_progress` is rebuilt in SQL** by `rebuild_team_raid_progress(team_id)` from the fights of the team's main reports (`effective_kind`), instead of in the Edge Function. The card reads the same table, so no page changes; an alt run stops setting a boss's kill date, its pull count and the AOTC date. One function, so the sync and an officer's change to a report (#1472) move the card the same way. It touches only bosses the team has a fight on: a boss whose only pulls are alt runs keeps a row with no pulls, and one whose raid left the list goes on being rebuilt from its kept fights, to the same numbers. A boss with a progress row and no fights at all (a raid gone before this shipped) is left as it was.

**A report deleted from Warcraft Logs stops counting** (Kat, 2026-11-27). The old count never saw it again; kept fights would count it for ever. `team_raid_reports.missing_since` marks it: each run the sync sets it on every report on file from where that run's reads begin that Warcraft Logs did not return, and clears it on a report that comes back. The rebuild leaves marked reports out, and their fights and rows stay on record. A run that reads no reports at all marks nothing, so a glitch that returns an empty list does not empty the card.

**`team_raid_kills` stays a table**, filled by the sync as before: a planned night's `skipped_for_kill_id` names its rows (#1246). Whether it becomes a view over the fights is a later question.

**Read rule: public**, as on `team_raid_progress`, until #1286 sets it at cutover.

[Full discussion -> #1470](https://github.com/katogaming88/WGA-Raid-Hub/issues/1470).

## #1938 -- a deleted report's kill stays, and a pull logged twice counts once

Shipped: `20261127110424_deleted_report_kills_stay.sql`.

**A kill stays on the card after its report is deleted from Warcraft Logs** (Kat, 2026-11-27), reversing #1470's call from earlier the same day. The kill happened; deleting a duplicate, or a log by accident, does not undo it. `rebuild_team_raid_progress()` now counts a report with `missing_since` set like any other. `missing_since` stays as the record of which reports are gone, for #1472 and #1473 to show.

**The same pull in two reports counts once** (Kat, 2026-11-27: "verify that they are the same pulls, and not duplicate them"). Counting deleted reports means a deleted duplicate would double the pull count for good, and two raiders uploading the same night already doubled it. Two fights in two reports are the same pull when they are on the same boss and difficulty and their start-to-end times overlap for at least half of the shorter one: two logs of one pull overlap almost end to end, and a log that joined late sits inside the other. A log whose clock runs a few seconds off only touches the next pull in the other log, well under half, so that next pull is not taken for a copy (CodeRabbit on PR #1940, which also showed that pairing each fight with its best match broke across three logs). Copies are matched best copy first: only a fight being kept takes copies, one from each other report at most, so a fight that is itself a copy never takes a second pull with it (CodeRabbit again). That needs a loop, so `rebuild_team_raid_progress()` is plpgsql now. The copy kept is one that recorded the kill first, since a log that stopped early records the same pull as a wipe; then the one that saw the boss lowest, so the best attempt is the truest even when its log is gone (Kat, 2026-11-27, over a working link; the fresh-agent review on PR #1940 found a 12% wipe showing as 40% without it); then one from a report Warcraft Logs still returns; then the earliest report, so the card links to a log that still opens when the copies agree. Known gap: two loggers whose PC clocks differ by more than half a pull count it twice, and by more than the gap to the next pull can pair the wrong pulls of a night; matching on Warcraft Logs' own fight details is the next step if that turns up.

**Only the card for now.** The killed-boss skip on the lineup already keeps its skip when a report goes missing; #1471 decides which kills count there and for attendance.

[Full discussion -> #1938](https://github.com/katogaming88/WGA-Raid-Hub/issues/1938).

## #1471 -- the killed-boss skip, this week's kills and attendance count only the team's raids

Shipped: `20261127194940_main_reports_only.sql`.

**One rule for which reports are the team's:** `team_raid_reports.effective_kind` (#1469), the officer's override, else the title rule's verdict. Three readers had their own answer: the skip and `team_raid_kills_this_week` counted every report in the team's Warcraft Logs guild, and attendance (`wcl-sync`) applied its own copy of the title rule.

**`kills_before_night()` and the kills view count main reports only.** The skip and a newly planned night both read `kills_before_night()`, so both follow, and so does the skip's "every kill before the night arrived in this insert" check: a stored alt-run kill no longer stops the team's first real kill from taking its boss off a night. A kill needs its report's row, by a foreign key to `team_raid_reports` as on `team_raid_fights`. The sync writes the reports first, but it went on to save the kills when that write failed: such a kill would have counted for nothing in the trigger, and the next run, sending it again as a duplicate, would not fire it, so a night already planned kept the boss all lockout (fresh-agent review on PR #1943). With the key the kill is refused and comes in as new on the next run. Every kill on production had a `main` row when this shipped (100 of 100, 2026-11-27), so the key applies cleanly and nothing already skipped changes.

**A deleted report still counts.** `missing_since` is not read: the kill happened, as on the progression card (#1938, Kat 2026-11-27).

**Attendance reads the table, with the title rule as the fallback** for a report the progression sync has not read yet (uploaded since its last run). A report attendance has already filed keeps its rows; changing a filed report, and an officer's change taking effect at once, are #1472's.

**Whoever can take a team's attendance reads its reports.** Attendance from logs runs on the caller's own sign-in, and a row hidden by the read rule looks the same as a report not read yet, so a caller with `attendance` but not `view_reports`, and not on the team, would have filed an alt run an officer marked by its title. A new read rule on `team_raid_reports` for the `attendance` permission closes that (CodeRabbit on PR #1943). The rows are what the attendance run already reads from Warcraft Logs: titles, dates and kill counts.

[Full discussion -> #1471](https://github.com/katogaming88/WGA-Raid-Hub/issues/1471).

## #1472 -- an officer marks a report as the team's raid or not, and it takes effect at once

Shipped: `20261127204302_set_report_kind.sql`.

**`set_report_kind(team_id, report_code, kind)` is the only writer of `kind_override`.** `main`, `alt`, or null to go back to the title rule's verdict. **The team's `attendance` permission and site admins** (Kat, 2026-11-27): the switch lives on Attendance Manage (#1473), and since #1653 access is the rank grid, not role names, so a guild officer needs the permission on the team's grid like anyone else (#1647). Each call writes a `Set Report Kind` audit entry with the report, its title, the old and new kind and any bosses put back.

**A report made main** runs its kills through the killed-boss skip as if they had just arrived. The trigger's body moved into `skip_bosses_for_kills(kill ids)`, which the trigger and this share, so it is the same per-night rule (nights not yet started, the night's difficulty, not saved or skipped by an officer, only the first main kills before the night) and the same `Skip Killed Boss` entries.

**A report made alt** reaches only bosses whose `skipped_for_kill_id` names one of its kills, on nights not yet started. A boss an officer put back, saved or skipped since names no kill and is left alone; a night under way keeps its plan, as the skip never touches one. If the team has another main kill of the boss before the night, the boss stays off and names that kill; otherwise it comes back from its group as Put back brings it.

**A report flipped to alt and back to main skips a boss again** that an officer put back in between (Kat, 2026-11-27: kept and documented). Made main, its kills count as just arrived; a new kill never does this, since it arrives once. Flipping twice is rare, and a second Put back undoes it.

**Asking for the override a report already has writes nothing**: no new setter, audit entry or rebuild (fresh-agent review on PR #1944). The audit entry keeps the old override too, so clearing a `main` override on a report whose title says main reads as that, not as main to main, and lists the bosses kept off by another kill.

**No deadlock with the sync.** A kill insert holds a key share on its report row (the #1471 foreign key) before its trigger waits for the lineup lock; `set_report_kind()` takes the lineup lock and then reads the row `for no key update`, which does not wait on a key share (the fresh-agent review reproduced the deadlock with `for update`).

**Progress is rebuilt in the same call** (`rebuild_team_raid_progress()`, #1470), so the card and its AOTC date move at once.

**Attendance follows on its next sync**, which #1473 runs after the change: a night's attendance is built from who was in the log, which the database does not keep. A report made alt keeps the attendance rows it already has; its Exclude toggle stays the attendance lever.

**Known race, self-healing:** the sync's own rebuild of the card does not take the lineup lock, so a sync rebuilding at the moment of a change can leave the card as it was until the sync's next run.

**Not here:** a report renamed on Warcraft Logs with no override changes `kind` on the progression sync's next run. The card follows, since the sync rebuilds it; the lineup does not, since no kill arrives. An officer's override is the way to move the plan.

[Full discussion -> #1472](https://github.com/katogaming88/WGA-Raid-Hub/issues/1472).

## #1496 -- anyone can read the team's own raids' pulls through one function, and the pulls table closes

Shipped: `20261127222542_team_raid_pulls.sql`.

**`team_raid_fights` closes to the team** (Kat, 2026-11-27), reversing #1470's public read. It holds alt runs, so the public read put an alt run's pulls under the team's name. No page read it, so nothing breaks. It is read as `team_raid_reports` is: the team's raiders, the team's `view_reports` and `attendance` permissions, and site admins.

**The public reads pulls through `team_raid_pulls(team_id, encounter_id)`**, `SECURITY DEFINER` like `team_invite_link_resolve()`, on `ANON_DEFINER_ALLOWLIST`. It returns one boss's pulls from the team's main reports only, so an alt run, or a report an officer marked as not the team's (#1472), never leaves through it. A view could not do this without skipping RLS (#503), and a read rule for the public could not tell a main report from an alt run, since the public cannot read `team_raid_reports`.

**Its columns are the chart's** (Kat, 2026-11-22, on #1474): report and fight, the pull's start, the boss's health left, kill or not, and the last phase with whether it was an intermission; plus the difficulty and the raid night, which the chart is drawn and grouped by.

**The chart counts the pulls the card counts.** #1938's matching (the same pull in two reports counts once) moved unchanged out of `rebuild_team_raid_progress()` into `team_main_pulls(team_id)`, which the rebuild and `team_raid_pulls()` both read. With a boss it matches only that boss's pulls, which `team_raid_pulls()` passes, so a public call does not grow with every season's pulls (fresh-agent review on PR #1946: about 680 ms at 9,000 pulls without it); the answer is the same, since the matching starts over for each boss and difficulty. Not callable from the site; the sync's service role gets EXECUTE on it, since the rebuild runs as its caller (CodeRabbit on PR #1946: without it the card stopped rebuilding, and a test now runs the rebuild as that role).

[Full discussion -> #1496](https://github.com/katogaming88/WGA-Raid-Hub/issues/1496).

## #1955 -- the progression card counts pulls up to the first kill

Shipped: `20261128110238_pulls_to_first_kill.sql`.

**A killed boss counts its pulls up to and including its first kill** (Kat, 2026-11-28). Farm pulls after the kill, wipes and re-kills alike, no longer add to `team_raid_progress.mythic_pulls` / `heroic_pulls`. Phoenix's Mythic Nek'zali read 5 pulls though it died on the third. A boss not killed yet still counts every pull. The pull chart (#1474) stops at the first kill the same way, so the card and the chart agree; `team_raid_pulls()` still returns every pull and the chart does the cut.

**The first kill is the earliest by when the pull started**, the order the chart draws in. It was the earliest by report start then fight id, which differs only when two reports' pulls interleave.

**The cut is in `rebuild_team_raid_progress()`, not `team_main_pulls()`**, so the copy matching (#1938) still sees every pull, and a later re-kill can still be matched as a copy of a pull in another log.

**Every team's card is rebuilt when the migration applies**, not at its next sync, so no card shows the old count in between.

[Full discussion -> #1955](https://github.com/katogaming88/WGA-Raid-Hub/issues/1955).

## #1579 -- a loot import files each award under its own season, and leaves out non-gear and repeats

Shipped: `20261128113438_import_loot_own_season.sql`.

**Each award takes the season of its own date** (the Eastern date, through `current_season()`), not the season the page passes. On 2026-10-18 an export reaching back past this season filed 474 Season 1 awards and 89 from the previous expansion under Season 2. An award dated before the first season is left out. `p_season` stays in the signature, used only for an award whose date can't be read (it took today's season before), so the current site's import tab and `upload_rclc_loot()` keep working unchanged. An empty date counts as one that can't be read: `to_date('')` returns year 1 BC rather than failing, which would have filed the row as before the first season (fresh-agent review on PR #1957).

**An unknown item is kept only from a boss on the raid boss list** (`raid_encounters`), comparing the names' letters and digits only: RCLootCouncil logs "Chimaerus the Undreamt God" where the list has "Chimaerus, the Undreamt God" (fresh-agent review on PR #1957). That keeps a new boss's loot whose items aren't loaded yet, and leaves out toys, decor, recipes and Mythic+ bonus rolls, which never resolve to an item. A known item is kept from any boss, as before.

**An award on file before the import, with the same character and item within 5 minutes, is the same award**, whatever its RCLootCouncil id. Each officer's client makes its own id for one award, and the first history import's rows have none, so the id check alone let 124 repeats in. Real second copies exist, though: the fresh-agent review found 9 such pairs on prod (a disenchanter's two drops from one kill, a bonus roll beside a transmog pick, two Track Upgrade awards). So each award on file stands for one incoming row at most, taking its own RCLootCouncil id first, and rows the import itself adds are never matched. Two copies in one file both come in; the same two sent again from another client are both skipped; a third copy comes in. Only a resolved item is checked; an unknown raid-boss item still relies on the id. No index backs the check yet: re-importing about 1,000 rows against 1,100 on file took about 200 ms.

**A left-out row makes no placeholder character.** The checks for season and boss come before the player lookup, so a last-expansion alt doesn't become an archived stub.

**The result lists what was left out** (`skipped`: item, boss, player, date, reason), beside the counts. `skipped_duplicate` counts both kinds of repeat, so a caller reading the old keys sees the same meaning.

[Full discussion -> #1579](https://github.com/katogaming88/WGA-Raid-Hub/issues/1579).

## #1585 -- one rule for what counts as loot received, in the database too

Shipped: `20261128123627_loot_counts_one_rule.sql`.

**One rule everywhere** (Kat, 2026-11-22, on #1585). `loot_award_counts_as(team_id, response)` is the team's saved button list when it has one (`loot_response_counts_as()`, #1561) and otherwise today's rule, the same as the new app's `todaysCountsAs()`: Xmog and Pet hidden; Bonus Loot, Personal Loot and Disenchant not handed out; an OS or M+ roll off spec; anything else, and an award with no response (older imports), main spec. Before, a team with no saved list (every team today) got the database's older rule, so 33 disenchanted items counted as Katorri already having them and a bonus roll reset a raider's raid nights since last item.

**Suggest order counts main spec only**, as it did with a list. **Raid nights since last item, Loot pace and BiS demand count main and off spec**, the rows the new app shows (`shownLoot()`), so an off-spec win still counts there as before and only the five responses drop out. Loot pace's Week 1 still starts at the first award logged, counted or not, so leaving out a first-night disenchant moves no week label (CodeRabbit on PR #1958). Phoenix's Season 2 Loot pace goes from 530 items to 268, exactly the 262 Disenchant, Bonus Loot, Personal Loot, Xmog and Pet rows.

**The views ask the rule once per team and response, not once per award.** Every function pins `search_path`, and Postgres never inlines a function with a SET clause, so asking per award took Loot pace from about 4 ms to 380 ms on prod data. Each view takes the distinct (team, response) pairs in a `MATERIALIZED` CTE, asks the rule for those (a few dozen), and joins back: 6 to 13 ms. `MATERIALIZED` keeps the planner from pushing the call back down to the award rows.

**`loot_response_counts_as()` is unchanged but now open to anon**, with the new function: the report views grant anon SELECT and run as their caller, so a signed-out read would otherwise fail. Both only read `team_settings`, which is public.

**Not here:** the RCLootCouncil export (`build_rclc_export()`) keeps its own rule with no list (every award counts), as #1561 left it.

[Full discussion -> #1585](https://github.com/katogaming88/WGA-Raid-Hub/issues/1585).

## #1200 -- the Mythic list's same-item multipliers stop at 1.0

Shipped: `20261128153219_generate_priority_order_cap_mythic_multipliers.sql`.

**The Mythic list's three same-item multipliers are now 1.0 / 0.95 / 0.75** (no version of the item / has the Champion version / has the Heroic version), where they were 1.15 / 1.07 / 0.85. Nothing on the list goes above 1 now, so a score never passes 100 from these and the table reads easier. Only the gaps between the multipliers change who wins, so the numbers stay close to today's order: a Heroic copy costs 25% against no copy (about 26% before) and a Champion copy costs 5% (about 7% before). Close calls can flip: with every earlier sort key tied, a no-copy raider at 90 beat a Champion-copy raider at 96 (103.5 to 102.7) and now loses (90.0 to 91.2; CodeRabbit on PR #1959). Keeping Heroic at 0.85 would have been a change in who wins, not a cleanup: a raider with the Heroic version and a base score of 9.0 would have beaten one with no version at 7.5.

**Nothing else moves.** The Heroic list's Champion step (0.90), the equipped-slot steps (0.92 / 0.96) and the wishlist steps were already at or below 1. The "No Version" label still shows. Saved priority lists keep their old scores until an officer runs Suggest order again.

[Full discussion -> #1200](https://github.com/katogaming88/WGA-Raid-Hub/issues/1200).

## #1201 -- 4 and 5 tier pieces tie on a tier token list

Shipped: `20261128162416_generate_priority_order_tier_four_five_tie.sql`.

**The tier step now orders raiders 1, 0, 3, 2, then 4 or 5 pieces tied**, where 5 used to come after 4. Both already have the 2-piece and 4-piece bonuses, and most raiders stop at 4 and wear something else in the fifth slot, so a 5-piece raider is no more done than a 4-piece one. When they tie, the next checks decide (loot already lined up, then the score): a 5-piece raider at 9.0 now goes before a 4-piece raider at 8.0, where before the 4-piece raider went first whatever the score.

**Only the tier step moves.** It is still the third sort key on a tier token list, after roster status (full, trial, bench) and whether the raider marked the token BiS (fresh-agent review on PR #1960). Saved priority lists keep their old order until an officer runs Suggest order again.

[Full discussion -> #1201](https://github.com/katogaming88/WGA-Raid-Hub/issues/1201).

## #1607 -- a Remove made while signups are closing waits for the close

Shipped: `20261129084012_promote_season_signups_holds_characters.sql`.

**Closing signups now holds every active character on the team `FOR NO KEY UPDATE`**, lowest id first, right after the memberships and before the plan is read, in both `promote_season_signups()` and `close_started_season_signups()`. Before, both held the memberships `FOR SHARE`, the same hold a Remove (`archive_player()`) takes, so a Remove could land mid-close: on a character the plan keeps, the stays add (`add_signup_to_roster()`) brought it straight back, with the removal reason still on record and no error.

**A Remove now waits.** A character ticked to archive is then already archived, so the Remove stops on "already archived"; a character that stays is then removed, as the officer meant. A Remove that got there first changes the plan, so a hand close refuses with "Read it again".

**`NO KEY UPDATE`, not `UPDATE`** (fresh-agent review on PR #1961). It blocks a Remove's update of the character, which is all the fix needs, but not the key-share check every insert into a table pointing at `players` makes (attendance, loot, RSVPs, wishlists, lineups and the rest). With `FOR UPDATE` those writes waited on the close for the whole team, and a lineup save holding the `boss_lineup` advisory lock could deadlock against the close's alt clearing.

**Order kept:** signups, memberships, characters, the plan, the adds and archives, `team_seasons` last. The membership is still held before its character, the order every archive path takes (#1432), and the characters sit before `team_seasons` in both functions, so a hand close and the automatic close still wait for each other instead of deadlocking.

[Full discussion -> #1607](https://github.com/katogaming88/WGA-Raid-Hub/issues/1607).

## #1933 -- every raid night shows the Boss Groups, however far out

Shipped: `20261129153642_raid_night_from_groups.sql`.

**A night nobody has filled shows the groups as they are now, and writes nothing.** A night gets its own lineup rows only when the hourly fill reaches it (a week ahead) or an officer edits it. The new app showed every other night as "not planned yet", so an officer who saved Boss Groups and opened a night two weeks out saw an empty lineup (an officer on Sandbox, 2026-11-26). `raid_night_from_groups()` returns what `fill_raid_night()` would write for one half of the night, and the app shows that when the night has no rows. Saving the groups changes those nights at once, since they are read from the groups each time; nights already filled follow as before (`confirmed_at` null).

**The first edit fills the night first.** Every write to a night from the lineup page (a save for that night, a save for every night after, the pull order, a skip) calls `plan_raid_night()` before it, so what the officer saw is what gets saved and the stale checks compare against it. On a night already filled that call does nothing. The "This night isn't planned yet" page and its Fill from the groups button are gone.

**A read function, not filling every night ahead.** Filling nights further out would still leave some night empty (an undated season has no end), and would write rows nobody asked for. Reading in the app alone was not possible: the team's pull order (`team_boss_order`) is not readable by the site. The function's selects mirror `fill_raid_night()`'s, so a change to how a night fills changes both; on Sandbox's prod-backup data, two weeks out, the two gave the same 10 bosses and 33 places. That includes the fill's re-rank when one half of the night is already filled: a boss on that half keeps its place and a new boss goes after (fresh-agent review). Who may read it is who reads the night's own rows: the team's Edit schedule and Attendance holders, guild See every team holders, site admins, and the team's raiders.

**Not closed:** the fill skips a night for an hour when an alt in the groups is being removed at that instant (`for key share nowait`). A save landing in that instant finds the night still empty, so its stale check refuses it ("Reload to see their change"); a retry a moment later fills the night and saves. Rare, as it was for the old Fill button.

[Full discussion -> #1933](https://github.com/katogaming88/WGA-Raid-Hub/issues/1933).

## #1932 -- a team picks which RSVP answers its raiders can use

Shipped: `20261130163153_rsvp_answers_per_team.sql`.

**A list of what is turned off, in `team_settings.config`.** `rsvpOff` holds the answers a team has turned off (Late, Leaving Early, Tentative). A team that never saved one has none off, so no team changes until an officer unticks an answer. It sits beside `attendanceTentative` and is saved the same way (`set_team_rsvp_off()`, `promote_assistants` or a site admin), not in a new table: it is one short list per team, read with the rest of the team's settings, which anyone can read, so the Calendar can hide the answer without a new read path.

**Present and Absent cannot be turned off.** `set_team_rsvp_off()` refuses anything but Late, Leaving Early and Tentative, so a raider can always say whether they are coming (Kat, 2026-11-30, from the issue).

**The database refuses, not only the page.** `set_own_rsvp()`, `discord_set_rsvp()` and `officer_set_rsvp()` each refuse a turned-off answer through `rsvp_answer_off()`, so an old Discord sheet or an open Calendar tab cannot save one. An officer is refused too: a team that turned Tentative off should not get one back from an officer's change. Clearing an answer is always allowed.

**Saved RSVPs are left alone.** Nothing rewrites `raid_rsvps`. A raider whose saved answer was turned off still has it, the Calendar shows it, and asks them to answer again; the Discord sheet keeps listing it under its name until it changes. Saving the setting also asks the bot to refresh the team's posted sheets (`signupSheetsRefresh`, the same team-members-only door as the per-night refresh), so the dropdown loses the answer at once; a failed call is ignored and the 15-minute run catches up.

**Tentative's no-show setting (#1846) is hidden, not cleared.** With Tentative off, the setting page stops showing "Said Tentative, then wasn't in the log". Its saved value stays, so turning Tentative back on restores it.

[Full discussion -> #1932](https://github.com/katogaming88/WGA-Raid-Hub/issues/1932).

## #1529 -- M+ Groups

Shipped: `20261130181613_mplus_groups.sql`.

**A group and who is in it are two tables.** `mplus_groups` is one row per group (team, leader, start, dungeon, key range, places wanted, armor type, note). `mplus_group_members` is one row per group and character. The leader's own character is a member row, so "who is in it" is one list. A request is a member row too, with status `requested`; the leader's answer makes it `member` or `declined`. Keeping the declined row, not deleting it, is what lets the raider see the answer, and a declined raider may ask again.

**The places wanted are stored; the places taken are counted.** `need_tank`, `need_healer` and `need_dps` hold what the leader still wanted beside themselves, at most 4 in all (five in a group). The page counts off the members who have taken each, so a member who leaves opens their place again and nothing has to be put back. A group is full at five members, checked under a row lock (`for update` on the group) so two accepts at once cannot make a sixth.

**Six functions are the only writes.** Start, ask, answer, add, remove and delete, all SECURITY DEFINER and all taking who is acting from `auth.uid()` through `is_own_player()`. The tables grant `select` and nothing else. Anyone on the team can start a group or ask, bench and trial characters included; the leader (the owner of the leader's character) answers, adds and removes.

**Who may delete.** The leader, an officer with `edit_schedule` on the team (the Calendar's own permission, so a team's grid decides it), or a site admin. The issue says "that team's officers"; tying it to the permission, not the rank, follows how the rest of the Calendar is governed (#1646). An officer may delete the team leader's group too: officers may change anyone's status, the limits being team settings and removing the leader from the team (Kat, 2026-11-30), and a group is neither. A delete by anyone but the leader is written to the audit log, so who cleared it is on record.

**A season's dungeon list is a table** (Kat, 2026-11-30): `season_mplus_dungeons`, one row per season and dungeon, filled by the migration that adds a season (Midnight Season 2's eight here). `mplus_dungeons` holds all 87 dungeons ever, which cannot say which are in this season. The form offers the current season's, plus Any.

**Past groups are kept.** Nothing deletes a group at its start; the page lists only those that have not started. A group is a few small rows, and keeping them leaves room for a history later.

**Not here:** the Discord reminders, the new-group post and `/mplus start` and `/mplus find` are #1889.

[Full discussion -> #1529](https://github.com/katogaming88/WGA-Raid-Hub/issues/1529).

## #1935 -- a Recommended setup from Warcraft Logs, and the team plan

Shipped: `20261130235020_team_plan_boss_setups.sql`.

**The counts are world data, stored once.** `boss_setups` holds, for each Mythic boss, how many of the 1,000 fastest public kills on Warcraft Logs brought each number of tanks, healers, melee and ranged: one row per boss, role and count. Every team sees the same numbers, so there is no `team_id`. `wcl-sync` refreshes it once a day on the service role (about 260 points: 10 bosses, 20 pages of 50). A boss's rows are replaced only when Warcraft Logs returned kills for it, so a refused day keeps yesterday's.

**Why the fastest 1,000, and Mythic only.** Checked against the live API (2026-11-30): `fightRankings` carries each kill's role counts, so no query per kill is needed, but it lists at most 20 pages and only by speed, execution or progress, never by date. "The latest 100 kills" was not available, and Kat picked the fastest 1,000. Flex raids cannot be filtered by size ("You cannot specify a size for a flexibly-sized raid zone"), so Heroic and Normal would mix 10- and 30-person kills; Kat chose Mythic only.

**The team plan is a column a site admin sets.** `teams.team_plan` says whether a team is on the monthly team plan (#1259). Billing does not exist yet, so only `admin_set_team_plan()` writes it, for site admins, with an audit entry. Billing can set the same column later. `teams` has no client write rule, so a team cannot turn it on itself.

**The plan is checked in the database, not the page.** No client role reads `boss_setups`. `team_boss_setups(team)` is the read: it refuses anyone who is not one of the team's raiders or officers or a site admin, and returns the counts only when the team is on the plan. Otherwise it returns `team_plan: false` and nothing else, which the tip shows as a greyed "Team plan" line.

**A boss's rows are replaced in one call.** The daily job calls `replace_boss_setups(boss, rows)`, which deletes and inserts in one transaction (CodeRabbit, PR #1982). Two separate calls would leave a boss with no chart until the next day if the insert failed.

[Full discussion -> #1935](https://github.com/katogaming88/WGA-Raid-Hub/issues/1935).

## #1860 -- leave a raider sets, and attendance that fills it in

Shipped: `20261201122119_team_leave.sql`.

**No approval** (Kat, 2026-12-01). Leave tells the officers someone will be away; it is not a request. `set_team_leave()` saves it at once, for the raider themselves or, for anyone, someone with the team's `attendance` permission. The officer channel gets a post every time leave is set, changed or ended, whoever did it.

**Extended Leave only.** Medical Leave and Extended Leave counted the same, and the reason says why, so the new app offers only Extended Leave. The database still accepts Medical Leave until the switch, because the old site still offers it; #1986 converts the old nights and removes it then.

**A reason is required**, up to 500 characters. It can be private (surgery), so `team_leave` is read only by the raider and the people who may change it: the team's `attendance` permission and site admins (fresh review, PR #1987: reading by officers while Assistants could write let an Assistant overwrite leave they could not see). The audit log keeps the dates, not the reason, since more people read it.

**A raider's own leave starts at most 7 days back** (Kat, 2026-12-01), so one save cannot turn a season of unreviewed Absent? nights into leave. Keeping the start of leave already running is allowed. An officer has no limit.

**One row per membership.** Leave is per raider, not per character: it covers every character the membership has on the team. Setting leave again replaces the row; the audit log keeps what came before.

**What fills in.** A night the log left as `WCL (Absent?)` with no status, or one a Calendar RSVP filled from it (anything but Late (with notice), which means they were in the log), becomes Extended Leave, with its own source, `Leave`. A raider in the log stays Present, a benched raider stays Bench, and an officer-set night is never touched. The hourly refresh does it for new nights; saving leave does it for nights already read, so leave that started last week fixes last week's flags. Changing the dates or ending leave puts back only the nights leave filled. New leave after one that already ended is a new period: the old one's nights stay Extended Leave (CodeRabbit, PR #1987).

**Officers may act on the team leader's leave**, as on any other status of theirs (Kat's standing rule: only team settings and removing the leader are off-limits to officers).

**Ending it** sets the end to yesterday, so tonight counts as normal, or drops leave that has not started.

**Audit rows go straight into `audit_log`.** `write_audit_log()` refuses anyone without an officer permission, and a raider sets their own leave.

[Full discussion -> #1860](https://github.com/katogaming88/WGA-Raid-Hub/issues/1860).

## #1985 -- /raider leave in Discord

Shipped: `20261201134210_discord_leave.sql`.

**A pop-up and buttons** (Kat, 2026-12-01). `/raider leave` shows the raider their leave with Set leave, or Change dates and End leave now; Set leave and Change dates open a pop-up with From, Until and Why. The same rules as the site (#1860): no approval, the reason required, a raider's own start at most 7 days back, and the officer channel told each time.

**The rules live in one place.** The bot runs on the service role with no signed-in user, so it can't call `set_team_leave()`, which takes the caller from `auth.uid()`. Rather than copy the rules, they moved into `save_team_leave()` and `stop_team_leave()`, which take an actor the caller has already checked. The site's functions check the signed-in caller and call them; the new `discord_set_leave()` and `discord_end_leave()` find the raider by Discord account, as `discord_set_rsvp()` does, and call them as that raider, never as a manager. The inner functions are callable by no client role.

**The audit row names the raider's account** (`people.auth_user_id`), so a change from Discord reads the same as one from the site. Someone with a Discord account on their profile but no sign-in yet gets an audit row with no actor (one person on production, 2026-12-01); `team_leave.set_by` still names them.

[Full discussion -> #1985](https://github.com/katogaming88/WGA-Raid-Hub/issues/1985).

## #1441 -- Both priority tracks in one call for the Sync app

Shipped: `20261201152634_rclc_sync_export.sql`.

**A wrapper, not a new export.** `build_rclc_sync_export()` calls `build_rclc_export()` once per track and puts both under `tracks`, so the pasted `/rcpl import` string and the Sync app read the same rules and cannot drift, and the addon decodes each track the way it decodes a paste. The paste stays per track (#859); a file the Sync app writes has no paste limit.

**`formatVersion` and `writtenAt`.** The version (1) lets the addon refuse a shape it does not know; the time lets it skip data it already has (addon #61). `writtenAt` is the transaction time.

**Sims are a follow-up, #1991** (Kat, 2026-12-01). The Priority page works out a sim gain in the new app (setups weighted by the team's settings, out-of-date rules, upgrade level), so carrying it in this export is its own issue.

[Full discussion -> #1441](https://github.com/katogaming88/WGA-Raid-Hub/issues/1441).

## #1440 -- What only the game knows, on the weekly row

Shipped: `20261201190602_game_data_upload.sql`.

**One officer's Sync uploads the team's data** (#1439, Kat, 2026-10-04, amended the same day). Raiders install only the addon, which shares each character's weekly data with guildmates (addon #60). Any officer on the team may run the Sync app, and at least one per team should. When two uploads overlap, the newer data wins.

**Who may upload: `manage_loot`** (Kat, 2026-12-01). It is the loot council, the same people who upload loot (#1442), so one Sync link covers both. A person's own characters always count. Roles are read on every call, so losing `manage_loot` stops the upload at once.

**Five columns on `character_weeks`, not a new table.** `game_vault`, `game_crests`, `game_upgrade_caps`, `game_sparks` and `game_bonus_rolls`, each `{seen_at, relayed, uploaded_by, data}`, with `data` as the addon saved it. One store for the audit, as #1440 asked. Each part lands on the week the game saw it, and parts are merged one by one, the later `seen_at` winning (`game_part_newer()`), so an older copy arriving late never replaces a newer one.

**Each part is filed under the week the game last read it** (Kat, 2026-12-01, from the fresh review on #1993). The addon moved its saved time only when a value changed, so 7 Myth crests on Tuesday and still 7 on Friday said "Tuesday", and this week's row got nothing. Addon 1.0.0-beta.8 (addon PR #94) also saves `checkedAt` on every scan; the upload reads it for crests, upgrade caps and sparks, and falls back to `seenAt` from an older addon. The vault's `seenAt` already moved on every scan. Bonus rolls are a season list, filed under the newest roll. The vault offer seen after a reset was earned the week before, which #1444 reads when it sets the game's vault over the worked-out one.

**`relayed` marks data the uploader does not own.** It reached their game over guild sync, so it is only as trustworthy as that guildmate's addon (#1439). Vault and crests are low stakes; loot uploads stay officer-only. `uploaded_by` names whose Sync sent each part, in place of an audit row: uploads come on every logout, so an audit row each time would bury the officer actions the log is for (CodeRabbit on #1993).

**Service role, person named by the caller.** The Sync app has a device key, not a session (#1452), so `upload_game_data()` takes the person the way `discord_set_leave()` takes a Discord account. It is not callable by any client role.

**Bounds.** A part seen more than 60 days back or a day ahead is skipped (the addon drops guildmates' copies after 14 days), and an upload over 2 MB is refused.

[Full discussion -> #1440](https://github.com/katogaming88/WGA-Raid-Hub/issues/1440), [#1439](https://github.com/katogaming88/WGA-Raid-Hub/issues/1439).

## #1452 -- Linking the Sync app

Shipped: `20261201195748_sync_link.sql`.

**Approve in the browser, the way Viserio does it** (Kat, 2026-10-04). The Sync app opens `/sync/link` (renamed from `/bridge/link`, the app's old name; Kat, 2026-12-01) with the computer's name, a challenge and the local port it listens on. The officer approves there, and the page hands a one-time code back to the Sync app on `127.0.0.1` only. No password or copied key goes into the app.

**PKCE-style challenge.** The challenge is the base64url SHA-256 of a secret the Sync app keeps. Trading the code for a device key takes the secret, so a code seen by anything else on the computer, or in the browser history, is useless alone.

**A code works once, even with the wrong secret.** `redeem_sync_link_code()` marks the code used before it checks the secret, and returns the refusal rather than raising, since a raise would undo the mark. So a code cannot be guessed at. Codes last 5 minutes.

**Only hashes are stored**, of codes and of device keys (`sha256()`, built into Postgres; no extension). A copy of the database does not give anyone a working key.

**Teams come from current ranks on every call** (`sync_device_access()`): Manage loot or Team Owner, the rule #1440 set for uploads. An officer who is demoted or leaves loses access on their next call with nothing to revoke. A raider may link too; their key has no teams until uploads for one's own characters are wanted (#1439's Option 1).

**Unlink** sets `unlinked_at` rather than deleting, so the key is refused and the row says when.

**The `sync` Edge Function is the only door.** `verify_jwt` is off for it because the Sync app has no session; every action but `link` needs a key that `sync_device_access()` accepts. Uploads and the priority export become its actions in #1440's and #1441's follow-ups (Sync #2, #3, #4).

[Full discussion -> #1452](https://github.com/katogaming88/WGA-Raid-Hub/issues/1452).

## #1996 -- The Sync app asks for a team's priority data

Shipped: `20261202103510_sync_export.sql`.

**The service role runs the existing export as the officer** (Kat, 2026-12-02). `build_rclc_export()` checks the caller's `view_loot` by `auth.uid()`, and the Sync app has a device key, not a session (#1452). `sync_export(person, team)` checks the person has Manage loot or Team Owner on a live team, sets `auth.uid()` to that person's account for the one call, runs `build_rclc_sync_export()` for the current season, and puts the identity back. The other way, splitting the 250-line `build_rclc_export()` into a checked wrapper and an unchecked core, was turned down: it would have re-created a working function the Priority tab's Export button uses, with a much longer migration and review, to avoid setting an identity for one call.

**SECURITY DEFINER, service role only.** The two export functions are executable by signed-in users only, and the service role is not one, so the call as the service role failed with permission denied (the first test run). Running as the function's owner fixes that without widening either export function's grants. It is safe because only the service role may execute `sync_export()` and it authorises the named person itself before doing anything.

**One identity setting, the first in a production function.** `tests/rls/helpers.js` sets `request.jwt.claims` the same way. It is local to the transaction, restored before the function returns, and rolled back with the transaction if the call fails. The fresh-agent review looked hardest here (approve with notes, 2026-12-02) and found no leak. Two things it asked to be written down, now done: `auth.uid()` reads `request.jwt.claim.sub` before `request.jwt.claims`, so the function sets and restores both, and "runs as that person" means only `auth.uid()` changes. The export still runs as the function's owner, so row-level security does not apply inside it and `view_loot` is the gate.

**Refusals look the same.** A raider, a team the person is not on, a team that does not exist, an archived team, an unknown person and missing arguments all raise "Not authorized". The Edge Function answers 403 first for a team the key does not list, and a database refusal after that (a rank that changed in between) answers 403 too; any other database failure is a 500. A rank with Manage loot but not View loot is still listed by `teams` but refused by `export` (403), because the export keeps `view_loot` as its one rule. The default grid gives officers both; if an owner splits them the Sync app shows the team and the refusal.

**One team at a time** (Kat, 2026-12-02, [sync #3](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/3)). The main addon keeps one dataset and replaces it on each import, so the Sync app writes one team's data into the game, picked by the officer. This function serves any team the key may act for; which one goes into the game is the Sync app's choice.

[Full discussion -> #1996](https://github.com/katogaming88/WGA-Raid-Hub/issues/1996).

## #2006 -- The Sync app sends RCLootCouncil's loot history

Shipped: `20261203171351_sync_upload_loot.sql`.

**The same shape as `sync_export()`** (#1996). `upload_rclc_loot()` (#1442) checks the caller by `auth.uid()`, and the Sync app has a device key, not a session. `sync_upload_loot(person, team, rows)` checks the person has Manage loot or Team Owner on a live team, sets `auth.uid()` to that person's account for the one call, runs `upload_rclc_loot()`, and puts the identity back. SECURITY DEFINER and service role only for the same reason as there: `upload_rclc_loot()` is executable by signed-in users only.

**No new import rules.** The Loot Import access setting, the roster filter and the duplicate checks are all `upload_rclc_loot()`'s and `import_rclc_loot()`'s, so the Loot Import tab and the Sync app cannot drift. The Edge Function answers 403 for a team the key does not list, and for a database refusal after that, which now also covers a team whose Loot Import is set to the leader only.

**Today's season** goes in as the fallback. `import_rclc_loot()` files each entry by its own date (#1579), and the season passed is used only for an entry with no date.

[Full discussion -> #2006](https://github.com/katogaming88/WGA-Raid-Hub/issues/2006).

## #2000 -- WoW: Forever characters on `characters`

Shipped: `20261203174909_forever_characters.sql`.

**One table, a `game` column.** Battle.net lists a person's WoW: Forever characters from the same sign-in (the profile-forever namespace), and every place that reads a person's characters (the profile, signups, lineups, the join page) will want both games, so they share `characters` rather than a second table. `game` is `retail` or `forever` and defaults to `retail`, so the rows on file and every call that names no game stay as they were.

**Forever has a surname where retail has a realm.** `surname` and `ruleset` are Forever only, `realm` and `realm_slug` retail only (now nullable), and a check holds each game to its own fields. The ruleset is kept as Battle.net names it (Normal, PvP, Roleplay, Roleplay PvP); it may be missing, since Blizzard has not documented the Forever API yet.

**`blizzard_id` is unique per game.** The two games number characters separately, so a retail and a Forever character can share an id; uniqueness moved to `(game, blizzard_id)`, and `save_battlenet_characters()` keys its delete and upsert on the pair.

**`name_realm` is "Name Surname" for Forever** (the issue left this to the PR). It is how the game and Viserio show a Forever character, and `name_realm_key` keeps its rule (spaces stripped, lowercased), which is how every roster read normalises `players.name_realm`, so a Forever roster row (#2001) will key the same way with nothing new. The other choice, keeping the two columns retail-only, would have left #2001 to invent a second key for Forever rosters. A retail key always holds a '-' and a Forever key never does, so keys from the two games cannot collide. Two Forever characters can share a first name (Kat has two); their surnames keep their names apart. Stripping the space does lose where the name ends, so "Katorri Lothian" and "Katorril Othian" share a key (the fresh-agent review reproduced it). That needs two such characters on one team; #2001, which brings Forever characters onto rosters, decides whether to guard it.

**Lookups by Battle.net id name the game.** `team_invite_link_join()` reads the caller's character by id: it now asks for a retail one, since the join page offers only those until #2001 gives Forever teams their own way in. The app's and the Edge Functions' reads of `characters` ask for retail too until the app shows Forever characters (#2000's second pull request).

[Full discussion -> #2000](https://github.com/katogaming88/WGA-Raid-Hub/issues/2000).

## #2000 -- Functions that take a character id refuse a Forever one

Shipped: `20261203204940_forever_characters_refused.sql`.

The import now lists and saves WoW: Forever characters, so a person's saved characters can include one. Four functions take a saved character by id and put it somewhere retail: `add_own_character()` (a roster), `declare_season_signup()` (a season signup), `request_main_swap()` (a main swap) and `send_application()` (a recruit application, whose Discord ticket reads the character's realm). Each now reads the character as retail only, so a Forever id answers as "not on your account", the same as any id that is not the caller's. The app never offers a Forever character on those screens; the check is the database's own, as with `team_invite_link_join()` in the first pull request. #2001 gives Forever teams their own way in.

`guild_members()` lists a Forever character as "Katorri Lothian (WoW: Forever)", after the retail ones, so a guild Admin never takes it for a retail character.

**A save that did not read the Forever list keeps the saved Forever characters.** `save_battlenet_characters()` still replaces a person's characters in both games. The signup, application and join pages save without asking for Forever characters, and Blizzard's Forever list can fail (forum posts report 404s that come and go), so the `battlenet-characters` Edge Function sends the saved Forever characters back unchanged whenever it has no Forever list in hand. The cost: someone who deletes every Forever character in the game and whose Forever list then answers 404 keeps the old ones until a later read succeeds. A wrongly kept character is visible and harmless; a wrongly wiped one is lost. The app sends Forever picks only when it showed a Forever list, so a list that failed to load never reads as "keep none"; and picks sent when the list cannot be read on the save are refused, so a change is never dropped quietly (fresh-agent review of #2010).

[Full discussion -> #2000](https://github.com/katogaming88/WGA-Raid-Hub/issues/2000).

## #2001 -- We Go Forever: a Forever team with an open roster

Shipped: `20261205112655_we_go_forever_team.sql`.

**A team knows its game.** `teams` gets `game` (`retail` or `forever`, default `retail`), `ruleset` (Forever only; players group only within a ruleset, so only characters on it join; null means any) and `ingame_guild_name` (We Go Forever is a separate in-game guild from WGA's). No team region and no team clock: the guild already holds the region and both games' teams are US, and raid nights already carry their own time zone, Eastern by default, which is what Forever US runs on.

**Open roster.** `open_roster` lets anyone with a current membership in the team's guild, or a guild rank above Member in it, add themselves (a Member rank alone can be left over from a past team, so it does not count; CodeRabbit on #2019) through `team_open_roster_join(team, blizzard_id)`: the invite link's join with the guild in place of a code. The character is read by Battle.net id from the caller's own saved characters, of the team's game and ruleset. They join as a raider, never on trial, since an open roster has no trial to pass, and an unclaimed trial row of the same name is taken off trial as it is claimed; officers remove a mistake with the roster's tools. The two-name key clash #2000 noted ("Katorri Lothian" and "Katorril Othian") is guarded as any taken name is: a second person gets "already claimed", and the same person's second such character lands on their first row. Rare enough to leave there. An invite link to an open-roster or Forever team is refused (`team_invite_link_join()` reads retail characters only and would skip the game and ruleset checks), so the team's own page is the one way in.

**Run by the guild's Admins.** On an open-roster team, `my_permission_team_ids()` counts anyone holding the guild permission "Rename, archive and unlist teams" (Admins by default, and the Owner) at the team's Officer rank, asked live as "See every team, read-only" is, so a new Admin needs nothing done. In-game guild rank decides nothing (Kat, 2026-12-05). No team leader is made: a migration cannot sign in as anyone, and an Admin can name an owner later with Change team owner.

**Attendance and loot off.** `attendance_and_loot` false keeps the team out of attendance: a trigger on `attendance` drops any new row for it, and any change to an older one, whichever path writes it (the RSVP and leave fills, Warcraft Logs, an officer). One guard in place of a check in each writer. It also drops the attendance moves in `review_main_swap_request()` and `add_signup_to_roster()`, so a team that already has attendance and is then switched off would leave an approved swap's old nights on the old character. We Go Forever never has attendance, so this waits for the day teams get the switch in their settings (fresh-agent review of #2019). Loot pages are hidden for the team in the app (#2001's second pull request); nothing writes loot for a team without Warcraft Logs or an upload.

**Lineup picks keep to the team's game.** `check_lineup_picks()` takes a character of the team's own game only (the open note from #2010's fresh-agent review).

**The team.** Made in WGA as `create_team()` makes one, listed at `/t/forever` (Kat), Normal ruleset (Kat), and off the recruiting page, since people join it directly. Its id comes from the sequence. Signups on its nights work as on retail; the raid on a night is picked in #2002 (Kat, 2026-12-05).

[Full discussion -> #2001](https://github.com/katogaming88/WGA-Raid-Hub/issues/2001).


## #2002 -- A WoW: Forever night names its raid, and its size follows

Shipped: `20261205160029_forever_raids.sql`.

**The raid list comes from the game's own files, read daily** (Kat, 2026-12-05). Blizzard's API has no Forever raid data: the Forever journal lists (`static-forever-us`) come back empty. wago.tools carries each WoW: Forever build's Map table (product `wowf`), whose raid rows (InstanceType 2) hold the name and MaxPlayers. The `forever-raids-sync` Edge Function reads the newest build once a day and upserts by map id into `forever_raids`, so a new raid shows up without a migration. The other choices were a list kept by migration, and the officer typing the raid. The migration carries the ten raids build 1.60.1.71309 lists, so nights can name one before the first sync. A raid with MaxPlayers 0 has no size in the files yet and is left out until it has one. The two raids Kat named as examples, Hyjal Summit and Barrow Deeps, are not in the files yet. Rows are never deleted, since nights point at them. A file that reads no raids saves nothing, so a change in the file's shape can't empty the list.

**On the night, beside the difficulty.** `forever_raid_id` and `raid_size` go on `raid_schedule` and `raid_schedule_exceptions`, where a retail night keeps its difficulty. A night is picked when it is made, as its difficulty is. `raid_size` is null for the raid's own size, or lower when an officer brings fewer. `forever_raid_night_check` runs on every insert and update of both, so a night moved to another team is held to it too. It allows a raid only on a Forever team's night, a size only with a raid, and never a size above the raid's. A raid id not on the list gets a plain message, not a foreign key error. If the sync lowers a raid's size below a saved night's, that night keeps its size and can still be edited (its time, say); only a change to its raid or size is held to the new limit. Changing saved nights from the sync was the other choice, and would quietly drop players an officer had planned for (CodeRabbit on #2023).

**Signups are not capped by the database.** A 41st Present on a 40-player night is allowed, and the app shows "41 of 40" for the officers to choose (Kat, 2026-12-05). The other choices were a waitlist, or refusing Present once the night is full.

**No lineup yet** (Kat, 2026-12-05). The retail lineup is per boss, from Warcraft Logs' boss lists, which Forever doesn't have. A Forever night has a size and a Present count only for now.

[Full discussion -> #2002](https://github.com/katogaming88/WGA-Raid-Hub/issues/2002).

## #2022 -- A guild Admin running an open-roster team saves its officer bios and reads its boss setups

Shipped: `20261205180017_admin_runs_open_roster_team.sql`.

**Both gates ask the team's permissions** (Kat, 2026-12-05: guild Admins running the team should be able to do both). #2001 lets a guild Admin run We Go Forever at the Officer rank without being on it, but `set_team_officer_bios()` still asked `my_team_role()` for an officer spot and `team_boss_setups()` asked `my_officer_team_ids()`, so the Admin saw the Edit button and got "Not authorized", and the calendar tip hid its boss-setup bars. They now ask `has_team_permission()`, as everything has since #1647.

**Which permission.** The bios take `promote_assistants`, the one behind the app's Edit button (`manageTeam`), so the app and the database name the same people. The setups take `edit_schedule`, beside the team's active players and site admins: the tip sits on the calendar, which `edit_schedule` runs. A team that takes either permission off its officers takes this with it, which is what the grid is for. Assistants hold `edit_schedule` by default too, so an Assistant who isn't an active player can now read the setups, which the old gate didn't allow; it is a read-only tip every active raider already sees, and production has no Assistants yet.

**`my_team_role()` is now called by no function**, only the `incoming_roster` view. The T6 invariant (no bare comparison of it) stays as a guard for the next one; its "at least one coalesced call" check became a check on a sample string, so the pattern still can't pass by matching nothing.

[Full discussion -> #2022](https://github.com/katogaming88/WGA-Raid-Hub/issues/2022).

## #2008 -- One unreadable RCLootCouncil entry no longer blocks the rest of an upload

Shipped: `20261205203254_skip_unreadable_rclc_entry.sql`.

**Left out on its own, reason `unreadable`.** `import_rclc_loot()` cast parts of an entry to integer, so one bad value failed the whole call: nothing from the night went in, nothing said which entry it was, and the Sync app would resend the same file every 15 minutes and fail every time. Now an itemID too big for an integer, or an itemString whose bonus count isn't a whole number that fits one, is left out with the other skipped entries and counted in a new `skipped_unreadable`. The Loot Import paste, `upload_rclc_loot()` and `sync_upload_loot()` all get it, since they run this function.

**Two more casts made safe rather than refused.** A bonus id too big for an integer can't be a track id, so it is ignored, as a non-number one already was. A bonus count larger than the parts after it was compared as `14 + count`, which overflowed for a huge count; it is now compared as the parts left over.

**Checked before any cast, by `case`.** SQL doesn't promise to read the two sides of an `and` in order, so each check is a `case` that only casts after the text has passed.

**Digits are `[0-9]`, and a number is length-capped before its cast** (fresh-agent review). Under an ICU locale `\d` also matches other scripts' digits, such as a full-width `１`, which then fail the cast; and `numeric` refuses a string past 131072 digits. A full-width item id is now no id at all, so the item is found by its name, as any non-number id already was.

**A bonus count of `-1`, or with a space in it, is now `unreadable` too.** Before, it went in with its track taken from the instance. A real link's count is a plain number, so this only catches damaged links.

Found by the fresh-agent review of #2007. Real game links don't produce these; a hand-edited or damaged saved file can.

[Full discussion -> #2008](https://github.com/katogaming88/WGA-Raid-Hub/issues/2008).

## #2029 -- The Sandbox team gets 20 fake raiders

Shipped: `20261205213859_sandbox_fake_raiders.sql`.

**By migration, the one exception to #1347** (Kat, 2026-12-05). #1347 decided the Sandbox is made and filled through the site. A Member added by hand there is a name with no character, so loot priority, the lineup grid and wishlists would stay empty; the guild test and the video tour (#1697) need those pages full.

**Unclaimed characters on a made-up realm.** Each of the 20 is a `players` row with a spec and no `team_member_id`, as Immolation's unclaimed characters are: 2 tanks, 4 healers, 7 melee, 7 ranged. The realm `Sandbox` does not exist, so no name can match a real character. The morning gear read leaves the realm out altogether (`realCharacters()` in `blizzard-gear-sync`, Kat): the read's record is one for the whole site, so 20 Blizzard 404s would have made every team's Priority page say about "21 raiders could not be read". Warcraft Logs is kept out only because the Sandbox has no Warcraft Logs guild linked: `wcl-sync` matches report names to the roster by first name, so linking one would let a real Starfall match the fake one. They joined on Season MID2's first day (2026-08-11), so the Roster's joined-recently checks don't list all 20. **Wishlists too** (Kat, 2026-12-05). Loot priority lists only raiders with wishlist rows, so each gets five BiS picks from the current season's raid in five different slots: armor of their own type, or a neck, ring, cloak or trinket, chosen by a hash of name and item so every run picks the same. A raider who already has a wishlist row this season is left alone.

**Safe anywhere.** It adds nothing where there is no team with slug `sandbox` (the local seed, CI), and `on conflict do nothing` (no target, so both unique keys, `name_realm` and `name_realm_key`, are covered) makes a second run add nothing. Taking them off later is another migration (or archiving them on the Roster).

[Full discussion -> #2029](https://github.com/katogaming88/WGA-Raid-Hub/issues/2029).

## #2031 -- The Sandbox's fake raiders wear gear, some with missing or low enchants and gems

Shipped: `20261205223645_sandbox_fake_gear.sql`.

**Copied from real raiders, then set on purpose** (Kat, 2026-12-05: examples of missing enchants and low enchants and gems). Each fake raider #2029 added takes the equipped gear of real raiders of the same class on other teams, the same spec first and then the one with the most enchanted pieces, so items, item levels, tracks, bonus ids and crafted pieces are real ones. Three specs have no real match (Brewmaster, Fury, Affliction) and take another spec of the class. Every enchant and gem is then brought up to the season's best: one that already is stays (a death knight runeforge counts, as the audit counts it), any other becomes the top-rank enchant real raiders of the class wear most on that slot (so a mage doesn't wear the strength weapon enchant), a gem below the top rank becomes the most worn top-rank one, and a raider with no epic gem gets one. Then a fixed list puts the problems on named raiders: missing enchants (one slot, two, or all of Brightoath's), enchants below the top rank, an old-expansion enchant (7364 on a chest, 6643 on a weapon, neither a death knight runeforge), plain gems below the top rank (the epic one stays, so only Quietstep has none), an empty socket (the last socket, so the epic gem stays), and no epic gem. A low enchant is the lower rank of the same enchant. Six stay clean.

**Nothing marked received, no slot empty.** A piece on the fake raider's own wishlist, or a tier piece of a wishlisted token, is never copied, since `mark_equipped_bis_received()` would otherwise file it as received from the gear sync. That slot comes from the next raider of the class instead, or, where every one of them wears the wishlisted piece (a tier piece, mostly), from a raider of the same armor type. Slots go in groups (both weapons, both rings, both trinkets) so a pair never comes from two people. The tier piece count is then counted from what they wear, as the priority page counts it, not copied, since a copied count would include pieces left out.

**It stays.** The gear read leaves the realm Sandbox out since #2029, so nothing overwrites or removes it. Only a fake raider with no gear is given any, so a second run changes nothing, and nothing happens without a Sandbox team.

[Full discussion -> #2031](https://github.com/katogaming88/WGA-Raid-Hub/issues/2031).

## #2058 -- A night's save is that night's only; the team's pull order is saved on its own

Shipped: `20261208003227_default_pull_order.sql`.

**One place for the default** (Kat, 2026-12-06). Tonight's lineup lost its "every night after" choice, which was the only thing that wrote `team_boss_order`. `set_team_boss_order()` writes it from the Default lineup tab, and `team_pull_order()` reads it there; the table stays closed to the site. `set_raid_night_boss_order()` dropped `p_every_night`.

**A saved night keeps its order** (Kat, 2026-12-08), reversing #1679's "every night means every one". A new team order moves coming nights already filled unless an officer saved something there. A saved lineup shows as `confirmed_at`; a saved pull order showed nowhere, so `raid_night_bosses.order_saved_at` records it. The migration fills it for coming nights from the audit log's one-night order saves, so a night ordered by hand before it is kept too (fresh review on PR #2085). Skipping and un-skipping a night's only saved boss clears `confirmed_at`, and the night follows the team order again: that lineup was already reset.

[Full discussion -> #2058](https://github.com/katogaming88/WGA-Raid-Hub/issues/2058).

## #2056 -- An officer's RSVP change posts to the RSVP changes channel

Shipped: `20261208132110_officer_rsvp_posts.sql`.

**Officers' changes post too** (Kat, 2026-12-06: any update to why someone is absent should post). `officer_set_rsvp()` now queues an `rsvp` post on `rsvp_changes`, the same post a raider's own change queues, so it follows the team's channel, ping and timing. Its payload adds `setBy`: the officer's name on the guild (`guild_person_public_name()`), else their Discord name, else "An officer" (a site admin with neither). A raider's own payload is unchanged, so their posts look as before.

**A clear posts what it took away.** Clearing someone's answer queues a post with `cleared: true`, the status it removed, `optional` (whether the night is optional) and `bench` (whether the raider is on the bench), so the post says where the Calendar now shows them: "back to Present", "back to no answer" on an optional night (as #1922 words a raider's own clear), or "back to Bench" for a bench raider on a normal night (fresh review on PR #2091). A clear with no answer set posts nothing. A raider clearing their own answer posts too since #1922.

**Calendar RSVPs only.** An attendance mark (Excused, Absent after a raid) does not post; the issue's open question stands as written.

[Full discussion -> #2056](https://github.com/katogaming88/WGA-Raid-Hub/issues/2056).

## #2086 -- On The Coiled Altar and Ula'tek items, only the 9/6 copy takes a raider off the Mythic list

Shipped: `20261208203017_items_drops_myth_top.sql`.

**The rule** (Kat, 2026-12-08). A Mythic kill of The Coiled Altar or Ula'tek drops its items at Myth 9/6 (344); a bonus roll gives a lower, regular Mythic copy. Having the regular copy no longer takes a raider off that item's Mythic priority list, in Suggest order or in the RCLootCouncil export. It counts as Heroic: off the Heroic list, and "Has Heroic" on the Mythic one. Only the 9/6 copy takes them off the Mythic list. Every other item works as before.

**Which items:** `items.drops_myth_top`, set by the migration for the two bosses' Midnight Season 2 items, and by a later season's catalog migration where it applies. A column on the item, not the boss, since `season_vault_rewards` names bosses by Blizzard journal id and `raid_encounters` by Warcraft Logs id, and nothing joins the two.

**How a 9/6 copy is known**, since `rclc_loot` and Mark Received hold only the track:
- A Mythic loot award that is not a bonus roll. A bonus roll (response "Bonus Loot") is the regular copy: on these items it counts as Heroic in both Suggest order and the export, whatever the team's button list says. The importer keeps no copy rank, so the response is the only sign; an off-spec award still counts as it did before. A bonus roll on a Mythic kill can be the 9/6 copy (Kat, 2026-12-08); #2098, below, tells those apart.
- Mark Received gets a "Mythic 9/6" choice on these items (Kat, 2026-12-08, over counting every Mythic Mark Received as the regular copy): `self_received_requests.myth_top`, through a new `p_myth_top` argument on `submit_self_received()`. `direct_mark_received()` is the frozen current site's and is unchanged.
- Gear worn at or above the season's Myth 9 step (`season_track_steps`): Suggest order reads it directly, and the gear sync's trigger files it as a 9/6 receipt, which a regular one no longer blocks.

**Not here:** the officer reports `priority_order_live_first_prios` and `priority_order_stale_after_heroic` still match on the track alone.

[Full discussion -> #2086](https://github.com/katogaming88/WGA-Raid-Hub/issues/2086).

## #2098 -- A bonus roll on a Mythic Coiled Altar or Ula'tek kill is the 9/6 copy

Shipped: `20261209001150_rclc_loot_from_mythic_kill.sql`.

**The rule** (Kat, 2026-12-08: a bonus roll on a Mythic kill can give the 9/6 copy). On an item with `items.drops_myth_top`, a Mythic bonus roll is the 9/6 copy when the team killed that item's boss on Mythic on the award's raid night and not on Heroic; otherwise it stays the regular copy (#2086). The 9/6 one takes the raider off the Mythic list in Suggest order, the RCLootCouncil export and the new app's Loot priority, whatever the team's button list says, as the regular one already counted as Heroic whatever the list.

**How:** `from_mythic_kill(rclc_loot)`, a SQL function on the award row, so PostgREST also serves it as a computed column the app selects. The award keeps only its track and response, so the kill is the only sign. The raid night is the award's Eastern date six hours back, so an award just after midnight belongs to the night before; the boss is the item's own (`item_bosses`), since `rclc_loot.boss` can read "Unknown". Only the team's main reports count, as for every other reader of `team_raid_kills` (#1471): an alt group's kill says nothing about the team's award. It runs as its owner behind a `view_loot` check on the award's team (CodeRabbit on PR #2103): with the caller's rights, a member who sees the loot but not the reports would get a different export from an officer. Anyone without `view_loot` there gets false. It reads the stored award by `id` rather than trusting the row handed in, so a made-up row cannot probe the team's kills. The permission check comes last, after the cheap tests (a Mythic bonus roll on a 9/6 item, then the kill): the app selects the column on every award of the season, and a check per row ran about 7 s for 3000 rows, close to the request timeout (fresh review on PR #2103).

**Not done:** an award imported without a readable date carries the import time, and the rule reads that as the raid night. RCLootCouncil always writes the date, and telling the two apart needs a new column, so it waits for a real case; the gear sync still catches a worn 9/6 copy.

**A night with both kills stays regular.** A team that runs the boss on Heroic and then Mythic the same night has bonus rolls of both kinds, and nothing on the award says which kill it came from. The gear sync still files a worn 9/6 copy.

**Not here:** the importer still keeps no copy rank (`rclc_loot` has no column for it); this reads the kills at the time of each query, so a kill the progression sync brings in later counts at once.

[Full discussion -> #2098](https://github.com/katogaming88/WGA-Raid-Hub/issues/2098).


## #2065 -- The Sandbox gets three test recruits

Shipped: `20261209131902_sandbox_test_recruits.sql`.

**By migration, like the fake raiders (#2029)** (Kat, 2026-12-09). Recruiting on the Sandbox was empty until someone applied on the public page, so testers and the video tours (#1697, #2055) had no Recruits list, recruit page, trial or note to try.

**Three, one at each stage** (Kat): waiting on the officers, on trial, and joined. Each is a `recruit_applications` record with no person, as an officer-added record with no Discord id is, on the made-up realm `Sandbox` (`Testrecruit-Sandbox`, `Trialtest-Sandbox`, `Joinedtest-Sandbox`), with form answers, an `applied` event, a trial or `joined` event where it has one, and a note saying it is a test. The `team_recruiting` row the Sandbox already has is what each record hangs on.

**Safe anywhere.** It adds nothing where there is no team with slug `sandbox` (the local seed, CI), and a second run adds nothing, since a recruit is skipped when a record with its name is already on the team. Taking them off later is another migration.

**The Discord account is not here.** The repo is public, so the spare account's id is never in a migration. After the migration is on the Sandbox, Kat links it to the first recruit by hand in the SQL editor, with the real id in place of the placeholder:

```sql
with p as (
  insert into public.people (discord_id) values ('<spare discord id>')
  on conflict (discord_id) do update set discord_id = excluded.discord_id
  returning id
)
update public.recruit_applications a set person_id = p.id
  from p
 where a.name_realm = 'Testrecruit-Sandbox' and a.team_id = (select id from public.teams where slug = 'sandbox');
```

Check first that the id is not already on Kat's own `people` row (`select id, auth_user_id from public.people where discord_id = '<spare discord id>'`): if it is, her website sign-in is tied to it, and unlinking is her call.

[Full discussion -> #2065](https://github.com/katogaming88/WGA-Raid-Hub/issues/2065).

## #2109 -- A recruiter gets a link for unlisted teams too

Shipped: `20261209172115_recruiter_teams_with_unlisted.sql`.

- **My recruits reads its teams from `my_recruiter_teams()`, not the guild apply page's list** (Kat, 2026-12-09). The guild apply page leaves unlisted teams out so visitors don't see them, and My recruits had inherited that, so the Sandbox (unlisted, taking applications) had no link. A recruiter's link is a direct way in, which is how an unlisted team recruits. The guild apply page and "Not sure yet" still hide unlisted teams.
- **Only an active recruiter of the guild gets the list**, by the same test as `my_recruiter_code()`; anyone else gets an empty list rather than an error, so the page needs no second branch. Team names are already public (#1643), so this is about who is offered a link, not about hiding names.
- **A team taking applications but not shown on the guild page also gets a recruiter link.** The old list needed both; its link opens all the same, so a recruiter can send people there.

## #2082 -- Guild members named by BattleTag

Shipped: `20261209182747_guild_members_battletag.sql`.

- **`guild_members()` returns `battletag`, `discord_name` and `main`, and the page picks the name** (BattleTag, else Discord name, else the existing `display_name`). Discord names change often and some are only emoji, so a row could not be told apart. `display_name` is kept as it was so nothing else that reads it moves. The page sorts within a rank by the name it shows.
- **The main is one on a current, unarchived team in the guild** (the roster character linked by `players.team_member_id`, which is how every current join records it, else the legacy imported `team_members.name_realm`, which nothing writes any more and had drifted to an older character for some officers; the first by name when there are several): a main on an archived team is not theirs here any more.
- **`team_member_ranks()` gains `battletag`** so the Team Owner picker names people the same way. Its readers are unchanged (`promote_assistants` on the team, or `change_team_owner` on the guild). By default those are the team's officers, who hold `edit_roster` and already see its BattleTags through `team_member_accounts()`, and the guild's Owner and Admins, who see them on the Members list. A team that hands `promote_assistants` to a rank without `edit_roster` lets that rank see its own team's BattleTags too.
- **New: the Members list shows BattleTags and Discord names to whoever can open it**: `edit_guild_profile` (the Owner and Admins by default). Before, a guild Owner or Admin not on a team could not read that team's BattleTags (guild ranks never get `edit_roster`, which `team_member_accounts()` asks), and a member with a Name had no Discord name shown. Now they see both for everyone in the guild, and `team_member_ranks()` shows any team's BattleTags to anyone with `change_team_owner` on the guild. Accepted: these are the people who run the guild and already pick each team's owner; telling people apart is what they need the list for.


## #2050 -- An expired invite link is removed after 14 days

Shipped: `20261210140856_expired_invite_links_removed.sql`.

- **A daily pg_cron job deletes invite links that expired more than 14 days ago** (Kat, 2026-12-06). Before, an expired link stayed in General settings forever. The job calls `remove_expired_invite_links()`, a plain SQL function granted to no app role, so nothing in the app can call it.
- **No audit_log row for a removal**: nobody acted, and the link was already dead for 14 days. `team_invite_link_revoke()`, which an officer calls, still writes one.
- **Resetting the link before day 14 keeps it**: a reset gives it a new expiry ahead, so the job's cutoff never matches.
- **The officers' notice needs no new data.** Guild home's "Needs your attention" counts the team's link with `expires_at` in the past, a read that whoever has `edit_roster` already has. Site only, no Discord post (Kat, 2026-12-06).

[Full discussion -> #2050](https://github.com/katogaming88/WGA-Raid-Hub/issues/2050).

## #2118 -- The Sandbox gets fake loot this season

Shipped: `20261210174724_sandbox_fake_loot.sql`.

**By migration, as #2029 and #2031 were** (Kat, 2026-12-10). The Sandbox had wishlists but no loot, so Team home said "Items this season 0", My profile's Loot tab "Nothing received" and Loot priority "No priority lists saved". The raiders' video tour (#1697) records those pages.

**Who gets loot.** Only the 20 fake raiders (realm `Sandbox`) and Kat's own Sandbox character, `Katorrí-Stormrage`, which the tour signs in as. The real testers on the Sandbox get none and are on no list.

**What they get** (Kat, 2026-12-10: Heroic and Mythic, and more than BiS).
- **Nights:** awarded at 9:45 PM Eastern on the Sandbox's raid nights from 2026-11-10 to 2026-12-08. Tuesdays are Heroic (`Hero` track) and Thursdays Mythic (`Myth`), as its schedule has them.
- **BiS:** one to four of their own BiS picks that a boss drops (`item_bosses`), response `BiS`. Tier pieces (bought with tokens) and dungeon items on wishlists are left out.
- **Other drops:** zero to two boss drops of their armor type from this season's raid that aren't on their wishlist, response `Upgrade` or `OS/M+`. `OS/M+` is the response the off-spec rule knows; `Offspec/Greed` matches no rule.
- **Picked by hash:** a hash of name and item picks which items, how many and which night. The counts differ from raider to raider, so the loot fairness report has a spread.
- **Priority lists, Heroic and Mythic:** every boss drop two or more of them still want on that track gets a list, ranked in an order a hash picks.
  - A wish is any status but pass, as the priority generator lists them (fresh review on PR #2119).
  - A received or worn copy counts as owned, as the generator counts it. Any copy takes a raider off the item's Heroic list; only a Mythic one takes them off the Mythic list. One gap: the generator treats a worn Mythic copy below 9/6 of a `drops_myth_top` item as Heroic, and this migration doesn't.
  - A wish in two slots (a ring or trinket) counts once (CodeRabbit on PR #2119).
  - **The lists read as out of date on the current site.** The order is a hash, not the generator's, since `generate_priority_order()` needs a signed-in officer. `check_priority_order_drift()` therefore flags most Sandbox lists, and Sandbox officers see the warning badge until they regenerate a list.

**Safe anywhere.**
- Only We Go Again's Sandbox, so nothing is added where there is none (the local seed, CI).
- Loot is keyed `sandbox-fake:<character>:<item>` in `dedupe_key`.
- `on conflict do nothing`, with no target, covers both of `priority_order`'s unique keys, so a second run adds nothing.
- The Sandbox has no Warcraft Logs guild and no RCLootCouncil imports, so nothing overwrites it.

Raid progression still shows 0/10, since kills come from Warcraft Logs. Taking the loot off later is another migration.

[Full discussion -> #2118](https://github.com/katogaming88/WGA-Raid-Hub/issues/2118).

## #1514 -- A team's Viserio connection: the key, member links and roster queue (part 1 of 3)

Shipped: `20261210185200_viserio_link_tables.sql`.

**Sending to Viserio, one way.** Teams that plan cooldowns in Viserio enter the roster and lineups twice. #1514 sends them from the Raid Hub through Viserio's API, with the team's own key. Nothing comes back the other way. The roster goes right away on every change (Kat, 2026-12-10). Lineups go only when an officer presses Send to Viserio. It's free for every team for now (Kat, 2026-12-10). It ships in three parts:
1. This database part.
2. The `viserio` Edge Function and the settings page.
3. The Send to Viserio button.

**The key is the group's secret** (Viserio's API terms). `team_viserio_keys` has every privilege revoked from the site's roles and RLS on with no rule. Only the service role reads or writes it. The Edge Function checks a key against Viserio (`GET /v1/groups`) before saving it, along with the group it belongs to. The site sees only the last four characters, through `team_viserio_settings()`.
- The key itself is encrypted in Supabase Vault, not in the table (CodeRabbit on PR #2121). A database dump or a stray read of the table shows the Vault secret's id and the last four characters, never the key. Vault's encryption key is kept outside the database, and the cron jobs already keep their secrets there, so prod needs no new setting.
- `save_team_viserio_key()` writes or replaces the secret and the row, and `team_viserio_api_key()` reads the key back (part 2a replaced it with `viserio_connection()`, which reads the key and its group together). Both are for the service role only. They have no `auth.uid()` to check: the Edge Function checks the caller's permission before it calls them.
- Removing the row, or the team, removes the Vault secret (`delete_team_viserio_secret()` trigger).
- The nightly backup holds the public schema, not Vault. After a restore the row can point at a secret that no longer exists, and `vault.update_secret` would then do nothing without an error. So saving checks the secret is there, and otherwise makes a new one, first removing any stray secret under the same name (the fresh-agent review).
- A key for a different Viserio group drops the old group's member links, clears the queued member ids and resets the last send: the old ids mean nothing in the new group (the fresh-agent review).
- Nothing is written to the audit log yet. `write_audit_log()` takes the person from `auth.uid()`, which the service role doesn't have, so part 2's Edge Function writes those rows when an officer adds or removes the key or fixes a match.

**A new permission, `change_viserio_settings`,** on for Officers, like `change_discord_settings`. It covers adding or removing the key and fixing a wrong member match. Who may press Send to Viserio is part 3's call.

**Member links keep only what the pairing needs.**
- Each row holds Viserio's member id and name, and how it was matched: same character, picked by an officer, or added by us. No battletag.
- Viserio asks that API data not be kept past 30 days unless fetched again. `fetched_at` is when Viserio last confirmed the member, and the daily `remove-stale-viserio-links` job (09:45 UTC) removes older links.
- A Member removed outright leaves the queue holding their Viserio id, and the link's `fetched_at` with it. The same daily job clears that id, and the change stays queued (CodeRabbit on PR #2121).
- The job clears links and queued ids past 29 days, not 30. It runs once a day, so a 30-day cutoff could keep something nearly 31 days.
- A queued removal whose id was cleared can still reach Viserio. The queue keeps the removed Member's characters (`removed_characters`, name-realm), which is our own data and not covered by the limit. Part 2 fetches Viserio's roster again and finds them by character.
- Removing the key removes every link and the queue (`on delete cascade`).
- Boss lists and in/bench don't need links: Viserio takes a character's `name-realm` there. Only roster updates and removals need its member id.

**"Right away" is a queue, not a call from the trigger.** `queue_viserio_roster_change()` runs on `team_members` (added, removed, archived, rank, role, person) and on `players` (name, spec, nickname, trial, archived, which Member). It queues the Member only for a team with a key, once per Member however many rows change in the same save. A character moved from one Member to another queues both (CodeRabbit on PR #2121). A Name's label (`names`) changing queues its Member too, since `team_member_name()` reads it first (the fresh-agent review).
- The Edge Function empties the queue. Part 2 adds the call that wakes it after each change.
- The delete trigger runs before the delete, so it can still read the link that goes with the Member and keep their Viserio id for the removal.
- It hands the row back, since a before-delete trigger that returns nothing cancels the delete. The rls test caught that.

## #1514 -- Sending the roster to Viserio (part 2a of 3)

Shipped: `20261210202840_viserio_sender.sql`, with the `viserio` Edge Function.

**"Right away" is a job every minute, not a call per change.** `send-viserio-roster` runs every minute, and it calls the function only while `viserio_roster_queue` holds anything. One save often changes several rows (a Member, their character, their Name), and the queue merges them into one row per Member. A trigger calling out on every row would send the same person several times, and a call that failed would need its own retry. A minute's wait is "right away" for a cooldown planner. The call carries the `optional_rsvp_reminders_secret` Vault value, as recruit-reminders does, so prod needs no new secret.

**What the function sends.** `viserio_pending()` gives each queued Member as the function sends them. It is for the service role only, since the function checks the caller itself.
- Name: their roster name (`team_member_name()`), cut to Viserio's 20 characters.
- Rank: Officer for an Owner or Officer, Trial for a trial, otherwise Raider. It is sent only when Viserio's base rank differs, so a team that gave someone its own Viserio rank on the same base keeps it.
- Main role, from the first character's spec.
- Characters: the first is their main. Characters merge in Viserio, so any the team added in Viserio itself are left alone.
- No battletag, per Viserio's terms.

**Matching.** A Member with no link is matched to a Viserio member who has one of their characters and isn't paired with anyone else. Viserio's playerId is lower-case `name-realm`. Both sides drop spaces, apostrophes and dashes before comparing, since each writes realms differently. Accents are kept: Katorri and Katorrí are two different characters on one realm (Kat's test group has both kinds). A Member nobody matches is added, with an `Idempotency-Key` so a retried add can't make two. A Member removed outright is found by their link, or by a character they had (`removed_characters`), and taken off. A Member with no characters is skipped, since Viserio lists a member only once they have one.

**Failures.**
- A refused key, sharing switched off, a rate limit or Viserio being down stop that team's send. The reason goes in `last_error` and the queue waits for the next minute.
- A character Viserio doesn't track is refused with a 400. The Member is named in `last_error` and leaves the queue, and their next change tries again. Otherwise one unknown character would retry every minute forever.
- A row is taken off the queue only at the time it was queued, so a change made during the send stays queued.
- A removal Viserio refuses stays queued, and the person is named in `last_error`. A member Viserio dropped between the roster read and the update is added again in the same send (CodeRabbit on PR #2122).
- Viserio's `Retry-After` is kept in `team_viserio_keys.blocked_until`. Its terms warn that ignoring it gets the caller blocked. No send or officer action calls the group before then; the cron keeps waking, but skips the team (CodeRabbit on PR #2122).

**One send per team at a time.** The every-minute job and an officer's action are separate function calls and can overlap. Without a claim, an older send could overwrite a newer name in Viserio after the newer send had already cleared the queue. `viserio_claim_send()` sets `team_viserio_keys.sending_until` five minutes ahead, only when no other send holds the team and no `Retry-After` is pending. Finishing frees it, and a send that dies frees itself after the five minutes. A call that finds the team held leaves the queue for the next minute. `viserio_connection()` reads the key and its group together, so a key saved mid-send can't be paired with the old group (CodeRabbit on PR #2122).
- The claim has an id (`send_claim`), and only the send holding it records its outcome and frees it. A late finish can't free a newer send's hold.
- Removing or replacing the key waits while a send holds the team ("A send to Viserio is running"), so no send outlives its key. Edge Functions stop within minutes, under the five-minute hold.
- `viserio_finish_send()` and `viserio_block()` keep the later of two waits (`greatest`), so two 429s arriving together can't shorten one. Saving a key goes through `viserio_replace_key()`, which locks the team's row, refuses while a send holds it, then saves and queues every Member in that one step. A send can't claim the team between the check and the save. A send's three minutes are counted from just before it asks for the claim, so a slow answer only shortens them, and every Viserio call checks them, setup and the add after a 404 included (each call times out at 20 seconds). So it always ends inside its five-minute hold; whatever is left waits for the next minute (CodeRabbit's second follow-up on PR #2122).
- A Viserio call with no answer (cut off at 20 seconds) makes the team wait two minutes. A cut-off write may still land in Viserio later, so it lands before the next send, which puts current data over it. Viserio documents no cancellation or ordering for writes, so waiting is the only guard on our side.
  - Known limit, accepted (Kat, 2026-12-11): a cut-off write that Viserio holds for more than two minutes and then applies could overwrite a newer send's data for that Member. Viserio would show the stale entry until that Member's next roster change re-sends it. Reading the roster back after every send would rule it out, but that is a lot of code for a rare case with a small cost (CodeRabbit's fourth follow-up on PR #2122).
- The database writes during a send (link refresh, links, queue) don't each re-check the claim. With the window counted from before the claim, a send's last Viserio call ends by about 3 min 20 s, more than a minute and a half before its 5-minute hold runs out, and those writes are single-row writes. A claim check on every write would be a lot of code for a case the timing already rules out (CodeRabbit's third follow-up on PR #2122, declined).
- A failure never clears a wait Viserio asked for. A new key waits it out too. A 429 on a team's very first key can't be kept, since there is no row yet: the officer is told Viserio is busy, and nothing retries on its own (CodeRabbit's follow-up on PR #2122).

**Archived Members are taken off too.** Archiving a Member archives their characters, and a Member with no link is found in Viserio by character. So `viserio_pending()` also gives the archived characters (`former_characters`), used only to find someone to remove and never sent (CodeRabbit on PR #2122).

**The first send.** `viserio_queue_team()` queues every current Member when an officer saves the key, and the function sends them at once, so the officer sees the matches straight away.

**Audit log.** The function writes "Viserio Key Added", "Viserio Key Removed" and "Viserio Match Changed" itself, with the caller's user id. `write_audit_log()` takes the actor from `auth.uid()`, which the service role doesn't have. No Viserio name goes in a row (CodeRabbit on PR #2122): audit rows outlive the key, and Viserio's terms want its data gone when access ends.

**Officer actions read the key with the service role.** CodeRabbit asked for officer actions to read only what the caller could read. That would mean the key could never be used, since no site role may read it by design (Viserio's terms make it the group's secret). The function checks the officer first with `team_viserio_settings()` on their own token, then uses the key without ever returning it, the same as `discord-settings` keeps the bot token.

**Fresh-agent review.**
- A queued Viserio id that an officer has since paired with another Member is never used to update or remove that entry. The Member it left is queued again and matched or added on the same send.
- **Fixing a match removes the copy we added** (#2125, 2026-12-17). When an officer moves a Member off a Viserio member with `matched_by = 'added'`, that member is deleted from Viserio first, then the link moves. If Viserio refuses, nothing changes here. A match that deletes waits for a running send, which would otherwise find the copy gone and add it again. One matched by character or picked by an officer is never deleted, since it may have been there before us.
- One team's failure no longer stops the other teams' sends.
- The Viserio group's GM is never sent a lower rank.
- "Viserio Key Added" no longer stores the Viserio group's name.
- A key whose Vault secret is gone (after a restore) now says "Save it again" instead of failing silently every minute.
- `team_viserio_api_key()` is dropped, since nothing calls it now.

**Not settled yet, to check with Phoenix's key before go-live.**
- ~~Whether the key goes as `Bearer <key>` or bare~~: `Bearer` works, checked with Kat's test group's key on 2026-12-11.
- Realms: Viserio writes Area 52 as `fxhp-area52` (seen on Kat's test group on 2026-12-11), and the Raid Hub holds both `Area 52` and `Area52`. Dropping spaces before comparing matches all three. Still open: whether an add or update that sends `Area 52` is accepted. That's a write, so it gets checked on the test group once the settings page exists.
- Check that Viserio's `playerId` keeps a name's accents (`katorrí-stormrage`). Kat's test group has no accented character to see it on yet. 24 Raid Hub characters have one, Spoonsakimbö-Area 52 among them.


## #1514 -- Send to Viserio on Boss Lineup (part 3 of 3)

Shipped: `20261211151922_viserio_lineup_setups.sql`, with the `viserio` Edge Function's `lineup` action.

**Where a lineup goes is the team's choice** (Kat, 2026-12-11: "some teams use Viserio's weekly resets, and others don't"). Viserio's API can't make a week plan (a reset), so a lineup always goes into the newest week plan the team has published there, as a setup. `team_viserio_keys.lineup_setups` says which:
- `'night'` (the default): one setup per raid night, named like "Tue Dec 15 Heroic", for teams that make a new week plan every week.
- `'difficulty'`: "WGA Raid Hub Heroic" and "WGA Raid Hub Mythic", for teams that keep one plan.
- Either way the setup is found by name and overwritten on the next send. Only a setup a send made is overwritten: `viserio_lineup_setups` keeps their ids (CodeRabbit on PR #2126). If the team already has a setup under that name, the send is refused and asks them to rename it in Viserio. Each send confirms the row again (`fetched_at`), and the daily `remove-stale-viserio-links` job removes rows past 29 days, as for member links. A team that keeps one plan and sends less than monthly then sees that refusal once and renames the old setup. A key swapped to a different Viserio group leaves the old group's rows until the daily job clears them: harmless, because a send only looks up setup ids listed in the new group's own week plan, so an old group's id never matches. A week plan already holding 7 setups (Viserio's limit) is refused with a message instead of a call.
- It lives on the key's row, so removing the key removes it, and replacing the key for the same team keeps it (the save is an upsert of named columns).
- `set_viserio_lineup_setups()` changes it: `change_viserio_settings` or a site admin, and it writes an audit row. `team_viserio_settings()` now returns it.

**Who may press Send to Viserio:** whoever may save the night's lineup (`edit_schedule`, as `set_raid_night_lineup()`), or a site admin. No new permission: sending is the same lineup they could save. `team_sends_lineups_to_viserio()` answers whether Boss Lineup shows the button. It returns false, not an error, for anyone else, so the page can ask. It says nothing about the key.

**What is sent: the saved lineup only** (Kat, 2026-10-27). The function reads `raid_night_bosses` and `raid_night_lineups` for that night and half with the service role, after the caller check. A night never saved is refused. The button is disabled while the page has unsaved changes.
- In/benched first, then each boss's list, as Viserio requires. Only players whose state differs are written, which keeps the calls (and Viserio's hourly budget) down.
- A player is named by the character they play on the boss (an alt picked under #1580 included), in the spelling Viserio's roster uses (`charKey()`). The spec goes with them: a picked spec, else the alt's, else their roster spec.
- Bosses are matched by name (accents, case and punctuation dropped). A skipped boss gets an empty list, so one dropped since the last send keeps no old players. A boss Viserio's setup doesn't have is listed back to the officer, and the rest still go.
- Nothing else is kept from Viserio. The send writes the setup's id and an audit row ('Viserio Lineup Sent'). A refusal shows beside the button and never touches the saved lineup.
- A 429, or a 503 with a Retry-After, sets the team's wait (`viserio_block()`), shared with the roster send. A lineup send doesn't take the roster's claim: the two write different things in Viserio.

## #1485 -- Every character on a roster belongs to a Member

Shipped: `20261212230652_unclaimed_characters_get_members.sql`.

**Why.** The current site lets an officer add a character nobody has claimed (`players.team_member_id` null). Immolation built most of its roster that way, and the Sandbox's 20 fake raiders are made the same way. The new site is built around Members (#1355), and on its Roster such a character had no "..." menu, so nobody could claim, assign or remove it.

**The shape.** `players.name_id` points at an unclaimed Member (a bare `names` row) carrying the character. The foreign key is on `(name_id, team_id)`, against a new `names (id, team_id)` unique key, so a character can only sit under a Member of its own team. `name_id` counts only while the character is unclaimed. Once `team_member_id` is set, the membership owns the character and `name_id` is cleared. Two checks hold the rule. `players_active_character_has_member`: an active character has a membership or a Member. `players_member_or_name`: never both. An archived character is exempt. When an unclaimed Member's last active character is archived, the Member is deleted (`players_archive_drops_member`; Kat, 2026-12-13, after the fresh-agent review found anyone could otherwise claim it and take the archived character's history). Re-adding the character makes a new Member, by the same name when it is free.

**Decided with Kat (2026-10-07, 2026-12-12):**
- Whoever claims or is assigned the Member gets its characters, archived ones included, so attendance and loot history come along (`names_hand_over_characters`).
- A raider who claims the character itself (Battle.net import, or Claim on the current site) gets its Member too, which brings any other character under it. If they already hold a Member on that team, the old Member's other characters, archived ones too, are the same person's, so they go to that membership as well, and the emptied Member is deleted (`players_claim_takes_member`).
- A Member carrying an active character can't be deleted (`names_keep_carrying_member`), and the new Roster hides Delete on it. The officer removes the character from the roster first. Deleting a whole team still cascades.
- Converted now, not at the switch. The migration gives each of today's unclaimed active characters a Member (23 on production when the issue was filed, plus the Sandbox's 20). From then on `players_unclaimed_get_member` gives one to every unclaimed character as it is made, unlinked, re-added or moved to another team. The current site keeps making these until the switch, and that site never reads `names`.

**The Member's name** is the character's first name. If another Member on the team already has it, the whole name-realm is used, then that with a number after it (`free_name_label`). Officers can rename it with Edit.

**The trigger functions are security definer.** An officer adding a character on the current site has no write of their own on `names`, and a trigger function is never called directly. Execute is revoked from every site role.

**CodeRabbit on PR #2136.**
- A character put under a Member someone has already claimed is refused (the fresh-agent review: following it would skip the triggers that watch `team_member_id`), and so is a Member from another team, in words.
- `add_signup_to_roster()` inserts with `on conflict do update`, and the checks run on the inserted row before the conflict is found. So an insert that meets a character already on the team makes no Member: it borrows that row's owner, or, when that row is archived with neither, is marked archived. The row being updated then keeps its owner or gets one Member on that update (the second fresh review found re-adding a removed unclaimed character made two).
- Two characters added at once can pick the same name. The second waits on the first and then picks again, up to five tries.
- Two claims by one raider at the same moment: the second waits on the first's Member, then takes the "already holds a Member" path.
- `link_battlenet_roster_characters()`: an earlier character in the same import can bring a later one along with its Member. A later link that changes nothing now checks whether the character is already the caller's before reporting `claimed_by_someone_else`.
- The trigger runs on every write to `players`, not only when the four columns it reads change.
- Not changed: lock order between `claim_name()` and claiming a character. Two people claiming the same Member and its character at the same moment can't both win. Postgres picks the loser through deadlock detection, so that claim fails with a different message than "not available". Making the order match would mean `claim_character()` and the import locking the Member before the character, for a race that ends the same way either way.

**Fresh-agent review on PR #2136.**
- `recruit_trial_start()` compared `excluded.team_member_id` with the row it met. An insert with no membership now borrows that row's owner (above), so the comparison always matched and could bring back someone else's archived character. It now compares against the membership it meant to give. Every other `excluded.team_member_id` reader inserts with a membership.
- `docs/backup-restore.md` and `docs/RLS.md` cover the new key and triggers.
- Not done: audit rows for characters moved by a Member claim, or a Member deleted by a character claim.

**CodeRabbit's second pass on PR #2136.**

- A manual add and a signup add of the same new character at once could each make a Member, leaving one empty. The insert path now takes a transaction advisory lock on team plus character name before it looks for the row, so the second add waits and borrows the first's Member.
- A single write that moved a character to another team and linked it there ran the claim handover against the old team's Member. That handover now runs only when the team stays the same. After a move, the old team's Member and its other characters are left as they were.
- The signup re-add test now goes through `add_signup_to_roster()` as an officer.
- Declined: lock order between removing a Member's last character and claiming that Member, and between removing one character and restoring another under the same Member. Each needs two people acting on the same unclaimed Member at the same instant. The worst case is one request failing with an error and nothing changed, and a retry works. Locking the Member first on restore would itself deadlock against the archive's foreign-key cascade.
- Declined for now: an audit row for the Member deleted with its last character. `archive_player()`, the removal it rides on, writes no audit row either, and `write_audit_log()` needs a signed-in caller, which system cleanup does not have.

**The local seed** needs no change: its six characters were all unclaimed, so each now gets its Member on `supabase db reset`.

**Not done: a rule that stops anyone adding an unclaimed character.** The issue said "possibly". A character with no owner is now always under a Member, so the new Roster can always act on it.

---

## #1553 -- Wishlist marks are BiS, Sidegrade or Pass, and only BiS is ranked

Shipped: `20261213100616_wishlist_bis_sidegrade_pass.sql`.

**Decided by Kat on 2026-10-18** (the #1362 session), amending the 2026-09-14 BiS-or-Pass decision (#1032, #1033): "If people think they would use an item, they should mark it on their wishlist." Sidegrade is an info-only middle mark. Officers see it, and it never gets a priority number.

- **Every 2nd Choice (`good`) and Catalyst Only (`catalyst`) mark became Sidegrade (`ok`)**, on roster wishlists and on signups' wishlists. The status checks now allow only `bis`, `ok` and `pass`. This replaces the 09-14 plan to delete those rows. The unique key covers item and slot whatever the mark, so no raider ended up with two rows to choose between.
- **`generate_priority_order()` ranks only BiS marks.** The 0.90, 0.60 and 0.75 multipliers and the wishlist sort step are gone. Saved priority lists were not touched; an officer's next Suggest order follows the new rule.
- **`build_rclc_export()` adds `<track>_sidegrade`** per item: the raiders who marked it Sidegrade and are not ranked on it on that track, by `Name-Realm`. An item with only Sidegrade raiders is listed too. The received-item rule matches the ranked list: a Mythic recipient drops off both tracks, a Heroic recipient off Heroic. `H`, `H_status`, `M` and `M_status` are unchanged, so an addon without the matching change still imports the string and ignores the new key. A Sidegrade mark still shows in `<track>_status` beside a rank saved before this change.
- **`statusLabels` is `bis` and `ok`**, with the team's own names on top. A `good` label a team saved earlier is dropped.
- **Merged before cutover, not at it** (Kat, 2026-12-13). The current site's wishlist, profile and label settings lost the 2nd Choice and Catalyst Only options in the same change, and its new-row default is now Sidegrade, so nothing there tries to save a mark the database refuses.

[Full discussion -> #1553](https://github.com/katogaming88/WGA-Raid-Hub/issues/1553).

---

## #1554 -- Scores are stored out of 100

Shipped: `20261213140623_scores_out_of_100.sql`.

**Decided by Kat on 2026-10-18** (the #1362 session): "going forward, scores should be based on 100 instead of 10". An 84th-percentile parse is stored and shown as 84, not 8.4.

- **Every `scoring` row's five scores were multiplied by 10**, which keeps their precision (8.44 became 84.4). **Except `performance_score` above 10**: the season-start seed from Warcraft Logs (`wcl-sync`'s `fetchSeasonPerf`, from both sites) always wrote the raw percent there, so those rows were already out of 100. Production had 9, all in MID2. A real out-of-10 score is never above 10, so the rule can't misread one. A seeded percent of 10 or less would be scaled by mistake; production had none.
- **`commit_attendance_scores()`** writes the attendance share times 100, capped at 100, to one decimal (it was times 10 to two).
- **`wcl-sync`** stores the Warcraft Logs percent average to one decimal (`calcScore()`), no longer divided by 10.
- **`generate_priority_order()`**: its multipliers are ratios, so `weighted_total` scales with the scores. Its two roundings went from one decimal to whole numbers, the same precision, so every order comes out as before. The 9 seeded rows above all belong to archived raiders, whom Suggest order never ranks. The fresh-agent review ran all 334 item and track orders on production data with the old function and the new one: the same raider at every position, each total 10 times the old one.
- **The sheet import** (`scripts/import/tables/scoring.js`, #320) still reads the sheet's out-of-10 scores as they are. It was a one-time import, so it is left as it is with a note.
- **The new app** reads the stored value with no conversion, and its Scoring tab's colors moved to 70 and 50.
- **Merged before the switch** (Kat, 2026-12-13). The current site still reads and writes scores out of 10 and was left as it is: it shows them 10 times too big, and its Scoring tab refuses a typed score over 10. Nobody uses it officially.

[Full discussion -> #1554](https://github.com/katogaming88/WGA-Raid-Hub/issues/1554).

---

## #1986 -- Medical Leave becomes Extended Leave

Shipped: `20261213154455_medical_leave_becomes_extended.sql`.

**Decided by Kat on 2026-12-01.** The two marks counted the same, and since #1860 the new app offers only Extended Leave: a raider says why they are away in their own words.

- **Every Medical Leave night became Extended Leave** (production had 8, all on Phoenix). No attendance percentage changes.
- **Saved shares for Medical Leave were deleted**, so an older set in the history reads without it. Both status checks refuse it, `set_team_attendance_shares()` asks for seven marks, and a new team is seeded with seven.
- **`attendance_skip_when_off` is turned off for the rewrite** and back on in the same transaction. It drops writes for a team with attendance turned off, which would have left that team's old nights behind and failed the new check.
- **Merged before the switch** (Kat, 2026-12-13). The current site still offers Medical Leave and was left as it is; choosing it there is refused. Nobody uses it officially.

[Full discussion -> #1986](https://github.com/katogaming88/WGA-Raid-Hub/issues/1986).

---

## #2021 -- Team feature switches in the new app

Shipped: `20261213171421_team_feature_switches.sql`.

**Decided by Kat on 2026-12-13.** The new app keeps five team switches, read from the same `team_settings.config.features` keys the current site saves, so Immolation's choices carry over unchanged: Loot, Attendance, Bench and lineups (`bench`), Received item requests (`requests`) and M+ (`mplus`, now M+ groups and exclusion requests). Priority, BiS, Scoring and Fairness are not separate switches there: the Loot switch and Settings > Loot's loot system cover them. Their keys are kept as saved.

- **One system, not two.** `teams.attendance_and_loot` (#2001) is dropped. We Go Forever, the one team with it off, got `loot` and `attendance` off in `config.features`, and `skip_attendance_when_off()` reads the Attendance switch instead.
- **A move still goes through.** The trigger used to drop every change to a switched-off team's rows, including an approved main swap or `add_signup_to_roster()` moving a raider's old nights to their new character. That was safe while only We Go Forever, with no nights, had it off (the #2019 review). Immolation has 371 old nights and Attendance off, so an update that changes only `player_id` now goes through.
- **Immolation's attendance writes are now dropped** by the database, not just hidden on the current site. Its last night is 2026-10-20 and the switch has been off since, so nothing it records changes.
- **BoE sales is a guild page**, so its switch is the guild's: `guilds.boe_sales`, default on, saved by `set_guild_boe_sales()` for `edit_boe_settings`. The current site's per-team `boe` key is left as it is.

[Full discussion -> #2021](https://github.com/katogaming88/WGA-Raid-Hub/issues/2021).

---

## #1335 -- Crafted items belong to the expansion, not a season

Shipped: `20261213181529_crafted_items_per_expansion.sql`.

**Why.** #1166 linked crafted items to a season in `item_seasons`, the way it links M+ dungeon items. Crafted gear stays the same for the whole expansion, so that list would have to be re-loaded and re-linked every season.

- **`seasons.expansion`** names the expansion a season belongs to (Midnight for MID1 to MID3). It is null for a season a test makes; the migration that adds a real season sets it.
- **`items.expansion`** names a crafted item's expansion. A check holds that every crafted item has one and no other item does.
- **A crafted item is in season for every season of its expansion.** The new app works that out when it reads the catalog. `item_seasons` keeps the dungeon items, which do change each season.
- **The 97 crafted items on production** (all linked to MID2) took Midnight, and their `item_seasons` rows were deleted. They are now offered in MID3 too, with no new load.
- **`scripts/dungeon-items-sql.js`**: a crafted list sets the season's expansion on new items and links no season. A season with no expansion stops the run. New crafted items in a later season are added the same way.

[Full discussion -> #1335](https://github.com/katogaming88/WGA-Raid-Hub/issues/1335).

---

## #1520 -- Staff ranks, and joining Staff by a one-time invite

Shipped: `20261215215349_staff_ranks_and_invites.sql`.

**Decided by Kat on 2026-12-15** (the rest was decided on 2026-10-14): only the Owner approves an Admin, the rank table in the issue is final, and two-factor for Staff is its own issue.

- **A rank on the grant, not a new table.** Staff stay the `site_admin` rows of `guild_grants`; `staff_rank` (owner, admin, moderator, support) says which. A row with no rank counts as Admin, so the current site's Grant button and the seeds keep working until it retires. One Owner for the site, held by a unique index.
- **`is_site_admin()` now means Owner or Admin.** Every Staff-only function and rule keeps its meaning for today's two people. `is_staff()` and `staff_rank()` answer for any rank, for what a Moderator or Support member may do once #1515, #1951 and #1954 build it. News stays Owner and Admin until then.
- **The invite is a table nobody reads or writes directly**, `staff_invites`: a link is made by an Owner or Admin (an Admin only for Moderator and Support), works once, expires after 24 hours, and is stored as a hash. Accepting it only puts the person in a waiting state; `staff_approve()` gives the rank. Turning down also cancels a link not used. Make, accept, approve, turn down and remove each write an audit row with no team.
- **Remove is by person, not by Discord id**, so a Staff member who never linked Discord can be removed. The Owner cannot be removed (handing over is not built yet); the last Owner or Admin cannot go.
- **Today's two site admins**: the one made first becomes the Owner (Kat, grant 1 on production), the other an Admin (Rex).
- **A plain write cannot touch the Owner or a rank.** The table's write rule lets any site admin write `guild_grants`, so a trigger (`guild_grants_guard_staff()`) refuses a client deleting the Owner's row, setting or changing `staff_rank`, or moving a ranked row to another person, guild or type; the `staff_*` functions run as their owner and pass. A plain insert with no rank is the legacy Admin route below. Not done, left as follow-ups from the review: cancelling an invite when its maker is removed, and a cap on open invites.
- **Everything that asked for a site admin means Owner or Admin.** `recruit_actor_access()`, `recruit_trial_bot_actor()` (the Discord recruiting buttons) and the site admin flag of `resolve_person()` filter on rank, so a Moderator or Support member gets none of it.
- **The old Discord-id route stays** (`admin_grant_site_admin()`) because the current site calls it, and it makes an unranked Admin. Retire it at the cutover.
- **Linking Discord no longer fails on a grant.** `link_auth_user_to_member()` moves the Battle.net person's grants, guild ranks and reviews to the person it keeps before deleting the other, and the Owner rank goes with them. Memberships need no move: their person always follows the Discord id. The Battle.net person is locked first, so an invite accepted at the same moment either lands before the move or fails on the person being gone. A guild Owner's rank moves before their officer grant, so the Owner guard on that grant lets it pass. If both persons hold Staff, the kept person keeps the higher rank, so linking never demotes anyone; for other grants the kept person's stays. Saved Battle.net characters are not moved; a link has always dropped them, and they are fetched again.

[Full discussion -> #1520](https://github.com/katogaming88/WGA-Raid-Hub/issues/1520).

---

## #2169 -- An alt run leaves its night out of attendance

Shipped: `20261217162345_alt_run_excludes_night.sql`.

- **The night is excluded, not deleted.** It uses `report_excluded`, so statuses an officer set stay and Needs a look and scores already skip it.
- **`attendance.excluded_for_alt`** records that the alt mark did it. Only those nights come back when the report is the team's raid again; any change to `report_excluded` by hand clears it.
- **Triggers, not a new `set_report_kind()`.** A change of a report's `effective_kind` is the event, from the button or from the sync.
- **The database gives a new row its night's exclusion**, not `wcl-sync`: the sync's upsert carried a flag read before an officer's last change and could put an exclusion back.
- **A night with a report that is the team's raid stays counted**, including one that syncs in after the night was excluded.
- **Not handled:** a score already committed for a player whose only night is excluded stays, as with Exclude Report before this; and a team with Attendance switched off keeps its rows as they are.
- **Nights already marked as alt runs** are excluded by the migration.

[Full discussion -> #2169](https://github.com/katogaming88/WGA-Raid-Hub/issues/2169).


---

## #1566 -- A team on the team plan changes its priority numbers

Shipped: `20261219112806_team_priority_numbers.sql`.

- **No new table.** The numbers are `team_settings.config -> 'priorityCalc'`, written by the team leader through `set_team_setting()`, which already logs who and when. No new grants.
- **`generate_priority_order()` gains `p_sim_gains`** (player id to gain 0-100), worked out by the Priority page from the sims it already holds, so the sim rules are not written twice. Only a call that passes it, for a team on the team plan, reads the saved numbers. The current site, the drift check, a team off the plan and a lapsed plan all get today's numbers, and saved numbers wait greyed for a plan that comes back.
- **A bad save cannot break Suggest order.** A share outside 0 to 100, shares not adding to 100, or a multiplier outside 0 to 2 resets the whole score side (mix, sim choice and multipliers) to the defaults; a tier order that is not 0 to 4 once each resets only the order. The page enforces the same before Save.
- **Defaults reproduce the old function** (50/50 performance and attendance, sim gain off). The slot-worn steps (0.92 / 0.96) stay fixed. The Effort factor waits for #1567.

[Full discussion -> #1566](https://github.com/katogaming88/WGA-Raid-Hub/issues/1566).

---

## #2263 -- The Sandbox's fake raiders get full wishlists for the open season

Shipped: `20261221223032_sandbox_fake_wishlists_open_season.sql`.

**By migration, as #2029, #2031 and #2118 were** (Kat, 2026-12-21). The Sandbox has MID3 open for wishlists, but the fake raiders' five picks each were for MID2, so on the MID3 Priority page they had no wishlist at all and Build every order (#2231) and the tank and healer lines had nothing to work on.

- **Which season:** every season the Sandbox has open for wishlists (`team_seasons.wishlist_open`), for each fake raider who has no pick there yet. MID2 is not touched.
- **BiS:** a pick in every slot they can use from that season's raid: armor of their own type, neck, cloak, two rings, two trinkets, a weapon their class can wield, and a shield or held off-hand when the weapon is one-handed. A pick must take the raider's main stat. In four of the five tier slots the pick is the tier token for their class.
- **Sidegrade and Pass:** the second choice in a slot is a Sidegrade (`ok`), the third a Pass, so the wishlist page reads like a real raider's.
- **PTR items count:** the next season's raid items are all still marked PTR.
- **No priority lists saved:** the new picks land on Priority > Unmanaged for Build every order to fill in. The lists #2118 saved stay as they are.
- **Safe anywhere:** only We Go Again's Sandbox; the real testers and Katorri's own wishlist are untouched; picks come from a hash, and a second run adds nothing because those raiders now have a pick that season.

[Full discussion -> #2263](https://github.com/katogaming88/WGA-Raid-Hub/issues/2263).

---

## #2231 -- Rare items are built first, suggested from the item's effect

Shipped: `20261222001740_rare_items.sql`.

- **`items.has_effect` and `items.has_socket`:** an Equip or Use line, and a socket, on Wowhead's tooltip. An effect is the suggestion an item is rare. So is a socket on a ring or neck: every ring and neck gets one socket, Wowhead shows only the extra one a rare one drops with (Kat, 2026-12-22). A raid's own "Damage taken from Deadly Venom ..." line, on most of MID2's rings and necks, is the raid's mechanic and doesn't count. Tier tokens never are rare by suggestion; trinkets nearly all have an effect, so they're left to officers. Null means not checked yet; the migration fills both for the MID2 and MID3 raids' weapons, armor, rings and necks (23 of 302 with an effect, 1 with a socket). `scripts/fetch-item-effects.js` writes the same update for a new raid.
- **`team_rare_items`, per team and season:** an officer's Rare or Not rare on an item outranks the suggestion. Kept as a row, not a team setting, so it can carry who set it and when.
- **Access:** `view_loot` or `manage_loot` reads, as the app's loot pages count either one, so an officer who manages loot sees the tags they set. Writes go only through `set_rare_item()` (SECURITY DEFINER, `manage_loot` or the site admin), which stamps who and when, turns down an unknown team, item or season in plain words, and writes the audit log (`Rare Item Set`); signed-in callers are granted only `select` on the table. A BEFORE trigger stamped the row at first, but CodeRabbit (PR #2268) pointed out it also fired when deleting a person set `set_by` to null, restamping the time and naming whoever did the delete, and that a direct write had no audit row. The table grants its own access (`revoke all`, then `select` to `authenticated`, all to `service_role`).
- **What rare changes:** only the order Build every order works in, rare items first, so their `#1` goes out before anyone's count of `#1`s grows. The order itself is ranked as before.

[Full discussion -> #2231](https://github.com/katogaming88/WGA-Raid-Hub/issues/2231).

## addon #99 -- The loot council export names its team

Shipped: `20261222141007_rclc_export_team.sql`.

- **What:** `build_rclc_export()` adds a `team` key, `{ id, name }`, beside `players`, `priority` and `statusLabels`, on each track's export. Both site buttons and the Sync app's export only pass the result on, so all three carry it.
- **Why:** the addon kept one set of priority data and merged every pasted export into it, so pasting a second team's export mixed the two teams' names, and a raider on two teams saw whichever came last. With the team in the export, the addon keeps each team's data apart by its id (a renamed team stays one set) and shows the name. An older addon ignores the key.
- **Nothing else moves:** same access check, same lists, no data touched.

[Full discussion -> addon #99](https://github.com/katogaming88/RCLootCouncil_PriorityLoot/issues/99).

---

## #2346 -- Remove claim hands the characters back

Shipped: `20261229104019_remove_claim_hands_back.sql`.

**Why.** Claiming a Member hands its characters to the person. Remove claim only let go of the Member's name, so the character stayed with whoever had claimed it and the Member was left empty. Found when a new officer claimed the wrong Sandbox character (2026-12-28).

**Decided with Kat (2026-12-29):**
- The Member comes back unclaimed, with the characters it had, for someone else to claim. The person's own sign-in isn't touched and they stay on the team.
- A character they added themselves stays with them, on a Member of their own. With none, they hold no Member and can claim another or add their own.
- The Roster and My profile tell them an officer removed the claim, until they hold a Member again.

**The shape.**
- **A trigger, `names_hand_back_characters`**, on `names.team_member_id` going from someone to no one. The app's update stays the same one write, so it can't half finish, and access is still the update's own rule on `names`.
- **`names.claimed_player_ids`** keeps which characters came with the claim, written by the two triggers that hand them over. Null means the Member was made for its holder or claimed before this shipped; then every active character the person holds stays on the Member. The trigger only ever moves characters the person still holds, whatever the list says.
- **`names.claim_removed_member_id`** is the membership whose claim was last removed, one row per membership. It is on `names`, which the app has already read on both pages, rather than on `team_members`. If the Member is then deleted, the notice goes with it.
- **A claimed character their approved main swap archived comes back** to the roster on the Member, with its officer exceptions (wishlist, BiS) reset. The swap counts only when it caused the current archive (`reviewed_at` equals `archived_at`), not when an officer's removal closed a waiting one. What became of the new character since doesn't matter: a second swap or its removal still brings the claimed one back (fresh-agent review). Any other archived one follows only if the Member has an active character; with none it belongs to no one, so nobody claims the Member and takes its history (#1485's rule).
- **The audit row (`Name Claim Removed`) is written by the trigger**, in the same step as the change; the app no longer writes it.
- **A Member made for its holder** (add yourself, or #2201's trigger) has no claim to undo, so Remove claim resets the whole row, characters included, and the person can claim it back (Kat, 2026-12-29). CodeRabbit asked for those to stay with the person; that would leave an empty row and a second Member of nearly the same name, the mix-up this fixes.
- **The person's membership is held (`for share`) while this runs**, so a character added at the same moment can't end up with a person who has no Member (fresh-agent review).
- **Declined (fresh-agent review)**: deleting two memberships in one statement, when one had its claim removed from the Member the other now holds, is refused. Nothing in the site does that; one at a time works.
- **Any officer who can edit the roster may remove anyone's claim**, the leader's included, as with every other roster action.
- **A main swap still waiting from the character is cancelled**, since it could never be approved and would block their next one.

**Not handled:** attendance an approved main swap moved to the new character stays there, and a claimed character archived by a season signup's main swap isn't brought back (an officer restores it from Archived). Claims removed before this shipped aren't repaired by the migration; the only one on production was fixed by hand.

[Full discussion -> #2346](https://github.com/katogaming88/WGA-Raid-Hub/issues/2346).
