# Changelog

All notable changes to WGA Raid Hub will be documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
with each release split into `### Frontend` (the site), `### Backend` (migrations and
import tooling), `### Functions` (Edge Functions) and `### Project`
(everything else: docs, tests, CI, config) sections. One version covers the
whole release, and a change to any of them moves it: the number names the
release, not the frontend. See CONTRIBUTING.md for the contracts each section
answers to.

---

## [4.0.3] - 2027-01-01

### Frontend

- On the Roster's Archived tab, someone's archived characters are indented under their name, so the next people in the list no longer look like part of their group (#2407).

## [4.0.2] - 2027-01-01

### Frontend

- Pressing Cancel while signing in now says the sign-in was cancelled, in plain words. It used to show a raw error and send us an alert as if the site had broken (#2402).

## [4.0.1] - 2027-01-01

### Frontend

- Closing signups lists anyone who signed up but isn't in the guild, with a note to send them the team's invite link. It also lists a signup for a character that isn't the signer's own (#2366).

### Backend

- Only people in the guild can sign up for a season. Anyone else, including a raider who was removed and is on no other team, is told to ask an officer for the team's invite link (#2366).
- Nobody from outside the guild goes on a roster when signups close or a season starts. Their signup waits for an officer (#2366).
- A signup can't put a character on the roster that isn't one of the signer's own. It waits for an officer too (#2366).

### Functions

- The "Signups Closed" post in Discord says when a signup is waiting because the person isn't in the guild, or because the character isn't theirs (#2366).

### Project

- Time log rows for go-live night (#1105).

## [4.0.0] - 2027-01-01

### Frontend

- **The new WGA Raid Hub has a new design on every page.** This is a major version because of the next two lines: things that worked before now work differently (#1105).
- **Every page has a new address.** Old links and bookmarks open the matching new page (#1105).
- **Team pages need a sign-in.** Rosters, loot and attendance were open to anyone on the old site (#1105).
- Search engines may list the new site. The app told them not to while it was being built (#1105).
- A rank that can't see loot no longer gets an empty Sims tab on a raider's profile, or a Warcraft Logs count that always reads as none in Settings (#1699).

### Backend

- A guild's data is for its members. The 26 tables that hold one guild's data, such as rosters, loot, attendance and schedules, no longer open to signed-out visitors or to other guilds. The priority order, sims, Warcraft Logs averages and scoring go to those who can see the team's loot, and raiders still read their own places and sims (#1699).
- `incoming_roster` shows a guild's upcoming raiders to that guild only (#1699).
- Claiming a Member or a character needs you to be in the guild already. Anyone with a Discord account could do it before, which would have let them in to the guild's data (#1699).

### Project

- wgaraidhub.com is the new app. Each merge builds it once and uploads it to wgaraidhub.com, then to the private preview (#1105).
- Every team shows on the preview again, not only the Sandbox (#1105).
- The old github.io address forwards every link to the same page on wgaraidhub.com (#1105).
- The "Deployed" post in Discord follows the new site's deploy (#1105).
- How to go back to the old site is written up in `docs/app-preview.md` (#1105).
- Changes to the new site (`app/`) go under Frontend from here on, and move the Frontend version in `version.json`. They went under Project while the site was being built. The old site's files no longer count as Frontend (#1152).
- Pull requests no longer get a reminder about `news.json`. Only the old site read that file; news posts are written on the site now (#1152).
- Tests hold the exact list of 24 tables that stay open, so a new one can't open by accident (#1699).
- Time log rows for the go-live work, and for the reviews and merges of #2363, #2367, #2381 and #2397 (#1105).

## [3.419.2] - 2026-12-31

### Project

- New app, Audit > Summary: every column but Raider is centered, heading and rows alike (#2397).
- Time log row for this change (#2397).

## [3.419.1] - 2026-12-31

### Project

- New app, Audit: a shield or held off-hand no longer gets the red E for a missing enchant; Upgrades has one Steps left heading; Enchants & gems is centered; Great Vault, Raids, Dungeons and Crests say which week they show; "no cap" and "2/3" no longer repeat what the page already says (#2381).
- New app, Default lineup: someone who is out looks out on every row, and "Not saved yet" shows only when something is unsaved (#2381).
- New app, Loot priority: the slots' orange numbers are labeled Needs a look, and Unmanaged keeps your slot and boss while you review and save an order (#2381).
- New app: Loot history's Show box sits beside the drop count, Manage attendance folds away the people in a log who aren't on the roster, and Team home keeps a boss's best percent apart from its pulls (#2381).
- Time log row for this change (#2381).

## [3.419.0] - 2026-12-31

### Project

- New app: Guild home and Team home show the current expansion's key art, faint behind the page and quieter behind the text. An expansion with no picture yet, and a WoW: Forever team's home, stay plain (#2202).
- Time log row for this change (#2202).

## [3.418.1] - 2026-12-31

### Project

- New app: everyone starts in dark mode, regardless of what their computer is set to. The sun and moon buttons still switch it, and the choice is remembered (#2376).
- Time log row for this change (#2376).

## [3.418.0] - 2026-12-30

### Backend

- `teams` has a `sort_order`, and `set_guild_team_order()` saves the order a guild's teams are listed in, for anyone who may rename and archive teams. `team_recruiting_page()` lists teams in that order instead of by name (#2372).

### Project

- New app: Guild settings > Teams has up and down arrows to choose the order teams are listed in. The team switcher and Join us follow it; Join us was A to Z before (#2372).
- Time log row for this change (#2372).

## [3.417.2] - 2026-12-30

### Project

- New app: `###` makes a smaller heading in a news post and in a team's About text. All three heading marks used to come out the same size (#2374).
- Time log row for this change (#2374).

## [3.417.1] - 2026-12-30

### Project

- New app: linking Raid Hub Sync while signed out offers Discord first, then Battle.net, and says to choose Discord if you used the old Raid Hub. Battle.net alone gave someone who had only used Discord a new, empty account (#2370).
- Time log row for this change (#2370).

## [3.417.0] - 2026-12-29

### Project

- New app: the Roster page lists members who have no Member name and no active character, so officers can see and archive them. Raiders don't see the list (#2367).
- New app: on the Archived tab, someone who is still on the team says so and has Archive Member, which also asks whether they're welcome back. Mark not welcome back was offered there before and always refused (#2367).
- New app: Archive Member says what someone loses if this is their only team in the guild (#2367).
- Time log rows for #2358's review and merge and this change (#2367).

## [3.416.0] - 2026-12-29

### Functions

- `discord-settings` can say whether your own connected Discord account is in a guild's Discord server. It never answers about anyone else's account (#2358).

### Project

- New app: connecting a Discord account that isn't in the guild's server shows a warning, in case it's the wrong account. It never stops you from carrying on (#2358).
- Time log rows for #2357's review and merge and this change (#2358).

## [3.415.0] - 2026-12-29

### Backend

- `player_priority_places()` returns where one character stands in each priority list of a season and how long the list is, never who else is in it, so a profile keeps its "#2 of 5" once the priority order closes to other raiders at go-live (#1699).

### Project

- New app: the profile's places in the priority order come from that function. Nothing on the page changes (#1699).
- New app: Priority order health in the reports says when your rank can't see the team's priority order, instead of showing an empty check (#1699).
- Time log rows for #2353's review and merge and this change (#1699).

## [3.414.3] - 2026-12-29

### Project

- New app: connecting Discord always shows Discord's own screen, so you can see which account it is before you authorize. It used to be skipped for anyone who had approved the site before (#2357).
- New app: every Connect Discord button says it uses the account signed in to in this browser and how to switch, and the site names the account once it's connected (#2357).
- New app: the first Discord sign-in after signing out shows Discord's screen too, so you can change accounts (#2357).
- Time log row for this change (#2357).

## [3.414.2] - 2026-12-29

### Functions

- The bot posts a raid night's attendance problems in the team's officer channel. It never had: the function asked for a guild column that doesn't exist (#2353).

### Project

- A new check fails when an Edge Function reads a column its table doesn't have (#2353).
- Time log rows for PR #2354's review and merge and #2353 (#2353).

## [3.414.1] - 2026-12-29

### Project

- New app: every address of the old site opens the matching new page: the team, officer, guild, BoE, calendar and admin pages, their tabs, and the links the bot has posted in Discord (#1105).
- New app: an old link that names no team opens on the reader's own team (#1105).
- Time log rows for #1917 and #2328's review and merge and this change (#1105).

## [3.414.0] - 2026-12-29

### Backend

- `guild_public_name()` gives the public apply pages the guild's current address and name, and nothing else, so they keep working when the guild tables close to visitors at go-live (#2328).

### Project

- New app: signed out or on no team, the sidebar shows only You and Site, with no team switcher (#1917).
- New app: the apply pages say whose teams they list ("Join We Go Again"), and a wrong guild address says Page not found (#2328).
- New app: the public pages, apply pages and invite links no longer read the guild's own tables for someone outside it, ready for #1699 (#1917).
- New app: My profile tells someone on no team to open their invite link (#1917).
- Time log rows for #2347's review and merge, Sync #65, the go-live plan and this change (#1917).

## [3.413.8] - 2026-12-29

### Project

- New app: the invite link asks "Is your name on this list?", with Add myself for anyone whose name isn't, and the Roster says the same (#2347).
- New app: claiming a name asks "Are you Ashblade?" first, on the invite link and the Roster (#2347).
- Help's claim guide says to add yourself when you're not listed, not to ask an officer (#2347).
- Time log rows for #2347 and #2346's review and merge (#2347).

## [3.413.7] - 2026-12-29

### Backend

- Remove claim puts the Member back to how it was before the claim, with its characters, so someone else can claim it. A character the person added themselves stays with them (#2346).

### Project

- New app: someone whose claim an officer removed is told so on the Roster and My profile (#2346).
- Time log rows for #2343's review and merge and #2346 (#2346).

## [3.413.6] - 2026-12-29

### Functions

- An answer for an optional raid night no longer posts to the RSVP changes channel, so a team signing up together doesn't ping the officers once per raider. Regular nights post as before (#2343).

### Project

- New app: the RSVP changes post under Settings > Discord says optional nights don't post (#2343).
- Time log rows for #2341's review and merge, Sync PR 71 and #2343 (#2343).

## [3.413.5] - 2026-12-29

### Project

- New app: Help's Raid Hub Sync section says every officer needs Sync, not one per team (#2341).
- Time log rows for #2339's review and merge, the welcome post's pictures and #2341 (#2341).

## [3.413.4] - 2026-12-29

### Project

- New app: a News post can hold a table, on its page and in the editor's preview. The editor's new Table button types a small one to fill in (#2339).
- Time log rows for the #2333 and #2337 merges, sync #63 and #64, the welcome post draft and #2339 (#2339).

## [3.413.3] - 2026-12-28

### Project

- New app: the Calendar's month shows raid nights, cancelled nights and M+ groups on the greyed-out days of the months either side, so a night on January 1 shows on December's page (#2337).
- Time log row for #2337 (#2337).

## [3.413.2] - 2026-12-28

### Backend

- The export for the loot addon, pasted or through the Sync app, names every raider on the team, not only those with a BiS pick. A raider with no picks now gets the raid leader's sync in game, and any old picks they had are cleared (#2333).

### Project

- The Help guide for `/officer post lineup` shows the lineup post's new look (#2326).
- Time log rows for the #2326 merge, addon #135 and #2333 (#2333).

## [3.413.1] - 2026-12-28

### Functions

- The bot's boss lineup post is easy to read in Discord: the picture shows larger, with raiders in two columns, and lists the swaps by boss number under the ranged. The boss names and what the marks mean are text in the post. A boss nobody is picked for yet no longer makes the whole raid show as coming in for the next one, and a boss with more than six people coming in or going out lists five names and then "+15 more". Lineups already posted change to the new look on their own (#2326).

### Project

- Time log rows for the #2222 merge and #2326 (#2326).

## [3.413.0] - 2026-12-28

### Backend

- Each M+ item in the catalog now says which dungeon it drops in, and each crafted item which profession makes it and whether you need that profession to wear it. All 413 dungeon and 97 crafted items are filled in, and the import fills them for new ones (#2222).

### Project

- The new app's Wishlist tab shows which boss drops each raid item, which dungeon each M+ item is from and which profession makes each crafted one, and says when you need that profession to wear it. A raid BoE says BoE. Every slot lists items in the same order: tier, raid by boss, M+, crafted, then crafted pieces that need the profession (#2222).
- Time log rows for the #2259 merge and #2222 (#2222).

## [3.412.4] - 2026-12-28

### Project

- Performance trends in the new app says it is coming soon, tentatively February 16, and shows a marked example of the report with made-up numbers (#2259).
- Time log rows for the #2295 merge and #2259 (#2259).

## [3.412.3] - 2026-12-28

### Project

- Help in the new app has a Discord commands section: a short guide for each of the bot's commands, with pictures from Discord that open full size when tapped (#2295).
- Time log rows for #2290, sync #43, #2295 and #2324 (#2295).

## [3.412.2] - 2026-12-28

### Project

- Help in the new app’s sidebar always opens the main Help page. A page’s own guide opens from the "Help guide" link under its title, which Loot priority, Import loot, Reassign loot and Reviews now have too (#2324).

## [3.412.0] - 2026-12-28

### Functions

- The Sync app can now get the names of the characters linked to your account, and nobody else's. A later Sync release will use them to show which game account is which (#2290).

### Project

- Time log rows for the addon and Sync work on 2026-12-27 and for #2290 (#2290).

## [3.411.1] - 2026-12-27

### Backend

- On the Priority system, the Sync export's Sidegrade list holds raid items only. Dungeon and crafted items a raider marked Sidegrade are left out, so they leave the addon the next time the Sync app updates it. A pasted import doesn't remove ones already saved there. The marks stay on their wishlist on the site (#2314).

### Project

- Time log rows for addon #127, and for reviewing and merging #2289 (#2314).

## [3.411.0] - 2026-12-26

### Backend

- On the Priority system, the Sync export also carries a raider's sim gain for items they marked Sidegrade, so the loot council can compare them with BiS picks in game. Gains for ranked items are unchanged, and Pass items still send none (#2289).

### Project

- Time log rows for addon #126 and addon #129, and for merging #2288 (#2289).

## [3.410.0] - 2026-12-26

### Backend

- The Sync export carries each raider's sim gains for their other specs too, labelled by spec and apart from their roster spec's, which are unchanged. The addon will show them in game once it reads them (#2288).

## [3.409.0] - 2026-12-26

### Project

- New app: the Audit page shows what only the game knows, from the addon: crests and sparks on hand, the item level each slot upgrades to at the cheaper cost, the Great Vault pick (or what was offered), and the season's bonus rolls. Each says how old it is and whether it was relayed, and a raider without the addon reads "No addon data", not zero (#1444).
- New app: last week's Great Vault on the Audit page uses the item levels the game really offered when the addon sent them (#1444).
- New app: the M+ runs on an opened raider sit on one line again, and the Great Vault tab says "bosses" (#1444).

## [3.408.0] - 2026-12-26

### Backend

- For a team on the Wishlist loot system, the RCLootCouncil export carries each raider's BiS or Sidegrade mark and note for each item, and who already has it, with no ranks. Other teams' exports are unchanged (#1564).

### Project

- New app: on a team using the Wishlist loot system, the Priority page lists who wants each item, BiS then Sidegrade, with their notes and what they already have. Nobody is ranked, and there is no order to set. Switching back to Loot priority brings the saved orders back (#1564).
- New app: a raider's profile on that team shows their BiS and Sidegrade marks without a place in line (#1564).

## [3.407.0] - 2026-12-26

### Backend

- The database remembers which Discord message is an M+ group's card, and marks the card for an update when someone joins or leaves the group or it is deleted (#2304).

### Functions

- A new M+ group posts a card in the team's M+ groups channel: the dungeon and keys, when it starts, the note, who is in it, who it still needs, an Ask to join button and a link to the group. The bot keeps it up to date as people join and leave, says when the group is full or has started, and removes it when the group is deleted (#2304).
- The M+ reminder message leads with the time, as in "Your M+ group: 7:00 PM (in 30 minutes)", so it still reads right when it is opened late (#2304).

### Project

- New app: the M+ groups post on Settings > Discord describes the card (#2304).

## [3.406.1] - 2026-12-26

### Project

- New app: on a raid night's page, Rename this night, Cancel this night and Remove this extra night are buttons instead of links (#2306).

## [3.406.0] - 2026-12-26

### Project

- New app: a ⇄ beside a raider's name on a night's boss lineup changes their spec or character on every boss they're in for at once. Bosses they sit out stay as they are, and a raider who is out for every boss is put in for all of them (#2305).
- New app: a long tag beside a name on the boss lineup, such as "Leaving early", shortens before the name does (#2305).
- New app: the window for picking what a raider plays has room around its buttons and its no-alts line (#2305).

## [3.405.0] - 2026-12-25

### Functions

- `/mplus start` asks for the day and the time in two boxes. The day box lists the coming week and the time box every half hour from noon to 11:30 PM; any other day or time can be typed (#2302).
- A day or time from those lists can be edited or typed out and is still read. A time in another time zone, or a weekday that doesn't match its date, is refused (#2302).

## [3.404.0] - 2026-12-25

### Functions

- `/officer` commands no longer ask which team when you can use them on only one of the server's teams. Someone who can use them on several is still asked, and someone who can't use them on any is told so (#2294).

## [3.403.1] - 2026-12-25

### Backend

- A raider clearing their RSVP on the site or from the Discord signup sheet is now sent to the team's RSVP changes channel. Clearing with no answer set sends nothing (#1922).

### Functions

- The RSVP changes post says what a raider cleared and where it leaves them, for example "cleared their Absent for 2026-11-26 (back to Present)" (#1922).
- Posts made within the same minute go out in the order they happened (#1922).

## [3.403.0] - 2026-12-25

### Backend

- The database keeps each raider's M+ reminder time, and whether the bot's last direct message to them got through. Starting a group and asking to join follow the same rules on the site and in Discord (#1889).
- On a team with M+ turned off, nobody can start a group or ask to join one any more (#1889).

### Functions

- New Discord commands: `/mplus start` starts an M+ group and `/mplus find` lists your team's groups with a button to ask to join. They are the same groups as on the site (#1889).
- The bot messages you before an M+ group you're in starts, at the time you picked, with the dungeon, the keys and who's in it (#1889).
- A new M+ group posts one line in the channel your team picks, with a link to ask to join (#1889).

### Project

- New app: Remind me on Discord when you start or join an M+ group, 15 or 30 minutes, 1 hour or 2 hours before, changed or turned off from the group. It says so when the bot can't message you (#1889).
- New app: Discord settings has a channel for new M+ groups (#1889).

## [3.402.0] - 2026-12-24

### Backend

- The database keeps a team's sims reminder: its channel, days, time and time zone (#1891).

### Functions

- The bot can post a reminder that tags the raiders with no sim or an out-of-date one, on the days and at the time a team picks. When nobody needs one, it posts nothing (#1891).

### Project

- New app: Settings > Loot > Sims has a Discord reminder card, and Discord settings lists the reminder with the bot's other posts (#1891).
- New app: with "Need one per difficulty" off, an up-to-date Normal sim counts on the Priority page's Missing sims list when the team needs Normal, as the setting says (#1891).

## [3.401.0] - 2026-12-24

### Backend

- Sims added on the site and in Discord are saved by the same rules, in one function; nothing changes on the site (#1891).

### Functions

- New Discord command `/raider sim`: paste a Raidbots droptimizer or QE Live upgrade report link and it lands on your profile, checked by your team's sim settings as on the site. The reply shows your three biggest upgrades at each difficulty and when the sim goes out of date (#1891).
- `/raider me` lists your saved sims and which are out of date (#1891).

### Project

- The app and the bot now share one copy of the sim rules (#1891).

## [3.400.0] - 2026-12-24

### Backend

- BoE finds reported on the site and in Discord are saved by the same rules, in one function; nothing changes on the site (#1745).

### Functions

- New Discord command `/boe found`: report a BoE you found without leaving Discord. Pick the item from this season's BoEs, its track and upgrade rank, and optionally which of your characters found it, a note, and whether your cut goes to the guild. It shows on the BoE page and gets the usual post in the guild's BoE channel (#1745).

## [3.399.0] - 2026-12-24

### Backend

- Mark Received reports from the site and from Discord are saved by the same rules, in one function; nothing changes on the site (#1744).

### Functions

- New Discord command `/raider received`: mark an item you got outside a guild raid as received. The item box lists your own wishlist items before you type, then searches every item this season. As on the site, it counts right away unless you pick Other or the note mentions a raid, which go to your officers (#1744).
- `/raider` commands no longer ask which team when you are on only one of the server's teams (#1744).

### Project

- The revamp time log is caught up through 2026-12-24.

## [3.398.1] - 2026-12-24

### Project

- The nightly database backup no longer fails when GitHub runs it in a US West (Oregon) data center: the upload to storage now names its own region. This is what stopped the backups on 2026-12-18, 12-19 and 12-24.

## [3.398.0] - 2026-12-23

### Backend

- The Sync app's export now carries each raider's sim gain per item and track, the same number the Priority page shows: everyone with a sim on a Council with sims team, ranked raiders on the Priority system, with who is out of date. The pasted `/rcpl import` string is unchanged (#1991, #2242).

### Project

- A test checks the export's sim gains against the Priority page's own rules on a seeded team (#1991).
- New app: `gearLevels()` moves from `useSims.ts` to `simSettings.ts`, beside the out-of-date rule it feeds, so the RLS tests can load it without the app's packages (#1991).

## [3.397.6] - 2026-12-23

### Project

- New app: Help is reordered (Bringing your guild here moves up, Still stuck sits just above the guides list at the end), officer jobs always show under a grey label instead of behind a checkbox, links are orange with an arrow and turn white on hover, Common questions sit in two columns, and How Loot priority works now says what Loot priority is (#2281).

## [3.397.5] - 2026-12-23

### Project

- New app: Settings > Loot lets the team leader pick **Council with sims** (officers decide, with each candidate's sim gain shown in the voting window). The Sync export does not carry the gains yet (#2242).

## [3.397.4] - 2026-12-23

### Project

- New app: in Recruiting settings, Who you are looking for now says what Any [role] and Set all each do, and the priority dropdowns sit beside the spec name instead of at the right edge (#2276, #2277).

## [3.397.3] - 2026-12-22

### Project

- New app: the Wishlist completeness report reads the season Season View is on, so a team that opened the next season for wishlists no longer sees its raiders as not started.

## [3.397.2] - 2026-12-22

### Project

- New app: Help has an officer guide for setting the loot priority order, from Build every order through Review and Save priority to the string for the addon.

## [3.397.1] - 2026-12-22

### Project

- New app: Help's **Download Sync** button fetches the Sync setup program (`WGA-Raid-Hub-Sync-Setup.exe`), which installs Sync with a Start menu entry and an uninstall, in place of the plain exe; the install steps on Help say the same (#2272).

## [3.397.0] - 2026-12-22

### Backend

- The loot council export (`build_rclc_export()`) says which team it is for, as `team: { id, name }`, so the addon can keep each team's priority data apart instead of mixing a second team's paste into the first (addon #99). Both site export buttons and the Sync app carry it; an older addon ignores it.

## [3.396.12] - 2026-12-22

### Project

- New app: connecting a Battle.net that is already on another account, from a join or apply page, now says what to do instead of showing a raw error. The refusal is no longer reported to Sentry as an error (#1748).

## [3.396.11] - 2026-12-22

### Project

- New app: the officer menu's Attendance item is now a plain link to Manage attendance. It no longer opens to a list, and Scores, a page that was never going to be built, is gone. Attendance numbers are on Roster and each profile (#1491).

## [3.396.10] - 2026-12-22

### Backend

- Items get `has_effect` and `has_socket` flags from Wowhead: an Equip or Use line (a raid's own damage-taken line doesn't count), and a socket, which on a ring or neck is the extra one a rare one drops with. Filled in for the MID2 and MID3 raids' weapons, armor, rings and necks (23 of 302 with an effect, 1 with a socket). A new `team_rare_items` table keeps an officer's Rare or Not rare tag on an item, per team and season, stamped with who set it. Officers with loot view read it; officers who manage loot change it through `set_rare_item()`, which writes the audit log. `scripts/fetch-item-effects.js` writes the flag for a new raid. Part 3 of #2231.

### Project

- New app: on the team plan, the Loot priority order editor has a "Rare item" box. An item with an effect, or a ring or neck with an extra socket, is ticked as a suggestion; an officer can tick or untick any item (trinkets and tier tokens are theirs to tag), and "Use the suggestion" goes back. Build every order now does rare items first, then weapons, trinkets and tier, so rare items get the even spread of #1 spots before anyone's count grows. Part 3 of #2231.
- New app: the order editor's count of other #1 spots now splits saved from built, for example "#1 on 1 saved, 4 built".
- Tests for the Rare tag's access rules and the effect script, and the decision log entry.

## [3.396.9] - 2026-12-21

### Project

- New app: on the team plan, Loot priority's Unmanaged tab has a "Build every Heroic order" (or Mythic) button. It fills in an order for each item with no order yet on that track, weapons, trinkets and tier first, and spreads out the #1 spots: each item's #1 goes to whoever in line is #1 on the fewest items so far, counting orders already saved, with ties to the higher spot. Items only tanks or only healers are in line for don't count. The orders load unsaved (Kat's pick), each item showing "built, not saved" with a Review button, so an officer checks and saves each one; items already set or open unsaved are left alone. Uses role lines when the team has them on. The order editor also shows, on each raider's row, how many other items they are #1 on (saved, or built and not saved), so a #1 moved up to even out the counts can be seen. Part 2 of #2231.

## [3.396.8] - 2026-12-21

### Backend

- The Sandbox's 20 fake raiders get a full wishlist for the season the Sandbox has open (MID3), so the priority tools can be tested on it: a BiS pick in every slot they can use (tier tokens, rings, trinkets, a weapon their class can wield and an off-hand with a one-handed one), with Sidegrade and Pass marks on the second and third choices. No priority lists are saved for them, so the new picks show on Priority > Unmanaged. MID2 wishlists, the real testers and other guilds are untouched. #2263.

### Project

- Test for the Sandbox wishlists migration, and its entry in the database decision log.

## [3.396.7] - 2026-12-21

### Project

- New app: a team on the team plan can rank tanks, healers and damage dealers each against their own role in Suggest order. Settings > Loot > How priority is worked out has a "Tanks and healers" switch; with it on, the role lines share an item's spots by headcount among the raiders who marked it BiS (3 tanks and healers out of 10 get about 3 of every 10 spots, spread out) instead of sitting behind every damage dealer. Bench and trial raiders, and the tier-token order, still come first as before. The raider FAQ says so. First part of #2231.

## [3.396.6] - 2026-12-21

### Project

- New app: the Unclaimed report no longer lists someone twice when an officer entered a Member and gave them a character nobody has claimed yet. They show once, under the Member's name, with the character's spec and class color, and the count at the top matches the rows.

## [3.396.5] - 2026-12-20

### Project

- New app: the roster's Archived tab has tinted "Archived raiders" and "Across the guild" headings, like the other section headings, and the actions column has an Actions heading. Someone with several archived characters now shows as a band with their Member name and "N characters", then one row per character with its own archived date, reason and Re-add button, instead of one indented row sharing the newest date. The Member name leads, then the nickname, then the character.

## [3.396.4] - 2026-12-20

### Project

- New app: section headers are no longer a flat grey bar. They are a blue tint that fades out to the right, with a blue edge, so sections still stand apart. Table column headings are now small blue capitals over a blue line, so they no longer blend into the rows. The smaller tables (character picker, rank grid, history, Boss, priority scoring, pulls, recruits, BoE, settings roster), the roster's role rows, the lineup group rows and the calendar's weekday row follow the same look. The two lineup grids with narrow boss columns keep their headings. On the Audit page, each role's row is one compact line with the tint across it, the thin column lines no longer cut through it, and the tier letters, the Issues heading and the average show the app's own hover text. The Great Vault heading for dungeons now reads M+ so the three columns are an even width.

## [3.396.3] - 2026-12-19

### Project

- New app: in an officer's Settings menu, Viserio now sits after Season instead of after Discord.

## [3.396.2] - 2026-12-19

### Project

- The old Discord bot's code is gone from the repository: `bot/`, its workflow, its Dependabot entry and its labeler rule. Its commands, buttons and posts already run as Edge Functions, and its processes were stopped. Nothing changes for raiders or officers. The change classifier and the version stamper now know three shipped pieces (frontend, backend, functions) instead of four, and `version.json` no longer has a bot piece (#999).

## [3.396.1] - 2026-12-19

### Project

- New app: the content security policy is enforced. The browser now refuses any load from a site not on the policy's list, and still reports it to Sentry. A week of report-only reports and a walk-through of the preview showed nothing from the app's own pages (#2164).

## [3.396.0] - 2026-12-19

### Backend

- A team on the team plan can change the numbers behind Suggest order: the score mix, what a raider with no sim scores, healer and tank weights, copies already owned, and the order tier tokens go in. `generate_priority_order()` takes the sim gains from the page; every other caller keeps today's numbers (#1566).

### Project

- New app: Settings > Loot shows those numbers. A team on the plan edits them, with Save only when the shares add to 100%; a team off the plan sees the defaults greyed out. Suggest order on the Priority page uses them (#1566).

## [3.395.3] - 2026-12-18

### Project

- New app: Help plays the raider and officer video tours, for anyone, signed in or not. Nothing loads from YouTube until someone presses play (#2135).

## [3.395.2] - 2026-12-18

### Project

- New app: on the Wishlist, the slots run down the left with a dot for BiS, passed or empty, as on Loot priority. Sims are a bar on the right of a wide window, and one line above the slots on a smaller one that opens in place. Where the wishlist stands and the rules are one line each (#2225).

## [3.395.1] - 2026-12-18

### Project

- New app: a raider's own wishlist is on the season their team has open, whatever Season View shows, so they can fill in Season 3 while Loot priority stays on Season 2. Someone who signed up but isn't on the roster yet edits the season they signed up for (#2204).
- New app: Settings > Season and Loot priority say when wishlists are open for a season Loot priority isn't showing (#2204).

## [3.395.0] - 2026-12-18

### Backend

- A team has wishlist editing open for one season at a time. Opening a season closes the one that was open and ends every raider's individual unlock on the team, and the audit log shows both (#2206).
- An individual wishlist unlock opens the live season only, and only while the team has no season open. One can't be given while a season is open (#2206).

### Project

- New app: Settings > Season says which season is open, what turning another one on will close, and what it closed. Finished seasons are no longer offered (#2206).
- Time log: today's rows for #1597, #2207, #2116 and #2183 corrected from the session record (#2206).

## [3.394.9] - 2026-12-18

### Project

- New app: Help has guides for importing the night's loot, clearing waiting reviews and fixing a drop given to the wrong person, each with steps, a "Take me there" button and pictures. The raid week list links to all three and no longer has a "guide coming" line (#2183).

## [3.394.8] - 2026-12-18

### Project

- New app: Help has a Raid Hub Sync section with a Download Sync button, the install steps and the "Windows protected your PC" warning, and General settings links to it with "Get the Raid Hub Sync app" (#2116).

## [3.394.7] - 2026-12-18

### Functions

- `/officer nudge-missing` no longer DMs a raider for a missing BiS source link, which the new app has no form for. It asks only for a wishlist, or for BiS picks missing from one, and its description no longer mentions the link (#2207).

### Project

- Time log rows for #1597 and #2207 (#2207).

## [3.394.6] - 2026-12-18

### Project

- New app: the BoE sale dialog can record a sale to a guild member. It asks for the auction house price and the buyer, previews what they pay (the guild's rate, rounded down to 1,000g), and Awaiting Payout and History show the buyer and auction house price on those rows (#1597).

## [3.394.5] - 2026-12-18

### Backend

- Everyone on a roster with a character has a Member. The 48 people on Phoenix, Hellfire Rollers and Immolation who had none are given one, named after their main's nickname or the character itself, and anyone who joins or gets a character from now on is given one then (#2201).

### Project

- New app: raiders already on the roster no longer see "You don't have a Member yet" on the Roster page (#2201).
- The database tests run three files at a time on every machine, as they already did in CI, which stops the "deadlock detected" failures on machines with more cores (#2201).

---

## [3.394.4] - 2026-12-18

### Backend

- A loot import that meets a name nobody on the team has marks the placeholder it makes as loot-only, and the ones past imports made are marked too. The mark goes when the character joins the roster or is linked to a member (#2196).

### Project

- New app: the Roster's Archived tab lists only people who were on the roster. Names that only ever got loot (PUGs, fill-ins from other teams, old alts) are left out, and still show in loot history (#2196).

---

## [3.394.3] - 2026-12-18

### Project

- New app: the Roster's Archived tab shows one row per member instead of one per character, and its count counts members. The character archived most recently leads the row, with its date and reason, and their other archived characters are listed under it. Each character keeps its own Re-add button (#2197).

---

## [3.394.2] - 2026-12-18

### Project

- New app: an officer archives a Member from the Player settings panel (an Archive section at the bottom, saying how many other characters go with them), no longer from the row's "..." menu. The button and the dialog now say plainly that Archive takes them off the roster and keeps their loot, attendance and history, and is not a delete (#2199).

---

## [3.394.1] - 2026-12-18

### Project

- New app: the Roster's Player settings panel no longer shows an empty band and a line above its first section after a Settings page has been opened in the same visit (#2198).

---

## [3.394.0] - 2026-12-17

### Backend

- BoE: when a sale is recorded on the older find from a newer find's Record Sale, the newer find goes back from Listed to Found in the same step, ready for its next listing. Its listing history is kept, and Undo Sale on the older find leaves it at Found (#1519).

### Project

- New app: the Record on older find button passes the row it started from, so the newer find no longer stays Listed after its listing sold (#1519).

---

## [3.393.3] - 2026-12-17

### Project

- New app: on the calendar, each raid night shows the picture of the season's raid behind it (a day with one night is filled by it), Saturday and Sunday sit a shade apart, and the date numbers are bigger and bolder. A raid Blizzard has no picture for yet shows the expansion's key art instead (#2192).

---

## [3.393.2] - 2026-12-17

### Project

- New app: the numbers above the roster (roles, item level, armor) sit in one bordered band with three labeled sections, so they no longer look out of place. On a phone the sections stack (#2189).

---

## [3.393.1] - 2026-12-17

### Project

- New app: every other row in tables, and in the attendance night list and the fairness report lists, gets a faint shade so a line is easy to follow across a wide table. Works in dark and light mode, and row hover and rows with their own color show on top (#2154).

---

## [3.393.0] - 2026-12-17

### Project

- New app: Terms, Privacy and Cookies pages, readable without signing in, linked at the foot of the sidebar and the front page (part of #1527).
- `docs/revamp-time-log.md` has the merge of #2186 and this change.

---

## [3.392.3] - 2026-12-17

### Backend

- Marking a report as an alt run also excludes its night from attendance, unless another report that night is the team's raid; marking it back brings the night back (#2169). Statuses are kept, and a night excluded by hand stays excluded. Nights already marked as alt runs are excluded too.

### Functions

- The attendance refresh leaves excluding a night to the database, so it can't put back an exclusion an officer just cleared (#2169).

### Project

- Manage attendance updates its Needs a look count and says what an alt run does to attendance (#2169).
- `docs/revamp-time-log.md` has the merge of #2185 and this change.

---

## [3.392.2] - 2026-12-17

### Project

- Manage attendance's night picker starts every night with its date, so two reports with the same title can be told apart (#1895).
- `docs/revamp-time-log.md` has the merge of #2184 and this change.

---

## [3.392.1] - 2026-12-17

### Functions

- Fixing who a Member is in Viserio removes the copy the Raid Hub had added, so nobody is left in Viserio twice (#2125). Someone Viserio already had is never removed. If Viserio refuses, the match stays as it was and the officer is told.

### Project

- The match dialog on Settings > Viserio says when picking someone else removes a copy added from here (#2125).
- `docs/revamp-time-log.md` has the merge of #2182, the Phase 3 check and this change.

---

## [3.392.0] - 2026-12-16

### Frontend

- Team home shows the raider and item counts in its header, beside the season, so Raid progression and Calendar start at the top of the page (#2048).
- Team home has a Next raid night block under the Calendar: the date, time, difficulty and how many are available (#2048).

### Project

- `docs/revamp-time-log.md` has the review of #2180 and this change (#2048).

---

## [3.391.0] - 2026-12-16

### Backend

- Each guild has its own Discord channels for BoE finds and sales, picked from the servers its teams already use (#1087). They were two secrets that only someone with the Supabase dashboard could change.
- A BoE finder's name is only looked up in their own guild, so a sold post can't ping someone with the same name in another one (#1695).

### Functions

- BoE found and sold posts come from the WGA Raid Hub bot, with its name and picture instead of "BoE Sales", in the channels the guild picked (#1087). The text and the ping are the same, and a post whose channel is off, or in a Discord server none of the guild's teams uses any more, goes nowhere.
- Every guild's sales can post, not only We Go Again's, and the sold post names only that guild's BoE managers (#1695).
- `boe-sold-webhook` refuses the same bad ids `boe-webhook` does (#1087).
- `discord-settings` lists a guild's channels for those posts and sends a test message (#1087).

### Project

- In the new app, Guild settings has a Finds and a Sales channel under BoE sales, each with a Send a test button (#1087).

## [3.390.1] - 2026-12-16

### Project

- In the new app, tier pieces carry a Tier tag on wishlists and on the profile's loot priority list, beside the M+ and Crafted ones (#2177). A long item name there wraps beside its tag.

## [3.390.0] - 2026-12-16

### Backend

- When signups close by themselves at season start, the close queues one Discord notice for the team's officer channel (#1613). Closing signups by hand queues nothing.

### Functions

- `discord-bot-webhook` posts that notice: who joined the roster, who changed character, who was archived for not signing up, and any signup left for an officer. It pings the team's role only when a signup is waiting (#1613).

### Project

- In the new app, Settings > Discord names the notice "Signups closed" under Latest posts (#1613).

## [3.389.1] - 2026-12-16

### Project

- `scripts/fetch-items.js` also writes each class's tier pieces and which token becomes which piece, read from the game's own data, so one file loads all of a raid's loot (#1988). Season 3's 65 pieces are in, and a run stops if any class or slot is missing. It replaces `fetch-tier-resolved-items.js`, `generate-tier-token-map-sql.js` and `items-csv-to-sql.js`.
- The Fabled Titan Framework from Mythic Xal'atath is in the Season 3 catalog, so a loot import recognizes it. Its slot is Fabled, so it is never on a wishlist or ranked: officers choose who gets it (#1988).
- The new-season runbook covers tier tokens and the Fabled drop in the raid loot step (#1988).

## [3.389.0] - 2026-12-16

### Backend

- Midnight Season 3's raids (The Worldcore and The Gearhold), their nine bosses and its eight Mythic+ dungeons are on file, before the season has a date (#2003). They carry Warcraft Logs' live ids from the start, so nothing about them changes on launch day.
- `scripts/fetch-items.js` reads a season's raid loot from the game's own Adventure Guide data instead of Wowhead's zone page, and writes one file with the items, their bosses, icons, stats and the bosses whose Mythic loot drops at 9/6. It replaces `scripts/item-bosses-sql.js` and the hand-checked spreadsheets.
- `scripts/dungeon-items-sql.js` finds items that are only on the PTR, marks them as PTR, clears the mark when it is run again after launch, and leaves out cosmetic helms. Season 3's dungeon loot list is in `scripts/season-items/MID3-dungeons.txt`.
- `scripts/fetch-boe-items.js` finds BoEs that are only on the PTR. The Worldcore's one likely BoE so far, a neck, is in `scripts/boe-names/midnight-s3.txt`, with eight possible ones noted but not loaded.

### Project

- In the new app, the name of an item that is only on the PTR links to the Wowhead site that has Season 3's items (#2003).
- `/wgaloot` lists Season 3's dungeons (#2003).

## [3.388.0] - 2026-12-16

### Functions

- `discord-settings` offers a team the Discord servers its guild's other teams already use, instead of checking every server the bot is in (#1728). It also finishes adding the bot through Discord's own server picker, and refuses when the Discord account used there isn't the one connected to the person signed in.

### Project

- In the new app, Settings › Discord shows the server another team in the guild already set up, with one click to use it (#1728). The guild's first team, or a team that wants a different server, adds the bot on Discord's own page, picks the server there and comes back with it saved.

## [3.387.0] - 2026-12-15

### Backend

- Staff have ranks (#1520): Site Owner (one only), Admin, Moderator and Support. Today's two site admins become the Owner and an Admin. New Staff join by a one-time invite link that an Owner or Admin makes (it works once and lasts 24 hours), accept by signing in with Battle.net or Discord, and wait for an Owner or Admin to approve. Only the Owner invites or approves an Admin. Each step is in the audit log, and Staff can be removed at once, including someone who never linked Discord.
- Linking Discord to a Battle.net sign-in no longer fails when the Battle.net person held a Staff rank, a guild rank or a review; they move to the person kept, and the Owner rank goes with them.

### Project

- In the new app, Site admin lists Staff with their ranks, makes invite links, and approves or turns down people who are waiting. Adding someone by Discord ID is gone there. The invite link opens a page where the person signs in and accepts.

## [3.386.0] - 2026-12-15

### Project

- In the new app, the sidebar no longer folds its sections away on a short window (#1983). Every section stays open and the sidebar scrolls instead, so the Site links at the bottom are always reachable.

## [3.385.0] - 2026-12-15

### Project

- In the new app, My profile has a new look with far fewer boxes (#1769). Item level, attendance, tier pieces and items this season sit under your name on every tab. Your week puts the Great Vault beside M+, raid and crests. **BiS List & Loot priority** now comes before **Equipped gear**, both are real tables, and they sit side by side on a wide screen. On a phone each BiS pick stacks, so its status is no longer cut off.
- Equipped gear shows each item's icon and its Wowhead tooltip, like the BiS list. The M+ and Crafted tags have their own colors.
- Links to Warcraft Logs, Raider.IO and the Armory are now icons, on profiles, Guild home, Boss pulls and the recruit panel.
- A team can add its Viserio link under Settings, General. It shows as an icon on the team's card on Guild home.
- Fixed: the Help guide link on My profile ran into the character's name.
- Loot priority has the same new look (#1769): no boxes, with the slots down the left, that slot's items beside them, and the picked item's order on the right. Each slot shows how many of its items need a look. On a wide screen the raiders who could be added sit beside the order. Unmanaged, Contested, Notes, Missing sims and Scoring match.
- On Loot priority, clicking an item's name in the list opens its order instead of Wowhead. Wowhead's tooltip still shows there, and the open item's title still links to it.
- Item stats (Crit, Haste and so on) show as tags on Loot priority and the Wishlist.
- The Calendar has the same new look (#1769): the month is lines instead of boxes, with today marked by name. On a raid night your answer and your bosses run down the left, with the number coming and everyone out or late at the top of the roster. The bosses you sit out are crossed out.
- Tonight's lineup and Default lineup are one joined-up table instead of a box per cell. Raiders show their spec icon without the spec name beside it; hover the icon to see the name.
- Pages now use the full width of the window instead of stopping partway across. Forms and long text keep a readable width.
- Every other page has the same look (#1769): a shaded strip for each heading and lines between rows instead of boxes. On phones most tables show each row as a short block instead of squeezing or scrolling sideways.
- Settings lists each setting on its own row, and text boxes are easier to spot. Recruiting is a list of sections, and a schedule note and the number of alts expected are optional there, so leaving them blank no longer reads as unfinished.
- **Target roster sizes** is gone from Settings. The signup form tells a tank or healer when 2 tanks or 5 healers have already signed up.
- Creating a guild and its first team is one page, and joining is a set of steps down the page.
- Guild home lists the teams in one table. Team Home shows progression boss by boss beside a bigger calendar. The front page leads with its logo and pictures.
- Recent loot on team Home and Items received on the profile show Wowhead's tooltips.
- "Ask to raid on this one" on the profile is a button.
- The Roster is one table, and the loot fairness report is one list.
- Streams puts whoever is live at the top. Officers show one to a row.
- Sign up shows who else is playing your class beside the form. Reassign loot lists raiders in columns, and Import loot shows the paste box and its preview side by side.
- Join us gives each team its own section, with raids, progress and what it is looking for side by side.
- The prompt to connect Battle.net or Discord is a slim strip instead of a card.
- Help has the same strips, its guide pictures show the new pages, and the **Mark attendance** guide now describes the hourly refresh.
- Fixed: the Warcraft Logs, Raider.IO and Armory icons on a recruit's record were stacked instead of in a row.

## [3.384.1] - 2026-12-15

### Project

- In the new app, the recruiting settings checkbox under "How you raid" now reads "We run splits" instead of "Raids are split into groups", which didn't say what a split run is.

## [3.384.0] - 2026-12-15

### Project

- In the new app, a page's help guide now opens beside it (#1972). Each page that has a guide shows a **Help guide** link under its title, and the sidebar's Help opens the same guide. A page with several guides lists them to pick from, and officer-only guides show to officers only. Pages without a guide still send Help to the Help page.

## [3.383.1] - 2026-12-14

### Project

- In the new app, creating a guild now takes you to its Guild settings, with a message that offers **Make an invite link** (#1708). Creating a team already opened that team's General settings.

## [3.383.0] - 2026-12-14

### Frontend

- The new app sends security headers on every page (#1412). These include a content policy listing the only sites it may load from or connect to, HTTPS-only, no framing by other sites, a referrer policy and a permissions policy. The content policy only reports for now, to Sentry, and is enforced after a clean week. Nothing changes for anyone using the site.

### Project

- `tests/ci/app-headers.test.js` fails when the app names an outside site the policy doesn't list, and the new app's browser suite serves the build with the policy enforced (#1412).

## [3.382.1] - 2026-12-14

### Functions

- Send to Viserio fills every boss even when someone in the lineup isn't in the Viserio setup (#2162). They are left out of each list and named once: "Not in this Viserio setup: Aeglos, Glizzygary. Add them in Viserio, then send again." Before, one missing name made every boss list fail, with the same error repeated for each boss.

## [3.382.0] - 2026-12-14

### Frontend

- The new app signs in with PKCE (#1413). After Battle.net or Discord, the address carries a one-time code that only this browser can swap for the session, instead of the session's tokens themselves, which could end up in history, a screenshot or a browser extension. Nothing changes for the person signing in. The current site keeps its sign-in until it retires.

### Project

- `npm run dev:login` also prints a link for the new app on localhost:5174, which the app's development build verifies, since a PKCE app refuses the old link (#1413).

## [3.381.1] - 2026-12-14

### Project

- The new app shows its version (for example "v3.381.1") on the News item in the sidebar, so a bug report can say which version it was on (#1314).

## [3.381.0] - 2026-12-14

### Frontend

- On the new site, a tab left open across an update now says "A new version of WGA Raid Hub is out. Reload to get it." with a Reload button, instead of failing on a page that asks for something the update changed (#1632). It checks when you come back to the tab, every five minutes and when something fails to load, and never reloads by itself.

### Project

- The new app imports `build-identity.ts` with its extension, so Vite stops warning about it (#1632).

## [3.380.1] - 2026-12-14

### Project

- The new app's build writes its own `version.json` (the repository's, copied) and `build.json` (the commit and build time), and serves both under `vite dev` (#1312). The app knows its version as `__APP_VERSION__`, the Deploy run prints the app's `build.json`, and Sentry releases are named `wga-raid-hub@<version>+<short commit>`.

## [3.380.0] - 2026-12-14

### Frontend

- On the new site, the profile links in the bot's reminder messages open your own profile on the right tab, signing in first if needed (#1656). A tab the new site does not have opens the profile's first one.

### Project

- Browser tests for the old profile links, and time log rows (#1655, #1656).

## [3.379.0] - 2026-12-14

### Backend

- Officers now get at most one new-signup message a day per team, at 9 PM Eastern, listing everyone who signed up since the last one (#1655). Edits add no one, a quiet day posts nothing, and a message that fails to post is sent the next night. Signups from the new site, which posted nothing before, are included.

### Functions

- `discord-bot-webhook` builds the daily list: each signup's character, class, spec, role, off specs, backup tank or heal, Discord name, main swap, time and notes (#1655).

## [3.378.0] - 2026-12-14

### Backend

- A BoE can now be recorded as sold to a guild member (#1593). A raider may buy a BoE from the guild for 60% of what it would sell for on the auction house, rounded down to the nearest 1,000g, and the finder still gets their cut. The officer records who bought it and the auction house price, and the hub works out what they pay; no auction house fee is taken, and the finder's cut is figured on the auction house price, never more than what came in. An item that would sell for 190,000g goes for 114,000g: 38,000g to the finder and 76,000g to the guild bank. The 60% is a guild setting beside the finder's cut settings, and each sale like this keeps the rate it used. Every earlier sale is marked as an auction house sale. The sale dialog (#1597) and the Discord post (#1594) follow.

### Project

- The BoE database tests cover sales to a guild member: the splits and the rounding, each refusal, the rules on the table, the rate setting, Undo Sale and the audit entry. The officer walkthrough, the RLS notes, the schema reference and the decisions log describe the new kind of sale.

## [3.377.0] - 2026-12-13

### Backend

- Crafted items now belong to the expansion instead of a single season (#1335), so the crafted list no longer has to be loaded again each season. The crafted items already loaded for Midnight Season 2 are offered in Season 3 too.

### Project

- The crafted list script and the season catalog report follow the expansion (#1335). New app: wishlists offer a crafted item in every season of its expansion.

## [3.376.0] - 2026-12-13

### Backend

- One set of team switches (#2021): We Go Forever's "no attendance or loot" setting is now its Loot and Attendance switches, the same ones a team leader sets, and the old team column is gone. With Attendance off, a raider's old nights still follow them to a new main.
- A guild can turn its BoE sales page off (#2021).

### Project

- New app: Settings > General gets the team's feature switches: Loot, Attendance, Bench and lineups, Received item requests and M+ (#2021). A part a team turned off leaves the menu, Home, profiles and the Calendar, and its address says the team doesn't use it. Immolation's switches carry over as they are. Guild settings gets the BoE sales switch.

## [3.375.0] - 2026-12-13

### Backend

- Medical Leave is gone (#1986): every night marked Medical Leave is now Extended Leave, which counts the same, so no attendance percentage changes. The current site still offers Medical Leave, and saving it there is refused.

### Project

- New app: the last traces of Medical Leave are removed from Attendance and Settings (#1986).

## [3.374.0] - 2026-12-13

### Backend

- Performance, attendance and priority scores are stored out of 100 instead of 10 (#1554): an 84th-percentile parse is 84, not 8.4. Existing scores were converted, and Suggest order comes out in the same order. The current site still reads scores out of 10, so they show there 10 times too big.

### Functions

- `wcl-sync` saves performance scores out of 100 (#1554).

### Project

- New app: the Scoring tab and Suggest order show the stored scores with no conversion (#1554).

## [3.373.0] - 2026-12-13

### Backend

- Wishlist marks are now BiS, Sidegrade or Pass (#1553). Every 2nd Choice and Catalyst Only mark became Sidegrade. Suggest order ranks only raiders who marked an item BiS. The RCLootCouncil export also lists, per item, the Sidegrade raiders who are not ranked, so the loot council can still favor them over a Pass; older addon versions ignore the new list.

### Frontend

- Current site: the wishlist offers BiS, Sidegrade and Pass, without 2nd Choice and Catalyst Only (#1553).

## [3.372.1] - 2026-12-13

### Project

- New app: on Settings > Discord, the Activity list names main change requests and leave notices instead of showing "undefined" (#2137).

## [3.372.0] - 2026-12-12

### Backend

- Every character on a roster now belongs to a Member (#1485). A character nobody has claimed sits under an unclaimed Member named after it (`players.name_id`). Whoever claims that Member, or is assigned it, gets the character with its attendance and loot history. A raider who claims the character itself gets its Member too. Today's unclaimed characters (most of Immolation's roster, and the Sandbox's fake raiders) get theirs in the migration. Any made later on the current site get one as they are made. A Member that still carries a character can't be deleted.

### Project

- New app: on the Roster, a character nobody has claimed shows its unclaimed Member's name with the usual menu (Claim, and for officers Edit and Assign). Delete is hidden until the character comes off the roster (#1485).

## [3.371.1] - 2026-12-11

### Project

- New app: a raider's BiS List & Loot priority no longer shows an item twice when it was also picked BiS for another season, such as the same item on next season's wishlist (#2127).

## [3.371.0] - 2026-12-11

### Backend

- Where Send to Viserio puts a raid night's lineup is now the team's choice (#1514, part 3 of 3): one Viserio setup per raid night ("Tue Dec 15 Heroic", the default), or one per difficulty ("WGA Raid Hub Heroic" and "WGA Raid Hub Mythic"), each overwritten by the next send. Officers set it with `set_viserio_lineup_setups()`, and `team_viserio_settings()` returns it. `team_sends_lineups_to_viserio()` tells Boss Lineup whether to show the button: the team has a key, and the caller may save the lineup. A new `viserio_lineup_setups` table (service role only) records the setups a send made, so a send never overwrites a setup the team made under the same name.

### Functions

- `viserio`: a new `lineup` action sends one raid night's saved lineup into the newest week plan the team has published in Viserio. It finds or makes the setup, marks who is in or benched, then sends each boss's list with the character and spec each raider plays. A boss Viserio doesn't have is named back and the rest still go. A boss skipped since the last send has its old list cleared. A setup the team made under the same name is refused, not overwritten. A night never saved is refused, and a Retry-After from Viserio (on a 429, or now a 503) holds the team's sends, as for the roster.

### Project

- New app: a Send to Viserio button on Boss Lineup, beside Save, for teams with a Viserio key (#1514, part 3 of 3). It sends the saved lineup and is disabled while anything is unsaved. The save bar says which Viserio setup it went to, and names anything Viserio refused. Settings › Viserio gets a Lineups card where officers pick one setup per raid night or one per difficulty.

## [3.370.0] - 2026-12-11

### Project

- New app: Settings › Viserio (#1514, part 2b of 3). An officer pastes the team's Viserio key, and the roster is sent at once. The page then shows the Viserio group, the key's last four characters, when the roster was last sent, how many Members are waiting to go, and the last problem Viserio reported. Officers can replace or remove the key, and see who each Member is in Viserio, picking the right Viserio member by hand when the match is wrong. "Change Viserio settings" now shows on both rank permission grids.

## [3.369.0] - 2026-12-10

### Backend

- A team's roster now goes to Viserio within a minute of any change, for a team that has saved its Viserio key (#1514, part 2a of 3): a job every minute wakes the sender while anything waits. Saving the key sends the whole roster once.

### Functions

- New `viserio` function (#1514): checks a team's Viserio key and saves it, sends roster changes (adds, updates and removes members, matching people Viserio already has by character), lists Viserio's roster for fixing a match by hand, and records adding or removing the key and each fixed match in the team's audit log. Officers can't use it yet; the settings page is part 2b.

## [3.368.0] - 2026-12-10

### Backend

- Groundwork for sending a team's roster and lineups to Viserio (#1514, part 1 of 3): a place for the team's Viserio key that the site can never read back, which of our Members is which Viserio member, and a queue of roster changes to send. A new team permission, "Change Viserio settings", is on for Officers. Nothing is sent yet.

## [3.367.0] - 2026-12-10

### Backend

- The Sandbox test team gets made-up loot this season: its fake raiders and Kat's test character receive Heroic and Mythic items (wishlist BiS, upgrades and off-spec), and Loot priority has Heroic and Mythic lists, so the loot pages aren't empty for testers and the video tour (#2118).

## [3.366.1] - 2026-12-10

### Project

- New app: My recruits' "Not sure yet" link is now "Any team (guild page)", and the line under the list and the Help guide say it is for someone who hasn't picked a team (#2111).

## [3.366.0] - 2026-12-10

### Backend

- An expired team invite link is removed 14 days after it expired, by a daily job (#2050). Resetting it before then keeps it.

### Project

- New app: Guild home's "Needs your attention" shows "Invite link expired" to whoever can edit the team's roster, with a link to the team's General settings (#2050). The Invite link section says when an expired link will be removed: "Expired Dec 1. Removed on Dec 15 unless you reset it."

## [3.365.0] - 2026-12-10

### Project

- Guild home (#2049): a team that is not retail, such as We Go Forever, no longer shows "0/10 Heroic" and a row of boss dots on its card. The rest of the card stays, and retail teams are unchanged.

## [3.364.0] - 2026-12-09

### Project

- Guild settings > Members is calmer (#2083): names sit in columns under each guild rank, with their teams in small text underneath (a team rank only when it is above Raider). Each person has their own box. Pointing at a name shows their Discord name, main and last sign-in, and a settings icon at the right of the box holds the Owner's rank changes and the Recruiter switch. Hand over ownership is one button at the bottom, where the Owner picks the new Owner. Every name shows at once; there is no Show all.

## [3.363.0] - 2026-12-09

### Backend

- Guild settings > Members names people by BattleTag, with the Discord name and main character underneath (#2082); someone with no Battle.net shows their Discord name. Search finds a person by any of the three, and the Team Owner picker uses the BattleTag too. `guild_members()` and `team_member_ranks()` return the new fields to the same people as before.

## [3.362.0] - 2026-12-09

### Backend

- My recruits gives a recruiter a link for every team taking applications, unlisted ones included (#2109), through a new `my_recruiter_teams()` that answers only the guild's active recruiters. The guild apply page still hides unlisted teams.

## [3.361.0] - 2026-12-09

### Project

- Recruiting settings, Who you're looking for (#2067): every spec is listed under its class, with its icon and a priority (None, Low, Medium or High), and Any Tank, Healer, Melee and Ranged sit on top. "Set a whole role" gives every spec of a role the same priority. None saves no spot; nothing about what is saved changes.

## [3.360.0] - 2026-12-09

### Backend

- The Sandbox gets three made-up recruits (#2065), so Recruiting there is not empty: one waiting on officers, one on trial and one joined, each named "...test" on the made-up realm Sandbox with a note saying it is a test. Nothing is added to any other team.

## [3.359.0] - 2026-12-09

### Project

- Recruiting settings (#2104): extra night early in a season, split runs and PTR testing are each a checkbox now. Off means none; turning one on shows its two choices, and turning it off and on again brings back the one picked. What is saved does not change.

## [3.358.1] - 2026-12-09

### Project

- Recruiting settings (#2066): the "How you raid" heading says what is left, like "Add a note and alts", and reads "Done" once the note, languages and alts are in. It no longer counts extra night, split runs and PTR testing as unfinished when they are set to "none", which is a real answer.

## [3.358.0] - 2026-12-09

### Backend

- Items from The Coiled Altar and Ula'tek (#2098): a Mythic bonus roll counts as the 9/6 copy when the team killed that boss on Mythic that night and not on Heroic, so it takes the raider off the item's Mythic priority list in Suggest order and the RCLootCouncil export, whatever the team's button list. A bonus roll from a Heroic night, or a night with both kills, stays the regular copy (#2086). New function `from_mythic_kill(rclc_loot)`.

### Project

- Loot priority reads the same rule for a Mythic bonus roll on those items (#2098).

## [3.357.0] - 2026-12-08

### Project

- Roster (#2079): an officer can press a raider's "2 alts" to show just that raider's alts, even with Hide alts on, and press it again to hide them. Several raiders can be open at once, and the Show alts / Hide alts switch still shows or hides everyone, clearing any opened one at a time.

## [3.356.3] - 2026-12-08

### Project

- Roster (#2051): with alts shown, each alt is indented under its raider with a line joining it, and its class icon has a gap before the name, level with it, as on a raider's row.

## [3.356.2] - 2026-12-08

### Project

- Roster (#2046): the settings cog and the "..." menu at the end of each row sit in their own columns on every row, the cog always the rightmost button. A row without one of them keeps its space, so neither moves on rows that have the other, or for a Trial or Bench tag.

## [3.356.1] - 2026-12-08

### Project

- Wishlist editor (#2045): the Crafted and M+ tags after an item name start in one column, after the slot's longest name, and sit centered on the name's line. On a phone, where there is no room for that column, the tag follows the name as before, now centered on its line.

## [3.356.0] - 2026-12-08

### Backend

- Items from The Coiled Altar and Ula'tek (#2086): having the regular Mythic copy no longer takes a raider off that item's Mythic priority list, in Suggest order or in the RCLootCouncil export, so the item shows in game again. It counts as Heroic. Only the 9/6 copy takes them off: a Mythic loot win (not a bonus roll), a Mark Received marked 9/6, or wearing it at the 9/6 item level. New columns `items.drops_myth_top` and `self_received_requests.myth_top`; `submit_self_received()` takes `p_myth_top`. Every other item works as before.

### Project

- Mark Received offers "Mythic 9/6" on those items, Loot priority reads a regular Mythic copy as Heroic, and Reviews shows "Mythic 9/6" (#2086).

## [3.355.4] - 2026-12-08

### Project

- Loot priority and the Wishlist editor show each item's secondary stats under its name (#2063), such as "Crit, Haste". The open item and the order editor read "Back · Crit, Haste · boss". An item that rolls none, as most trinkets do, shows nothing extra.

## [3.355.3] - 2026-12-08

### Project

- The settings icon is a set of sliders instead of a circle with rays that read as the sun (#1839): in the sidebar and on each Roster row. The help picture of Settings in the sidebar is retaken, and takes again.

## [3.355.2] - 2026-12-08

### Project

- The sidebar lists Calendar once (#2093): it is a plain link to the month again, and officers see Default lineup under it, marked with a >.

## [3.355.1] - 2026-12-08

### Project

- New app: item names on Loot priority (the list, the order editor, Unmanaged and Notes) show the item's icon, link to Wowhead and show its tooltip (#2062). Item links across the new app now show the tooltip on keyboard focus too, not only on hover.

## [3.355.0] - 2026-12-08

### Backend

- An officer changing or clearing someone's RSVP now posts to the team's RSVP changes channel, naming the officer, with the note (#2056). Clearing posts only when there was an answer to clear. It follows the team's channel, ping and timing settings. A raider's own posts are unchanged.

### Functions

- `discord-bot-webhook` words an officer's RSVP change: "Katorri set Dknixy-Area52 to Absent for 2026-12-10", or for a clear "Katorri cleared Dknixy-Area52's Absent for 2026-12-10 (back to Present)" ("back to no answer" on an optional night, "back to Bench" for a bench raider). In a batched post the line ends ", by Katorri" (#2056).

## [3.354.4] - 2026-12-08

### Project

- Calendar in the sidebar now opens to Calendar and Default lineup for officers who can see boss groups (#2052). Default lineup opens its own page, so the lineup can be planned without picking a raid day; before, that address jumped to the next raid night. Raiders see Calendar as before.

## [3.354.3] - 2026-12-08

### Project

- The calendar counts who is "available", not "in" or "coming" (#2078). The boss lineup and Your bosses tonight keep "In", which there means in the raid.

## [3.354.2] - 2026-12-08

### Project

- On the Mythic plan a lair boss is full enough from 15 raiders (#2077): it shows room for more up to 25, not open spots up to 20 or 25, and its raid heading reads "15-25 per boss". Other bosses are unchanged.

## [3.354.1] - 2026-12-08

### Project

- Your bosses tonight no longer says "Not final yet" (#2059). Its label says where the lineup comes from: From the default lineup, Some set by your officers, or Set by your officers.

## [3.354.0] - 2026-12-08

### Backend

- The team's pull order can be read (`team_pull_order()`) and saved (`set_team_boss_order()`) on its own; a new one moves coming nights no officer has saved (#2058). `set_raid_night_boss_order()` changes one night only, loses its "every night after" argument, and marks the night in the new `raid_night_bosses.order_saved_at`.

### Project

- Save on Tonight's lineup saves that night only, with no popup (#2058). The default lineup changes only on the Default lineup tab, where bosses can now be dragged or moved with arrows to set the default pull order.

## [3.353.2] - 2026-12-08

### Project

- On a raid night's lineup tabs, the boss columns grow to fill a wide screen, up to 200px each, and the side panel stays in view beside the grid as the page scrolls (#2057). Tonight's lineup gets its own panel, Tonight: each boss that differs from the default lineup, with who is in and who is out, then the coming nights already filled.

## [3.353.1] - 2026-12-07

### Project

- On the Default lineup page, a long Needs a look line wraps inside the grid's width, where it widened the page and pushed the Coming nights panel to the right (#2047).
- The lineup tabs are less boxed in (#2047): the save bar is pinned to the bottom of the window, Rename and Cancel this night are links under the date, Default lineup's Plan, raid and role targets share one row with the intro paragraph gone, and a long list of raiders in no group is cut to four names and a count, with the rest on hover.

## [3.353.0] - 2026-12-05

### Project

- The profile wishlist follows the officer's season (Season View, else the current season) for everyone: the season picker is gone, and a signup's wishlist shows that season and is editable only when it is the season the signup was made for and its Wishlist editing switch is on. A season with no raids set up yet lists no raid items, where it listed every earlier season's.

## [3.352.0] - 2026-12-05

### Backend

- The Sandbox's 20 fake raiders wear gear, so the Audit page and gear checks have examples to show testers (#2031, `20261205223645_sandbox_fake_gear.sql`). Each copies real raiders of the same class, with no slot left empty, brought up to the season's best enchants and gems (the ones the class wears most), and 14 then carry set problems: missing enchants, enchants below the top rank, an old-expansion enchant, gems below the top rank, an empty socket, no epic gem. Six stay clean. Nothing is marked received, and a second run changes nothing.

### Project

- Time log rows: the end of #2029, and #2031.

## [3.351.0] - 2026-12-05

### Backend

- The Sandbox team gets 20 fake raiders, so its roster, lineup grid and loot priority aren't empty for the guild test and the video tour (#2029, `20261205213859_sandbox_fake_raiders.sql`). Each is an unclaimed character with a spec (2 tanks, 4 healers, 7 melee, 7 ranged) on the made-up realm Sandbox, so none can match a real character. Each gets five BiS wishlist picks from the current raid in their own armor type, so loot priority lists them (Kat). Nothing is added where there is no Sandbox team, and a second run adds nothing.

### Functions

- The morning gear read leaves out characters on the made-up realm Sandbox, so the Sandbox's fake raiders don't make every team's Priority page say "21 raiders could not be read" (#2029, `blizzard-gear-sync`).

### Project

- A test for the gear read's Sandbox filter in `tests/edge/blizzard-gear-sync/rows.test.ts`.
- Time log rows: #2008's build row split off the #2018 row it was stuck to, the end of #2008, and #2029.

## [3.350.0] - 2026-12-05

### Backend

- One RCLootCouncil entry that can't be read no longer fails the whole upload (#2008, `20261205203254_skip_unreadable_rclc_entry.sql`). An itemID too big for a number, or an item link whose bonus count isn't a number, is left out as `unreadable` and counted in the new `skipped_unreadable`, and the rest of the night still goes in. This covers the Loot Import paste, the officer upload and the Sync app, which all run `import_rclc_loot()`. A bonus id too big for a number is ignored, and a huge bonus count no longer overflows.

### Project

- Loot Import says how many entries it left out because they couldn't be read, and lists them under "Couldn't be read (a broken item link)" (#2008).
- RLS tests for #2008 in `rclc-loot-import.test.js` (an itemID too big, a bonus count that is a word or too big, and odd links that still read), and the app's import summary and skipped-list tests.
- Time log rows: the end of #2018, and #2008.

## [3.349.0] - 2026-12-05

### Project

- Boss groups and Boss lineup are one page (#2018). A raid night has three tabs: Who's coming, Tonight's lineup (was Boss lineup) and Default lineup (was Boss groups), the last for whoever could open Boss groups. Boss groups leaves the Attendance menu; its old address opens the next raid night's Default lineup, or the Default lineup by itself when no night is scheduled in the next two months. The Help guide and its pictures point to the new tabs.
- Tests for #2018 in `lineup.test.tsx` (the tab and who sees it, the old address, no night scheduled) and the browser tests' new names. The Help picture tests for attendance and officer-settings time out on `main` as well; not touched here.
- Time log rows: the end of #2017, and #2018.

## [3.348.0] - 2026-12-05

### Project

- Boss groups' "Needs a look" gives one line for the bosses that are short ("Every boss is short", or "4 of 10 bosses are short" naming them in pull order) instead of a line per boss, as Boss lineup does (#2017). The box moves above the grid, the same strip as a night's, so "hover a boss below" is true there too (Kat, 2026-12-05). Roster changes, Bench and the all-clear line say what they did.
- Tests for #2017 in `lineup.test.tsx`: every boss short and some bosses short on Boss groups.
- Time log rows: the end of #2022, and #2017.

## [3.347.0] - 2026-12-05

### Backend

- A guild Admin running We Go Forever, without being on the team, can now save its officer bios and see the calendar's boss setups (#2022). `set_team_officer_bios()` asks the team's `promote_assistants` permission (the one behind the Edit button) and `team_boss_setups()` its `edit_schedule`, instead of an officer spot on the team. The team's officers and raiders keep the access they had.

### Project

- Tests for #2022: `tests/rls/admin-runs-open-roster.test.js` (the Admin saves bios, the audit log names them, and reads setups; nothing on a team they don't run; the team's officer still saves and its raider doesn't). The T6 invariant in `function-invariants.test.js` checks its pattern on a sample, since no function calls `my_team_role()` any more.
- Docs: `docs/RLS.md` and the decision log for #2022.
- Time log rows: the rest of #2002 and #2022.

## [3.346.0] - 2026-12-05

### Project

- The new app shows a WoW: Forever night by its raid (#2002). In Edit schedule, a Forever team picks each weekly night's raid and, if it brings fewer, its size; the team default difficulty is hidden. An extra night on a Forever team needs its raid instead of a difficulty. A Forever night's page has no Boss lineup tab until there's a Forever lineup. The calendar heads the night by its raid and counts against its size ("38 of 40"); signups over the size are allowed and flagged in amber ("41 of 40 · 1 over the raid's size").
- Tests: the raid picker saving `forever_raid_id` and `raid_size` on weekly and extra nights, the raid heading, the over-size flag, no Boss lineup tab, and the size rules.
- Time log row for #2002's app half.

## [3.345.0] - 2026-12-05

### Backend

- A WoW: Forever night can name its raid (#2002). New `forever_raids` table: each Forever raid and its player count, filled with the ten raids in the current game files (Onyxia's Lair 40, Zul'Gurub 20, Molten Core 40, ...). Weekly nights (`raid_schedule`) and extra nights (`raid_schedule_exceptions`) get `forever_raid_id` and `raid_size`, which is the raid's own size unless an officer brings fewer. The database refuses a Forever raid on a retail night, a size with no raid, and a size above the raid's. A raid not on the list gets a plain message. If the daily sync lowers a raid's size, nights already saved bigger keep their size and can still be edited. Signups aren't capped: a 41st Present is allowed, and the app will flag it.
- A daily cron job calls the new `forever-raids-sync` function, so new Forever raids appear without a migration.

### Functions

- New `forever-raids-sync` (#2002): once a day, reads the newest WoW: Forever build's Map table from wago.tools and adds or renames raids in `forever_raids`. It never deletes, a file that reads no raids saves nothing, and a raid name too long to save is skipped rather than stopping the save.

### Project

- Tests for #2002: `tests/rls/forever-raids.test.js` (the raid list, who writes it, sizes on weekly and extra nights, Forever raids kept off retail nights, refusals for a raider, another team and signed out on both tables, an unknown raid, a night edited after its raid shrank) and `tests/edge/forever-raids-sync/` (reading the game file, the cron secret, failures save nothing). `cron-quiet.test.js` lists the new job.
- Docs for `forever_raids`: the schema reference, `docs/RLS.md`, the backup coverage map and table count, and the decision log.
- Time log rows: this afternoon's merges of #2019 and #2020, and #2002's database half.

## [3.344.0] - 2026-12-05

### Project

- New app: We Go Forever's Home has a **Join** card for anyone in the guild who isn't on it yet (#2001). It lists their WoW: Forever characters on the team's ruleset (Normal), each with a "Join as" button. Someone with none is pointed to Import your characters.
- New app: a team that keeps no attendance or loot shows no loot or attendance pages in the sidebar (Loot history, the officer Loot pages, Attendance Manage and Scores; Boss groups stays). Its Home shows no loot count or Recent loot. A WoW: Forever team's Home shows no raid progression, which reads retail raids.
- New app: on a WoW: Forever team, the officers' spec list in Player settings and a raider's own spec pick list only the nine original classes.
- New app: General settings on an open-roster team leaves out the Invite link (the team is joined from its Home) and Trial Promotion Thresholds (no trials); on a team without attendance, the two attendance cards too.
- Time log rows for #2001's app half.

## [3.343.0] - 2026-12-05

### Backend

- WGA gets a WoW: Forever team, **We Go Forever**, at `/t/forever` (#2001). Anyone in the guild can add themselves with one of their Forever characters on a Normal server, no officer needed, as a raider and never on trial. The guild's Admins run it as officers without being on it. It keeps no attendance (nothing writes attendance for it), and its loot pages will be hidden. It stays off the recruiting page, since people join it directly.
- A team now knows its game (retail or WoW: Forever), its ruleset and its in-game guild, and has two switches: an open roster and attendance and loot.
- A raid night's lineup can only pick a character of the team's own game.

### Project

- Seeded test people for We Go Forever (forever-officer, forever-leader, forever-raider) and database tests for the team, its join, its officers and its attendance.
- Time log rows for #1977's PR and merge, and #2001.

## [3.342.2] - 2026-12-05

### Project

- New app: the audit page's Enchants & gems tab shortens each enchant's name so no two for one slot read the same (#1977). Head enchants show what they give (Leeching, Avoidance, Speed) instead of "Emp. Hex". The four chest enchants read Nalorakk, Magister, Rootwarden and Worldsoul instead of "Mark", the leg enchants by their first word (Arcano., Bright, Sunfire, Blood, Forest, Thal.) instead of "Armor Kit" and long thread names, and the two Grace shoulders Amir. Grace and Nat. Grace. Every short name fits the cell (at most 11 letters), so none cuts off: the Worldsoul weapon enchants read Aegis, Cradle and Tenacity, Arcane Mastery reads Arcane. The full name stays on hover.
- New app: an off hand that cannot take an enchant (a shield or held item) shows a dash on that tab, not a red None, and is never counted as a missing enchant. A held item such as a lantern was read as a weapon before. The note under the table says what that dash means. Every dash on the tab sits in the middle of its cell.
- New app: a death knight's runeforge (Fallen Crusader, Razorice, Apocalypse and the rest) counts as the best enchant and shows its name (Crusader, Razorice, Apocalypse), instead of "Old" and an old-expansion issue.
- New app: the audit pages use the whole width of the screen, with no cap, so their tables fit without scrolling sideways (they still scroll on a phone).
- The new app's address lookup test signs in first: a signed-out visitor is sent to the front page (#1264), so it failed whenever the redirect beat it.
- Time log rows for #1969's PR and merge, and #1977.

## [3.342.1] - 2026-12-04

### Functions

- The bot's post for each raid night is called "<Team> — Raid Night", not "Signup Sheet", so raiders don't mix it up with season signups (#1969). The bot's channel list says "Raid night posts" and a test message says "a raid night post".
- Its picture is redrawn as columns by role (Tanks over Healers, Melee, Ranged), one raider a line, with bigger names, specs and "Late", so it reads at the size Discord shows it. The counts line is left to the post's text, so it shows once.

### Project

- New app: Settings › Discord says "Raid night posts" and "Add a raid night post", and Help and the RSVP answers card match.
- Time log rows for #1934's review rounds and merge, and #1969.

## [3.342.0] - 2026-12-04

### Backend

- The gear sync marks an equipped BiS wishlist item as received (#1934). When a raider is wearing an item that is BiS on this season's wishlist (a tier piece through its token), it is saved as received outside guild raids, approved with no officer review. Taking the item off never un-marks it. Each one is in the audit log: an officer's Sync gear under the officer, the nightly sync as Automatic.

### Project

- New app: the profile's BiS list says "Equipped, marked by the gear sync" for those items.
- Time log rows for #1971's merge and #1934.

## [3.341.2] - 2026-12-04

### Project

- New app: on Roster, each row's "..." menu sits on the same line as the status tags and the Player settings gear, at the row's right end, so the menus line up down the column (#1971). A save that fails shows its message under them.
- Time log rows for #1970's merge and #1971.

## [3.341.1] - 2026-12-04

### Project

- New app: on Roster, Player settings' Spec list shows each class and its specs in their own class colour, instead of every one in the raider's current class colour (#1970). The closed box still shows the raider's spec in its class colour.
- Time log rows for #1931's pull request and merge, and #1970.

## [3.341.0] - 2026-12-04

### Project

- New app: on Boss groups and a night's Boss Lineup, a raider picked to play another role on every boss they're in now shows in that role's section, for example a Restoration Druid playing Balance on every boss shows under Ranged, with Balance as her spec there (#1931). A swap on only some bosses keeps them in their main section, and the cells show the swap. Boss groups' Needs a look now counts each raider as what they play, as the grid's counts already did.
- New app tests: the profile's Wishlist sims test pins its clock, so its sim no longer goes out of date as the calendar moves on.
- Time log row for #1931.

## [3.340.0] - 2026-12-03

### Backend

- `add_own_character()`, `declare_season_signup()`, `request_main_swap()` and `send_application()` take a retail character only (#2000): a saved WoW: Forever character answers as not the caller's, as `team_invite_link_join()` already did. `guild_members()` lists a Forever character as "Name Surname (WoW: Forever)", after the retail ones.

### Functions

- `battlenet-characters` lists WoW: Forever characters when asked (`forever: true`, #2000): the same account list under the profile-forever namespace, every level, by name, surname and ruleset, after the retail ones and never on a roster. `saveForever` keeps the picked ones. A save that did not read the Forever list (not asked, or Blizzard failing) keeps the saved Forever characters as they are, and Forever picks that match nothing listed, or sent when the Forever list could not be read, are refused rather than clearing or dropping them. The app sends Forever picks only when it showed a Forever list.

### Project

- New app: Import your characters lists WoW: Forever characters in their own section, as "Katorri Lothian" with a WoW: Forever mark and the ruleset, to keep as alts (#2000). The profile's Characters card shows saved Forever alts after the retail ones, with the mark, its level where a retail alt shows item level, and no "Ask to raid on this one". The roster, signup and apply pages stay retail only.
- Time log rows for #2009's review and merge and #2000's second pull request.

## [3.339.0] - 2026-12-03

### Backend

- `characters` can hold WoW: Forever characters (#2000): a `game` column (`retail` or `forever`, default `retail`), plus `surname` and `ruleset` for Forever, where `realm` and `realm_slug` (now nullable) stay retail only, held by a check. `blizzard_id` is unique per game rather than across the table. `name_realm` is "Name Surname" for a Forever character and "Name-Realm" as before for retail; `name_realm_key` keeps its rule. `save_battlenet_characters()` takes `game`, `surname` and `ruleset` and keys on game and id; `team_invite_link_join()` picks the retail character for an id. No row on file changes: every one is retail.

### Functions

- `battlenet-characters` and `character-stats` read retail characters only, until the Forever list comes in #2000's next pull request.

### Project

- New app: the profile, signup, team alts and apply reads of saved characters ask for retail ones only, until the app shows Forever characters (#2000). Nothing changes on screen.
- Time log rows for the rest of sync #4 and the start of #2000.

## [3.338.0] - 2026-12-03

### Backend

- The Sync app can send RCLootCouncil's loot history (#2006). `sync_upload_loot(person_id, team_id, rows)` is for the service role only: it checks the person has Manage loot (or is Team Owner) on a live team, then runs `upload_rclc_loot()` with today's season as that person, so the Loot Import access setting, the roster filter and the duplicate checks stay the one rule. SECURITY DEFINER, because `upload_rclc_loot()` is executable by signed-in users only; the caller identity is set for that one call and put back. The Loot Import tab is not touched.

### Functions

- `sync`: a new `loot` action (#2006), `{ action: 'loot', teamId, rows }` with the device key. `rows` are the entries RCLootCouncil's JSON export gives; the function hands them to `sync_upload_loot()` for the key's person and answers what the import did. 403 for a team the key may not act for or one the database refuses (including Loot Import set to the leader only), 400 when `rows` is not a list. It is the site's half of [sync #4](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/4).

### Project

- Time log rows for the rest of sync #2 (PR #1999, Sync PRs #18 and #19) and the start of #2006.

## [3.337.0] - 2026-12-02

### Functions

- `sync`: a new `upload` action (#1998), `{ action: 'upload', data }` with the device key. `data` is the `{ characters, guildData }` the addon keeps in its saved file; the function hands it to `upload_game_data()` for the key's person and answers `{ written, refused }`. 400 when `data` is not an object, 413 when it is over about 1 MB (said before the body is read), so the Sync app can tell "too big" from "site down". No database change. It is the site's half of [sync #2](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/2).

### Project

- Time log rows for #1996's review and merge, sync #3, and #1998.

## [3.336.0] - 2026-12-02

### Backend

- The Sync app can ask for a team's priority data (#1996). `sync_export(person_id, team_id)` is for the service role only: it checks the person has Manage loot (or is Team Owner) on a live team, then runs `build_rclc_sync_export()` for the current season as that person, so the existing export's own check stays the one rule. It is SECURITY DEFINER, because the two export functions are executable by signed-in users only. The caller identity is set for that one call and put back before it returns. The Priority tab's Export button is not touched.

### Functions

- `sync`: a new `export` action (#1996), `{ action: 'export', teamId }` with the device key. It answers the team's export (both tracks, format version, written-at time) for a team the key may act for, 403 for any other team or one the database refuses, 401 for a key the site no longer accepts. It is the site's half of [sync #3](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/3).

### Project

- Time log row for #1996.

## [3.335.0] - 2026-12-02

### Project

- Time log rows for addon #87, [sync #1](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/1) and the rest of #1452; the addon's 12.1.7 release goes under "Not counted". Phase 2 and the Addon and Sync for cutover area re-summed from the rows.

## [3.334.0] - 2026-12-01

### Backend

- Linking the Sync app (#1452). Two new tables no client reads or writes: `sync_link_codes` (one-time codes, 5 minutes, usable once, bound to the Sync app's PKCE-style challenge) and `sync_devices` (each linked Sync app, with a hash of its device key, never the key). `create_sync_link_code()` for the signed-in officer approving a link; `redeem_sync_link_code()` and `sync_device_access()` for the `sync` Edge Function only, the second reading the account's teams from its ranks on every call (Manage loot), so a demoted officer loses access on their next call; `my_sync_devices()` and `unlink_sync_device()` for the profile.

### Functions

- `sync` (new): the Sync app's door. `link` trades the code from the link page and the app's secret for a device key; `teams` answers the teams that key may act for. Every call but `link` needs a linked key in `X-Sync-Key`.

### Project

- New app: **Link the Raid Hub Sync** at `/sync/link`. The Sync app opens it; the officer signs in if needed, sees the computer's name and their account, and approves or cancels, and the answer goes back only to the Sync app on 127.0.0.1. Your own profile lists **Linked devices** (name, system, when linked and last used) with **Unlink**, once one is linked (#1452).
- Time log rows for #1979, #1441, #1440 and #1452.

## [3.333.0] - 2026-12-01

### Backend

- What only the game knows, on the roster audit's weekly row (#1440). Five new parts per character per week: the Great Vault as the game offers it and the pick, crests on hand, upgrade caps per slot, sparks on hand and the season's bonus rolls, each with when the game saw it and whether it was relayed by a guildmate's addon. `upload_game_data()` takes the addon's saved data from an officer's Sync app and writes the characters they own or may upload for (Manage loot on the team), keeping whichever copy the game saw later. Nothing shows them yet: the audit columns are #1444.

## [3.332.0] - 2026-12-01

### Backend

- Both priority tracks in one call for the Sync app (#1441). `build_rclc_sync_export(team, season)` returns the Heroic and Mythic exports together, each exactly what `build_rclc_export()` gives for that track, with a format version and the time it was written, so the addon can skip data it already has. The pasted `/rcpl import` string stays one track at a time. Sim gains in this export are #1991.

## [3.331.0] - 2026-12-01

### Project

- Season catalog checklist and report (#1979). `docs/updating-fetch-items-for-new-tier.md` now opens with the new-season steps in order (season row, raid zone, raid loot, BoEs, dungeon loot, crafted gear, stats, tier tokens), each linked to its section. `node scripts/season-catalog-report.js MID3` reads the catalog and lists what looks missing after an import: raid bosses with no items, armor slots with no raid item, dungeon bosses with no gear, and items with no icon or stats. It writes nothing.

## [3.330.0] - 2026-12-01

### Backend

- Leave from Discord (#1985). `discord_set_leave()` and `discord_end_leave()` set, change or end a raider's own leave by their Discord account, for the bot only, with the same rules as the site: the reason required, the start at most 7 days back, the nights filled, the audit log and the officer-channel post. The rules moved into two inner functions, `save_team_leave()` and `stop_team_leave()`, which the site's `set_team_leave()` and `end_team_leave()` now call too, so both paths share them; the site behaves as before.

### Functions

- `discord-interactions`: `/raider leave` shows the raider their leave, only to them, with **Set leave**, or **Change dates** and **End leave now**. Set leave and Change dates open a pop-up (From, Until, Why) that reads dates the way people type them: Dec 3, 12/3, 2026-12-03. `/help` lists it (#1985).

### Project

- Tests for it, the decision log, RLS.md, and time log rows for #1985 and the rest of #1860.

## [3.329.0] - 2026-12-01

### Backend

- Leave (#1860). New table `team_leave`: a raider's current or coming Extended Leave, one row per membership, with the reason they gave (required). No approval: `set_team_leave()` saves it at once, for the raider (starting at most 7 days back) or, for anyone, someone with the team's attendance permission or a site admin; `end_team_leave()` ends it yesterday, so tonight counts again, or drops leave that has not started. Saving fills the raider's nights in range that read Absent? with Extended Leave (a new source, `Leave`) and puts back nights it filled that are now out of range; officer-set nights are never touched. Each change is in the audit log and queues a post for the officer channel. Read by the raider and the people who may change it.

### Functions

- `wcl-sync`: the hourly attendance refresh marks a raider on leave who is not in the night's log as Extended Leave instead of Absent?, so they never reach Needs a look. A raider in the log stays Present (#1860).
- `discord-bot-webhook`: a new officer-channel post when leave is set, changed or ended, saying who, the dates and why (#1860).

### Project

- New app: a Leave section under Attendance on the profile. A raider sets their own leave (from, until if they know it, and why they are away), changes the dates or ends it; someone who manages attendance does the same for anyone. Officers see "Extended Leave until Dec 20" beside the raider on the Roster (#1860).
- New app: Medical Leave is no longer offered in the Attendance grid or Settings; Extended Leave covers any long absence. Old nights marked Medical Leave still show it until #1986 converts them at the switch.
- Tests for all of it, the decision log, RLS.md, the backup guide, and time log rows for #1860 and the rest of #1935.

## [3.328.0] - 2026-12-01

### Backend

- The team plan and a Recommended setup from Warcraft Logs (#1935). `teams.team_plan` says whether a team is on the monthly team plan; until billing exists only a site admin sets it, through `admin_set_team_plan()`, with an audit entry. New table `boss_setups`: for each Mythic boss, how many of the 1,000 fastest public kills on Warcraft Logs brought each number of tanks, healers, melee and ranged. No client role reads it; `team_boss_setups(team)` is the read, for the team's raiders, officers and site admins, and gives the counts only to a team on the plan. A daily job (09:41 UTC) asks `wcl-sync` to refresh it, one boss at a time through `replace_boss_setups()`, which keeps a boss's old rows if the new ones fail to save.

### Functions

- `wcl-sync`: a daily run, sent by its own cron job, reads the 1,000 fastest Mythic kills of each boss this season from Warcraft Logs (20 pages of `fightRankings`, about 260 points) and replaces each boss's counts in `boss_setups`. A boss Warcraft Logs refuses or has no kills for keeps the counts it had. The hourly attendance run is unchanged (#1935).

### Project

- New app: hovering a Mythic boss on Boss lineup or Boss groups shows, under its counts, a small chart per role of how many tanks, healers, melee and ranged other guilds' 1,000 fastest kills brought, with ours in blue (#1935). A team not on the team plan sees a greyed "Team plan" line instead. Heroic and Normal tips are unchanged.
- New app: Site admin's lookup has a Team plan box on each team. The lookup's character search works again: since #1683 it failed with "more than one relationship was found for 'players' and 'teams'".
- Tests for both, the decision log, RLS.md, and time log rows for #1935 and the rest of #1529.
- New app tests: the My recruits test runs on a fixed clock. It failed in the first hours of each month, when "2 hours ago" was still last month.

## [3.327.0] - 2026-11-30

### Backend

- M+ Groups (#1529): three new tables, `mplus_groups`, `mplus_group_members` and `season_mplus_dungeons`, and six functions that are the only way to write them: `create_mplus_group()`, `request_mplus_join()`, `answer_mplus_request()`, `add_mplus_member()`, `remove_mplus_member()` and `delete_mplus_group()`. A group belongs to one team; its team's raiders and officers read it. A group holds five (the leader and four), checked under a row lock. The leader answers requests and adds and removes people; the leader, an officer with Edit schedule, or a site admin deletes it. Midnight Season 2's eight dungeons are the first season pool.

### Project

- New app: a **M+ groups** view beside Raid nights on the Calendar (#1529). A raider starts a group (date and time in their own zone, dungeon or Any, key level or range, places wanted, armor type, note) or asks to join with a character and role; the leader accepts, declines, adds someone straight in, or removes a member; the raider sees whether they were accepted. Each group shows who is in it with class, spec, role and armor type, and the places still open. Groups show on the month grid on their date. Works at phone width. The Discord side is #1889.
- Database and app tests for it, the decision log and RLS.md, and time log rows for #1529 and the rest of #1592.

## [3.326.0] - 2026-11-30

### Functions

- `wcl-sync` and `wcl-progression-sync` log the hour's Warcraft Logs points before and after a run: the hourly attendance run, the progression run, and the manual Refresh performance, season baseline and progression actions (#1592). Warcraft Logs is splitting its hourly limit, and our key drops to 1,000 App and 250 Database points an hour after its beta; nothing recorded what a refresh actually costs. The line reads like `wcl points: refreshPerformance team 1: 340 of 1000 an hour spent, this run used about 240, resets in 90s`. Asking costs no points, and a read that fails only logs "not readable". Nothing a user sees changes.

### Project

- Edge Function tests for the points log, the scripted Warcraft Logs fakes answer a points read without counting it, and time log rows for #1932's review and merge, #852 and #1592.

## [3.325.0] - 2026-11-30

### Backend

- A team can turn off the RSVP answers Late, Leaving Early and Tentative (#1932). `set_team_rsvp_off()` saves the list on the team's settings (the Team Owner or anyone with the Promote assistants permission, or a site admin; Present and Absent can never be turned off), and `set_own_rsvp()`, `discord_set_rsvp()` and `officer_set_rsvp()` refuse an answer that is turned off. An RSVP already saved with it is kept, and clearing an answer always works. A team that never saves a list has none turned off, so no team changes until an officer unticks one.

### Functions

- The Discord signup sheet's "Set your status" dropdown leaves out the answers the team has turned off, and a raider who picks one from an old sheet is told to refresh and pick another (#1932). Saving the setting asks the bot to bring the team's posted sheets up to date right away (a new `signupSheetsRefresh` action on `discord-bot-webhook`), instead of at the next 15-minute run.

### Project

- New app: Settings > General has an "RSVP answers" card where officers untick the answers raiders can pick. A turned-off answer leaves the Calendar's answer form (the raider's and the officer's); a raider whose saved answer was turned off still sees it, with a note asking them to answer again. With Tentative off, the "Said Tentative, then wasn't in the log" attendance setting is hidden (#1932).
- Database, Edge Function and app tests for it, the decision log and RLS.md, and time log rows for #1930 and #1932.

## [3.324.0] - 2026-11-30

### Project

- New app: on the audit page's Gear tab, a missing enchant shows a red **E** and an empty socket an amber **S**, so the two are told apart at a glance (#1930). On the Enchants & gems tab, each enchant and gem has a colored dot for its rank (green best, amber lower, a red ring for an empty socket), and enchant names are shortened to fit (the full name shows on hover). Hover text on these tabs uses the site's own tooltip.

## [3.323.0] - 2026-11-30

### Functions

- `wcl-progression-sync` and `wcl-sync` take the season's raids and bosses from the one site-wide list (`raid_zones` and `raid_encounters`), not from each team's typed raid list (#1531). The progression sync no longer writes that list; a new season's raids are added by migration. Only the current season's raids are synced, so last season's raid stops syncing the day the new season starts.

### Project

- New app: the team home's Raid progression card, Guild home's team cards, the boss page and the Priority boss filter all show the season's raids from the site-wide list (#1531). A team's kills and AOTC come from its Warcraft Logs reports: AOTC is the first Heroic (or Mythic) kill of the raid's last boss, and nobody types dates. Each team's typed raid list is no longer read by the new app; it stays in the database for the current site until the switch.
- Edge Function and app tests for it, and time log rows for #1525's review and merge and for #1531.

## [3.322.0] - 2026-11-30

### Backend

- Each team now sets how much each attendance mark counts (#1525). Before, the percentages were the same for every team: Present, Bench and both leaves in full, Late with notice 90%, Excused 80%, Late without notice 50%, No Show 0%. Every team starts on those numbers, so nothing moves today. The team also picks what a change does: **Recount the season** (the default, as before) works every night out again with the new shares, and **From the change on** leaves nights already raided as they were, and switching to it moves no night. A change counts from the day it is saved, that day's raid included. Committed attendance scores, and so the priority score, count by the team's percentages.

### Project

- New app: officer Settings has a **How much each attendance mark counts** card, with a percentage for each mark and the Recount / From the change on choice (#1525). My profile, the Roster and the season close count attendance by the team's percentages. The Help page says "as the percentage your team's officers set" in place of "share". The Tentative choice shows each mark with the team's own percentage. A new team's settings open on the card, and the new-guild page links to it.
- Database and app tests for it, and time log rows for #1500's review and merge and for #1525.

## [3.321.0] - 2026-11-30

### Backend

- Removing someone now records whether the guild wants them back (#1500). A No needs a reason and goes on the person, not the character, so it follows them to alts and other teams in the guild. While it stands, Re-add is refused, on the current site too. Only a guild Owner or Admin can lift it, optionally leaving a watch-closely note. An officer can also mark someone removed earlier, before this question existed. Anyone who held an officer role when marked No keeps a record of it even after it is lifted, and only a guild Owner or Admin can clear that record. Officers can read the marks, team by team or as one list for the whole guild; raiders can't. Every mark, lift and clear goes in the audit log.

### Project

- New app: the Archive Member box asks **Welcome back?**, Yes by default, and No opens a required **Why not?** box (#1500). On the Roster's Archived tab, someone marked No gets a red **Not welcome back** tag with the reason and who marked them, and Re-add to roster is gone. A guild Owner or Admin sees **Welcome back** in its place, with an optional watch-closely note. Anyone else on the tab gets **Mark not welcome back** under Re-add, for people removed before this existed. Officers see that note under the raider on the Roster. Under the team's own list, **Across the guild** lists everyone marked on any team in the guild, with the teams they were on. Making someone an Officer or Team Owner who was an officer when marked No shows a warning first, but still goes through.
- Database and app tests for it, and a time log row.

## [3.320.0] - 2026-11-29

### Backend

- A new read, `raid_night_from_groups()`, gives what filling a raid night from the Boss Groups would put on it, without writing anything (#1933). The team's raiders and officers can read it, as they read a filled night.

### Project

- New app: every raid night's Boss lineup shows the current Boss Groups, however far out the night is, for raiders and officers (#1933). Before, only nights in the coming week did, and a night further out read "This night isn't planned yet" with a Fill from the groups button, so an officer who saved the groups and looked two weeks ahead thought they had not saved. Saving the groups now changes every night nobody has adjusted. The first change an officer makes to a night fills it from the groups and saves it, and from then on that night keeps its own lineup, as before. The "not planned yet" page and its button are gone, and the Help guide and its picture say so.
- Database and app tests for it, and time log rows for #1607's review and merge and for #1933.

## [3.319.3] - 2026-11-29

### Backend

- A Remove on the Roster tab made in the same moment signups close is no longer quietly undone (#1607). Closing signups, by the team leader or automatically when the season starts, now holds every character on the roster until it finishes, so a Remove waits for it: a character ticked to archive is already gone, and one that stays is then removed, as the officer meant.

### Project

- A database test checks that closing signups holds every roster character, and the time log row for #1607.

## [3.319.2] - 2026-11-28

### Backend

- On a tier token priority list, raiders wearing 4 and 5 tier pieces now tie (#1201). Both already have the 4-piece bonus, so the next checks decide between them: loot already lined up, then the score. A 5-piece raider at 9.0 now goes before a 4-piece raider at 8.0, where before the 4-piece raider always went first. The order is otherwise unchanged (1, 0, 3, 2, then 4 or 5 pieces). Saved priority lists keep their old order until an officer runs Suggest order again.

### Project

- New app: Settings > Loot says tier tokens go to raiders wearing 1 › 0 › 3 › 2 › 4 or 5 pieces, and a database test checks the tie.
- Time log row for #1201, and the review and merge for #1200.

## [3.319.1] - 2026-11-28

### Backend

- On the Mythic priority list, the same-item multipliers no longer go above 1 (#1200). A raider with no version of the item is x 1.0 (was 1.15), one with the Champion version x 0.95 (was 1.07), one with the Heroic version x 0.75 (was 0.85), so a score never passes 100 from them and the table is easier to read. Who wins is almost always the same: a Heroic copy costs a quarter against no copy (about 26% before), and a Champion copy costs 5% (about 7% before), so a close call between a Champion copy and none can now go the other way. The Heroic list, the equipped-slot steps and the wishlist steps are unchanged. Saved priority lists keep their old scores until an officer runs Suggest order again.

### Project

- New app: Settings > Loot shows the new Mythic numbers (1.0 / 0.95 / 0.75), and the database tests check them.
- Time log rows for #1496, #1474, #1955, #1579, #1585, the addon session (#57-#61) and #1200.

## [3.319.0] - 2026-11-28

### Backend

- Disenchanted, bonus-roll and personal loot, transmog picks and pets stop counting as loot received in Suggest order and the three loot reports, for a team that hasn't saved a response list on Settings > Loot (#1585). Suggest order no longer treats a disenchanted or bonus-roll item as one the raider already has (33 disenchanted items had counted as Katorrí's). A bonus roll or a disenchant no longer resets a raider's Raid nights since last item. Loot pace and BiS demand count only those awards too: Phoenix's Season 2 Loot pace goes from 530 items to 268. Off-spec wins still count in the reports as before, and awards from older imports with no response still count. It's the same rule the new app already uses, through one shared function, and a team's saved list still decides when there is one.

### Project

- A comment in the new app's loot response rules names the database function that has to match them.

## [3.318.0] - 2026-11-28

### Backend

- A loot import files each award under the season of its own date, not the current one (#1579). Importing an export that reaches back into Season 1 puts those awards in Season 1; awards from before the first season (the previous expansion) are left out. Items that aren't raid gear are left out too: an item the hub doesn't know is only kept when its boss is a raid boss, so a new boss's loot still comes in but toys, decor, recipes and Mythic+ bonus rolls don't. An award already on file is skipped even when it came from another officer's RCLootCouncil or from the first history import: the same character, the same item, within 5 minutes. Each award on file stands for one copy at most, so two real copies (a disenchanter's two drops from one kill) both come in. The import now returns the list of what it left out and why. The current site's import tab and the Sync app's upload keep working as they are.

### Project

- New app: Import loot lists what the last import left out, grouped by reason (not raid gear, from before the first season, already on file), with the item, boss, raider and date. Past imports lists a paste that spans two seasons under each season. The "Awards are filed under" line is replaced by a note that each award goes under the season of its date, and the Import button no longer waits for a current season.

## [3.317.0] - 2026-11-28

### Backend

- The progression card counts a killed boss's pulls up to its first kill, not every pull since (#1955). Farm pulls after the kill no longer add to it: Phoenix's Mythic Nek'zali the Soulcoiler read "Killed Sep 15, 2026, 5 pulls" and now reads 3, the pulls it took. A boss not killed yet still counts every pull. The card and a boss's pull chart page now show the same count. Every team's card is rebuilt when this applies, so killed bosses' counts drop at once; none goes up. The kill date and its report link are unchanged.

## [3.316.0] - 2026-11-28

### Project

- New app: each boss on the team Home page's progression card opens its own page with a pull chart (#1474). Mythic and Heroic are tabs. Four figures sit on top: when it was killed and on which pull, how many pulls, how many nights, and the furthest phase with the night it was first reached. The chart is one dot per pull in order, as high as the boss's health left when the pull ended, with raid nights shaded and labelled with their date and pull count; the best pull of each night is a brighter dot joined to the next night's, and a kill is a green diamond at 0. A Night by night table under it (night, pulls, best pull, the phase it got to, a Warcraft Logs link) is the chart's text alternative. Anyone who can see the progression card can see it, and it counts the team's main reports only. Links to the previous and next boss sit at the top. It stops at the first kill, since later kills are farm rather than progress, and hovering a dot shows its pull number and the health it ended at. Phase start lines are left off: the sync keeps each pull's last phase, not where a phase starts.

## [3.315.0] - 2026-11-27

### Backend

- `team_raid_pulls(team_id, encounter_id)` gives anyone, signed in or not, a team's pulls of one boss from its own raids, for the pull chart coming in #1474 (#1496): each pull once, as the progression card counts them, with when it started, the boss's health left, kill or not and its last phase. An alt run's pulls, and those of a report an officer marked as not the team's, are never returned. The pulls table itself (`team_raid_fights`) is no longer readable by the public: alt runs are in it. It is now read like the report list: the team's raiders, people with the team's Reports or Attendance permission, and site admins. The matching that counts a pull two raiders logged once is shared by the card and the new function, unchanged.

### Project

- Time log rows for #1473's PR, screenshots and merge, and #1496.

## [3.314.1] - 2026-11-27

### Project

- New app: Manage attendance gains a Reports list (#1473): every Warcraft Logs report the site has read for the team, newest first, with its date, its title (a link to the report), its pulls and kills, whether attendance came from it, and what it counts as: the title's verdict, or an officer's choice with who made it and when. Officers with the Attendance permission get a button per report to mark it as the team's raid or an alt run (through `set_report_kind()`, #1472) and one to go back to the title's verdict; a change that does not save says so on its row, and a report newly the team's raid runs the attendance refresh. The Exclude toggle stays where it was. Someone who can only read attendance sees the list without the buttons.
- Time log rows for #1472's review and merge and the start of #1473.

## [3.314.0] - 2026-11-27

### Backend

- An officer can mark a Warcraft Logs report as the team's raid or an alt run, or send it back to what its title says, through `set_report_kind()` (#1472), for anyone with the team's Attendance permission and site admins. It takes effect at once: a report made the team's raid takes the bosses it killed off the team's later nights that week; a report made an alt run puts back the bosses it took off (unless another of the team's raids killed them first, or an officer changed them since); the progression card is rebuilt. Each change is in the audit log. The page for it is #1473.

### Project

- Time log rows for the #1942 backfill session, #1471 and #1472.

## [3.313.0] - 2026-11-27

### Backend

- An alt run's boss kill no longer takes that boss off the team's later raid nights, and no longer shows in this week's kills on the lineup board (#1471). Only the team's own raids count: a report's kind on `team_raid_reports`, the officer's choice when there is one, else the title rule. A stored alt-run kill no longer stops the team's own first kill that week from taking the boss off. Every kill already stored on production is from a main report, so nothing changes for nights already planned. A kill is saved only once its report is (a foreign key), so a failed report write no longer leaves a kill that never skips anything. Anyone who can take a team's attendance can now read its report list, which attendance from logs reads on their sign-in.

### Functions

- Attendance (`wcl-sync`) decides which reports are the team's raid from `team_raid_reports` too, so an officer's choice there counts. A report the progression sync has not read yet falls back to the title rule ("Alt" as its own word) (#1471). The comment in `_shared/alt-run.ts` says so, which moves `wcl-progression-sync`'s version; its own comment now says a kill whose report did not save is refused and comes in as new on the next run.

### Project

- RLS tests seed each kill's report row first, as the sync writes it, with new cases for alt-run kills on the skip, a newly planned night and this week's kills; edge tests cover attendance reading the table and its fallback. `docs/RLS.md` and `docs/database-decisions.md` updated.

## [3.312.4] - 2026-11-27

### Project

- The revamp time log gains the rows for 2026-11-25 (the end of #1888 part 2) to 2026-11-27 (Sync window and logo, the tester sim and wishlist fixes, #1470, #1886, #1938, #1939), with the totals re-summed.

## [3.312.3] - 2026-11-27

### Project

- On a night's Boss lineup, a boss the site took off because the team already killed it this week reads "Killed" instead of "Skipped tonight" (#1939); "Skipped tonight" is kept for a boss an officer skipped. Put back works the same on both.

## [3.312.2] - 2026-11-27

### Backend

- A boss kill stays on the team's progression card after its Warcraft Logs report is deleted, whether it was a duplicate or deleted by accident (#1938). Since 3.312.0 the card dropped a deleted report's kills at its next rebuild. The same pull logged by two raiders now counts once, so a duplicate upload no longer doubles the pull count, and the card keeps the truest best attempt and the kill whichever log recorded them, linking to a copy still on Warcraft Logs when the copies agree.

### Functions

- `wcl-progression-sync`: a comment brought in line with #1938 (a missing report's fights still count); no change in behavior.

### Project

- Database tests for a deleted report's kill and a pull logged twice, and the decision log entry for the reversal (#1938).

## [3.312.1] - 2026-11-27

### Project

- On a night's Boss lineup, Needs a look gives one line for the bosses that are short instead of one line each (#1886): "Every boss is short" when they all are, otherwise "4 of 10 bosses are short" with their names in pull order. The boss headings in the grid carry the details, as before, and a screen reader now hears a boss's problems, buffs included, on its heading. The raider lines and the all-clear line are unchanged, and get the room back.

## [3.312.0] - 2026-11-26

### Backend

- Every Heroic and Mythic boss pull is kept, with how far it got, when it started and ended and the phase it ended in (#1470), so a later chart can show a team's attempts on a boss night by night. The progression card is now rebuilt from the pulls of the team's own raids: a pull, a kill or a best attempt in an alt run no longer counts toward a boss's pull count, its kill date or the AOTC date. A boss whose pulls all come from the team's raids shows the same numbers as before. A log deleted from Warcraft Logs stops counting, as before: the report is marked missing and left out until it comes back.

### Functions

- The progression sync writes each pull and has the database rebuild the card from them, instead of counting the pulls itself (#1470), and marks the reports Warcraft Logs no longer returns. It reads 25 reports a page instead of 50, to fit the extra fields in one query, at no extra Warcraft Logs cost.

### Project

- Tests for the kept pulls and the rebuilt card, with the numbers the old count wrote checked against the new one, and the schema docs, RLS reference and decisions log for them (#1470).

## [3.311.5] - 2026-11-26

### Project

- Settings > Season > Wishlist editing offers only seasons whose raid has been added, the same list as Season view (#1928). A team could open wishlists for a season with no raid yet, and the entries saved there showed on no officer page. A season already open without a raid stays listed, marked "no raid yet", so the team leader can turn it off.

## [3.311.4] - 2026-11-26

### Project

- The logo's arrowhead is bigger (#1924), so the Go Again ring reads as "go again" at small sizes: in the browser tab, on a phone's home screen, beside the site's name and on the front page's large ring. The link preview picture is retaken with it.

## [3.311.2] - 2026-11-26

### Project

- A QE Live sim is saved at the difficulty it was run at (#1926). A Mythic sim was saved as Normal, so its gains showed with an **N**, didn't count for Mythic on Missing sims and didn't show for Myth-track items on the Priority page. A sim already saved wrong needs removing and adding again.

## [3.311.0] - 2026-11-25

### Backend

- Each sim keeps the raider's average equipped item level when it was added, read from the daily gear sync by the database itself (#1888 part 2), so a sim can go out of date when their gear goes up. Older sims have none and are never out of date by gear.

### Project

- Settings > Loot > Sims has the rest of **Out of date** (#1888 part 2):
  - a sim goes out of date **after a number of days** or **on a set day each week** (at the weekly reset's time);
  - **or when gear goes up** 3 or 6 item levels (3 to start), or never;
  - **then** it's greyed out (as before, the default) or hidden: a hidden sim's gains disappear and it counts as no sim, but the raider still sees it on their profile, marked not counted, until they add a new one;
  - **Need one per difficulty**: off, an up-to-date sim at any needed difficulty keeps a raider off Missing sims.
- The Priority page, Wishlist tab, Missing sims and the profile's sims list all follow these rules.
- Help's "Add your sim" guide says when a sim goes out of date.

## [3.310.0] - 2026-11-25

### Backend

- A raider keeps one sim per setup (#1888): each sim now records its fight length, and a new sim replaces only the one run with the same fight style, number of targets and length. A QE Live sim, which has none of these, stays one per difficulty and spec. Removing a sim goes by the sim itself (`delete_character_sim()` takes its id). Nothing existing is changed.

### Project

- Settings > Loot has a **Sims** tab (#1888 part 1). The team leader sets, and officers see read-only:
  - **General:** which difficulties need a sim (Missing sims lists only those), whether items are simmed fully upgraded or as they drop per difficulty, whether equipped gear is simmed as it is or fully upgraded, and whether gains show as a percent or raw numbers (healers always show a percent).
  - **Setups:** named fight styles, target counts and lengths, each with a weight. The gain officers see is the average by weight; a setup a raider hasn't added, or whose sim is out of date, counts as no gain. A QE Live sim counts as every setup.
  - **Every sim must:** raid buffs on, no Power Infusion and the default rotation (on to start); sockets added, the nightly SimulationCraft and high precision (off to start).
  - **Out of date:** the days setting, moved here from the Loot tab.
- Adding a Raidbots sim checks it against the team's settings and turns it away with the reasons ("It was run as Patchwerk, 1 target, 5 min, which isn't one of the team's setups: ...").
- The Priority page, the Wishlist tab and Missing sims follow the setups: gains are weighted, Missing sims names a setup a raider still needs ("No Several targets sim"), and a difficulty the team doesn't need says so.
- The profile's sims list names each sim's setup when the team has more than one, and marks a sim that matches none.
- Help's "Add your sim" guide mentions setups and the team's checks.

## [3.309.0] - 2026-11-25

### Backend

- A raider keeps one sim per spec (#1916): each sim is saved for the spec it was run as, so a raider who plays three specs keeps three Mythic sims, and a new one replaces only its own spec's. `save_character_sim()` and `delete_character_sim()` take the spec and refuse one of another class than the character's. Sims saved before this are taken as the character's roster spec. Saving also checks the report is for this character: its name and realm must match, and a report with no realm is turned away. A character with no roster spec takes no sims until an officer sets one.

### Project

- Adding a sim reads the spec from the report, Raidbots' SimulationCraft profile or QE Live's report, and turns away a report that names none or one run as another class (#1916).
- The Priority page's gain, and its sort, is the sim for the spec the raider is on the roster as. Each gain leads with its spec's icon, the roster spec's always first, even with no sim. Other specs' gains follow, greyed, for information only: a better gain on another spec doesn't move a raider up.
- The Missing sims tab counts only the roster spec; other specs are optional.
- The Wishlist tab shows every spec's gain for each item behind its spec's icon, the roster spec always first, and the sims list names each sim's spec, with Remove taking away just that one. Help's "Add your sim" guide says so.

## [3.308.0] - 2026-11-24

### Project

- The Priority page shows each raider's sim gain beside their mark, for the track on screen: their Heroic sim on the Heroic track, their Mythic sim on Mythic (#1443). A tier token shows the gain of the piece it becomes for the raider's class. An out-of-date sim's gain is greyed, "No sim" means none at that difficulty, and a dash means their sim didn't include the item. In the editor, the raiders marked but not ranked are sorted BiS first, then 2nd Choice and Sidegrade, each biggest current gain first, with old sims and no sims last.
- The Priority page has a **Missing sims** tab with a count: the raiders on the roster with no up-to-date sim at the track's difficulty, saying whether they have none or an old one.
- Sims stay out of the RCLootCouncil string officers paste in game; they will reach the game only through the Sync app (#1441).

## [3.307.0] - 2026-11-24

### Backend

- Raiders' droptimizer sims are stored (#1443): one sim per character per difficulty, Raidbots or QE Live, with every result in it (each item, slot and item level, and the gain). `save_character_sim()` and `delete_character_sim()` write them, for the raider, an officer who manages loot (not on the team leader's character, whose sims are the leader's own), or a site admin. A new sim replaces the one at the same difficulty. Anyone can read them, like the rest of a profile.

### Project

- My profile's Wishlist tab shows each item's sim gain beside its marks, one per difficulty ("M +1.98%  H +1.20%"), and lists the raider's sims above the slots (#1443). A raider, or an officer who manages loot, pastes a Raidbots droptimizer or QE Live upgrade report link there; the page reads the report, checks it's for this character, and saves it. A tier token shows the gain of the piece it becomes. QE Live shows the fully upgraded gain. A sim older than the team's setting says Out of date and its gains are greyed. A Loot council team, which has no Wishlist tab, gets a Sims tab listing each sim's upgrades instead.
- Settings > Loot has a Sims card: the team leader sets how many days a sim stays up to date, 14 until changed (#1443).
- Help has an "Add your sim" guide (#1443).
- The Access card's Save button on Settings > Loot reads "Saving…" while it saves, instead of a broken character.

## [3.306.0] - 2026-11-24

### Backend

- The database can take loot from the Sync app (#1442): `upload_rclc_loot()` imports the same RCLootCouncil entries an officer pastes today, skipping any entry whose player isn't on the team's roster, since RCLootCouncil's history also holds raids from alts and other teams. Duplicates are skipped as before, so sending the same night twice adds nothing, and only someone who may import for the team can send it. Nothing calls it yet: the Sync app hooks in once it can be linked (#1452).

## [3.305.1] - 2026-11-23

### Project

- My profile: the side column (Characters, Wishlist, Attendance, M+ exclusion) is back on the right from the top of the Overview, beside Your week, the stats, Equipped gear and loot priority, instead of starting below them (#1907). Equipped gear stacks its two columns into one when the main column is too narrow for both, so it still never scrolls. Phones are unchanged.

## [3.305.0] - 2026-11-23

### Project

- Officers who can change the roster see a count on Team > Roster in the sidebar while raiders are waiting on an answer to "Ask to raid on this one" (#1908), as Attendance and Recruiting already show what's waiting. It clears once each request is approved, refused or cancelled. Raiders see no count. Only these requests count, not the rest of the roster's Needs a look box.

## [3.304.0] - 2026-11-22

### Backend

- Two loot access settings per team (#1560), both starting on today's access. **Who can open loot history:** everyone on the team, or officers only. The Loot history page now reads through `team_loot_history()`, which refuses raiders when the team keeps it to officers; the loot rows stay readable for Home, profiles and Priority. **Who can import RCLootCouncil exports:** officers, or the team leader only. The loot table's officer write rule is split so adding rows follows the setting, while officers can still reassign and fix rows. A loot row can no longer be moved to another team except by a site admin.

### Project

- Settings > Loot has an Access card for the two settings, saved by the team leader and read-only for officers (#1560). Loot history tells a raider when the team keeps it to officers, and Import loot tells an officer when the team leaves importing to the team leader.

## [3.303.0] - 2026-11-22

### Project

- Boss groups: click a raider's name to put them in, or take them out, on every boss at once, as on a night's Boss lineup (#1894). Nothing is saved until Save groups; the cells show the "not saved yet" mark. The name is plain text for anyone who can't change the groups. The grid's corner hint and the Boss groups Help guide mention it.

## [3.302.0] - 2026-11-22

### Project

- The team menu's Loot history page is built (#814): the team's loot from every season, counted, with no player anywhere. It opens on every item and how many times it has dropped. Filters: item name, tier tokens (every token, or one armor type's), season, track, boss, slot, armor type and a date range. The count comes first; Show picks By item, By boss, By season or Every drop. Responses the team hides from loot history (Settings > Loot) are left out. Anyone on the team can open it until #1560's access setting exists.
- Item links across the new app show Wowhead's hover tooltip: the app now loads Wowhead's tooltip script, with its own link colors and icons off.

## [3.301.0] - 2026-11-22

### Project

- The new app no longer mentions a BiS source or the officer BiS lists (#1343): Archive season (Settings > Danger zone) stops saying every player's submitted BiS source is cleared, and Season View (Settings > General) stops naming "BiS Lists". The current site is not being changed, and the database half stays #1890, after cutover.

## [3.300.0] - 2026-11-22

### Project

- Boss groups uses the same grid as a night's Boss lineup (#1884): boss pictures, pull numbers, the count and fill bar under each boss, role counts, hover details and the Names / Solid bars choice. Both pages render one component from one file (`RaidGrid.tsx`), so a change to it reaches both. Boss groups leaves out what belongs to one night (RSVPs, Skip, picks, the night's Needs a look strip) and keeps its own Needs a look and Coming nights panels, "In no group", Edit cap and a "Not saved yet" mark on changed cells. The old Boss groups grid and its styles are gone.
- The Boss groups Help picture retaken, and the Boss groups and Boss lineup guides mention the Heroic / Mythic switches (#1688).

## [3.299.0] - 2026-11-22

### Backend

- A raid night gains a half it is missing (#1688, part 2 of 2): each plan a night copies is filled while that half has no rows, so a team that fills its Heroic plan after its Mythic one, or moves a night to Heroic into Mythic, gets the Heroic half on nights already filled within the hour, or at once from "Fill from the groups". A half added beside one already there follows its pull order. `set_raid_night_boss_order` takes the half (`p_plan`, Mythic when left out): the listed bosses swap places on both halves and a boss only on the other half keeps its place; saved for every night after, the team's order is the whole night's, so that boss keeps its place on later nights too. `fill_raid_night` returns bosses rather than rows, so a two-half night isn't counted twice.

### Project

- Boss groups has a Plan switch, Heroic (Normal nights use it too) or Mythic, opening on the team default's (#1688). Heroic counts 10 to 30 raiders on every boss: under 10 shows open spots, over 30 over. On Heroic only that and a role short of its target (fewer than 2 tanks, say) need a look; more of a role than its target, or a missing buff, doesn't (Kat, 2026-11-22). The buff row still shows what's missing. A boss's own cap stays a Mythic setting.
- A Heroic into Mythic night's Boss lineup has a Lineup switch between its Heroic and Mythic halves, the same switch component as Boss groups, Heroic first; a night with one difficulty shows its half with no switch. Both switches are off while there are unsaved changes. Each half saves, skips and orders on its own. Needs a look lists both halves' bosses, each named Heroic or Mythic.
- "Your bosses tonight" shows a card per half on a Heroic into Mythic night. Attendance's "first boss" reason and the Boss lineups report read each half apart, the Heroic half first.
- Page, report, attendance and database tests for the two plans.

## [3.298.0] - 2026-11-21

### Backend

- Boss groups and each night's lineup now come in two plans, Heroic and Mythic (#1688, part 1 of 2). Every group, night boss, night lineup and "who was actually in" row carries a `plan` (`heroic` or `mythic`). A Heroic night copies the Heroic plan, a Mythic night (or one with no difficulty set) the Mythic plan, and a Heroic into Mythic night both, so it has a Heroic and a Mythic lineup for each boss. Every row there today became Mythic, and the Heroic plan starts empty, so nothing anyone sees changes until the page lets officers fill it (part 2). `set_boss_group`, `set_raid_night_lineup`, `set_raid_night_boss_skipped` and `record_raid_night_participation` take the plan (Mythic when left out); a new `raid_night_plans` says which plans a night copies. A boss killed earlier in the lockout is now skipped on the half of the night run at the kill's difficulty only, so a Heroic kill takes a Heroic into Mythic night's boss off its Heroic half.

### Functions

- `wcl-sync`: who was in for each boss is recorded per half of the night, a Mythic fight to the Mythic half and any other to the Heroic half, and lateness is judged against a raider's first boss across both halves, the Heroic half first (#1688). The officer channel's late flags follow the same order.
- `discord-bot-webhook` and `discord-interactions`: the weekly lineup post shows one half of a Heroic into Mythic night, the Mythic one (#1688).

### Project

- Database and Edge Function tests for the two plans; the time log rows.

## [3.297.0] - 2026-11-20

### Backend

- Officers can order the raiders within each role on Boss Lineup (#1683). The team's order is kept in a new table, `team_raider_order`, one row per team and raider, saved through a new function, `set_lineup_raider_order`, which takes one role's raiders in their new order (an empty list puts the role back to A-Z). A raider with no place yet lists after the placed ones, A-Z. Raiders on the team can read the order; only the team's officers and leader (or a site admin) can change it.

### Project

- Boss Lineup: each role starts A-Z, and on a computer an officer drags a raider's name, or uses the ▲ ▼ that show on hover or keyboard focus, to move them up or down within their own role (#1683). A blue line shows where they will land, below the raider you are over when moving down and above when moving up. It saves at once, for the whole team (every officer and raider sees it), and never shows as an unsaved change. A role with its own order shows Sort A-Z in its heading, which puts it back. A raider who joins later lists last in their role. Phones and raiders see the order but can't change it. The Help guide says how.
- Database and page tests for the raider order.

## [3.296.0] - 2026-11-19

### Backend

- Officers can set what each boss needs: tanks, healers, melee and ranged (#1682). Kept in a new table, `team_boss_role_targets`, one row per team and boss, saved through a new function, `set_boss_role_targets`. A boss with nothing of its own uses the team's targets (2 tanks and 4 healers unless the team says otherwise), and no melee or ranged count, as before. Raiders on the team can read a boss's targets; only the team's officers and leader (or a site admin) can change them.

### Project

- Boss Lineup: on any device, an officer opens "What Ula'tek needs" from the sliders button under a boss and sets tanks, healers, melee and ranged with - and + (#1682). Each press saves at once, for every night, and never shows as an unsaved change. Melee and ranged start at Any. "Use team targets" puts the boss back. A boss with its own targets shows a blue line under its count ("Wants 3 tanks"), and its role counts, warning, fill bar, tip and Needs a look check against them: tanks and healers short or over, melee and ranged as a minimum (Kat). Raiders see the line but can't change it. The Help guide says how.
- Database, page and accessibility tests for a boss's targets, light and dark. The revamp time log's rows for PR #1880 after it opened, and this one.
- The schema-docs check pins tbls to 1.96.0, like the Supabase CLI. tbls 1.97.0 (2026-11-19) lists Supabase's own enum values in a different order, which failed every migration PR's schema docs check with nothing changed.

## [3.295.0] - 2026-11-19

### Backend

- Officers can set the order a team pulls its bosses in (#1679). A night's order saves through a new function, `set_raid_night_boss_order`, that refuses a change made after someone else changed it. Saved for "that night and every night after", it also becomes the team's order, kept in a new table, `team_boss_order`. Every coming night already planned follows it, one set by hand too (Kat). New nights are planned in it, with a boss the order doesn't list after the rest, in the game's order.

### Project

- Boss Lineup: on a computer, an officer drags a boss heading to a new spot, or uses the ‹ › arrows that show when hovering or tabbing to it (#1679). A blue line marks where the boss will land, the pull numbers change as bosses move, and the save bar lists them ("Sszorak to pull 1"). Save… asks just that night or every night after, like a lineup change. A phone shows the order but can't change it. The Help guide says how.
- Database, page, browser and accessibility tests for moving a boss, light and dark. The revamp time log's rows for PR #1879 after it opened, and this one.

## [3.294.2] - 2026-11-18

### Project

- The Projected Roster's Trial, Backup tank and Backup healer checkboxes (and the dashes for people keeping their character) sit centered under their headings, on desktop and at phone width (#1872). A browser test measures a box against its heading. The revamp time log's rows for PR #1878 after it opened, and this one.

## [3.294.1] - 2026-11-18

### Backend

- A raider who signs up for next season on a different character keeps their own Trial status (#1871). Until now the new character went onto the roster as a Trial unless an officer unticked it, dropping the raider in loot priority. With Trial left unset, closing signups (by hand or when the season starts) now copies it from the character being left, as an approved main swap during the season already does. New people and first mains still start as Trial, and an officer's tick or untick still wins.

### Project

- The new site's Projected Roster ticks Trial on a "Changing from" row the same way closing signups will: unticked when the old character isn't a Trial.
- Database tests for a swap from a non-Trial and a Trial character and for an officer's choice winning, in both ways of closing signups; a page test for the Projected Roster's box. The revamp time log's #1873 row corrected to its real times, and this one.

## [3.294.0] - 2026-11-18

### Functions

- The weekly boss lineup post in Discord names a character or spec an officer picked for a boss (#1873). The swaps and the picture's description say "8. Ula'tek: Katorrí on Kattotem (Restoration Shaman)" or "4. Sszorak: Katorrí as Destruction", and "back on their main" where a pick ends. In the picture, that raider's cell shows the spec's icon in a frame of the class played, as on the site's grid; the bot reads spec icons the way the signup picture does. A raider with no picks shows exactly as before, and a post with no picks isn't edited.

### Project

- Edge Function tests for a pick on the first boss, an alt coming in, a return to the main, the drawing's spec icons, and a pick edited into a post already up. The revamp time log's rows for PR #1874 after it opened, and this one.

## [3.293.0] - 2026-11-18

### Backend

- A boss lineup and a boss's usual group record which character and spec each raider plays, not only who is in (#1580). Left alone, it is their roster character in its usual spec, so every lineup already saved is unchanged. A pick must be one of the raider's own characters, in a spec its class has. Filling a night from the groups, a group save reaching coming nights, and putting a skipped boss back all carry the picks. An alt someone takes off their character list puts them back on their main. Teammates can see an alt picked for their team's lineups, and no other alt.

### Project

- Boss Lineup: a ⇄ on every cell opens "What Katorrí plays on Sszorak", listing the raider's characters (their main first, then their alts) with every spec of each class and the usual one marked (#1580). Picking one swaps them, or puts them in if they were out. A swapped cell shows the spec's icon (before the alt's name in Names, centered in Solid bars) in that class's color. The role counts, buffs and Needs a look follow the pick, and the save bar lists it ("Bo as Shadow for Nek'zali"). Picks save with the same "just this night / every night after" choice, and a pick that differs from the usual group gets the tonight-only moon.
- "Your bosses tonight" says what to bring where it isn't the raider's main in its usual spec: "Destruction", or "Your Restoration Shaman (Kattotem)".
- The Boss groups page keeps the picks in each group when it saves.
- Database, page, browser and accessibility tests for the picker and saved picks, light and dark; the Help guide mentions the ⇄.

## [3.292.0] - 2026-11-18

### Backend

- Each person's Boss Lineup cell style (Names or Solid bars) is saved to their own account, so it follows them to every device and never changes anyone else's screen (#1681).

### Project

- Boss Lineup in the new app is redrawn (#1681). Raiders are grouped Tanks, Healers, Melee and Ranged, A to Z, and each group's heading row counts that role on every boss against the team's target. Each cell is colored by class: Names shows the raider's name in class color on a slate cell, Solid bars a dimmed class-color bar, and each person picks their own. Sitting out is an empty dashed cell.
- Clear markers on the cells: a blue moon and border for "tonight only, not the usual group", and an amber "!", stripes and border for someone in who said they're not coming.
- Each boss heading shows the boss's picture from Warcraft Logs with its pull number, the count against the cap, a warning count and a fill bar (green full, amber short, red over, blue for a flex boss with room). An amber ring marks a boss with a problem, and hovering a column lights it up.
- One Save… button asks how far the change reaches: just that night (the default), or that night and every night after, which also makes it the usual group. The bar lists what changed ("Bo out on Sszorak", "Ed in all night"), and Needs a look sits above the grid on three fixed lines: each boss's open spots, roles short or over their target, buffs missing, and anyone in who said they're not coming. Hovering a boss, in its heading or in Needs a look, opens a card right away, above the boss so it never covers the raiders: the boss's raiders, tanks, healers, melee and ranged against their targets, anything short in amber, and each missing buff by name.
- Clicking a raider's name sits them out on every boss, and clicking again puts them back, for anyone, not only the bench.
- Officers can change the lineup on a phone too (skipping a boss stays on a computer), and the team's raiders see the same grid, read-only. A flex boss between the raid's cap and its own is no longer flagged as short.
- Page, browser and accessibility tests for the new grid, the save choice, phones and raiders, light and dark; the Help guide and its picture show the new page.

## [3.291.0] - 2026-11-17

### Project

- News in the new app is a blog now. The News page has a Pinned post at the top, category filters (All, Features, Fixes, Changes, Announcements), a search box, and every post in a timeline by month. Each post opens on its own page, with its cover picture, headings, lists, bold, links and pictures, Copy link, Edit and Delete buttons at the top (Edit and Delete for Staff), a Recent news list of the five newest other posts beside it, and a link to the next older post at the bottom, so it can be shared in Discord. Guild home's "Latest news" and the front page link to the posts themselves (#1230).
- Staff can write posts on the site: a New post button, an editor with Heading, Bold, List, Link and Picture buttons and a live preview beside it, a cover picture with a caption, captions on the pictures in the post, Pin to the top of News, Save draft and Publish. Staff also get Edit and Delete on each post, and see drafts under "Not published yet". The "something new" dot on News follows the newest published post.
- Each type of post has a symbol beside its name (a star for a feature, a wrench for a fix, arrows for a change, a megaphone for an announcement), shown in the timeline, on a post and in the Recent news list. Cover pictures keep their own shape instead of being cropped to 16:9, the post column is wider, and the News page uses the site's usual page width (summaries stay a readable length).
- A picture that does not upload says why: the wrong file type, over 5 MB (with its size), not signed in as Staff, or the connection dropping, naming the file.
- Page and browser tests for the News page, a post's page and the editor, light and dark. The new app no longer carries a copy of `news.json`; the current site keeps reading it until cutover.

## [3.290.0] - 2026-11-17

### Backend

- News posts live in the database now, so Staff can write them on the site (the pages follow in #1230). Anyone reads a published post; only Staff read drafts and write, edit, pin, publish or delete. Each post has its own address for linking from Discord. Pictures go in a new public bucket that only Staff upload to. Every `news.json` entry is copied in as a published post; the current site keeps reading `news.json` until cutover (#1523).

### Project

- Database tests for who reads and writes news posts and their pictures.

## [3.289.0] - 2026-11-17

### Backend

- A team chooses what the bot does with a raid's Discord posts once the raid has passed: mark them as finished (the default) or delete them. Each sheet and weekly lineup post records when it was handled, so it happens once (#1825).

### Functions

- 4 hours after a raid starts, the bot marks its signup sheet as finished ("This raid has finished.", with no dropdown or buttons, the roster picture kept) or deletes it, as the team chose. The weekly lineup post does the same once the week's last raid night has passed, and is never edited again after. Nobody is pinged, and a post the bot can no longer reach is let go (#1825).

### Project

- The new app's Settings > Discord has "Once a raid has passed" under Signup sheets: Mark it as finished, or Delete it. Help's Discord setup guide mentions it.
- Database, Edge Function and page tests for it.

## [3.288.0] - 2026-11-17

### Frontend

- The Rotator status is gone from the roster, the profile and the Calendar: no Rotator tag, group, filter or "Mark as Rotator" button, and no "Set in for week" on a raid night. Anyone who was a Rotator is on the Bench now, and the Calendar's count leaves them out with the rest of the bench.

### Backend

- The Rotator status retires (#1352). Everyone marked Rotator moves to Bench, the column and the week-assignment function go, the "Rotator-In" answer is no longer accepted, and loot priority sorts full status, then Trial, then Bench.

### Project

- The new app drops Rotator too: no Rotator tag on the roster or profile, no "In for the week" when an officer changes an answer, and "Bench" where the Calendar said "Bench and rotators".
- Tests and generated schema files follow; the rotator week tests are removed.

## [3.287.0] - 2026-11-17

### Backend

- A raid night can carry its own title. Each weekly night keeps one, and a single date can have its own that wins for that date only, so "Ulatek Prog" on one Tuesday goes back to the weekly "Mythic Prog" the next week. Whoever can edit the schedule writes them; anyone reads them, like the schedule (#1478).

### Project

- The new app's Calendar shows a night's title on its month tile and its page, with "Optional night" or "Extra night" and the difficulty beside it; with no title, a night is still headed by its difficulty. Officers set a title for each weekly night in Edit schedule, and "Rename this night" on a night's page sets one for that date; leaving it empty goes back to the usual title (#1478).
- The new app's Calendar shows Edit schedule, adding a night, cancelling, renaming and bringing a night back only to those with the Edit schedule permission, which is what the database checks; before, seeing RSVPs was enough to see them, and saving then failed. A weekly night's audit entry now names its title.
- Database, page and browser tests for it, and time-log rows for #1484's merge and #1478.

## [3.286.0] - 2026-11-17

### Backend

- Officers can read which Battle.net and Discord account each team member connected: the BattleTag and the Discord username, for the team's current members. Only whoever can edit the roster, or a site admin (#1484).

### Project

- The new app's Roster shows each member's BattleTag and Discord username beside the two logos under their name, so a wrong or stale link stands out. A connected account with no name on record still lights its logo, and one that isn't connected still says Not linked (#1484).
- Database, page and browser tests for it, and a time-log row for #1847's merge.

## [3.285.0] - 2026-11-16

### Backend

- A new table remembers the officer-channel post for each team and raid night, so later runs edit that post instead of posting again (#1847).

### Functions

- After the hourly attendance refresh, the bot posts a raid night's problems to the team's officer channel once: who needs a look and why, in the same words as the site's Needs a look list, plus anyone in the log who isn't on the roster, with a link to Manage attendance. Later runs edit the same post as officers set statuses, down to "all set". Only nights from the last week post, so the items already waiting don't flood the channel. No officer channel set: no post. Names are plain text, and nobody is pinged (#1847).

### Project

- Edge Function and database tests for the officer post, and time-log rows for #1344, #1845 and #1846.

## [3.284.0] - 2026-11-16

### Backend

- A raider's Calendar RSVP now fills in their attendance on its own, when it was set before the raid started: Absent becomes Excused, and Late becomes Late (with notice) when they missed their first boss. Someone who said Absent or Late but turned up on time stays Present. An RSVP changed after the start doesn't count. Rows filled this way show "Calendar (RSVP)" as where the status came from (#1846).
- Each team picks what a Tentative RSVP becomes when the raider isn't in the log: Needs a look (an officer decides, the default), or any attendance status except the two leave ones (#1846).

### Functions

- `wcl-sync`'s refresh lays each raider's RSVP over what the log showed, for the nights it reads, and never changes a status an officer set (#1846).

### Project

- Manage attendance in the new app shows a "Needs a look" list: each raider, the night, and why (late for the first boss they were in the lineup for, not in the log, said Tentative), with a status picker right in the item, on a phone too. The item leaves the list once set. Above it: when the hourly refresh last ran (or why it failed), "Scores waiting on N items", and Commit anyway. People in the log who aren't on the roster are listed under it. The Attendance menu shows the count. Settings > General has a new Attendance section for the Tentative choice (#1846).
- Database, Edge Function and page tests for all of it.

## [3.283.0] - 2026-11-16

### Project

- Two new officer reports. Unclaimed lists the roster spots nobody has claimed yet (characters with no Member behind them, and Members an officer typed in), with how many of the roster they are, officers only. Wishlist completeness shows each raider's wishlist this season as Not started, Partly done (for example 12 of 16 slots) or Done, with a Pass counting as a slot done, by role and sortable, for ranks that can see loot. Each raider's own profile now says the same status under the wishlist summary (#1344).
- Revamp time log: #1845's merge, and #1344.

## [3.282.0] - 2026-11-16

### Frontend

- Commit Attendance Scores on the Attendance tab now asks the database to work the scores out, the same calculation the hourly run uses, instead of doing the math in the browser. The numbers are the same (#1845).
- A status set from a raider's profile card now counts as the officer's, like one set on the grid, so the hourly run never changes it (#1845).

### Backend

- Attendance refreshes from Warcraft Logs on its own every hour, for every team with a Warcraft Logs guild, and commits the scores to loot priority when nothing needs an officer's look. A raider on the roster who isn't in the log and has no status is now saved with a blank status as "Absent?", like "Late?" already was, and either one stops the automatic commit until an officer picks a status. People in the log who aren't on the roster are saved for officers to see but never hold the commit back. Each team's last run is recorded, with any error (#1845).

### Functions

- `wcl-sync` takes the hourly run: a secret header, the service role, every team in turn, the same refresh as the button, then the commit only when nothing is waiting (#1845).

### Project

- The new app's Commit button calls the same database calculation. Database and Edge Function tests for the hourly run. Revamp time log: #1641's merge, and #1845.

## [3.281.0] - 2026-11-15

### Backend

- Two reference tables name what the weekly row stores by id: the bosses of each season's counted raids in the game's order, and every Mythic+ dungeon by its id. Midnight Season 2's raids are filled in (#1641).

### Project

- The Audit page has four more tabs: Great Vault, Raids, Dungeons and Crests. Great Vault shows all nine slots per raider (Raid, Dungeons, World) with the item level each offers, colored by track, what is left to fill an empty one, and a Filled count out of 9. Raids shows the highest difficulty killed per boss with counts per difficulty, for this week, last week or the whole season. Dungeons shows this week's or last week's rating, runs and best key, then the best key in each dungeon this season (bold when finished in time). Crests shows each crest type earned against this week's cap, Capped when full and the earned total for types with no cap; crests on hand wait for the addon (#1641).
- Revamp time log: #1640's merge, and #1641.

## [3.280.0] - 2026-11-15

### Project

- The Audit page has three more views, as tabs beside the Summary, each at its own address: Gear, Upgrades, and Enchants & gems. Gear shows every raider's item level in all 16 slots, colored by track, with marks for no enchant, an empty socket and embellished (information only). Upgrades shows items per track, each slot's upgrade step out of its track's steps (bold when done) and the steps left to buy. Enchants & gems shows a column per enchantable slot of the current season (from the season settings) with the enchant's name and rank or None, then each socket's quality or Empty, then Empty, Low quality and Epic gem totals, under the team's Strict, Lenient or Casual rule. A raider whose gear has not been read yet shows dashes instead of everything missing (#1640).
- Revamp time log: #1639's review and tweaks, and #1640.

## [3.279.0] - 2026-11-15

### Backend

- Each raider's weekly row keeps their equipped item level and the highest item level they have ever had. The highest never goes down, so someone who logs out in PvP gear is not shown low (#1639).

### Functions

- The gear sync also reads each character's summary and saves their equipped item level on the weekly row (#1639).

### Project

- The new app has an Audit page in the Team menu that everyone on the team can open. It lists every raider by role (or armor, class, or no groups), with each group's average item level and how many need a look. Needs attention across the top names who has missing enchants, empty sockets, no epic gem, is below the team's Great Vault rule (only when one is set) or has not updated today. Each raider's row shows issues, item level (highest ever, with a switch to what they wear now), M+ rating, sparks, tier pieces by track, enchants and gems as counts, the Great Vault as a bar per slot, this week's M+ runs and bosses, and when they were last updated. A This week / Last week switch changes the vault, M+ and raid columns. Embellishments are information only, and low-quality gems are not flagged (#1639).
- Opening a raider on the Audit page shows what to fix by slot, the Great Vault drawn as in game ("7 of 9 slots filled"), crests earned against their cap, and M+ runs with a This week / Last week switch (#1639).
- My profile has a Your week card, phone-friendly: what to fix before raid, item level, M+, raid, crests and the Great Vault (#1639).

## [3.278.0] - 2026-11-15

### Backend

- The team's roster audit rules are saved with its other settings, by the team's officers as well as its owner; everyone on the team can read them. A vault rule with every row at No minimum is saved as no rule (#1638).

### Project

- The new app's Settings > General has a new Roster audit card. Officers pick how strict the audit's enchant and gem check is: Strict (every enchant and gem the highest rank), Lenient (highest rank only where it gives primary or secondary stats; Leech, Avoidance, Speed and the like any rank) or Casual (any rank). They can also set a weekly vault rule, such as "at least 1 Dungeons slot". A team starts on Lenient with no vault rule. The audit page that uses them comes next (#1638).
- Revamp time log: #1638.

## [3.277.0] - 2026-11-15

### Backend

- Each raider's weekly row now works out their Great Vault: Raid (2, 4 and 6 bosses), Dungeons (1, 4 and 8 keys) and World (2, 4 and 8 delves). A filled slot shows the item level and track it offers, from the weakest run it counts; an empty one shows how many runs are left. Season 2's rewards are stored as season settings: Heroic kills offer Myth 1/6 (318), Mythic 334, and the last two Mythic bosses 344; a +10 key offers 318; Tier 8 delves and up offer 305. World counts delves only for now. Nothing shows on the site yet (#1637).

### Functions

- The gear sync saves which raid each boss kill was in, so the vault counts only this season's raids (#1637).

### Project

- Revamp time log: #1637.

## [3.276.0] - 2026-11-15

### Functions

- The gear sync now also saves each raider's week for the roster audit: M+ runs since the reset and their rating, raid bosses killed per difficulty, crests earned per type and delves done per tier, each with when it was last updated. A raider on two teams is read once. If one of Blizzard's replies fails, that part keeps what it last had instead of going blank. Nothing shows on the site yet (#1636).

### Project

- Revamp time log: #1636.

## [3.275.1] - 2026-11-15

### Project

- The new app's BiS List & Loot priority card shows the best copy a raider marked received, not the first (#1840). A raider who marked an item Heroic and then Mythic now sees "Received Mythic" with no Mark received button; before, it kept saying Heroic and the button refused a second Mythic mark. The current site already did this.
- Revamp time log: #1840.

## [3.275.0] - 2026-11-15

### Backend

- Each raider's saved gear now keeps, per slot, the permanent enchant, the gem in each socket (an empty socket kept as empty), whether the piece is embellished or crafted, and its upgrade step on its track (for example Hero 4/6). Oils and whetstones don't count as enchants. Nothing shows on the site yet (#1634).

### Functions

- The gear sync fills those in from the Blizzard reply it already reads, reading sockets from the item rather than assuming them from the slot (#1634).

### Project

- Revamp time log: #1635's review and merge, and #1634.

## [3.274.0] - 2026-11-14

### Backend

- The roster audit's weekly row: one per character per week (named by the reset Tuesday), holding raid kills, M+ runs and rating, delves, crests, the Great Vault and the gear counts, each with when it was last synced. A character's teams and its owner can read it; only the syncs write it. Nothing fills it or shows it yet (#1635).

## [3.273.0] - 2026-11-14

### Backend

- The roster audit's season settings, for Midnight Season 2: which slots take an enchant (weapons, head, shoulders, chest, legs, feet, both rings), the enchants and gems that count with their ranks and which gems are epic, and each Mistcrest's weekly cap (100 a week from August 11, lifted on October 20) and the statistic Blizzard counts it in. Old-expansion enchants and gems count as none. Nothing shows on the site yet (#1633).

## [3.272.0] - 2026-11-14

### Backend

- A team's starter application questions can carry the team's own wording, stored with its other starter changes; the application form and sent applications use it, and other teams keep the starter wording (#1826).

### Project

- (new app) Recruiting settings, Application questions: each starter question has Edit wording, a Reworded note and Reset to the starter wording, and keeps its place, group, answer type and switches. The "Turn it off and add your own" note is gone, and the Set up recruiting guide says to edit the wording (#1826).

## [3.271.0] - 2026-11-14

### Project

- (new app) Bench fairness counts boss slots sat out, with the bosses each raider sat most, once a team has planned boss lineups; until then it still counts nights benched (#1247).

## [3.270.2] - 2026-11-14

### Project

- (new app) Recruiting settings, Discord: picking Private ticket now also turns on "Add them to the Discord server", so it saves without the red message (#1827).
- (new app) The Find my ticket channel picker is greyed out, with "Save settings first, then pick the channel", until Private ticket is saved; a refusal from the server is shown but no longer reported to Sentry as an error (#1827).

## [3.270.1] - 2026-11-14

### Project

- The revamp time log has the rows for #1823 and #1824 (2026-11-14), a Tester fixes area, and Phase 2's totals brought up to date.

## [3.270.0] - 2026-11-14

### Project

- The new app's Settings > General has three tabs, General, Ranks and Rank Permissions (#1824), each at its own address (`/officer/settings`, `/officer/settings/ranks`, `/officer/settings/rank-permissions`), moved between like Guild settings. General keeps the team basics and the invite link; Ranks is who holds which rank; Rank Permissions is the grid of what each rank can do. A tab shows only to those who may use it and its address is closed to everyone else, so an Assistant who can only edit the roster sees General and nothing else. Nothing about what a section does or who may use it changed. The old `/officer/settings/ranks` address, which used to forward to General, now opens the Ranks tab.

## [3.269.0] - 2026-11-14

### Project

- The new app's Settings > Season has a Wishlist editing card (#1823): the team leader picks a season and turns Wishlist editing on or off. While it is on, raiders can edit their own wishlist under My profile > Wishlist; off makes it read-only again. Signups are untouched by it, and an officer who cannot lead the team sees a note instead of the switch. The Help guide Set your wishlist says where to turn it on.

## [3.268.0] - 2026-11-13

### Backend

- A recruiter can read their own link code (#1550): `my_recruiter_code()` gives the caller's code in a guild, or nothing when they are not a recruiter there, are switched off or have left. `my_recruits()` now also returns each person's class and spec, their guild, and the recruiter's own notes on them (never an officer's), so My recruits is one read. Nothing new is writable.

### Project

- The new app has My recruits (#1550), under You in the sidebar for the guild's recruiters, with a count of how many of their people are waiting on officers: `/g/<guild>/me/recruits`. Your links has one link per team taking applications, plus "Not sure yet" (the guild's page), each with Copy; they all carry the recruiter's code. People you sent says how many applied this month and how many joined, then shows each person's class colour, spec, team, when they applied and where it is at, with the recruiter's notes for the officers and Add a note, which shows on the application and in the ticket card. Anyone who is not a recruiter gets the not-found page.

- The guild's Members tab has a Recruiter column beside the rank, On or Off, for whoever holds Manage recruiters (Owners and Admins by default). A recruiter can hold any rank.

- The Help page has a guide, Recruit for the guild, and the Members guide mentions the Recruiter column; RLS tests for the new read and the changed one; a time log row for #1550.

## [3.267.0] - 2026-11-12

### Project

- The new app has the Recruits page (#1549), in the Recruiting group of the Officer menu: `/g/<guild>/t/<team>/officer/recruiting`. Tabs for Open, On trial, Joined, Declined and No reply, each with its count, and the sidebar shows how many recruits are waiting on officers. Each row has the recruit in their class colour, spec, item level (orange under the team's minimum), best logs average, where it is at ("Waiting on officers 2 h", "Waiting on them 4 d, reminded") and who sent them; a class the team's spots don't ask for says "Not on your needs list". On trial, a row says "Day 12 of 14, ends Thursday" with Joined, Extend trial (it asks why) and Not joining (it asks for a reason). Choosing a recruit opens their record beside the list: other specs, who sent them and that recruiter's note, their numbers, links to their ticket, Warcraft Logs, Raider.IO and the Armory, their answers with See the whole application, what has happened, earlier applications to the guild, the saved conversation of a closed ticket, and officer notes they never see. Start a trial, Decline (with a reason if you like) and Reopen do the same as the Discord card. The page and its menu link open for Edit recruiting or any guild rank; assistants the team lets in can add notes, and guild Admins who may only look see everything and change nothing. The Help page has a guide, Work with recruits.

- A new `--ember-text` colour for the ember as text, dark enough on the light theme to read; browser tests for the page in dark, light and on a phone, and for starting a trial, extending one, declining and adding a note; a time log row for #1549 and for the rest of #1817.

## [3.266.0] - 2026-11-12

### Backend

- The Recruits page's list (#1817) now carries what officers couldn't read before: the team's minimum item level and open spots, so assistants and guild Admins allowed to see tickets also get the orange item level and "Not on your needs list"; whether the bot has already reminded an applicant to reply this turn ("Waiting on them 4 d · reminded"); and the link to each recruit's Discord ticket while it exists, closed ones too until the bot deletes the channel. Nothing else of the team's recruiting settings is handed out, and nothing new is writable.

### Project

- RLS tests for the new fields at each access level; a time log row for #1817.

## [3.265.1] - 2026-11-12

### Project

- The new app has Recruiting settings (#1548), in a new Recruiting group of the Officer menu, for officers who can edit recruiting: `/g/<guild>/t/<team>/officer/recruiting/settings`. Seven sections open one at a time, each with where it stands on its heading (a tick when done, its number when not): Recruiting (taking applications, how people join, listing on the guild's apply page), About the team (a text box with bold, italic, heading, list and link buttons, a count out of 2,000, and "Start from a draft" built from the raid nights and open spots), How you raid (raid nights read from the team's schedule, the schedule note, extra night, raid languages, split runs, alts, PTR testing), What you ask for, Application questions (starter questions on or off and Required, the grey wording applicants see, and the team's own, with choices, limits and order), Who you're looking for (specs or "Any" per role with High, Medium or Low, and the exceptional-players line) and Discord (what the bot does when someone applies, the ticket category with what the bot is missing there, who can see tickets with a warning for anyone without a linked Discord, extra Discord roles from the server's list, the timings, and the Find my ticket channel, which posts at once). One save bar stays at the bottom, greyed until something changes, and saves only what changed. About now shows its formatting on the public apply pages. Recruits, the other page in the group, is still a placeholder (#1549). The Help page has a guide, Set up recruiting.

- Time log rows for #1546, #1547, #1810, #1814 and #1548 so far.

## [3.265.0] - 2026-11-12

### Backend

- A team's recruiting editors can see who its recruiting tickets would add (#1814): the team's Owner and officers, its assistants and the guild's Owner and Admins, as the team's settings say, each once, with whether they have linked Discord. Someone without a linked Discord can't be added to a ticket, so the Recruiting settings page (#1548) will warn about them. A name and a yes or no; never a Discord id.

### Functions

- `discord-settings` (#1814) says, for each category in the team's Discord server, what the bot is missing there to make ticket channels: View Channel, Manage Channels, Send Messages, Embed Links, Attach Files and Read Message History in the category, and Manage Roles on the bot's own role (a server setting), since a ticket doesn't take its category's permissions. The ticket category picker on Recruiting settings (#1548) will mark a category that's missing any and say what to add.

### Project

- RLS tests for who tickets would add, edge tests for the categories' missing permissions.

## [3.264.1] - 2026-11-12

### Project

- The new app has the application form (#1547) at `/g/<guild>/apply/<team>/form`. The applicant signs in with Battle.net and picks a character; its item level, Mythic+ score, best logs average and Mythic kills fill in on their own, each saying "Couldn't load" on its own if its source is down. A class the team isn't asking for, or an item level below the team's, gets a note but can still apply. Then the other specs they play, "Tell the team about yourself" with a counter, the team's questions (optional ones marked), "Who sent you?" already picked from a recruiter's link or a "Who's your friend?" box, and their linked Discord. A missing answer is named before anything is sent. After sending, Discord's consent screen adds them to the team's server, the bot opens their ticket, and the after-send page shows **Open my ticket in Discord** once the ticket exists ("Setting up your ticket..." until then, never an automatic redirect), or an invite link if Discord wouldn't add them, with a progress list below. **My applications**, under You in the sidebar once someone has applied, lists each application with its status and dates, its ticket button while open, and Withdraw. Help has a new guide, Apply to a raid team.

## [3.264.0] - 2026-11-12

### Backend

- What the application form (#1547) needs from the database (#1810). An applicant's own application list now carries the link to their open Discord ticket (only once the ticket exists, and gone once the application closes), whether the bot added them to the server or couldn't, and whether the team adds applicants to its server at all, so the after-send page can show "Open my ticket in Discord" or "Setting up your ticket...". Sending an application takes the other specs the applicant plays well: up to 4, each another spec of the character's own class.

### Functions

- `character-stats` (#1810) keeps a character's M+ score, logs average and Mythic kills on the applicant's own open application when the form asks it to, right after sending, so officers see them on the record and the ticket card. The numbers are written by the server, never taken from the browser, and only into empty columns: a number officers already saw never changes, and one whose source was down can be filled by asking again. The logs average is Mythic's when the character has Mythic logs, else Heroic's.

### Project

- RLS tests for the ticket link, the Discord step and other specs; Edge Function tests for keeping the numbers on an application.

## [3.263.1] - 2026-11-12

### Project

- The new app has public apply pages (#1546), open to anyone, signed in or not. `/g/<guild>/apply` ("Join us" in the sidebar's Guild group) shows one card per listed team: Recruiting or Not recruiting, how to join, raid nights in the visitor's own time zone, progress and who the team is looking for, High first. An "I play" filter (Anything, Tank, Healer, Melee, Ranged) outlines the teams that need that role and fades the rest. Form teams get an Apply button, ticket teams an Open a Discord ticket button, and a team that isn't recruiting shows its nights with no button. `/g/<guild>/apply/<team>` is one team's page: about, raid nights and quick facts, what it asks for, and who it wants. `?from=<code>` on either page is kept in the browser for 30 days, the latest click winning, for the application form's "Who sent you?"; an unknown or switched-off code is ignored. Someone with no team sees a short menu, Join us and the site pages, instead of the team menu. Not on the page yet: the team's officers to ask, how loot works and the guild's own Discord (none of them are in what `team_recruiting_page()` returns), and the Apply form (#1538), which the Apply button's address is reserved for.

## [3.263.0] - 2026-11-12

### Functions

- **Who sees a recruit's ticket follows Raid Hub** (#1545). Every 15 minutes the recruiting sweep checks each open ticket and officer thread against who should see it, and fixes any difference: someone promoted to officer (or assistant, when the team shows tickets to assistants) or who links their Discord account is let in; someone demoted or who left the team is taken out; a change to the team's "who can see" settings (assistants, the guild's Owner and Admins, extra Discord roles) reaches every open ticket. It also mends anything Discord dropped or someone changed by hand. Only what Raid Hub itself added is ever taken away: an overwrite an officer set by hand on a ticket channel, and anyone in an officer thread who isn't on Raid Hub, are left alone. Holders of a team's Discord roles are added to officer threads one by one, with no pings, once the bot's Server Members switch is on in the Discord Developer Portal; until then a team that lists roles has nobody removed from its threads.

### Project

- Tests for the access check (#1545): a promotion, a demotion, a dropped role, hand-made overwrites left alone, an officer thread's role holders and non-Raid-Hub members, an archived thread brought back before its members change, a ticket deleted by hand, and only the sweep may ask. The decision log has the entry; the time log re-times the 2026-11-11 evening rows from the transcript.

## [3.262.1] - 2026-11-12

### Functions

- `discord-join` (#1540) reads the bot app's id and client secret from the secrets production already has, `DISCORD_APPLICATION_ID` and `DISCORD_BOT_CLIENT_SECRET`, instead of two new ones holding the same values. Turning the Discord join step on now needs only `SITE_URL` and the `/apply/discord` redirect on the bot app's OAuth2 page.

### Project

- The function secrets example and the `discord-join` tests use the existing names.

## [3.262.0] - 2026-11-11

### Functions

- **A fresh ticket after a reopen** (#1544, part 2 of 2). When an officer reopens a recruit whose ticket the bot already deleted, the next sweep, within 15 minutes, makes them a new ticket the same way as when they applied. The card says **Reopened** with a link to their earlier ticket's saved conversation on Raid Hub. The DM reads "Your application to Phoenix is open again. Your new ticket with the officers: ..." A reopen before the ticket is deleted still just unlocks the old one. Only one fresh ticket is ever made, even if the sweep and the applicant ask at once. If the applicant has left the Discord server, the officer channel is told once ("Raid Hub makes it once they rejoin") and the ticket is made when they're back; if the team has switched tickets off, nothing is made.
- Someone applying to a team they applied to before gets **Applied before** on their card, now with a link to their earlier ticket's saved conversation, instead of a plain "Yes".
- `recruit-ticket` is now deployed with Supabase's sign-in gate off, like the scheduled functions, so the sweep's call reaches it. It still checks a signed-in applicant's own token itself, and the sweep's call needs the scheduled jobs' secret.

### Project

- Tests for the fresh ticket (#1544): the sweep's call with the secret, a new ticket made in place of the deleted one, the card's two links, the "open again" DM, and a call with the wrong secret refused. The deploy check lists `recruit-ticket` with the gate off. The decision log and time log have their entries.

## [3.261.0] - 2026-11-11

### Backend

- What the bot needs to close a recruit's ticket (#1544): the record keeps how far the bot got (locked, saved, deleted, and how many times in a row the save failed), a saved message says whether it came from the officer-only thread, and a recruit's earlier applications carry their id for the link coming in part 2. A new function closes a record as No reply, but only while it's still the applicant's turn; only the bot can call it.

### Functions

- **Closing recruiting tickets** (#1544, part 1 of 2). An applicant who hasn't answered by the team's closing time (5 days after the officers' last message by default) has their application closed as No reply, with a last DM: "Your application to Phoenix was closed because there was no reply. You can apply again any time." Like the other DMs, it waits out 1 to 9 AM their time. Whenever a recruit's record closes (declined, no reply, joined, not joining, withdrawn), within 15 minutes:
  - The ticket locks: the applicant can still read it but can't post.
  - A closing message goes in, worded by the reason. Joined reads "Welcome to Phoenix for real! This ticket is closed and will be deleted in 1 day. Everything here is saved on Raid Hub."
  - The officer-only thread locks too.
  - Every message in both is saved to the record, with who wrote it, when, and the names of any files.
  - After the team's "delete closed tickets after" time (a day by default), the bot deletes the ticket and the thread. It never deletes one that hasn't saved; it keeps trying, and tells the officer channel once if saving has failed three times.
  - Reopened before it's deleted, the ticket unlocks and says "This ticket is open again."
- Part 2 (#1544) will give a fresh ticket to a record reopened after its ticket is gone, and add a link to the saved conversation on its card.

### Project

- Tests for closing tickets (#1544): every close reason's message, the save 100 at a time with the thread apart, no deleting before it saves, the officers told at the third failure, a reopen, a ticket deleted by hand, Discord being down, the No reply close and its overnight hold, and that nobody signed in can close a record as No reply. The decision log, RLS.md, the schema reference and the time log have their entries.

## [3.260.0] - 2026-11-11

### Backend

- The recruiting reminders run every 15 minutes (#1543). No new secret is needed: the job reuses the one the RSVP reminders already have.

### Functions

- **Recruiting reminders** (#1543). The bot checks every open recruit and nudges only whoever's turn it is, on the team's own timings (these are the defaults). When an officer has written last in the applicant's ticket: after 2 hours, one DM ("Phoenix's officers replied to your application") with a button to the ticket, one per turn however many officers write; after 2 days, an @mention in the ticket and a DM saying the application closes in 3 days. When it's the officers' turn: after a day, "Katorrí has been waiting 1 day" in the team's officer channel with a link; after 3 days, the same with the Team Owner @mentioned. During a trial there are no turn reminders. Instead, 2 days before the trial ends, "Katorrí's trial with Phoenix ends in 2 days. Officers, how did it go?" goes to the officer channel and the ticket with the **Joined**, **Extend trial** and **Not joining** buttons. An extension gets its own heads-up. The bot never DMs an applicant between 1 and 9 AM their time, and anything due overnight goes after 9. Messages in an officer-only thread never count as a turn. Starting a trial, declining, joining or closing stops the turn reminders. Each reminder goes out once and shows in the record's history. Closing at 5 days with no reply comes in #1544.

### Project

- Tests for the reminders (#1543): an applicant's run (reply, DM, reminder) and an officers' run (a day, then 3 days), with the clock and Discord stubbed, plus the overnight hold, the trial heads-up and a retry after Discord fails. The cron and deploy checks list the new job, and the decision log and time log have their entries.

## [3.259.1] - 2026-11-11

### Project

- The calendar browser tests no longer fail at random on a slow CI runner (#1802): after a save they keep checking until the "Saved" message shows and the dialog closes, instead of checking once.

## [3.259.0] - 2026-11-10

### Backend

- A place to keep each Discord server's Find my ticket message: the channel an officer picked and the message the bot posted there, one per server since teams share one, and which guild set it (#1542). Only the bot's functions can read or change it.

### Functions

- **Find my ticket** (#1542, part 2 of 2). One message per Discord server with a **Find my ticket** button. Pressing it shows the presser, and nobody else, a link and a button for each of their own open recruiting tickets in that server ("Your ticket with Phoenix's officers: #phoenix-katorri"), or "You don't have an open application. Apply here:" with the guild's apply page. It never shows anyone else's tickets.
- `discord-settings` can read, set, move and remove that message's channel, for whoever can edit the team's recruiting. It's only taken while some team in the server uses private tickets. Picking the same channel again edits the message in place; picking another posts there and removes the old one. Only teams of the guild that set it can move or remove it, and each set, move or removal is written to the team's audit log. Nothing anyone sees yet: the Recruiting settings page (#1548) will offer the picker.

### Project

- Tests for Find my ticket (#1542): the setting, the press, and that nobody on the site can read or change the new table directly; time log rows for #1800's merge and part 2.

## [3.258.0] - 2026-11-10

### Functions

- The recruiting card's buttons now work in Discord (#1542, part 1 of 2). On the application card: **Start a trial** puts the applicant on the roster as a Trial for the team's trial length and says so in their ticket; **Decline** asks for a reason, saves it to their record, then offers to send them a short message; **Add note** saves a note to their record, marked as from Discord, that the applicant never sees. On the "trial ends soon" message (posted by a later update): **Joined**, **Extend trial** (a required reason, then an offer to post the new end date in the ticket) and **Not joining** (pick a reason, then add anything else). Each press acts as the person who pressed it, by their linked Discord account, so only someone who could do the same on Raid Hub can do it from Discord; anyone else is told privately "Only Phoenix's officers can do that." The card then says what happened ("Trial started by @Officer, Nov 10") and the used buttons go grey; pressing again changes nothing.

### Project

- Tests for the recruiting buttons (#1542), with Discord and the database stubbed; time log rows for #1735's screenshots and merge and #1542.

## [3.257.1] - 2026-11-10

### Project

- In the new app, officer Settings is six pages instead of ten, in this order: General, Discord, Loot, Season, Audit log, Danger zone (#1735). General holds the team's setup on one page: the Warcraft Logs guild page, roster size targets and trial thresholds, then the invite link and the ranks, each section shown only to those allowed to use it, so an Assistant who can edit the roster sees just the invite link. Season holds everything about seasons: Season View (moved from General) and Signups above the history. Raid progression leaves the new app's Settings; the current site's Raid Progression tab still edits it, and the progression cards on Home and Guild home are unchanged. The old Invite link, Ranks and Signups addresses open their section on the new page. The Set up your team and Invite your raiders guides, and their pictures, match the new menu.
- Time log rows for #1541's merge and #1735.

## [3.257.0] - 2026-11-10

### Functions

- New `recruit-ticket` function (#1541): when someone applies, the bot does what the team picked in its recruiting settings, and only that team's people can see it. A **ticket** is a private channel in the team's ticket category, named like `phoenix-katorri`, with the applicant, the team's Owner and officers, and (if the team ticked them) its assistants, the guild's Owner and Admins and extra Discord roles such as a recruiter role; everyone else is shut out. An **officer thread** is a private thread in the officer channel without the applicant, either on its own or beside a ticket. An **officer post** is one message in the officer channel. Each opens with the application card: the applicant's line about themselves, spec, item level, M+ score, best logs average, Mythic bosses killed, raid nights, who sent them, whether they applied before, links to Warcraft Logs, Raider.IO and the Armory, and the Start a trial, Decline, Add note and Open in Raid Hub buttons (what the buttons do comes later, #1542). Only the applicant and the officers are pinged. The applicant gets a welcome DM with a button to their ticket, or "an officer will message you" when there is no ticket; closed DMs are noted on their record. Calling it again never makes a second ticket, and a local copy of the site makes nothing in Discord. Nothing anyone sees yet: the after-send page uses it later.
- `discord-settings` also lists the server's categories, for the ticket category picker (#1541).

### Project

- Tests for `recruit-ticket` (#1541), with Discord stubbed, including that Hellfire's officers get no access to a Phoenix ticket; time log rows for #1540's merge and #1541.

## [3.256.0] - 2026-11-09

### Backend

- A recruit record's history can now say an applicant couldn't be added to the team's Discord server, with the reason (#1540).

### Functions

- New `discord-join` function (#1540): when someone sends an application to a team with "Add them to the Discord server" on, it adds them to the team's server. They OK it once on Discord's own screen ("Join servers for you"), come back to the site, and are in, with no invite link. Someone already in the server skips the Discord screen. Discord's permission is used once, handed back to Discord right after, and never kept. If the add fails (banned, the bot missing Create Invite, Discord down, they said no, or they used a different Discord account), the application is still saved: the record's history says which, the officers are told in their officer channel once per reason, and the applicant gets a single-use invite link that lasts a week. Reloading the page or sending again never records a false failure or messages the officers twice. Nothing anyone sees yet: the after-send page uses it later.

### Project

- Tests for `discord-join` (#1540), with Discord stubbed for each case; two new function secrets in `supabase/functions/.env.example`; time log rows for #1538's merge and #1540.

## [3.255.0] - 2026-11-09

### Functions

- New `character-stats` function (#1538): given one of the caller's own Battle.net characters, it answers the character's item level, class and spec, M+ score, best and median logs average on Heroic and Mythic for the season's raid, Mythic bosses killed, and links to Warcraft Logs, Raider.IO and the Armory. Each number comes back empty on its own when its source is down or has nothing, and the rest still arrive; the answer names which sources could not be read, so an outage never reads as "no logs". Every read has a five-second limit, and any error still answers with a message the form can show. A character on someone else's Battle.net account is refused. A full answer is kept for ten minutes so the form re-asking costs no Warcraft Logs points. Nothing anyone sees yet: the application form uses it later.
- `battlenet-characters` reads Blizzard's answers through a shared file now, the same one `character-stats` uses. No change to what it does.

### Project

- Tests for `character-stats` (#1538), including the refusal for someone else's character; time log row for #1538.

## [3.254.0] - 2026-11-09

### Backend

- Officers can run a recruit's trial from their record (#1793). Start trial puts the person on the team's roster as a Trial with the character they applied with, and sets the trial to end after the team's trial length; someone who was on the team before comes back on their old membership and character, without the last stint's officer settings. Extend trial adds the trial length again and asks why. Joined takes Trial off their roster spot. Not joining takes the character off the roster with a removal reason, and takes the person off the team too when the trial is what put them on it and that was their only character there. Each writes the record's history and the audit log, from the site or from a Discord button. These need Edit roster as well as Edit recruiting, which officers have by default. Nothing anyone sees yet: the Recruits page and the bot's buttons come later.

### Project

- Tests for recruit trials (#1793); time log rows for #1793's build, CodeRabbit round and fresh-agent review fixes.
- The boss-lineups tests for #1246 no longer fail on a Monday evening: they fix today to the lockout's Tuesday, so the Monday they plan is always still to come (Kat asked for it in #1795).

## [3.253.0] - 2026-11-09

### Backend

- Every application and every recruit now has a record on Raid Hub that outlives the Discord ticket (#1539): the character they applied with and its numbers as they were when they applied, their answers with each question's wording, who sent them, where it stands, notes, what happened when, and the ticket's conversation once it closes. An applicant sends and withdraws their own and sees only their own, never notes. Officers read and manage their team's records, add one for someone who came in through a ticket, decline or close one and reopen it. Assistants add notes and the guild's Owner and Admins read them only when the team's settings say so. A recruiter sees the people they sent and their own notes. The bot has versions of the officer actions for Discord buttons. Nothing anyone sees yet: the pages and the bot come later. Trials are #1793.

### Project

- Tests for recruit records (#1539); the trials split into #1793; time log rows for #1536's review and merge and #1539's build, with #1536's real token count.

## [3.252.0] - 2026-11-09

### Backend

- Each team now has application questions ready for the apply form and the officers' Recruiting settings page. Every team starts with the same 12 starter questions (about them, their raiding background, fitting the team, and who sent them), and can switch any of them off, mark which are required, and add up to 20 of its own (short text, paragraph, link, a choice, yes/no or a picture). Anyone signed in can read a team's form while it takes applications. Picture answers are stored privately: only the person who uploaded one and the team's officers can see it. Officers and the Team Owner make the changes, and each save goes to the audit log (#1536).

### Project

- Tests for application questions and the picture bucket (#1536), and time log rows for #1536's build and #1537's review and merge.

## [3.251.0] - 2026-11-08

### Backend

- A guild's Owner and Admins can now make someone a recruiter, giving them their own apply link (`?from=` and a short code). Someone who opens that link sees who sent them, even signed out, and the apply form can list the guild's recruiters by name. The code never changes and is never the recruiter's name, so links already posted keep working; switching a recruiter off stops new credit but keeps the old (#1537).

### Project

- Tests for recruiters and their links (#1537), and time log rows for #1535's review and merge and #1537's build.

## [3.250.0] - 2026-11-08

### Backend

- Each team now has recruiting settings and a list of open spots stored on Raid Hub, ready for the apply pages and the officers' Recruiting settings page: whether it is taking applications and how people join (the Raid Hub form or the team's own Discord ticket), the "about the team" text, how it raids, what it asks of applicants, an "exceptional players welcome" line, and what happens in Discord when someone applies. Officers and the Team Owner change them, every change goes to the audit log, and anyone, signed out too, can read a recruiting team's public part. Every team starts with recruiting off (#1535).

### Project

- Tests for the recruiting settings' read and write rules (#1535), and a goal column on the revamp time log.

## [3.249.2] - 2026-11-08

### Project

- In the new app, the invite link's character step keeps the Join button in view: a long list of characters now scrolls inside its own box, so someone with 50 characters picks one and presses Join without scrolling the page. The button before it reads "Choose your character from Battle.net" and says they pick the one they'll raid on and can add the rest from their profile later (#1723).

## [3.249.1] - 2026-11-08

### Project

- In the new app, the invite link page now says where you are: "You've been invited to join <team>, a raid team in <guild>. No officer needs to approve you." Each step also says what it asks for: sign in, join, which Member is you, pick your character (#1722).

## [3.249.0] - 2026-11-07

### Frontend

- In the new app, every page for a team shows a strip across the top while that
  team's signups are open: "Signups are open for <season>. Sign up", linking
  straight to the signup form. Someone who has already signed up sees "Your
  signup for <season>" instead. Nothing shows while signups are closed, or while
  that can't be read, or on the signup form itself (#1630).

### Project

- Tests for the signups-open banner, and the time log (#1630).

## [3.248.0] - 2026-11-07

### Frontend

- In the new app, someone whose guild rank holds any guild permission but who
  is on no team in the guild (a Team Lead, say) now opens the guild's pages
  instead of landing on the front page, so a Team Lead can create the team their
  rank is for. Someone with no rank and no team still gets the front page
  (#1771).

### Project

- Tests for a guild rank on no team opening the guild's pages (#1771).

## [3.247.0] - 2026-11-07

### Frontend

- In the new app, a guild Admin who opens a team they aren't on now sees
  Attendance (Manage and Scores) and Boss groups in the Officer menu, read-only:
  no refresh, commit, exclude, save or edit controls, and the status and group
  cells can't be changed. Assistants and Officers see what they saw before
  (#1703).

### Project

- Browser and app tests for a guild Admin on another team (#1703).

## [3.246.0] - 2026-11-07

### Frontend

- Settings > Ranks has a Rank permissions grid under the people. The Team Owner
  switches each team permission on or off for Raider, Assistant and Officer and
  saves it, and anyone who can open the page can read it. "Edit own wishlist" can be
  switched off to lock picks before a raid. "Claim and edit own character" isn't
  shown until something asks for it (#1653).

### Backend

- `set_team_rank_permissions()` saves the Team Owner's changes and logs them.
  A rank with "Edit own wishlist" off can no longer add, change or remove its own
  wishlist picks on that team, signups included, even where a character has been
  allowed to edit a closed season (#1653).

### Project

- Database, app and browser tests for the team grid, and the revamp time log's
  owed rows (#1653).

## [3.245.0] - 2026-11-06

### Frontend

- Guild settings has a Rank permissions tab. The Owner switches each guild
  permission on or off for Member, Team Lead and Admin and saves it, and Admins
  can read it. Export guild data isn't shown until a guild export exists (#1652).
- Guild settings shows each person only the tabs and buttons their rank allows,
  and opens on the first tab they can use. New team, Rename and Archive now
  follow their own switches, and someone with only Change a team's Team Owner can
  reach that button (#1652).

### Backend

- `set_guild_rank_permissions()` saves the Owner's changes and logs them. A person
  now counts as a guild Member only while on one of its teams and with no higher
  rank there, so a tick for Member can't reach an Admin whose own box is off, or
  someone who has left every team. Nobody's access changes today (#1652).

### Project

- Database, app and browser tests for the grid, and the revamp time log's owed
  rows (#1652).

## [3.244.0] - 2026-11-06

### Frontend

- Settings > Ranks: officers see the team's members in a section per rank, with
  what each rank can do, a search box, and who hasn't signed in yet. The Team Owner
  picks Officer, Assistant or Raider, and is asked to confirm before making
  someone an Officer or taking it away; an Officer moves someone between Raider and Assistant
  (#1651).
- Change Team Owner on Guild settings > Teams, for the guild Owner and Admins.
  The new Team Owner must be on the team and have signed in; the old one
  becomes an Officer (#1651).

### Backend

- `set_team_rank()`, `change_team_owner()` and `team_member_ranks()`, checked
  against the rank grids. A site admin has no override on them (#1651).

### Project

- Database, app and browser tests for team ranks and Change Team Owner; the
  revamp time log has its rows, including the rest of #1666 (#1651).

## [3.243.0] - 2026-11-06

### Frontend

- Help on the new app is redesigned: no more run of identical boxes. Your raid
  week comes first, in four columns from First time here to After raid, and
  every guide link uses the guide's own title. Officer jobs show when a Show
  officer jobs checkbox is ticked; jobs with no guide yet say "guide coming".
  Questions and the support Discord follow, then Loot priority as one line,
  then guild setup as a shaded band with all 17 guides listed by topic (#1666).

### Project

- Help's browser tests also check the page on a phone and with officer jobs
  showing, in dark and light; the revamp time log has its row (#1666).

## [3.242.0] - 2026-11-06

### Frontend

- Guild settings > Members is a table: search by name or character, filter by
  guild rank, each person's teams and last sign-in, and one rank box per
  person in place of three buttons. The first 25 show, with Show all. The
  Help guide is updated (#1650).

### Backend

- `guild_members()` also returns each person's current teams with team rank,
  last sign-in and character names (#1650).

## [3.241.0] - 2026-11-05

### Frontend

- Settings > Discord: an Activity section lists what the bot posted for the
  team, newest first, with how many posts are in the log and when the last
  one went out. A failed post shows in red with why (#1711).

### Backend

- `team_discord_activity()` lets a team's officers read the bot's post log
  (#1711).

## [3.240.0] - 2026-11-05

### Frontend

- Settings > Discord: the RSVP changes dialog asks when to post: as it
  happens, once a day at a time you pick, or a number of hours before each
  raid (#1710).

### Backend

- `team_discord_posts` holds the RSVP changes timing, and
  `set_team_rsvp_post()` saves it with the channel and ping role (#1710).
- Changing a team's Discord server no longer fails when its Weekly lineup post
  is on (#1710).

### Functions

- The Discord bot posts RSVP changes in a batch when the team asks for it: one
  post listing every change, grouped by raid night. A change for a raid that
  starts before the next batched post still goes out at once, and quiet hours
  still hold every post. A long note shows its first 100 characters in the
  batched post; the full note stays on the site (#1710).
- Times in a named zone land on the asked time on the days the clocks change.
  A morning time could be an hour off on those two days (#1710).

## [3.239.0] - 2026-11-04

### Backend

- `discord_nudges_sent` takes a fourth cooldown category, `signup-reminder`,
  for the signup reminder DMs (#990).

### Functions

- `/officer missing-signups` lists everyone on the team's active roster with no
  signup for the coming season, grouped Tanks, Healers and DPS with the
  counts and a link to Roster › Signups. Only people with Manage signups on
  that team can use it, checked against Raid Hub; it says so when signups
  aren't open. A **DM them a reminder** button DMs each of them the signup
  link, at most once a day each, and tells the officer who was reminded, who
  was skipped as already reminded today, whose DMs are closed and who has no
  Discord account on Raid Hub (#990).

## [3.238.0] - 2026-11-04

### Frontend

- Settings › Discord has a Weekly lineup post: a channel, an optional ping,
  and the day, time and time zone it posts at (#1709).

### Backend

- The weekly lineup's settings (`set_team_weekly_lineup_post()`, a fourth
  kind in `team_discord_posts` with its day, time and zone) and
  `team_lineup_posts`, the message posted for each week (#1709).

### Functions

- The weekly boss lineup post: once a week, at the team's day and time, the
  bot posts the lineup for the coming raid nights, a grid per night with who
  comes in and who goes out at each boss and the swaps under each. It updates
  when an officer changes the lineup, pinging nobody, and a week with no
  lineup posts nothing. `/officer post lineup` posts a night's lineup now
  (#1709).

### Project

- Revamp time log: the #983 PR row and the #1709 row.

## [3.237.0] - 2026-11-04

### Functions

- The Discord signup sheet shows its roster as a picture: each raider who's
  in, their name in its class colour with the spec under it and the spec
  icon before it, grouped Tanks, Healers, Melee and Ranged, four to a row. A
  raider who's Late stays in, marked Late; anyone out stays in the text list
  under it, with the counts. An unchanged sheet isn't drawn or sent again,
  and if the picture can't be drawn the sheet goes out as text, as before
  (#983).

### Project

- The Onest fonts the picture uses, in `assets/fonts/` with their licence.
- Revamp time log: the #1724 PR row and the #983 picture row.

## [3.236.0] - 2026-11-04

### Frontend

- The Roster no longer hides a character with no spec, or the Member who
  holds it: it shows in a "No spec yet" row below the role groups. The raider
  picks the spec there, once; after that only an officer changes it, in
  Player settings (#1724, #1755).

### Backend

- `set_own_missing_spec()`: a raider sets the spec of their own roster
  character while it has none, and only a spec of its class when their saved
  Battle.net character names one (#1724).

### Functions

- Joining with a character below max level saves its spec: the one
  character picked is read from Blizzard in full before it's saved, so a
  level 84 Death Knight joins as Blood rather than with no spec (#1724).

### Project

- Revamp time log: the rest of today's #983 rows and the #1724 row.

## [3.235.0] - 2026-11-04

### Backend

- `discord_set_rsvp()`: a raider's own RSVP for a raid night, saved for the
  Discord account that pressed the signup sheet's dropdown, with
  `set_own_rsvp()`'s checks and RSVP-change notice. Service role only (#983).

### Functions

- The Discord signup sheet has a "Set your status" dropdown: Late, Leaving
  Early, Tentative, Absent, Attending (optional nights only) and Clear. The
  first four ask for a note, as the site does. The raider's answer saves, the
  sheet updates and the change posts to the team's RSVP channel; a raid that
  has passed can't be changed from Discord (#983).

### Project

- Revamp time log: the #1654 merge row from 2026-11-03 and today's #1752
  and #983 rows.

## [3.234.3] - 2026-11-04

### Project

- The Deploy workflow now registers the bot's Discord commands itself after a
  merge deploys `discord-interactions` and its version check passes, so new
  commands no longer wait on someone running `npm run discord:register` by
  hand. With the two Discord secrets missing it skips and says so in the run
  summary (#1752).

## [3.234.2] - 2026-11-03

### Project

- The desktop app, WGA Raid Hub Sync, has its own repo now
  (katogaming88/WGA-Raid-Hub-Sync), and CONTRIBUTING points to it (#1654).
  Its issues moved there as
  [sync #1](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/1) to
  [sync #5](https://github.com/katogaming88/WGA-Raid-Hub-Sync/issues/5).
- Revamp time log: the rest of the 2026-11-03 #961 rows and the Sync repo
  rows added.

## [3.234.1] - 2026-11-03

### Frontend

- On an invite link's page, coming back from Battle.net no longer opens the
  "Import your characters" window over the join steps (#1753). A raider who
  switched to an old Discord account saved characters there, never clicked
  Join, and was left off the roster. The join page's own steps carry on.

### Project

- Revamp time log: the 2026-11-03 tester investigation row added.

## [3.234.0] - 2026-11-03

### Functions

- The Raid Hub bot's commands are grouped by who uses them (#961). Typing `/`
  in Discord shows `/raider` commands anyone on a team can use, and `/officer`
  commands raiders don't see unless a server admin opens them up; the
  function still checks each person's Raid Hub permissions either way.
  - `/raider me` shows your own loot setup, only to you: which wishlist slots
    still need a BiS pick, your signup for the coming season, and how many
    items you've received this season and the last one, with buttons to fix
    your wishlist or open your profile.
  - `/raider schedule` lists your team's raid nights in the next two weeks
    with your RSVP for each.
  - `/officer invite` posts the team's invite link in the channel, for
    whoever can see the link on the site (the team's Edit roster permission).
  - `/officer nudge-missing` is the old `/nudge-missing`, unchanged in what it
    does.
  - `/help` says which teams use the bot in this server, which channel gets
    each kind of post (only for the teams you're on), and the commands you
    can use. It replaces `/about`, whose release line moves to its footer.

### Project

- `docs/revamp-time-log.md`: the #961 row.

## [3.233.0] - 2026-11-03

### Functions

- The Discord signup sheets are back, posted by the Raid Hub bot (#960). The
  old VM bots posted them until they left WGA's server on 2026-11-01.
  `discord-bot-webhook` posts each raid night's sheet when the team's settings
  on Settings › Discord say so (the next 1 to 4 raids kept posted, or a number
  of hours before each raid), pings the sheet's role when a new one goes up,
  holds a new one in quiet hours, and keeps every posted sheet current until
  four hours after its raid starts. An RSVP on the site edits that night's
  sheet at once (only for someone on that team), and the Refresh button
  works again through `discord-interactions`. A post the function can't
  record, or one that lost to an overlapping run, is taken back down, so no
  night gets two sheets. A sheet an old bot posted is replaced by a fresh one
  rather than failing every time. Each team without its own banner gets a
  Raid Hub one in the new site's look, so every sheet shows wide, and the
  sheet's edge is the new site's blue instead of the old gold. Each raider's
  name carries their spec icon, and the other answers (Late, Tentative,
  Absent, Bench and the rest) sit in one compact list with each answer in
  bold, instead of a field each under an empty row.
- `optional-rsvp-reminders` takes its time-zone helper from a shared copy the
  sheet uses too (no change in what it sends).

### Backend

- A pg_cron job, `discord-signup-sheets`, runs the sheets every 15 minutes
  (#960). `raid_signup_sheets`' comment names the functions that use it now.

### Frontend

- The calendar's note to the signup sheet after an RSVP describes the
  function that handles it now (#960); nothing on the page changes.

### Project

- `npm run discord:emojis` uploads the 40 spec icons as the Raid Hub bot's
  own emojis, which the signup sheet shows; run again when a spec is added.
- New app: Settings › Discord no longer says signup sheets start working in
  an upcoming update (#960).
- Tests: the sheet's embed field by field, when each raid is posted, posting,
  editing and replacing a sheet, the Refresh button, daylight saving in the
  shared time helper, and two first-ever claims for one night racing.
- Revamp time log: the 2026-11-02 #1211 rows owed, and the 2026-11-03 rows.

## [3.232.0] - 2026-11-02

### Functions

- `discord-bot-webhook` posts a main swap request to the team's officer
  channel (#1211): the raider's character, the one they asked to swap to with
  its spec, and their note. It pings the team's officer-requests role when one
  is set, like the other requests.

### Backend

- `request_main_swap()` queues that notice once the request is saved (#1211),
  and `discord_post_queue.action` takes `mainswap`. A request still saves when
  Discord is down or the team has no officer channel.

### Project

- Revamp time log: the 2026-11-01 #962 row split into its three pieces, and
  the 2026-11-02 #998 and bot command list rows added.

## [3.231.0] - 2026-11-02

### Functions

- New function `discord-interactions` (#998): the Raid Hub bot's slash
  commands arrive here from Discord as signed requests, so no process has to
  stay connected. `/nudge-missing` is back: officers DM raiders missing a
  wishlist, a BiS source link, or a real BiS pick. In a server with more than
  one team it asks which team, listing only that server's teams. Only people
  who can manage and view loot for that team on Raid Hub (its officers, by
  default) can run it, whatever Discord's own command setting allows. `/about`
  says which Raid Hub release last changed the bot. A raider is nudged at most
  once a day for each thing, across every team, and a DM that fails no longer
  uses up the day.

### Backend

- New table `discord_nudges_sent` (#998): `/nudge-missing`'s 24-hour
  cooldown, one row per Discord user and missing thing, service role only.

### Project

- `npm run discord:register` registers the bot's slash commands once for the
  whole bot (#998), so any server that adds it has them.

## [3.230.3] - 2026-11-02

### Project

- In the new app, the sidebar's team links on a guild or site page (BoE,
  Streams, Guild home, Help, News) go to the team you were last on in that
  guild, not always Phoenix (#1725). With nothing remembered they go to the
  first team you are on, and a guild without a Phoenix never falls back to it.
  The team picker still reads "Choose a team" on those pages.

## [3.230.2] - 2026-11-02

### Project

- The new app's invite page no longer dead-ends someone who already uses
  WGA Raid Hub with Discord (#1739). Before, "Connect Discord" sent them to
  Discord, Discord was refused because it is on their real account, and they
  came back to the same button with no message. Now a refused connect opens
  "Switch to my Discord account", and an "Already use WGA Raid Hub with
  Discord?" link offers the switch before any trip to Discord.
- The invite page no longer says "Opening this link is the approval".

## [3.230.1] - 2026-11-02

### Frontend

- Signing in with Discord no longer asks you to authorize WGA Raid Hub
  again every time. Discord shows that screen once, the first time.

### Project

- The new app's Discord sign-in, connect and switch steps skip Discord's
  authorize screen the same way, so someone moving their account over sees
  it at most once.

## [3.230.0] - 2026-11-01

### Backend

- Every Discord notice now goes through a queue (#962). RSVP changes,
  signups, character adds, BiS submissions and "list changed" flags,
  received-item reports held for review, and M+ requests each queue their
  notice in the same save, built from what was saved. Nobody can queue
  made-up text.
  - A notice queues only when the team has a channel for that kind of
    post.
  - A scheduled job posts the queue every minute, so a notice shows up
    within about a minute of the change.
  - During a team's quiet hours its notices wait, then post when quiet
    hours end. Each still shows when the change was made.
  - Each notice posts once. A failed post tries again after 1, 2, 4 and 8
    minutes, then stays marked as failed.
  - Clicking "My list changed" again while the first flag is still waiting
    no longer pings the officers a second time.
- `my_recent_own_add()` is removed; adding a character queues its own
  notice now.

### Functions

- `discord-bot-webhook` posts the queue (#962): a new `drain` action, called
  every minute by the scheduled job with its secret. A kind of post turned
  off since the notice was queued is skipped. The six notice actions the
  pages used to call are gone, and so is the check for a matching row from
  the last minute.

### Frontend

- The calendar, signup, profile request and Mark Received pages no longer
  call the Discord relay after saving; the database queues the notice
  (#962). The calendar still asks for a signup sheet refresh.

### Project

- New app: the calendar answer, Mark Received, M+ request and Add character
  forms no longer call the Discord relay; the database queues each notice.
  Settings › Discord no longer says quiet hours are coming; they hold posts
  now.
- Edge, database and browser tests follow the queue. The local setup guide
  says how to post the queue by hand on a local stack.

## [3.229.0] - 2026-11-01

### Functions

- `discord-bot-webhook` posts the site's Discord notices itself, as the new
  WGA Raid Hub bot, instead of forwarding them to the old bots on the VM
  (#959). Each notice goes to the channel and ping role the team picked on
  Settings › Discord: officer requests (signups, character adds,
  received-item and BiS requests), M+ requests and RSVP changes. A kind of
  post that is off posts nothing.
  - Who may ask: the reminders job by its secret; signed-in pages for
    signups, adds, RSVPs and the channel check (that one only for the
    team's Discord admins); and the request forms, signed out. A post about
    a character also needs that character's signup, RSVP or request on that
    team from the last minute.
  - Every post names whom it may ping. Text that says "@everyone" stays
    text, and only the team's own role is pinged.
  - A channel or ping role from outside the team's own Discord server is
    refused before anything posts.
  - Quiet hours don't hold posts yet (#962), and the signup sheet posts
    nothing until #960.
- `optional-rsvp-reminders` sends its secret with each reminder.
- `boe-webhook`, `boe-sold-webhook`, `contact-webhook`: no change in what
  they do; the shared module they read now also says where the bot posts.

### Project

- New app: Settings › Discord says the bot shows as offline in Discord's
  member list and that this is normal, and that signup sheets and quiet
  hours start working in an upcoming update. The new app's notices send
  the team's id, so two guilds using the same team address can't mix them
  up.
- The deploy hold on `discord-bot-webhook` is lifted; nothing is held.

## [3.228.0] - 2026-11-01

### Functions

- `discord-settings` (new): what the new app's Settings › Discord page
  reads from Discord through the bot (#994). It lists the Discord servers
  an officer and the bot are both in, and records them so the officer can
  pick one as the team's server. For the team's server it lists the text
  channels, each with any permission the bot is missing there, and the
  roles a post can ping. It also sends a test message, which pings nobody,
  to a channel in the team's own server. Only someone allowed to change
  the team's Discord settings can use it.

### Project

- New app: Settings › Discord (#994). An officer picks the team's server,
  then where each kind of post goes (officer requests, M+ requests, RSVP
  changes) and which role it pings. They can also add signup sheets for
  chosen raid days and set quiet hours. Everything is picked from lists
  read from Discord, so nobody copies an id. A channel the bot can't post
  in says which permissions to add in Discord. A channel or role deleted
  in Discord is flagged. If the bot is in none of the officer's servers,
  an Add WGA Raid Hub to Discord button opens Discord's add-a-bot page
  (#1706). Until the site posts by itself (#959), the page says posting
  starts in an upcoming update; Send test message works now.
- New app: the Discord signup sheet box is gone from General settings. No
  team had saved a value in it.
- New app: a Help guide, Set up Discord for your team.

## [3.227.1] - 2026-11-01

### Project

- The new app's invite link page keeps the sidebar and top bar on every
  step, like the other site pages, instead of standing alone with no
  way to the rest of the site.

## [3.227.0] - 2026-10-31

### Frontend

- Midnight Season 3 shows on the Signups tab before Blizzard announces
  its date, so a team can open signups for it now (#1714). The site
  lists every season that has started plus only the next one, newest
  first; later seasons stay hidden until the one before them starts. A
  raider's wishlist can be for it once its wishlist is open.

### Backend

- Midnight Season 3 is on file with no start date (#1714). It isn't the
  current season and matches no raid night until a later migration
  dates it.

### Functions

- `wcl-progression-sync`: a raid filed under a season with no date yet
  counts from the current season's start, instead of reading a team's
  whole Warcraft Logs history (#1714).

### Project

- The new app's Settings > Signups offers a season Blizzard hasn't
  dated ("starts on a date Blizzard has not announced yet"), and the
  team leader can close signups any time: the two-week wait is gone
  (#1714). Every season list in the app shows started seasons plus the
  next one, except the Reports season picker, which lists only started
  seasons.
- Tests for the season list on both sites, the signup page, the Reports
  picker, the wishlist and Sign up button with an undated season, and
  the progression sync; the decision log and the time log's rows.

## [3.226.0] - 2026-10-31

### Backend

- A season can be on file before Blizzard announces its date (#1717,
  the database half of #1714). It is never treated as the current
  season, never matches a raid night, and its signups don't close by
  themselves until it is dated; dating it later is one short migration.
  Team leaders can also close signups whenever they choose: the rule that
  they could only close in the last 14 days before a season starts is
  gone. No undated season is added yet: Midnight Season 3 comes with
  #1714's page changes.

### Project

- Database tests for undated seasons, the schema docs, the decision log
  and RLS.md, and the time log's row.
- The new app reads a season with no date as not started: never the
  current season, on no raid night, and left off Settings > Signups
  until #1714 shows it.

## [3.225.0] - 2026-10-31

### Backend

- A team's Discord settings live in the database, ready for the new
  Settings > Discord page (#1712, #994). Each kind of post the bot makes
  (officer requests, M+ requests, RSVP changes) has its own channel and
  optional ping role; a team can have several signup sheets, each with
  its raid days and either "keep 1 to 4 raids posted" or "post N hours
  before"; and quiet hours have a start, an end and a time zone. A
  team's officers pick the server and change all of it through six
  database functions, each one logged in the audit log, behind a new
  "Change discord settings" permission that Officers have by default.
  A raid day can be on only one sheet. The server must be one the
  officer and the bot were both just found in, so it can't be pointed
  at another guild's server from the browser console. Changing the
  server clears the channels. The old bot keeps posting where it does today: saving the
  original three kinds also updates the columns it reads, and a team
  set up on the new page isn't picked up by it.

### Bot

- The bot reads only the teams it served before the site took over
  Discord settings (#1712). A team that sets up Discord on the new page
  waits for the site to post for it (#959, #960), instead of showing up
  in the bot's slash commands with posts that fail.

### Project

- Database tests for the Discord settings functions, the schema docs,
  the decision log, RLS.md and the backup guide, and the time log's rows for 2026-10-29
  and 2026-10-31.

## [3.224.2] - 2026-10-29

### Project

- The revamp time log counts time by the five phases #1487 now uses
  (each its own milestone) from 2026-10-29, beside the old Revamp 1-4
  totals, with tonight's Discord planning and design rows.

## [3.224.1] - 2026-10-29

### Project

- The new app's Help guide for managing the guild's ranks (#1650) has
  pictures: the Members tab with the steps marked, and the Hand over
  ownership pop-up.
- The Sign in guide's picture is taken on the front page, and the
  front page's "across the guild" picture signed in as a member: both had
  opened pages that now send anyone signed out to the front page (#1264).

## [3.224.0] - 2026-10-29

### Backend

- The new app's guild Members tab (#1650) works: three database
  functions behind it. `guild_members` lists everyone in the guild
  with their rank, for the Owner and Admins. `set_guild_rank` lets the
  Owner make someone an Admin, a Team Lead or a Member, and
  `transfer_guild_ownership` lets the Owner hand the guild to someone
  else in it, becoming an Admin. Each change is in the guild's audit
  log, and the current site's guild officer access follows the rank.

### Project

- The Members tab calls the three functions directly now that the
  generated types have them.

## [3.223.1] - 2026-10-28

### Project

- The new app's Guild settings has a Members tab (#1650): everyone in
  the guild with their guild rank. The Owner promotes and demotes
  Admins and Team Leads, and hands over ownership after typing the new
  Owner's name; Admins see the list only. The database functions it
  calls (`guild_members`, `set_guild_rank`, `transfer_guild_ownership`)
  and the Recruiter switch (#1550) are not built yet, so the tab shows
  an error until they land. Help has a guide for it, "Manage your
  guild's ranks".

## [3.223.0] - 2026-10-28

### Backend

- `my_permissions(team, guild)` lists what the signed-in person's rank
  may do on a team and in its guild, in one call, from the same grids
  the database's rules ask (#1649).

### Project

- The new app shows each officer page and button only to someone whose
  rank has that permission, instead of reading role names (#1649). An
  Assistant gets an Officer menu with Priority, Reviews, Attendance,
  Boss groups, Reports and the Invite link, and no loot import,
  reassign or team settings. Guild settings, New team, BoE management
  and the guild officer cards follow the guild rank of the guild being
  shown, not any guild's. A guild Owner or Admin gets into a guild's
  pages without a team only in their own guild. Team settings (Loot,
  Signups) stay the Team Owner's.
- A guild officer on a team they are not on (an Admin's "See every team
  (read-only)", #1647) gets only the read-only officer pages there:
  Priority, Reviews, Reports and the Audit log. Import and Reassign loot,
  Attendance, Boss groups, the Invite link and the team settings are left
  out, though the database still lets them read attendance and boss
  groups.
- App, browser and database tests for an Officer, an Assistant and a
  Raider on the same team.
- Revamp time log row for #1649.

---

## [3.222.2] - 2026-10-28

### Project

- The new app's guild and team pages are for the guild's members
  (#1264). Anyone without a current spot on one of its teams, signed
  out included, is sent to the front page; so is Staff. A guild Owner
  or Admin gets in without a team. Site pages stay open to everyone,
  and an old `/g/wga/news` link still forwards. The database still lets
  anyone read until cutover (#1699). App and browser tests now sign in
  as a member, with a shared `asMember()` test helper.
- A database test shows that joining by invite link makes the person a
  Member of the team's guild: the team membership is the guild
  membership, so nothing else is written.
- Revamp time log row for #1264.

---

## [3.222.1] - 2026-10-28

### Project

- `docs/RLS.md` states the read rule a new table lands with: public only
  for reference data the same for every guild, otherwise members of the
  guild or narrower (#1286). The table-by-table list for cutover is on
  #1286, and the move is #1699.

---

## [3.222.0] - 2026-10-28

### Backend

- We Go Again's people get their new ranks (#1648). Kat is the guild's
  Owner, and Rex is an Admin as well as Staff, so he keeps recording BoE
  sales. Each team's team leader was already its Team Owner, officers
  Officers, raiders Raiders and the two guild officers Admins (#1645).

### Project

- The local seed has a guild Owner, Immolation's team leader, and the
  Owner tests use it (#1648).

---

## [3.221.0] - 2026-10-28

### Backend

- A guild rank no longer lets anyone change anything inside a team they
  are not on (#1647, part 2). A new guild permission, "See every team
  (read-only)", on for Admins, lets them read every team's pages: roster,
  RSVPs, signups, reports, loot and the audit log. Anyone who also runs a
  team is promoted on that team by its Team Owner. We Go Again's two
  guild officers keep reading every team and lose the roster, attendance,
  schedule and bio edits they had on teams they are not on. The planned
  per-person switches "See every team" and "Officer on every team" are
  removed.

### Project

- The new app's guild settings comment names the guild permissions its
  writes ask (#1647).

---

## [3.220.0] - 2026-10-27

### Frontend

- The guild officer bio cards (guild page, About tab, Bios tab) and the
  Admin page's BoE payout settings are read from and saved to We Go
  Again's guild instead of the site-wide settings (#1647). No visible
  change.

### Backend

- Guild-level checks ask the guild rank's permission in the guild they
  act on (#1647, part 1), never "any guild". Creating a team asks Create
  teams, so a Team Lead can start one; renaming, archiving and unlisting a
  team ask Rename and archive teams. Recording BoE listings and sales asks
  Record BoE, paying any team's find asks Pay any team's BoE, and the
  payout settings ask Edit BoE payout settings, which until now were site
  admins only. Reading every team's audit log in the guild asks View the
  guild audit log. With the default grid, We Go Again's guild officers
  (Admins) keep everything they had and can now record BoE sales and
  change the payout settings. A BoE manager keeps their access, but only
  in their own guild, until cutover.
- The officer bio cards and the BoE payout settings move from the
  site-wide settings to each guild. A Team Lead can save only their own
  bio card, and only one; an Admin can save any.

### Functions

- The BoE "sold" Discord post (`boe-sold-webhook`) is sent only for a
  caller who may record BoE sales in the find's own guild, or a site
  admin, instead of a BoE manager of any guild (#1647). It reads the find
  as the caller, and posts only We Go Again's sales, since the channel is
  We Go Again's.

---

## [3.219.0] - 2026-10-27

### Frontend

- Code comments on the current site name the team permissions the database
  now checks instead of "officer or team leader" (#1646). No visible change.

### Backend

- Loot, priority, scoring, BoE, audit log and team-leader checks ask the
  team's permission (#1646, part 2), so no team-level check asks "officer
  or team leader" any more. An Assistant can read wishlists, BiS, M+ and
  received-item requests and the RCLC export, but cannot change loot,
  priority or scoring, act on a request, see the audit log or pay BoE
  cuts. The team-leader-only checks (team settings, season start,
  granting and revoking roles, archiving an officer) are the Team
  Owner's. Every team's one team leader is its Team Owner, so nobody's
  access changes on the current site. "Attendance and bench" also reads
  the night's lineup, which attendance is taken against. Handing a team
  over on the current site (make someone team leader, then step down)
  makes them the Team Owner, so the team is never left without one while
  it has a team leader.

### Functions

- `wcl-sync` and `blizzard-gear-sync` ask the team's permission instead
  of the officer role (#1646): "Attendance and bench" for pulling
  attendance from logs, "Import loot, edit priority and scoring" for
  everything else.

### Project

- Database and Edge Function tests for part 2; two older tests that had a
  second team leader act now have the Team Owner act; a restored snapshot
  makes each team's leader persona its Team Owner; decision log and
  RLS.md.
- Revamp time log rows for #1646.

## [3.218.0] - 2026-10-27

### Backend

- Roster, schedule, RSVP, attendance, signup and report checks ask the
  team's permission instead of "officer or team leader" (#1646, part 1).
  An Assistant can now edit the roster, schedule and boss lineups, see
  everyone's RSVPs, take attendance and bench, manage season signups and
  read raid reports; loot, priority and settings stay with Officers and
  Team Owners until part 2. Officers and team leaders can do exactly what
  they could before, and the current site is unchanged: an Assistant is a
  raider there. A permission switched off on a team's grid refuses at once.

### Project

- Database tests for an Assistant and for a permission switched off;
  rule-shape and function invariant tests allow the new lookup; decision
  log and RLS.md.
- Revamp time log row for #1646.

## [3.217.0] - 2026-10-27

### Backend

- Guild and team ranks, with each rank's permissions stored (#1645), the
  database step of #1517. A team member has a rank (Team Owner, one per
  team; Officer; Assistant; Raider) beside today's role, and a guild has
  ranks in the new `guild_ranks` (Owner, one per guild; Admin; Team
  Lead; Member, automatic for anyone on a team), with the per-person
  "See every team" and "Officer on every team" switches, both off. The
  two grids are stored per guild and per team with #1517's defaults, and
  `has_team_permission()` / `has_guild_permission()` answer from them.
  Nothing asks them yet. Ranks and today's roles follow each other both
  ways until cutover, so the current site sees the same powers: Grant
  and Revoke Officer and Grant and Revoke Guild Officer move the rank,
  and a second team leader on a team is an Officer by rank and still a
  team leader on the current site. Each team's team leader is its Team
  Owner and each guild officer an Admin; We Go Again's Owner is picked
  when its people are converted. Whoever creates a guild owns it.

### Project

- Database tests for the ranks, grids, checks and the two-way sync;
  decision log, RLS.md and schema reference.
- Revamp time log row for #1645.

## [3.216.0] - 2026-10-27

### Frontend

- Site Admin: Grant Guild Officer, Grant BoE Manager and New Team each
  have a Guild picker, and the Guild Officers and BoE Managers lists
  have a Guild column (#1324). Revoke removes the grant in that row's
  guild only. Site admin stays site-wide, with no picker. With one guild
  the picker holds just We Go Again.

### Backend

- A guild officer acts in their own guild only (#1324). The 22 access
  rules and 23 functions that admitted a guild officer of any guild now
  admit one of the row's or team's own guild, through two new helpers,
  `my_guild_officer_team_ids()` and `is_guild_officer_of_team()`.
  `resolve_person()` and `incoming_roster` follow the same rule, and
  audit rows with no team are site admins' only. The guild officer bio
  cards still take a guild officer of any guild, since they are stored
  once for the whole site (#1647 moves them).
- A boss's raider cap is Blizzard's number, so only a site admin sets it
  now (`set_encounter_cap()`); a guild officer could before. The new
  app's Edit cap button shows for site admins only.
- Granting guild officer or BoE manager, their revokes, and
  `admin_create_team()` take the guild (`p_guild_id`), defaulting to
  the only guild while there is one; the grant lists return each
  grant's `guild_id`. Migration `20261027135907_guild_officer_per_guild.sql`.

### Project

- Database tests for #1324: a second guild's grants, team creation, and
  a guild officer reading, writing and calling team functions in each
  guild with no reach into the other; a check that no rule, view or
  other function asks about any guild. The decision log, RLS.md and
  the schema reference updated; generated docs, definitions and types.
- The new app's guild-creation switch says it stays shut until the
  multi-guild work is done, no longer pointing at #1324. Boss groups'
  Edit cap is a site admin's only (app and browser tests updated).
- Revamp time log row for #1324.

## [3.215.0] - 2026-10-27

### Project

- The new app's preview shows testers only the Sandbox (#1676). Its
  build sets `VITE_PREVIEW_TEAMS: sandbox`; for anyone but a site admin
  the team picker, guild pages and "Also on" list only the Sandbox, the
  sidebar's team links and the front page lead to it, and a real team's
  address, the BoE page and Guild settings show "Not part of the test"
  with a link to the Sandbox. Site admins see every team as before. Set
  on the preview deploy, not in `app/.env.production`, so the browser
  tests and a local build still show every team; removing it is on the
  cutover list (#1105). docs/app-preview.md updated.
- Revamp time log row for #1676.

## [3.214.1] - 2026-10-27

### Backend

- A character brought back from the archive by an approved main swap no
  longer keeps last stint's wishlist and BiS exceptions (#1618).
  `review_main_swap_request()` turns `wishlist_allowed` and `bis_allowed`
  off when it revives an archived character, as a signup re-add and the
  invite link already do; a character already on the roster keeps them.

### Project

- Revamp time log row for #1618.

## [3.214.0] - 2026-10-27

### Backend

- New `my_recent_own_add()` (#1674): a signed-in member's own Add
  character from the last five minutes on a team, with the Member name,
  character and spec, for the officers' Discord notice. Nobody else's add
  ever comes back.

### Functions

- The "Character Added to Roster" Discord message can no longer be faked
  (#1674). `discord-bot-webhook` refuses an `addCharacter` call without a
  signed-in user, and builds the message from `my_recent_own_add()`,
  called as that user, ignoring the text the caller sent. With no recent
  add of their own on that team, nothing is posted. Ships when
  #959 lifts the function's deploy hold.

### Bot

- `/add-character` needs the Audit Log row id and posts each one once, so
  a repeated call for the same add posts nothing new (#1674).

### Project

- New app: Add character no longer sends the Member, character and spec
  for the officers' notice; the relay reads them from the database.

## [3.213.2] - 2026-10-26

### Project

- New app: someone on a team with no character on its roster can now add
  one themselves (#1464). Their profile shows their Member name and the
  characters they imported, each with "Add character to roster" and a spec
  to pick; the officers get the Discord notice. A claimed Member with no
  character gets "+ Add" in its "..." menu, for the person who claimed it
  only, which opens the Battle.net picker.

## [3.213.1] - 2026-10-26

### Project

- New app signup page: a pick with nothing on that team's roster now reads
  "Joins this team's roster" instead of "First main on this team".

## [3.213.0] - 2026-10-26

### Backend

- Someone on a team with no character on its roster can now add their
  own character, with no officer step (#1463). `add_own_character()`
  puts one of their own characters on the roster: a new one as a trial
  joining that day, one they played there before with its own trial flag
  and join date. Refused for an ended membership, anyone who already has
  a character there (that is still a main swap, which an officer
  approves), a character already on the roster, and one someone else
  held on the team. The Audit Log shows "Player Added" with "added by the
  member". The pages that use it come with #1464.

### Functions

- `discord-bot-webhook` relays a new `addCharacter` notice to the bot
  (#1463).

### Bot

- The bot posts "Character Added to Roster" to the team's officer channel: who
  added which character, and how to undo it (#1463).

### Project

- Revamp time log row for #1463.

## [3.212.0] - 2026-10-26

### Backend

- A character now leaves the roster and comes back only through Remove,
  Archive Member, a re-add or a signup add (#1434). Editing a
  character's removed date directly is refused, even for officers, guild
  officers and site admins, so bringing a character back always brings
  its owner back onto the team, and every removal keeps its reason.
  Imports and scripts on the service role still can.
- `archive_player()`, `restore_player()` and `add_signup_to_roster()`
  run as their owner for it, each checking who is calling.
  `add_signup_to_roster()` gets its own check (the team's officers, a
  guild officer, a site admin) where it used to rely on the table rules,
  so a raider is now refused with "Not authorized".

### Project

- The revamp time log has #1355's reviews and merges, the tracking
  issue's cleanup and #1434's row.

---

## [3.211.0] - 2026-10-26

### Frontend

- New app: the invite link now asks "Which Member is you?" after you
  join (#1355). Press "That's me" next to the Member an officer made
  for you, or type your name to make your own (it starts from your
  Discord name). Then pick your character for the roster. You can skip
  the Member step and an officer can sort it out later.
- New app: on the Roster, someone on the team who has no Member gets a
  "You don't have a Member yet" box to make their own.
- New app: officers get Assign in an unclaimed Member's "..." menu. It
  lists everyone who joined without a Member, by their Discord name,
  BattleTag and character, and attaches the Member to the person
  picked.

### Project

- The revamp time log has #1355's pages row.

---

## [3.210.0] - 2026-10-26

### Backend

- Someone on a team with no Member there can make their own, claimed by
  them, instead of waiting for an officer to list them (#1355,
  `create_own_name()`). It refuses anyone not on the team, an ended
  membership, a second Member, and a name the team already has ("claim
  it instead").
- Officers can list who joined a team without a Member, with each
  person's Discord name, BattleTag and roster character, so Assign can
  attach the right one (`team_unnamed_members()`).
- The team invite link can join someone before they pick a character:
  they join, claim or make their Member, then pick a character. Joining
  with a character works as before.

### Project

- The revamp time log has #1355's database row.

---

## [3.209.1] - 2026-10-26

### Project

- The preview guide (`docs/app-preview.md`) explains the Sandbox team
  for the guild test (#1347): how a guild officer makes it through the
  site and unlists it, how to add a tester (Cloudflare allow list,
  the Sandbox's invite link, and for officer testers the role set by a
  site admin until #1651), and what keeps the real teams safe. It
  replaces the old line that described a sandbox copied from a real
  team.
- The revamp time log: #1644's row now counts Kat's test and merge,
  and #1347 has its row.

---

## [3.209.0] - 2026-10-25

### Frontend

- New app: a Guild settings page under Guild in the sidebar, for guild
  officers only (#1644). Its first tab, Teams, lists every team in the
  guild with its address. Each team can be renamed, given a new
  address (the old one keeps working), archived (type the team's name
  to confirm), brought back, or marked Unlisted. Archived teams stay
  on the list, greyed out. The guild's Members tab and its rank
  permissions will join it later.
- New app: guild officers get New team at the bottom of the team
  picker. It asks only for a name, then opens the new team's home page
  with you as its team leader.
- New app: an unlisted team is left out of the team picker and the
  guild's pages for anyone not on it, guild officers included. People
  on it still see it, and it still opens by its address.
- New app: a Help guide for adding a team, and an "Add your other teams"
  step in Help's Bringing your guild here.

### Project

- Unit and browser tests for Guild settings and New team, covering
  keyboard use, phone width and light mode (#1644).
- Revamp time log: #1643's merge time and the #1644 row.

## [3.208.0] - 2026-10-25

### Backend

- Guild officers can add, rename, change the address of, archive, bring
  back and unlist their own guild's teams, through four new database
  functions for the new app's Teams page (#1644). A new team gets its
  settings row and its creator as team leader. Only a guild officer of
  that team's guild is allowed: not another guild's officers, team
  officers, raiders, or Staff without that grant. The current site's
  Site Admin team tools are unchanged until it is retired (#1643).
- Teams can be unlisted: kept off other people's team lists and out of
  "Also on" tags and out of earlier characters shown on another team,
  still opened by their address. Wrathless is unlisted,
  matching how the current site already hides it (#1643).

### Project

- Database tests for each of those, and the refusals (#1643); decision
  log, RLS.md and schema reference updated.
- Revamp time log: #1628's merge time and the #1643 row.

## [3.207.5] - 2026-10-25

### Functions

- The Blizzard gear sync now removes any of a character's gear slots that
  Blizzard no longer returns, so an off hand dropped for a two-hander
  stops counting as worn on the priority list and the profile. It only
  removes after that character's gear saved, and never on a failed or
  empty reply. The 10 stale rows on production (8 off hands, a shirt and
  a tabard) go on the next morning sweep (#1628).

### Project

- Edge Function test for the gear save: an emptied slot is removed, and a
  failed save or an empty reply removes nothing (#1628).
- Revamp time log: #1404's merge time and the #1628 row.

## [3.207.4] - 2026-10-25

### Frontend

- Text from the M+ exclusion, BiS Source, My BiS Changed and Mark
  Received forms now shows exactly as typed on the officer M+, BiS and
  Requests tabs and on the profile card, instead of being read as page
  code. A Raider.IO or BiS link is a link only when it is a web address
  (`http://` or `https://`); anything else shows as plain text. The team
  page now uses the same quote-safe escaping as the rest of the site
  (#1404).

### Project

- A frontend test renders each of those cards with markup, quote marks
  and a `javascript:` link in every field, using the real escaping (#1404).
- Revamp time log: this morning's "Not counted" rows (where the work
  stood, the new Warcraft Logs client secret for #1408, and #1404).

## [3.207.3] - 2026-10-25

### Project

- Revamp time log: the 2026-10-24 afternoon and evening rows (PR #1631,
  the roster audit split, and the planning session that rebuilt #1487
  with estimates), the Tokens column filled in for the 113 rows that
  said "not read", read from the session transcripts, and the totals
  re-summed from the rows.

## [3.207.2] - 2026-10-24

### Frontend

- New app: your signup card no longer says Pending or Approved, since a
  signup goes straight onto the Projected Roster with no approval (#1629).
  Once you are on the roster it says so, without "it will go back to an
  officer for review", and a signup an officer removed says that.
- New app: the card lists your off specs and backup roles as plain text
  instead of rounded tags.

### Project

- Revamp time log rows for the audit mockup and #1629.

## [3.207.1] - 2026-10-24

### Backend

- The equipped gear table's item column is now `wow_item_id`, so it says
  it holds Blizzard's item number and not the site's own (#1094). The
  same mix-up once let a raider already wearing an item count as needing
  it (#1091). `generate_priority_order()` reads the new name; nothing
  anyone sees changes.

### Functions

- `blizzard-gear-sync` writes the renamed column (#1094).

### Frontend

- The Equipped Gear section, on both the current site and the new app's
  profile, reads the renamed column (#1094).

### Project

- A CI check that every item id column either points at the site's
  items or is named for the id it holds (#1094), and the gear and bonus
  id tables in the schema reference.

## [3.207.0] - 2026-10-24

### Frontend

- New app: signing up is one page (#1466). You pick the character you
  will main from the characters you imported from Battle.net, so there is
  nothing to type, and the box beside Sign up says what the pick means:
  "Same main as now", "New main: replaces Katorrí-Stormrage" or "First
  main on this team". Your class and spec come from Blizzard; you can
  change the spec, and each spec shows its icon. There is no Primary
  role to pick any more: the spec says it. With nothing imported yet, the page offers "Import
  your characters" (on a computer; a phone says so).
- New app: "I can backup tank" and "I can backup heal" checkboxes on the signup,
  offered only for a class that can fill the role and not for the role
  you main. They set the same backup flags as the officer boxes on the
  Projected Roster, and editing your signup starts with your answers.
- New app: a Sign up button on team Home, the Roster and My profile
  ("Your signup for Midnight Season 3" once you have one), and a
  confirmation that says what you signed up as.
- New app: "Choose alts" is now "Import characters" everywhere.

### Project

- Browser accessibility states for the one-page signup, including a
  signup with no characters imported (#1466).

## [3.206.1] - 2026-10-24

### Backend

- Editing your signup in the new app will show the backup tank and heal
  answers you gave, instead of empty ticks that would clear them when you
  save (#1624). `get_own_signup()` returns both.

## [3.206.0] - 2026-10-24

### Backend

- Signing up in the new app can say "I can backup tank" and "I can backup
  heal" (#1622). The answers set the same backup flags the officer boxes on
  the Projected Roster set, and changing the signup sets them again. A
  class with no tank or healer spec, or a main spec in that role, stores
  no. The ticks themselves come with the new signup page (#1466).

## [3.205.0] - 2026-10-23

### Functions

- Importing your characters (Choose alts, then Save) also saves the ones
  on a roster as yours, so next season's signup can offer your main and
  not only your alts (#1620). `battlenet-characters`.

## [3.204.2] - 2026-10-23

### Project

- The Schema docs check no longer fails when Amazon's image store refuses
  to download the type generator ("Data limit exceeded"): it pulls the same
  pinned version from Docker Hub instead, and says which one it used
  (#1615).

## [3.204.1] - 2026-10-23

### Backend

- A raider put back on the roster from a signup no longer keeps the
  wishlist and BiS exceptions an officer gave them last time (#1616).
  Coming back through the invite link already reset them.

## [3.204.0] - 2026-10-23

### Frontend

- The Audit Log, on the current site and in the new app, shows
  "Automatic" as who made a change when a scheduled job made it (#1608).

### Backend

- Signups close by themselves when the season starts (#1608). Within the
  hour after a season's start date (Eastern), each team whose signups are
  still open is closed as if the team leader had closed them with every
  tick left on: signups go on the roster with their Trial and backup
  flags, swaps included; everyone nobody signed up for is archived as
  "Did not sign up"; an archived signer comes back as a raider. A signup
  that needs an officer (someone with several characters, or two signups
  on one character) stays pending. The team leader can still close them
  from 14 days before. The audit rows are marked Automatic.

## [3.203.0] - 2026-10-23

### Frontend

- New app: My profile shows the character someone signed up with for
  next season, before it is on the roster (#1609). A raider changing
  character switches to it from beside their roster character; someone
  new sees it as their profile. It reads like any profile, with the
  Member's attendance and join date, and its Wishlist tab takes next
  season's picks while an officer has that season's wishlist open.

### Backend

- A signup's wishlist (#1609): new mains, swaps and first mains fill in
  next season's wishlist before signups close. The picks are kept on the
  signup and become the character's wishlist when it goes on the roster,
  by the team leader closing signups, an officer's add, or the automatic
  close. A turned-down signup, or one moved to another character, drops
  them. Only the signer reads or edits them, and only while the season's
  wishlist is open.

## [3.202.0] - 2026-10-23

### Frontend

- New app: Settings › Signups (#1342). The team leader opens signups for
  a coming season, and closes them from two weeks before it starts. The
  close shows first, by name, who joins the roster, who changes
  character, who is left for an officer to settle, and every
  raider who did not sign up, each ticked to come off the roster;
  unticking keeps them. Officers see the page read-only.
- New app: the Roster's Projected Roster lists everyone who has signed
  up, marked New or "Changing from" their current character. Officers
  set Trial and the backup roles on each signup, applied when signups
  close, and can remove a signup that should not count.

### Project

- Browser accessibility states for Settings › Signups, its close
  confirm, and the officer's Projected Roster (#1342).

## [3.201.0] - 2026-10-23

### Backend

- The Projected Roster read (`incoming_roster`) lists signups that are
  waiting as well as approved ones, with their status, since the new app
  has no approval step (#1342 part 1). Waiting ones show only to the
  team's own members, guild officers and site admins; approved ones stay
  public until cutover for the current site.
- Closing signups is refused until 14 days before the season starts, so
  picks made months early are not locked in (#648).

### Frontend

- The Roster tab's next-season roster still lists only approved
  signups, now by asking for them.

## [3.200.0] - 2026-10-23

### Backend

- Closing a season's signups can now put the signups on the roster and
  take off the raiders who did not sign up, in one step (#1467).
  `preview_signup_promotion()` lists by name who stays, joins, swaps
  (and from which character), starts a first main, is skipped, and which
  roster characters nobody signed up for. `promote_season_signups()` does
  exactly that: each signup goes on the roster with its Trial and backup
  flags, the characters the officer left ticked are archived as "Did not
  sign up", and signups close. It refuses, changing nothing, if anything
  changed since the preview was read. Only the team leader and site
  admins can run either. Only characters are archived, never the
  membership. No page calls these yet (#1342).

### Frontend

- "Did not sign up" is a new reason in the Roster tab's Remove list and
  the new app's Archive Member, with the six already there.

## [3.199.0] - 2026-10-23

### Backend

- A season signup now records who signed up and which of their saved
  characters they picked (#1465). `declare_season_signup()` signs the
  signed-in person up with one of their own Battle.net-confirmed
  characters for a team's coming tier, while its signups are open and
  before it starts. One signup per person per team per tier: signing up
  again replaces it, unless an officer has already put it on the roster.
  When they already have another character on the roster, it is stored
  as a main swap from it. Signups also gain the officer's Trial and
  backup-role flags for the Projected Roster. `add_signup_to_roster()`
  links a declared signup's new character to the signer. The current
  site's signup form, Signups tab and Pending Roster are unchanged.

## [3.198.0] - 2026-10-23

### Project

- New app: the Priority page goes one slot at a time. Slot tabs over
  the item list follow the in-game character sheet (Head, Neck,
  Shoulder, Back, Chest, Wrist, Hands, Waist, Legs, Feet, Finger,
  Trinket, Weapon, Off Hand), Head first; a tier token sits under the
  slot of the piece it gives, and a curio under Other. A tab marks a
  slot with an item that needs a look or isn't saved. Picking a boss
  narrows the tabs to what it drops and adds an All tab that shows all
  of that boss's items at once. Search still finds any item across
  every slot. Unmanaged (with its own boss filter) and Notes use the
  same tabs.
- New app: Reviews shows only raiders on the team's active roster. An
  archived character, or one who has left the team, drops off.

## [3.197.0] - 2026-10-23

### Project

- New app: officers can reassign loot. Officer › Loot › Reassign is for
  an item loot council gave one raider that was then traded in game to
  someone else. Every raider is a button in their class color, grouped
  by role; click one to see their items as on their profile (by season,
  with the count, difficulty, date, Off spec tag and item tooltips). A
  search box narrows the buttons and also finds items by name, showing
  who each one counts for now. Reassign on an item asks who to give it
  to with the same raider buttons and a box to narrow them. Past
  reassignments lists every move so far, the current site's included,
  with who made it and when. The raider's received
  items, the roster, the home feed and the Priority page follow the
  change, and the audit log records it, as on the current site. A guild
  officer from another team sees the history but not the form.

## [3.196.0] - 2026-10-23

### Project

- New app: officers can review the items raiders say they got outside
  the team's raids. Officer › Loot › Reviews lists them by season, the
  current one first. Waiting for review has Approve and Reject (with an
  optional reason the raider sees). Decided folds into one line per
  raider, in their class color, with their items under it; one raider
  opens at a time, and a search opens every raider it finds. Each
  decided item can go back to waiting or be deleted. The raider is told
  of each decision and the audit log records it, as on the current
  site. A request's season is the one current on the day it was sent.

## [3.195.0] - 2026-10-22

### Project

- New app: officers can import loot. Officer › Loot › Import takes an
  RCLootCouncil JSON export pasted in, files it under the current
  season, and says how many awards were added, how many were already on
  file and how many have an item the hub doesn't know. Below it, Past
  imports lists each paste by season with who ran it and how many items
  it had; opening one shows who got what. A guild officer from another
  team sees the list but not the form. Reviews and Reassign follow in
  their own pull requests.

## [3.194.1] - 2026-10-22

### Project

- Every migration pull request now gets a review from a fresh agent
  session that did not write it, following a new "Reviewing a migration"
  checklist in CONTRIBUTING.md, then Kat's OK to merge. The checklist
  lists what CI cannot catch, each item a real miss from an earlier
  review. No pull request waits on Rex any more.
- A new CI check fails a migration that creates a table without
  granting its own access in the same file. From October 30 Supabase
  stops granting new tables automatically, and the local stack would
  have hidden that until production answered "permission denied".
- CodeRabbit reviews database pull requests (`supabase/`, `tests/rls/`)
  as a second outside opinion, with the same checklist as its
  instructions.

## [3.194.0] - 2026-10-20

### Project

- New app: a team on the Loot council system doesn't use wishlists.
  Raiders get no Wishlist tab and no BiS list card on their profile; it
  says loot is decided by the loot council instead. Officers get no
  Priority page (an old link says why and points to Settings › Loot),
  and the BiS demand and Priority order health reports drop out of the
  Reports menu. Loot import, history and items received work as before,
  and saved marks and orders come back on switching to another system.
  Settings › Loot describes the systems in these terms, and "Wishlist
  ranking" is now "Wishlist": raiders' marks shown in game, no ranking.

## [3.193.0] - 2026-10-20

### Backend

- Suggest order and the RCLootCouncil export follow the team's saved
  RCLootCouncil button list. A win counts as "already has it" only when its
  response is set to Main spec, so an Off spec, Not handed out or Hidden
  win no longer takes a raider off an item's list. For example, once
  Hellfire Rollers sets "Offspec/Greed" to Off spec, those wins stop
  counting against raiders. A team with no list saved works exactly as
  before. A new database function, `loot_response_counts_as()`, answers
  what one response counts as for both.

### Project

- New app: the Priority page's win counts and "already has it" marks
  follow the same list, so they match Suggest order.

## [3.192.0] - 2026-10-20

### Project

- New app: loot counts follow the team's saved RCLootCouncil button list
  on the profile, the roster's Items column, the home page's loot feed,
  Loot fairness and the BiS list's "received". An Off spec award still
  shows on the profile and the feed, tagged "Off spec", but isn't counted.
  Not handed out and Hidden awards don't show anywhere. Each award goes by
  the list of the team it was won on. A team with no list saved counts
  exactly as before. The feed's "OS/M+" tag now reads "Off spec". Suggest
  order and its page follow the list in the next step, together with the
  database.

## [3.191.0] - 2026-10-19

### Backend

- A new database function, `set_loot_responses()`, saves a team's
  RCLootCouncil buttons and what each counts as. The team's officers, its
  leader and site admins can save it; guild officers can't, the same as
  for loot import. It checks every button has its text and a known choice.
  Nothing reads the list yet, so no loot count changes.

### Project

- New app: Settings › Loot gets a "What gets counted as loot received"
  card. Officers list their RCLootCouncil buttons as spelled in game,
  highest priority first, and pick what each counts as: Main spec, Off
  spec, Not handed out or Hidden. Button groups (Armor Token, Weapon,
  Trinket, Ring, Necklace) each list their own buttons. Each button shows
  how many imported awards used it. A team that hasn't saved a list
  starts from the buttons its imports used, filled in the way they count
  today. Once a list is saved, a response the imports used but the list
  leaves out counts as Hidden, and a menu offers each one to add back. A
  row an officer removes goes back to that menu.

## [3.190.0] - 2026-10-19

### Project

- New app: a Settings › Loot page where the team leader picks how the team
  hands out loot: Loot council, Wishlist ranking or the Priority system
  (today's Suggest order, still the default). Council with sims is listed as
  Coming soon. Officers see the page read-only. Under the choice, the page
  explains how that system decides: for the Priority system, the real
  numbers it uses today. Switching keeps saved priority orders, so switching
  back brings them back.
- New app: when the sidebar is too tall for the window, it now folds one
  section at a time from the top (Guild first, then You, then Team), only as
  many as it needs, instead of folding everything but the current section
  and Site at once. The section you are in never folds, and Site folds last.

## [3.189.6] - 2026-10-19

### Project

- New app: the Roster page's tab for next season's approved signups now
  says "Projected Roster" instead of "Roster (Tentative)", for example
  "Midnight Season 3 Projected Roster", or "Next Season Projected Roster"
  when there isn't exactly one season with signups open. This matches the
  roster design. The current site keeps its old label.

## [3.189.5] - 2026-10-19

### Project

- New app: only loot council awards count as items received. Items given to
  the disenchanter, bonus rolls, personal loot, transmog and pets no longer
  count. The disenchanter had been credited with every item sharded for the
  raid, which put them far ahead on Loot fairness and filled their profile's
  loot list. This covers the profile, roster, Loot fairness, home feed, loot
  priority, and the loot carried over from an earlier character.

## [3.189.4] - 2026-10-19

### Project

- New app: react and react-dom move to 19.3.1 together. Dependabot had
  opened them as two PRs (#1574, #1576), and React refuses to load when the
  two differ, so each failed every test on its own. They now come as one
  grouped PR.

## [3.189.3] - 2026-10-19

### Project

- New app: buttons and links whose screen-reader name left out or reordered
  the words shown on them now include those words, in order, so someone using
  voice control can say what they see ("click Mark received"). Covers the
  calendar's night chips and the Home calendar's days, the Priority page's
  Unmanaged and Notes tabs and Clear note, the Streams menu item, Mark
  received on the profile, and Move up, Move down and Remove officer on the
  officer bios. Nothing looks different. The accessibility checker's update
  (axe-core 4.14, #1568) started enforcing this, and it failed every new-app
  PR's browser tests.

## [3.189.1] - 2026-10-18

### Project

- New app: on a raider's profile, the BiS List & Loot priority card showed
  each item's name in a bordered box. The Priority page's item buttons shared
  its style name and overrode it everywhere; they have their own name now.
- New app: item names on the profile's BiS List & Loot priority card and in
  the wishlist link to the item on Wowhead (the PTR site for an item still on
  PTR), with its icon. A tier token links to the piece it becomes for the
  raider's class; M+ and Crafted picks have no link.

## [3.189.0] - 2026-10-18

### Project

- New app (#1362, part 5): the Priority page's Scoring tab, the current
  site's Scoring tab rebuilt. It opens on each raider's saved Warcraft Logs
  scores (Recent, Trend and Best), out of 100, where the current site showed
  nothing until a refresh. Fetch from Warcraft Logs reads new ones, with the
  same choice of item level bracket or overall percent; an officer can type a
  Recent score by hand or use a raider's best, and each changed score is
  marked Not committed. Commit, after a confirmation, saves them as the score
  Suggest order uses, and is logged. Healers and tanks are left out, as
  today. Unsaved scores are kept while the officer looks at other tabs. With
  this, every part of the current site's Priority tab is in the new app.
- New app: on a phone, the Priority page's tabs stay on one line and scroll
  sideways, with the open one brought into view; with five tabs they ran
  off the edge.

## [3.188.0] - 2026-10-18

### Project

- New app (#1362, part 4): the wishlist has a third mark, Sidegrade, between
  BiS and Pass, for an item a raider would still take. A slot can have any
  number of Sidegrades; officers see them, but only BiS gets a priority
  number (Kat, 2026-10-18). A raider can add a note to any item they have
  marked: a note button beside the three marks opens a box for it, saved on
  Enter or when they click away, and Escape closes it unsaved. The button
  turns blue once the item has a note, and the note shows under the item. On the Priority
  page a new Notes tab lists those notes by item, with a search, and an
  officer can clear one after confirming; the mark stays and the clear is
  logged, as on the current site. Raiders who marked an item Sidegrade and
  are not ranked on it are named under its order. The red outline on a
  button that removes something now works on every page, not only Settings.

## [3.187.0] - 2026-10-18

### Project

- New app (#1362, part 3): the Priority page shows the two conflicts that
  matter as flags on the #1 raider's row, in the list and the editor: "Has the
  Heroic copy" on a Mythic order, and "Also #1 on <item>, same boss". They
  replace the current site's check banners. A dot in the item list marks an
  item whose #1 has a flag, and with nothing picked the right side lists
  those items under "Needs a look", with how many items have nobody ranked.
  A new Contested tab lists the items 6 or more raiders marked BiS, most
  wanted first, and opens each to who wants it, where they rank on Heroic and
  Mythic, and whether they already have a copy. The gear line for officers
  now reads "Gear read 6h ago." and says plainly when raiders could not be
  read, when the daily read has not run in 36 hours, or when it failed,
  pointing to Refresh equipped gear.

## [3.186.0] - 2026-10-18

### Project

- New app (#1362, part 2): officers edit a loot priority order on the
  Priority page itself, in the panel beside the item list, in place of the
  current site's dialog. Suggest order ranks the item with the same
  generator as today; each raider then shows where they were in the saved
  order ("▲ was #3", "▼ was #2", "new"), and a note says how many moved,
  were added and were removed. Pressed again, a #1 who already holds a #1 on
  another item gives way, as on the current site. Move up and Move down do by
  keyboard what dragging does by mouse, each move is read out and keeps
  focus on the row (#441), and Lock keeps a raider in their spot through
  Suggest order. Raiders who marked the item can be added, or anyone from
  the whole roster; one who already has the Mythic copy can't be added to
  either list, and one with the Heroic copy can't be added to Heroic. Scores
  read out of 100. An unsaved order is kept while the officer looks at other
  items, marked Not saved in the list, with Undo changes. A new Unmanaged tab
  lists items with no order on a track, and Set Heroic or Set Mythic opens
  one with a suggestion ready to review and save.
- New app: the "Already has <slot>" flag on a ranked raider is gone (Kat:
  rarely useful). For a ring, trinket or weapon, a raider is now flagged only
  with their own BiS item for that slot they already won, e.g. "Has BiS
  trinket: Zul'jin's Guillotine Technique".

## [3.185.0] - 2026-10-18

### Project

- New app (#1362, part 1): the Loot priority page for officers, under Loot,
  Priority. Items with a saved priority order for the season are listed on
  the left, grouped by slot, each with who is #1 and how many are ranked,
  with a search box, a boss filter and Hide empty. Picking one shows its
  order on the right: each raider's wishlist mark, and a flag when they
  already won this item on this track, already won another item for the
  slot this season (a ring or trinket once both are filled), or have left
  the roster. One Heroic/Mythic switch drives both the list and the
  RCLootCouncil string, so the two can never disagree; Generate makes the
  string for the track on screen and Copy copies it, and switching track
  clears it. Officers also get Refresh equipped gear (the morning Armory
  read, now) with the morning read's status line, and Sync tier counts
  (each raider's tier pieces from Raider.IO, refused when the season has no
  tier tokens set up). Guild officers see the lists and the string, not the
  gear buttons. On a phone the picked item sits above the list. Editing an
  order, Unmanaged and Contested items, Notes and
  Scoring come in later parts.
- Tests: the page's rules (which items list, the row flags, the export
  string's bytes, tier counting, the gear status line), the page for an
  officer and a guild officer, and four accessibility states in a real
  browser, including phone width and light mode.

## [3.184.0] - 2026-10-18

### Project

- New app (#1247): a Boss lineups report under Reports, for officers. It
  reads a season of the Calendar's boss lineups against who the logs say was
  in each fight, with a season picker and three views. Raiders: how many of
  the team's pulls each raider was planned for, sat out, their longest run
  sat out, played, missed and swapped in, the kills they were in for, the
  bosses they were never in for and their bonus roll boss, with each role's
  sit-out spread above the table. Bosses: who is always in, the seats that
  rotate, the average make-up of a pull, the first kill's lineup, and a grid
  of how often each raider has been in for each boss. Nights: each boss
  planned against the log, who swapped in, who missed it and who came late
  for their first boss. A night whose log is not in yet counts from its plan.
  Lineups only exist in the new app, so the report fills in once teams plan
  their nights there.
- New app: Reports in the sidebar go from nine items to three. Loot holds
  Fairness, Nights since last item, BiS demand, Loot pace, Priority order
  health and Tier sets as tabs on one page; Bench and lineups holds Bench
  fairness and Boss lineups; Performance trends stays as it is. Each report
  keeps its own address.
- New app: the sidebar never shows a scrollbar. While every section fits,
  all stay open as before. When they would not, the section headings become
  fold buttons and only the current page's section and Site stay open; on a
  window too short even for that, Site folds too. Opening an officer menu
  opens the Officer section.

## [3.183.1] - 2026-10-17

### Project

- New app (#1226): the link preview picture Discord shows is retaken, so it
  has the site's name over the headline, with the whole "Works with" row in
  the picture.

## [3.183.0] - 2026-10-17

### Project

- New app (#1226): the site front page is redesigned and shows for everyone,
  signed in or out, on a team or not. Someone on a team is no longer sent on
  to their guild's home. It now sits inside the app with the sidebar, like
  News and Help, and the WGA Raid Hub title at the top of the sidebar opens
  it. Top to bottom: the logo and the site's name, the headline and pitch
  over the Go Again ring, Create
  your guild and See what it does, a "Works with" row (RCLootCouncil links
  to our addon on CurseForge), the current season and the latest News post,
  "Got an invite link?" in three steps, "Built around your raid week" (four
  cards, each with a strip of the real page), who makes it, "Running a
  guild?", and a footer. While guild sign-up is switched off, Create your
  guild is replaced by a box pointing to the support Discord, with a line
  for raiders that invite links work now. The Create your guild page
  (`/new-guild`) sits in the app frame too, so it has the sidebar.
- A link preview for Discord and other chat apps: title, one-line
  description and a picture of the front page's top section, from
  `npm run help:shots`, which now also takes the cards' pictures. The
  picture's address comes from the new `VITE_SITE_URL` setting.
- The sidebar and the browser tab show the Go Again ring logo instead of
  the placeholder flame, and saving the site to a phone's home screen uses
  it too.
- Guild home: a team taking signups shows "Signups open" instead of
  "Recruiting" (signups are for next season, not for new players), and the
  line under the guild's name reads "Select yours" without "or find one to
  join".

### Project

- New app (#1526): Help is one page for raiders and officers, with officer
  jobs tagged. It has the steps for bringing a guild here, the raid week
  (before raid, raid night, after raid), how Loot priority works, guides by
  topic, common questions, and the support Discord. Every link on the page
  opens a guide; a guide opens in a side panel at its own address
  (`/help/wishlist`) with a quick answer, a picture of the page with the
  steps numbered on it (click it for full view), the steps (a step
  marked on the picture gets the same orange number in the list), a small
  picture of the sidebar when step 1 opens a page from it, a "Take me there" button, and the next
  guide. Fourteen guides: sign in, create your guild, set up your team,
  invite your raiders, claim your spot, set your wishlist, check your
  priority and attendance, find what you got, mark an item you got outside
  the raid, say if you're coming, see if you're in or benched, plan who's
  in for each boss, swap people in and out for one night, and mark
  attendance. Raid-week jobs whose page isn't built yet
  (Import, Reviews, Reassign) are plain text until their guide is written.
- The guide pictures come from `npm run help:shots`, which builds the app
  and retakes them from the browser tests' made-up data, with Katorrí as the
  one raider shown. CONTRIBUTING says when to run it.
- Dialog gets a side variant, docked right at full height.
- Sidebar: an Officer group opened by hand (Settings, say) closes when you
  go to a page outside it, instead of staying open.
- Tests: the page's sections, links that stay inside Help, guide addresses,
  the panel, a picture on disk for every guide that shows one, and
  accessibility for the page and an open guide in both themes and on a
  phone.
- Time log: 2026-10-15's planning (#1503, #1526, #1226, #1531, #1532) and
  the Help build, from the session transcript.

## [3.181.2] - 2026-10-15

### Project

- Docs and code comments stop naming Viserio as where things came from. The
  item-fetching guide no longer says a Wowhead setting was found by looking
  at another tool's network requests (the setting is Wowhead's and stays
  documented), and two new-app comments describe the Roster's "..." menu and
  Claim button without calling them "Viserio-style". Follows a read of the
  WowUtils terms, which allow taking ideas but not reusing their design or
  inspecting their app.

## [3.181.1] - 2026-10-14

### Project

- New app (#1482): News, About, Help and Site admin have site addresses,
  `/news`, `/about`, `/help` and `/site-admin`, instead of one guild's.
  They still show in the normal sidebar and top bar, for the guild this
  browser was last on, or the default guild before any; a remembered
  guild that no longer exists falls back to the default. The old
  `/g/<guild>/news` style addresses forward to the new ones, so links
  already posted in Discord keep working. The sidebar and Guild home's
  "All news" link use the new addresses. A crash on one of these pages
  offers the way back to that guild.
- Tests: the forwards, the frame's guild, and the fallback; browser tests
  moved to the new addresses.
- Time log: #1521's screenshots, review and merge.

## [3.181.0] - 2026-10-14

### Project

- New app: a **Site admin** page for Staff (#1364, part 1 of 2), the last
  item in the sidebar's Site group and shown only to Staff. It lists the
  site admins, with Remove (never the last one). It has the two site
  switches: maintenance mode, which asks before turning on and keeps an
  editable message, and whether new guilds can sign up, shown as shut
  until #1324. And **Look someone up** finds characters, teams and guilds
  by part of their name, showing each character's team, guild, rank and
  Discord ID with links to their pages. No database change. Adding
  someone to Staff waits for Staff ranks and invite links (#1520), and
  Remove a guild waits for #1515.
- Tests: the page, the menu item, and the site admin page in the browser
  accessibility run, light and dark.
- Time log: the rest of #1205's follow-ups, #1364's menu decision and
  part 1, #1515's question to Rex, and the Staff ranks discussion (#1520).

## [3.180.1] - 2026-10-14

### Project

- New app, BoE page (#1205): when Record Sale finds an older unsold copy
  of the same item at the same rank, the warning now says it plainly in
  three short lines: who found the older one and when, that the first
  finder gets the cut, and whose find this sale is going on. Both
  finders' names are in bold. A new **Record on older find** button
  records the sale, at the price already typed, on the older find, so
  there is no going back to look for it. **Record here anyway** and
  **Back** stay. When a find has no rank recorded, the warning says which.
- Tests: the warning's wording, and a page test that each button records
  the sale on the right find.
- Time log: #1517 mockups and #1205.

## [3.180.0] - 2026-10-11

### Project

- The last three officer reports in the new app (#1359, part 3 of 3), each
  on its own page under Reports with a season picker that opens on the
  current season. **BiS demand** lists the raid items the roster has
  marked BiS, how many raiders want each and how many the team has
  awarded, most wanted first, sortable by any column. **Loot pace** shows
  items awarded each week next to the same week of the season before,
  with Track and Slot filters. **Priority order health** lists entries for
  raiders who have left, raiders with no entry at all, and Mythic #1s who
  already received the Heroic copy. Each report asks the database for the
  picked season only. No database change.
- Browser tests: all three reports, in both themes.
- Time log: #1359 part 2's review and merge, and part 3's build.

## [3.179.0] - 2026-10-11

### Project

- Two more officer reports in the new app (#1359, part 2 of 3), each on
  its own page under Reports. **Raid nights since last item** lists how
  many of the team's raid nights each raider has gone without an item,
  longest first, with the date of their last one. **Tier sets** lists the
  tier pieces each raider has equipped and when their gear was last
  synced, fewest first, with a raider never synced below 0/5. Both have a
  role switch, and clicking a column header sorts by it; the sorted header
  tells a screen reader which way (#440). No database change.
- The Roster's read of each character now includes when its tier pieces
  were last counted, for the Tier sets report.
- Browser tests: both reports, in both themes.
- Time log: #1359 part 1's review and merge, and part 2's build.

## [3.178.0] - 2026-10-11

### Project

- The new app gets its first two officer reports (#1359, part 1 of 3), each
  on its own page under Reports in the menu. **Loot fairness** shows how
  many items each raider has received this season, grouped by role, most
  first, as bars with a line for the raid average, and switches between
  everything, Heroic and Mythic. Items are counted the way the Roster's
  Items column counts them, an earlier character's loot included. **Bench
  fairness** shows the nights each raider sat on the bench this season and
  their bench rate. No database change.
- The Reports menu lists the rest too: Raid nights since last item, BiS
  demand, Loot pace, Priority order health and Tier sets (#1359 parts 2 and
  3), and Performance trends (#1503). They are empty pages for now.
- Browser tests: both reports, in both themes.
- Time log: #1360 part 4's review and merge, #1359's plan and part 1's
  build.

## [3.177.0] - 2026-10-11

### Project

- The new app's Roster shows officers which accounts each member has
  connected (#1360, part 4 of 4): the Battle.net and Discord logos under the
  name, in color when connected and grey with "Not linked" when not. The
  BattleTag and Discord username join them once officers can read those
  (#1484). Raiders don't see the line, and it is not read for them.
- An unclaimed Member gets a blue "Claim" link under the name, with the
  Battle.net logo. Signed in, it claims in one click; signed out, it starts
  Battle.net sign-in first. It is hidden for someone who already holds a
  Member on the team, and Claim stays in the "..." menu too. No database
  change.
- Browser tests: the accounts line and Claim, in both themes. The test
  harness answers `team_battlenet_connections()` with nobody unless a state
  says otherwise.
- Time log: #1360 part 3's review and merge, and part 4's build.

## [3.176.0] - 2026-10-11

### Project

- The new app's Roster gives officers an "Archived (N)" tab next to Current
  Roster (#1360, part 3 of 4). It lists every character archived off the
  team, newest first, with their spec, the date they were archived, the
  reason and the officer's words. "Re-add to roster" puts one back with the
  same spec and join date, and brings back their membership if that was
  archived too (`restore_player()`); why they left stays on record. Raiders
  never see the tab, and it is not read for them. No database change.
- Unit and browser test fakes now apply `is null` and `not is null` filters,
  so one list of characters answers both the roster and the Archived tab.
- Browser tests: the Archived tab, in both themes.
- Time log: #1360 part 2's review and merge, and part 3's build.

## [3.175.0] - 2026-10-10

### Project

- The new app's Roster gives officers one "Needs a look" box above the
  roster (#1360, part 2 of 4), one line per person and hidden when nothing
  is waiting. Trials past the thresholds in Settings (4 weeks on the roster
  and 75% attendance unless changed) get a Promote to raider button, which
  clears Trial the way the Player settings switch does. Main swap requests
  move into the same box, still with Approve, Decline and a note, and now
  read "Brakkus asks to raid as ...". Raiders who joined this season in the
  last 30 days and have no wishlist yet get a line too, the same rules as
  the current site's Trial Promotions and New Raider Onboarding cards. No
  database change.
- Browser tests: the main swap state becomes the Needs a look state, with a
  ready trial, a main swap and a new raider with no wishlist, in both themes.
- Revamp time log: the rest of #1360 part 1 (2026-10-07) and part 2's build.

## [3.174.3] - 2026-10-08

### Backend

- Approving a main swap to an alt that is someone else's character on the
  team, on the roster or archived, is now refused, and the swap stays
  waiting for an officer to decline it or sort out whose the character is
  (#1433). It used to come back as the other person's character, leaving the
  raider with nothing on the team and sending the "approved" note to the
  other person. The approval also checks the raider is still the person who
  asked: an old character that has since been unlinked or claimed by someone
  else is refused too.

## [3.174.2] - 2026-10-08

### Project

- The rules and design notes the closed tracking issues held now live in
  the docs (#1492). CONTRIBUTING.md says a pull request that rebuilds a page
  leaves the current site alone and lists the behaviour it changes on
  purpose, that every new page state joins the app's browser tests, and the
  accessibility rules for tabs, tables, colour, tooltips and loading
  placeholders, and that a change to `build_rclc_export()` needs a matching
  check in the addon repo. PRODUCT.md lists the design inputs the rebuild
  builds from.

## [3.174.1] - 2026-10-08

### Project

- README's Roadmap section points at the open tracking issue by its label
  instead of by number, so it stays right when a tracker is superseded; it
  named #1155, closed since 2026-09-20 (#1285). `docs/ROADMAP.md` is gone:
  it repeated the same pointer and nothing linked to it. PRODUCT.md calls
  #1109 the rebuild's plan, since #1487 holds the build order now.

## [3.174.0] - 2026-10-08

### Backend

- Every Warcraft Logs report the progression sync reads is now kept for its
  team, saying whether its title marks it as an alt run (#1469). Nothing
  reads the list yet: it is the first step toward officers choosing which
  reports count as the team's raid. A report the sync no longer reads keeps
  its row, and neither the site nor the sync can delete one.

### Functions

- The progression sync reads each team's reports once per run, from the
  start of the current tier, instead of the guild's whole history once for
  every raid on the team's list, which cuts its Warcraft Logs use (#1469).
- A raid filed under an earlier tier, the outgoing raid on launch day or a
  new raid an officer added before the launch, is read from the start of its
  own tier, with one more read that stops where the current tier starts, so
  its progress keeps its first kills.
- A page of reports or a raid's boss list that Warcraft Logs does not
  return, or a list still going at the page cap, is now that team's error
  for the run, and nothing is written for the team, instead of its progress
  being written from part of the list.
- Attendance and the progression sync share one copy of the alt-run title
  rule.

## [3.173.1] - 2026-10-08

### Project

- The three settings templates a developer copies match what reads them.
  `supabase/functions/.env.example` lists every setting the Edge Functions
  read: seven were missing (the Blizzard and Twitch client pairs, and the
  secrets three timed functions check), and a CI check now fails on a
  setting a function reads that the template leaves out, or one it lists
  that nothing reads. The root `.env.example` lists only the Blizzard pair
  `scripts/fetch-item-stats.js` reads, and says where everything else lives.
  A new `supabase/.env.example` holds the local stack's sign-in secrets
  (Battle.net, and the switch for local Discord sign-in). The local setup
  doc says Discord sign-in is switched on from `supabase/.env`, and which
  functions need which client pair.

## [3.173.0] - 2026-10-07

### Project

- The new app's Roster gives officers player settings in a side panel
  (#1360, part 1 of 4). A gear at the right end of each row opens it, with
  nothing to scroll past: spec (one list, so the class comes with it), join
  date, the Trial, Bench, Backup tank, Backup healer and Left out of M+
  switches, and the officer note. Every change saves the moment it's made,
  each on its own, with "Bench turned on for Torbjorn. Undo"; the note and
  join date save when the field is left. The arrows step to the previous or
  next player in the order the roster shows, the gear or Escape closes it,
  and the page behind never moves or reflows. A Player settings button on a
  player's Profile opens the same panel and closes it again. Works on phones
  as a full-screen sheet. Same columns and audit entries as the current
  site's Player Settings; a failed save no longer leaves earlier changes half
  saved. Status messages can now carry a button (Undo). No database change.
- The Roster's officer controls say "Member" instead of "Name": Add a Member,
  Edit Member, Delete Member (Kat, 2026-10-07). Audit log entries keep their
  existing wording. Add Member lines up with the fields beside it.
- Browser tests: the panel joins the accessibility list in both themes (and
  the 480px check, as the phone sheet); the harness answers a one-row read by
  id with that row.
- Revamp time log: #1477's row runs to its merge, and #1360's planning and
  first PR.

---

## [3.172.0] - 2026-10-07

### Project

- The new app has its own crash screen and a proper page-not-found page
  (#1477), in place of React Router's built-in "Unexpected Application
  Error!" screen and the old placeholder. A page that crashes shows
  "Something went wrong on this page" inside the normal sidebar and top bar,
  with Reload the page and a link back to the team's home (or the guild page,
  or the site home); a crash in the frame itself, or on a page outside it,
  shows the same screen on its own. The error goes to Sentry; a folded
  "Show error details" under the buttons shows only its one-line message
  (never the stack), with a pointer to the support Discord for reporting it. A wrong address offers the most useful way on: the team's
  home when it names a team, the guild page when it names only a guild,
  otherwise the site home, and is not reported. No database change.
- News moves from the sidebar's Guild group to its Site group, since it is
  about the site, not one guild. Its address is unchanged for now (#1482).
- Browser tests: the crash screen (light, dark, and with its details open) and
  page not found (light, and outside the frame) join the accessibility list; the harness accepts
  Sentry reports instead of counting them as unexpected requests.
- Revamp time log: the missing row for #1361's last stretch on 2026-10-06/07,
  and today's rows.

---

## [3.171.0] - 2026-10-07

### Project

- The new app's Team officers and Guild officers pages let officers edit the
  bio cards in place (#1361, part 2 of 2). **Edit officers** turns every card
  into a form: photo, display name, character, title, pronouns, class, spec
  and bio, with Move up, Move down and Remove officer. A save bar below the
  cards, pinned to the bottom of the screen, stays put while editing and saves
  the whole list at once; leaving with unsaved changes asks first. The
  Streams corner widget moves up above a pinned save bar so it never covers
  Save. Upload photo checks the type and size before
  sending it to `upload-bio-photo`, and Remove photo clears the card's
  photo. Add an officer can copy a raider's name, class and spec once from
  the team's roster, or start blank. Team officers is edited by the team's
  officers and leader, a site admin or a guild officer; Guild officers by a
  guild officer or site admin, matching what `set_team_officer_bios()` and
  `set_guild_officer_bios()` check. On a computer only. The current site's
  "type an image path" field is not carried over. No database change.
- Browser tests: both editors join the accessibility list.

---

## [3.170.0] - 2026-10-06

### Project

- The new app's Calendar lets officers change the raid schedule (#1361, part
  1 of 2). An **Edit schedule** button above the month opens the team default
  difficulty and the weekly nights (day, start, length, timezone, optional,
  difficulty, active), each saved on its own; a weekly night either follows
  the team default or sets its own, and one set differently is tinted. One
  date's changes are made from the day itself: a raid night's page has
  **Cancel this night** (or **Remove this extra night**) with an optional
  reason raiders see, a cancelled night's page shows that reason and **Bring
  this night back**, and an empty day has **Add a raid night here**, which
  must name its difficulty (Heroic, Mythic or Heroic into Mythic) rather than
  following the team default. Officers only, on a computer, and only for today
  on. Writes go to the same tables under the same officer rule as the current
  site's Schedule tab, with the same audit log entries; no database change.
- Raiders see each night's difficulty: a normal night's tile on the month is
  headed by it ("Mythic", in the loot colours) instead of "Raid night" on
  every tile, optional and extra nights keep their word with the difficulty
  beside it, and it shows on Your next raid and the night page heading. A
  night without its own follows the team default; with neither it still says
  "Raid night". A cancelled night's tile opens its page, so raiders can read
  why.
- The night page's Tonight panel heads with how many are coming, and each row
  under it is its own group (On time; Late, leaving early or tentative; Out;
  Bench and rotators), so the rows add up to the roster.
- Browser tests: the Edit schedule panel, an empty day's add form, a cancelled
  night and the cancel dialog join the accessibility list in both themes. The
  test harness can wait for what a click opens (`afterClick`).

---

## [3.169.0] - 2026-10-06

### Backend

- Removing a character, or adding a season signup, no longer deadlocks with
  Archive Member when both act on the same raider at once (#1432). Both now
  take the person's membership before any character, as Archive Member does,
  so one waits for the other instead of one being cancelled with an error. A
  new function, `hold_team_member()`, takes that hold for them, since a plain
  officer cannot lock a membership row directly. A signup main swap that
  waited behind Archive Member leaves the date the old character left as it
  was, and a signer archived while the add waited is brought back.

## [3.168.0] - 2026-10-06

### Backend

- A boss the team killed earlier in the lockout comes off its later raid
  nights that lockout by itself, at the night's difficulty (#1246). When the
  progression sync stores the first kill of a boss before a night, the boss
  is skipped on that night with its lineup removed, unless an officer has
  saved or skipped it, and the audit log gets a `Skip Killed Boss` entry. A
  night already under way is left alone: tonight counts until its scheduled
  start. Put back brings it back as for a hand skip, and another log of the
  same kill leaves it there. A night planned after the kill arrives with the
  boss skipped. A night that goes Heroic into Mythic counts as Mythic, a night
  with no difficulty is left alone, and a report from before Tuesday's reset
  counts in the week it was played.
- `raid_night_bosses.skipped_for_kill_id` names the kill that took a boss off
  a night, for the lineup grid to read.

---

## [3.167.1] - 2026-10-05

### Project

- The new app's Roster page shows `names` (#1437): a claimed Name overrides
  its row's display name, and a bare one (no account yet) gets its own row
  with a Claim button for anyone signed in. Every row action -- Claim,
  Edit, Remove claim, Archive Member/Delete Name -- lives behind one "..."
  menu instead of inline buttons. Archiving a member now asks for a reason
  and a detail, the same vocabulary "Remove Player" already uses on the
  current site's Roster tab. Not yet linked from anywhere else (#1355).
- A claimed Name whose member has no character yet gets its own row,
  tagged No characters yet, which the team's officers and the claimer see.
  Officers get the "..." menu, with Archive Member, on every row that has
  a membership, whether or not it holds a Name (#1355).
- The row menu keeps keyboard focus where it belongs: a dialog opened
  from it hands focus back to the menu's button, Tab or a scroll closes the
  menu with focus back on the button, focus moves to the roster table when
  an action takes its row away, and Add a Name puts focus back in its field
  after a save. A menu near the bottom of the window opens upward, on
  screen, and lines up with its button beside a classic scrollbar. The
  Archive dialog closes itself when done and says an officer can bring the
  member back (#1355).
- Delete Name and Remove claim act only on the Name as the officer saw it,
  and say so when it has changed since the page loaded. Edit no longer
  clears a claimed Name's role guess, and Archive Member also refreshes the
  waiting main swaps it cancels (#1355).
- A duplicate label reads as a sentence, and the audit rows for Remove
  claim, rename and delete say whose claim it was or what the Name was
  called (#1355).

---

## [3.167.0] - 2026-10-05

### Backend

- A `names` table: a roster row's display label that can exist bare (an
  officer lists someone before they've signed in) and gets claimed later,
  self-service (`claim_name()`) or by an officer assigning it directly. A
  claim refuses on the caller's own archived membership, the same rule
  `claim_character()` already follows -- coming back takes an officer, not
  a claim. Database only; no page reads or writes this yet (#1355).
- A claim checks the Name before it writes anything, so a claim against
  the wrong team, or for a Name that is gone or taken, changes nothing and
  says why. Someone who already holds a Name on the team is told so in
  words rather than with a database error, and every claim leaves a
  `Name Claimed` row in the audit log naming the label and whether the
  claim created the membership (#1355).
- A claimed Name cannot be moved to a team its membership is not on,
  whichever column the change touches (#1355).

---

## [3.166.4] - 2026-10-05

### Project

- The new app's Characters card says when an officer has declined a main
  swap. On the raider's own profile, an alt an officer declined shows a
  **Declined** tag and, in place of "Ask to raid on this one", "An officer
  declined this swap. Ask an officer if that should change.", with the
  officer's note when there is one. Since #1436 the database refuses that
  alt again, so the card no longer offers an ask that would be turned down
  (#1430).

## [3.166.3] - 2026-10-04

### Backend

- Granting a team role to someone who left the team brings them back
  with that role. Before, the grant refused them, naming a role they no
  longer held. Only a site admin can bring someone back as team leader,
  as only a site admin can archive one. Taking a role away from someone
  who left is refused with a message saying their membership has ended,
  and their record is left as it is, where before it demoted their
  archived membership to raider, or deleted it when nothing pointed at
  it. No page calls either yet; the site admin runs them from the setup
  guide (#1403).

## [3.166.2] - 2026-10-04

### Project

- Logged two security-audit decisions (docs/database-decisions.md):
  nightly backups stay unencrypted (#1418), and every current-site
  character claim will post to the officer Discord channel until cutover
  (#1419). Neither build is in this PR.

---

## [3.166.1] - 2026-10-03

### Backend

- A main swap an officer declines stays declined. Until now the raider
  could ask for the same alt again straight away, and it went back into
  the officers' queue. Asking again for that alt on that team is now
  refused: "An officer declined your main swap to <alt>. Ask one of this
  team's officers if that should change." It counts as the same alt
  whatever spec they ask for and however long ago it was declined. A swap
  the raider cancelled, or one cancelled because their character left the
  roster, does not count. Asking for a main swap is only in the new app
  (#1430).

---

## [3.166.0] - 2026-10-03

### Frontend

- Re-adding someone who was removed earlier, through "+ Add Player" on
  the Roster tab, is one step now, and it keeps the reason they were
  removed. Before, the re-add wiped that reason in a second write that
  could fail without anyone seeing it. If their team membership had been
  ended, it comes back too, as a raider. A nickname or join date left
  blank on the form keeps the one the character already had (#1133).
- "+ Add Player" now says how it went. Once the form closes, a line
  above the roster says the player was added, is back on the roster, or
  is back with their team membership restored. A failed add keeps the
  form open with the reason, which screen readers now read out too.
  After a re-add the roster reloads, so it shows what the player kept
  rather than what the form left blank (#1133).
- Clearing an officer note for a player who never had one no longer
  leaves an empty notes row behind (#1133).

### Backend

- A new function, `restore_player()`, brings a removed character back in
  one call. It sets what the form gives, keeps whatever was left blank,
  restores the team membership the character is linked to, and leaves
  the removal reason and `removal_reasons` alone. It refuses a character
  already on the roster or a name that is not that character, and writes
  the "Player Added" audit entry itself, marked "re-added" (#1133).

---

## [3.165.1] - 2026-10-03

### Backend

- A main swap that can no longer go through is cancelled instead of
  waiting in the officers' queue. When the character a raider asked to
  swap away from leaves the roster (the Roster tab's Remove, Archive
  Member, a main swap through a season signup, or an officer archiving it
  directly), any swap waiting from it is cancelled, with the officer who
  acted recorded and a note saying why. If only the character was removed,
  the raider is told: "Your main swap to <alt> was cancelled: <old> is no
  longer on the roster." If their membership was archived, nothing is
  sent. A swap the raider already got another way, through their season
  signup or by hand, is marked approved instead, with no message. Approving
  a swap works as before (#1428).

### Project

- The database tests can check which locks a call holds on a row until
  it commits, from inside the test's own transaction (`rowLockModes()`).
  The order a function takes them in is still checked by review (#1428).

---

## [3.165.0] - 2026-10-03

### Backend

- The reason an officer gives for removing someone is never lost now.
  Before, a character kept only its latest reason: re-adding them wiped
  it, and removing them again wrote over it. Every reason now gets a row
  of its own in a new table, `removal_reasons`, whichever way it was
  written, and so does the reason for ending someone's membership. Nobody
  can change or delete a row, and a character with a reason on record
  cannot be deleted on its own. Writing the same reason again adds
  nothing, and correcting one keeps both under the same removal. The 13
  reasons recorded since 2026-08-28 are copied in from the audit log,
  including one a re-add had already wiped. Revoking someone's team role
  keeps them on the team as a raider when a reason points at their
  membership, as it already does when a character does. Nothing shows the
  table yet; the Roster page will (#1427).

---

## [3.164.0] - 2026-10-03

### Frontend

- Someone an officer archived off a team is no longer offered a claim
  there. On the current site, the team page shows "Your membership on this
  team has ended" with a note to ask one of its officers to add them back,
  instead of opening the claim box, and the account menu no longer offers
  "Claim your character". Someone also claimed on another team still gets
  the card that switches them there. In the new app, choosing alts after
  connecting Battle.net shows a character on that team as "membership
  ended", with the same advice. No page can archive anyone yet, so nothing
  changes today (#1401).

### Backend

- Claiming a character, and the Battle.net import, refuse a team the person
  was archived off. The claim says "Your membership on this team has ended.
  Ask one of its officers to add you back.", and the import reports the
  character as `membership_ended` and links nothing. Both hold the
  membership while they check, so an archive cannot land in between (#1401).
- An archived membership owns nothing on its team, even when the Roster tab
  has re-added one of its characters: no wishlist, RSVP or bonus roll edits,
  no main swap request, and a self-received report goes to an officer
  rather than being approved on its own (#1401).

### Functions

- `battlenet-characters` passes the import's new `membership_ended` outcome
  through to the app (#1401).

---

## [3.163.0] - 2026-10-03

### Backend

- When an officer adds the season signup of someone archived off the
  team, that person is back on the team, as a raider whatever role they
  had. Before, a character they played before came back onto the roster
  while they stayed archived, so the site refused them their own wishlist
  and RSVPs on it. A character new to the team is added as before, for
  them to claim. The add's audit entry says the membership was restored,
  beside a new entry for the restore that names the role they had. The
  restore is a new function, `restore_team_member()`, with the same
  officer check as archiving someone. No page can archive anyone yet, so
  nothing changes today (#1402).

---

## [3.162.0] - 2026-10-02

### Frontend

- Someone an officer archives off a team no longer sees that team as
  theirs. In the new app the team leaves their own list, and its officer
  menus go with it. On the current site nothing treats it as theirs any
  more: its pages give them no officer view, the BoE page offers no payout
  buttons for it and no longer pre-fills it on a find, signing in no longer
  lands them on its roster, and another team's page no longer says they are
  claimed there. No page can archive anyone yet, so nothing changes today:
  this is ready for the Roster page's Archive Member (#1400).

### Backend

- `resolve_person()`, which tells the app who someone is and which teams
  they are on, now says whether each membership is archived. It still
  returns an archived membership, so an officer looking the person up sees
  it (#1400).

---

## [3.161.0] - 2026-10-02

### Backend

- Taking someone off a team now archives their membership instead of
  deleting it, so their characters keep the record of whose loot, attendance
  and BoE finds they were. A new database function, `archive_team_member()`,
  marks the membership and the person's active characters as archived and
  records why they left, one of the six reasons the Roster tab offers plus
  the officer's detail, on each character and in the audit log. No page
  calls it yet: the Roster page's Archive Member does, once the names work
  for #1355 lands (#1355).
- An archived membership no longer counts as a role on its team. The five
  database functions behind every "what is this person on this team" check
  skip it (#1355).
- Only the team leader or a site admin can archive an officer or the team
  leader. Officers and guild officers archive raiders (#1355).
- Someone archived who rejoins through the team's invite link comes back as
  a raider, whatever role they held before (#1355).
- Team leaders can no longer delete a membership straight from the table.
  They can still change a role there, but a membership is archived only
  through `archive_team_member()` and restored only through the invite
  link: a direct edit of `archived_at` is refused, so every archive carries
  its characters, reason and audit row (#1355).

---

## [3.160.0] - 2026-10-02

### Frontend

- The officer Raid Schedule tab now says which difficulty each raid night is
  for: Heroic, Mythic, or Heroic into Mythic, for a night that starts on
  Heroic and pushes into Mythic. A **Raid difficulty** setting at the top
  sets the team's usual difficulty once, and every weekly night and added
  night follows it unless an officer picks another for that night. Each
  night shows which default it follows, so a night set differently stands
  out. This is the first half of letting the boss lineup take a boss already
  killed this week off the team's later nights (#1246).

### Backend

- Weekly raid nights (`raid_schedule`) and added nights
  (`raid_schedule_exceptions`) each gain a difficulty (Heroic, Mythic, or
  Heroic into Mythic), and a new `team_schedule_settings` table holds each
  team's default. A night left blank follows the default.
  `raid_night_info()`, which answers whether a date is a raid night, now
  also returns the difficulty that night's kills count at, so a Heroic into
  Mythic night counts as Mythic. The team's officers, guild officers and
  site admins set the default, as they set the schedule, and anyone can read
  it, as anyone can read the schedule (#1246).

---

## [3.159.11] - 2026-10-02

### Backend

- Every Heroic and Mythic boss kill in a team's Warcraft Logs reports is now
  kept, one row per kill, in a new `team_raid_kills` table. Until now the
  database kept only each boss's first kill, so a boss on farm looked the
  same every week. A new view, `team_raid_kills_this_week`, lists each boss a
  team has killed since the Tuesday reset, once per difficulty. The boss
  lineup will use it to take a killed boss off the team's later nights that
  week, and the lineup reports (#1247) to say who was in for a kill. The
  team's raiders and officers can read the kills; only the progression sync
  writes them (#1246).

### Functions

- The progression sync, which reads each team's reports on raid evenings,
  now writes every kill it reads to `team_raid_kills`, beside the first-kill
  progress it already kept. Nothing new is fetched from Warcraft Logs, and
  its first run after this change fills the table from every report the
  team has logged (#1246).

## [3.159.10] - 2026-10-02

### Project

- The check that five Edge Functions deploy with Supabase's login check
  turned off now covers all five. Four are called by the database's
  schedules and one is the relay the public forms post through, so some of
  their callers carry no login, and the setting lives in
  `supabase/config.toml`. The check found the five by reading each
  function's opening comment for a phrase. The relay's comment never used
  it, and two more stopped using it when they were reworded on 2026-09-11,
  so the check had quietly narrowed to two. Losing the setting for any of
  the other three (the gear sync, the progression sync, the relay) would
  have passed, and the next deploy of that function would have turned the
  login check back on and started refusing those callers. The five are now
  listed in the test, so a function joins or leaves by an edit there and in
  `config.toml` together (#1128).

## [3.159.9] - 2026-10-01

### Project

- The checks in `tests/ci` now run on every pull request and every merge to
  `main`. Between them they read files from all over the repo (the deploy
  workflow, `supabase/config.toml`, the other workflows, the local scripts
  under `scripts/dev`), but they only started when a pull request touched
  `scripts/ci`, `tests/ci` or a few named files, so a change to the deploy
  workflow alone merged without the check written for it. Running on each
  merge as well means a `main` broken by two pull requests that were each
  green shows on the merge that broke it, not on the next unrelated pull
  request. The workflow that runs them is renamed from Changelog check tests
  to CI guard tests, and `npm run preflight` runs the same job on every
  branch. The first of two changes for #1128.

## [3.159.8] - 2026-10-01

### Project

- The new app keeps one list of raid buffs, boss debuffs and raid utility, and
  the boss lineup reads it instead of its own copy. The list also carries what
  the officer Roster pages will need when they are rebuilt: the utility the
  current Roster tab shows (Healthstone, Gateway, the grips and the rest), each
  buff's Wowhead spell, and Mass Grip counting only for a Blood death knight.
  The current site keeps its own copy in `js/common.js` until cutover, and a
  test now fails whenever the two lists disagree, so a change to one has to
  reach the other. Nothing looks different (#1244).

## [3.159.7] - 2026-10-01

### Backend

- Removing a raider from the roster takes them off this season's priority
  lists in the same step, whoever removes them. The lists were cleared by a
  separate request after the removal, which could fail without anyone seeing
  it and was never allowed for guild officers. A raider who left Hellfire
  Rollers on 2026-09-05 was still ranked on 26 items and showed up in the
  RCLootCouncil export; those ranks are gone now. Earlier seasons' lists keep
  whoever was on them (#1383).
- A Priority List opened before someone left the roster can no longer save
  them back onto this season's list. Saving it says who is no longer on the
  roster and asks for a reload (#1383).
- The RCLootCouncil export never lists a raider who has left the roster
  (#1383).

### Frontend

- The Roster tab no longer sends its own request to clear a removed raider's
  priority ranks; the removal does it (#1383).

## [3.159.6] - 2026-10-01

### Project

- The new app's Sign up page and Roster tab show the name each season has
  stored: the "Signing up for" season picker, the line under "Your signup",
  and the tentative roster tab named after next season. Each worked the name
  out from the season's code, which shows a bare code for any season not coded
  like MID2, so the app now names a season the same way everywhere. Nothing
  looks different today: both seasons on file are named that way (#1388).

## [3.159.5] - 2026-10-01

### Project

- The new app's Wishlist tab takes its seasons from the app's one shared
  season list and shows the name each season has stored, in the season picker,
  the "Wishlist for" line and the count. It kept its own sorted copy of the
  list and worked each name out from the season's code, which shows a bare
  code for any season not coded like MID2. Nothing looks different today: both
  seasons on file are named that way (#1368).

## [3.159.4] - 2026-10-01

### Project

- The new app builds again, and its preview deploys again. Version 11 of
  Sentry, the error reporting service, dropped the one setting the app used to
  keep personal details out of error reports, and the build stopped on it. The
  app now switches off the personal data Sentry 11 would otherwise collect,
  such as who the visitor is, cookies, request headers and bodies, the query
  part of an address and database query values, so a report carries no more
  about the person than it did before (#1381).

## [3.159.3] - 2026-09-30

### Frontend

- The Admin tab's Track Item Level Thresholds card is gone. The floors it set
  belong to the raid tier now and come with the tier, the same for every team,
  so there is nothing for a team to set (#1267).
- The gear button left beside it says what it does. Sync Gear Levels Now is
  now Refresh Equipped Gear, under an Equipped Gear heading, with a note that
  each raider's gear is read from the Blizzard Armory every morning and that
  the Priority List and profiles use it. The status line under it reads "Last
  morning read: 17h ago, 76 raiders updated, 1 could not be read" in place of
  sweep, synced and skipped (#1267).

### Backend

- The old per-team copy of the track floors is removed from each team's
  settings. Nothing has read it since the floors moved onto the tier (#1267).

## [3.159.2] - 2026-09-30

### Backend

- Each raid tier carries its own lowest item level for every gear upgrade
  track (Myth, Hero, Champion, Veteran, Adventurer, Explorer), added with the
  tier. They used to be typed into each team's Admin tab by hand, and only two
  of the four teams ever had them (#1267).

### Functions

- The daily gear sync gives a track to gear that carries none of its own
  (crafted, Timewarped and the like) from the current tier's floors, for every
  team. Immolation's gear of that kind gets a track for the first time; Phoenix
  and Hellfire Rollers read exactly as before (#1267).

## [3.159.1] - 2026-09-28

### Frontend

- The Reports tab's BiS demand table is about the season picked. Its Demand
  column counted every BiS pick a raider had ever made, whatever season it was
  for, beside awards for the season picked, so picking last season showed this
  season's demand next to last season's awards. Both columns now come from the
  season picked, and a season nobody on the roster has a BiS pick in says so
  (#1268).

### Backend

- The wishlist check behind the Discord reminder is per season. It counted a
  slot filled in one season as filled in every season, so a raider whose list
  was complete for last season was not reminded about this one. It now answers
  for the seasons a raider can edit on their own page: the ones the team opened
  from the season being raided on, and the season being raided for a raider an
  officer gave Allow Wishlist Edit. A finished season left open is not chased,
  and a team that has not opened wishlist editing gets no reminders (#1268).
- The BiS demand report counts demand per season and matches awards only within
  their own season. An item handed out in a season nobody wants it in is not
  listed.

### Bot

- `/nudge-missing` sends each raider one message however many seasons it
  reminds them about, and names the season on each line once the team has more
  than one open. With one season open, which is every team today, the message
  reads as before.

## [3.159.0] - 2026-09-27

### Frontend

- New app: a raider picks the season their wishlist is for. Once the next season's wishlist is open alongside this one's, the Wishlist tab shows a Wishlist for picker, starting on the season being raided and remembering the raider's choice, and both the BiS or Pass marks and the slot count above them follow it (#936).
- A raider's own wishlist no longer follows the Season View an officer set. It is on the season being raided while the raider can edit it, otherwise the next season if the team opened it early, and never last season, even while last season's wishlist is still open. Before this, an officer who set Season View to last season and opened its wishlist moved every raider's new picks into last season, and setting it to a closed season closed every raider's wishlist. Officers' own views of raiders' wishlists still follow Season View, and its help text on the Season tab now says so.
- The wishlist says which season it is for, on both sites, and the new app's slot count says which season it counts.
- With Season View on another season, a raider's own BiS List and completion badge no longer leave out their M+ and crafted picks.

## [3.158.4] - 2026-09-27

### Frontend

- New app: the officer dashboard's Settings > Audit log page (#1358, #1103 row 1), ported from `js/tabs/tab-audit.js`. Every action any officer feature has logged for the team, newest first, searchable across officer/action/target/detail, and paged 50 rows at a time (First/Previous/Next/Last, both above and below the table). Same detail-string humanizing (nested jsonb flattened to `Key: Value`, arrays as an item count) and the same `resolve_actor_name()`/`players` lookups for Changed By and Target.

### Project

- `app/src/settings/audit.test.ts` covers the detail-formatting, search and pagination rules; `settings-pages.test.tsx` and a new `tests/browser-app/app.test.js` state cover the page itself, actor/target resolution included, plus the WCAG sweep.

## [3.158.3] - 2026-09-27

### Project

- `docs/revamp-time-log.md`: the missing row for #1357/#1367 (Settings General/Season/Raid progression/Danger zone build).

## [3.158.2] - 2026-09-27

### Frontend

- New app: the officer dashboard's Settings pages (#1357, #1103 row 1) -- General (`/officer/settings`: Season View, Trial Promotion Thresholds, Target Roster Sizes, WarcraftLogs Guild URL, Discord Signup Sheet), Season (`/officer/settings/season`: the Season History list and its WCL Performance Baseline fetch), Raid progression (`/officer/settings/progression`: add/remove a raid or boss, drag-to-reorder bosses, kill/AOTC dates, a mini-raid flag), and Danger zone (`/officer/settings/danger`: the season-close control). Same behavior as `tab-season.js`'s Season Settings tab throughout; the WCL zone/encounter lookup tools on the Raid progression card stay on the current site for now (not part of #1357), and each raid/boss's `wclZoneId`/`wclEncounterId` still round-trips untouched on save. The one deliberate change: Close Season is renamed **Archive season**, to say what the button does -- it files this team's own record of a tier that already ended, it doesn't end anything (#1103's decision). Behavior recorded as browser tests first, per #1103's process.

### Project

- `tests/browser-app/settings.test.js` records the current Season Settings tab's behavior (General/Season/Progression saves, and Archive season's `team_season_start` -> `close_season` call) against the four new pages, and ten new states cover them in `app.test.js`'s WCAG 2.1 AA sweep. `#1103` updated: row 1's second half filed as `#1357` and built.

## [3.158.1] - 2026-09-27

### Frontend

- The officer dashboard's wishlist readings are about the season on screen. The
  status beside a ranked player, the completion badge on a profile card, the
  Wishlists Completed count on the Roster tab, the Priority Notes tab and the
  contested-item list all counted every pick a raider had ever made, whatever
  season it was for. Changing Season View now also changes what they show, where
  before it took a page reload (#936).
- Copy Priority Export and the Quick Actions export button send the season being
  viewed, matching the Suggest Order button beside them. While a season was
  pinned they asked for the live season instead, which is now the difference
  between a full export and an empty one.
- The officer dashboard reads the wishlist table once at load instead of twice.

### Backend

- The suggested priority order treats a raider's picks for the season being
  generated, and no others. A BiS pick left in an earlier season used to make
  them a candidate for this one at the top of the list, even where their pick
  for this season said Pass.
- The RCLootCouncil export sends the BiS list and the wishlist labels for the
  season it is generated for. Before this a raider with picks in two seasons had
  both seasons' items arrive as one slot's list, and a label could come from a
  season the ranking did not (#936).

## [3.158.0] - 2026-09-27

### Frontend

- New app: the officer dashboard's Attendance Manage page (#1354, #1103 row 1), at `/officer/attendance`. Same behavior as `tab-attendance.js`'s Manage sub-tab: a per-night editable status grid, refresh from WCL, commit attendance scores to Scoring, and exclude a report. The old tab's Attendance Scores sub-tab (a below-threshold list with penalty history) isn't ported -- Roster already shows attendance pct per raider and Profile shows the same pct plus flagged nights, so a dedicated page had nothing those two didn't already cover a click away (Kat, 2026-09-27). `/officer/attendance/scores` stays a placeholder. Bench Fairness stays on the current site for now; it moves to Reports (row 5) when that's built. Behavior recorded as browser tests first, per #1103's process.

### Project

- `tests/browser-app/attendance.test.js` records the current Attendance tab's Manage behavior against the new page, and five new states cover it in `app.test.js`'s WCAG 2.1 AA sweep. `#1103` updated: row 1 filed as `#1354` and built.

## [3.157.0] - 2026-09-27

### Backend

- A new `raid_night_participation` table (#1242): one row per raider actually present for a real pull of one boss on a raid night, next to `raid_night_lineups`' plan for the same night. Written only by the new `record_raid_night_participation()`, called from `wcl-sync`'s attendance refresh with the officer's own session; a no-op, not an error, for a boss that isn't on the night's list.

### Functions

- `wcl-sync`'s attendance refresh: once a night has a per-boss lineup (#1216), "on time" is judged against a raider's own first assigned boss instead of the raid's first pull -- someone planned out of boss 1 and in from boss 2 reads Present, not `WCL (Late?)`, for showing up at boss 2. A raider assigned to no boss all night (a full night's rest in the rotation) also reads Present, the same 1.0 either way (no new status, Kat's call on #1242). A night with no lineup keeps the exact first-pull rule it always had. One WCL query now covers every boss's participation in one shot, replacing the first-pull-only fetch on a lineup night rather than adding to it. A night already synced before its lineup existed is caught up once rather than left stuck on the old classification forever; a raid night logged as two WCL reports merges both instead of the second erasing the first's real data; a WCL hiccup on the new per-boss fetch fails open (Present) instead of flagging the whole roster late; a `raid_night_participation` write failure is logged and skipped rather than discarding the whole run's attendance.

## [3.156.6] - 2026-09-27

### Project

- New app: the team-wide read guard (#1183) now also catches a `readAll` callback that never asks for the next batch or never sorts on a column that never repeats, and a read spread across every team with `.in('team_id', ids)`; `readAll` itself gives up after 50 pages rather than looping forever on a callback like that. The check reads a `.ts` file as TypeScript instead of TSX, so a generic function no longer risks dropping a read from view, and fails loudly instead of passing quietly if a file doesn't parse. Guild home's five per-team reads and the streamers panel's read, all bounded but written with `.in()`, now carry the note saying why. Rex's review on #1350.

## [3.156.5] - 2026-09-26

### Project

- New app: a check (`app/src/data/teamReadGuard.test.ts`) fails any team-wide read that does not go through `readAll`, with the same exemptions as the current site's check and the same `// team-read-guard: <reason>` note for a read that stays small (#1183). The BoE item catalog, officer RSVPs on the calendar and the priority-order read now page, so none of them can silently stop at 1000 rows. The other 21 team reads each carry a note saying why they stay small. Nothing changes on screen. The revamp time log gains the rows for 2026-09-26 that were missing (#1185, #869, #1184) and this one.

## [3.156.4] - 2026-09-26

### Project

- New app: every date and time now goes through one helper (`app/src/lib/dates.ts`) that also writes down the rule: guild-calendar dates are Eastern and need no note, instants show in the viewer's own zone with a zone note. A new CI check fails any bare date formatter under `app/src` (#1184). The BoE page, the invite-link page and the calendar's Latest answers now say which time zone their times are in, and the hover text on an RSVP time reads like the rest of the app's times.

## [3.156.3] - 2026-09-26

### Project

- New app: the officer menu is now four groups (Loot, Attendance, Reports, Settings) that each open to show their pages, one open at a time, per the #869 decision. New pages are placeholders; Danger zone sits at the bottom of Settings.

## [3.156.2] - 2026-09-26

### Project

- Decided #1185: the app preview stays on the live database (Option 3) and database-touching tests use a sandbox team. Decision logged in `docs/database-decisions.md`; `docs/app-preview.md` no longer says the app "mostly reads".

## [3.156.1] - 2026-09-26

### Project

- Time log: rows for the 2026-09-25 evening and 2026-09-26 sessions (#486 built, reviewed and merged; the officer menu decided on #869), and a Revamp 3 line in the totals.

## [3.156.0] - 2026-09-25

### Backend

- New database function `also_on_teams(team_id)`: for each active roster row,
  the names of the other teams where the same person also has an active
  character. Answers only the team's officers, site admins and guild officers.

### Project

- The new app's profile shows an officer an "Also on Hellfire Rollers" tag when
  the raider is also on another team, and nothing else from that team (#486).
  Raiders see no such tag. Tests, the RLS reference and the decision log are
  updated with it. The other-teams read is cached once per team rather than once
  per raider, so clicking through a roster makes one request. The loot priority
  card is now titled "BiS List & Loot priority".

## [3.155.2] - 2026-09-25

### Frontend

- A profile row with both a Heroic and a Mythic approved Mark Received on the
  same slot (say a Heroic then a Mythic Catalyst chest) now shows the Mythic
  badge and drops the Mark received button, instead of stopping at the Heroic.

## [3.155.1] - 2026-09-25

### Project

- Time log: rows for the rest of the #1166 work (the app work, the PR body
  and screenshots, the review fixes and the data load), with the totals
  re-summed from the rows.

## [3.155.0] - 2026-09-24

### Frontend

- The new app’s Wishlist offers a season’s dungeon and crafted items with a
  small “M+” or “Crafted” tag, a raider can mark one BiS, and it shows in Loot
  Priority with no rank. Mark Received starts on M+ or Crafted for those
  items. The current site leaves them out of every list, as it does BoEs
  ([#1166](https://github.com/katogaming88/WGA-Raid-Hub/issues/1166)).
- An officer looking at a raider on the current site now sees that raider's
  dungeon and crafted BiS picks by name, not only the raid ones, and their
  notes show on the Priority Notes tab. The pickers still leave those items out.
- Both apps now read the whole item list a page at a time. It is 323 items
  today and would pass the database's 1000-row cut-off with next season's
  import, which would have quietly dropped the newest items.

### Backend

- Each item now records where it comes from (raid, dungeon or crafted), and a
  dungeon or crafted item lists the seasons it is offered in, so a dungeon
  that returns in a later season needs no edit. Every existing item reads as a
  raid item. The RCLootCouncil export and the BiS demand count leave out
  anything that is not from a raid, so M+ and crafted gear never gets a
  priority number ([#1166](https://github.com/katogaming88/WGA-Raid-Hub/issues/1166)).

### Project

- The read check now also requires reads of the item list to page.
- Tests for the new item columns and for the export leaving dungeon and
  crafted items out. The database decisions log gets the entry.
- A small in-game addon (`scripts/wow/WGA_LootDump`, `/wgaloot`) lists the
  Mythic loot of the season's M+ dungeons as the Adventure Guide shows it, and
  `scripts/dungeon-items-sql.js` turns that list into the SQL that adds them
  to the item catalog. Season 2's 208 dungeon items are saved as the first
  list (`scripts/season-items/MID2-dungeons.txt`). Wowhead's dungeon pages
  were wrong in both directions, so the game is the source. The yearly item
  refresh guide gains the steps. A second command, `/wgacrafts`, lists the
  gear the professions craft the same way, and the importer keeps only the
  season's endgame crafted gear (epic, item level 240+). Season 2's 97 crafted
  items are saved as `scripts/season-items/MID2-crafted.txt`, with Engineering
  taken from Wowhead because no character had the Midnight skill.
- The revamp time log gets the 2026-09-24 rows for this work.

## [3.154.6] - 2026-09-24

### Frontend

- Your wishlist is now kept per season. The Wishlist page reads and saves
  the season it is planning for, so a pick you made for an earlier season
  stays as you left it instead of being changed or removed by a tag in the
  season you are on now. Clear All clears the season the page is showing.
  Nothing changes for anyone today, since everyone's picks are all in the
  current season ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).
- If the page cannot work out which season it is on, which happens when one of
  its reads fails, your wishlist now shows every pick you have with editing
  switched off, and says so. It used to look empty
  ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).

### Backend

- A wishlist pick is now one per item, slot and season, where it used to be
  one per item and slot for all time. Without this a pick you made last
  season would block the same pick this season
  ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).

## [3.154.5] - 2026-09-24

### Backend

- The database now enforces Wishlist Editing. A wishlist pick, change or
  removal is refused unless the team has opened wishlist editing for that
  season, or an officer has allowed that raider. The Wishlist page already went
  read-only in that case, so nothing changes for anyone using it; a page left
  open since an officer closed editing now shows an error instead of saving
  ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).

## [3.154.4] - 2026-09-24

### Project

- The new app's browser tests now open the BoE Sales page signed out, as a
  raider, and as a BoE manager (dark and light), with finds at every stage of
  the lifecycle, and check each for accessibility problems. Nothing a raider
  or officer sees changes ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)).
- The revamp time log gets rows for the 2026-09-24 sessions (the Tokens column,
  the cutover planning, the Battle.net accessibility check and this work).

## [3.154.3] - 2026-09-24

### Frontend

- Wishlist picks are stamped with the season's short code rather than its full
  name, on both the current site and the new app. Nothing a raider sees
  changes: it is the same season either way, and it was already the value the
  page used to decide which tier's items to offer. A pick saved while no tier
  has started yet is now saved with no season instead of failing to save at all
  ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).

### Backend

- `item_preferences.season` holds the season code and points at `seasons(code)`,
  which was the last season column in the database still keyed to the tier's
  display name. Every one of the fourteen now points at the code, and nothing
  points at the name. `build_rclc_export()` is reissued to correct a comment
  that explained itself by the old format; it returns exactly what it did
  before ([#936](https://github.com/katogaming88/WGA-Raid-Hub/issues/936)).

## [3.154.2] - 2026-09-24

### Project

- Revamp time log: rows from 2026-09-24 on carry a Tokens column (tokens used
  for the item, record only, not in any total). Earlier rows are not back-filled.

## [3.154.1] - 2026-09-24

### Project

- `npm run preflight`: runs, before a push, the CI jobs that the branch's changed
  paths trigger (lint, frontend, RLS, schema, app, browser, page and accessibility
  checks, Edge Functions, version stamp and the rest), one PASS or FAIL line
  each with only a failure's last lines shown. Added after two PRs failed CI on
  jobs that had not been run locally: a stale version stamp, and the app browser
  tests, which need the app built first.

## [3.154.0] - 2026-09-24

### Backend

- Guild creation behind a switch (#1226): `site_settings.guild_creation_open`
  (starts off), `admin_set_guild_creation_open()` for a site admin to flip it,
  `guild_creation_open()` so the signed-out front page can read it, and
  `create_guild()`, which makes a guild, its first team and the caller as that
  team's leader. While the switch is off nobody can create a guild, a site
  admin included: turn it on, create the guild, turn it off. Leave it off until
  second guilds are supported (#1324)
  ([#1226](https://github.com/katogaming88/WGA-Raid-Hub/issues/1226)).
- Guild and team names are labels, not identities (#1226): two guilds may now
  share a name, and a team's name only has to be unique within its own guild
  (ignoring case), so another guild can have its own "Phoenix". Replaces the
  two site-wide unique rules on `guilds.name` and `teams.name`.

### Project

- The new app's site front page at `/` (#1226): for anyone not on a team, it
  says what the Raid Hub is and lists what it does, with Battle.net sign-in and
  the support Discord. A person on a team skips it and lands on their guild's
  home. A new `/new-guild` page holds the create-your-guild form (guild name,
  region, home realm, and an optional team name that defaults to the guild's),
  which shows once the switch is on. A site admin sees the switch on that page
  and gets the front-page link to it while creation is closed
  ([#1226](https://github.com/katogaming88/WGA-Raid-Hub/issues/1226)).
- The two new pages join the app's accessibility checks, in light and dark, and
  the front page's headings now run h1, h2, h3 in order.
- Revamp time log: 2026-09-23 and 2026-09-24 (the /join page, Rex's reviews of #1318 and #1323, and
  the front page and guild creation), with a Revamp 4 line in the totals.

## [3.153.7] - 2026-09-23

### Project

- Git ignores `*.tsbuildinfo`. TypeScript leaves that file beside the config it
  checked, as a note of what it already looked at. Nothing here asks for one,
  and no npm script writes one, but an editor's TypeScript service does, so it
  turned up in `app/` as an untracked file nobody put there. It is rebuilt from
  nothing and belongs to one machine, so it is not worth keeping
  ([#1320](https://github.com/katogaming88/WGA-Raid-Hub/issues/1320)).

## [3.153.6] - 2026-09-23

### Backend

- Joining through an invite link now takes the character from the caller's own
  Battle.net account instead of their word for it.
  `team_invite_link_join(p_code, p_blizzard_id)` reads the name, realm, class
  and spec from the characters Blizzard confirmed for that person, the way a
  main swap request already does, so a call made anywhere other than the join
  page is held to the same list the page offers. Before this, anyone holding a
  live link could join as any character name they typed, including a character
  archived when a raider left, which brought it back onto the roster under
  them with its attendance, loot and BoE history. Two people racing to join
  under the same new name now get the refusal rather than a database error,
  and opening the same link in two tabs no longer fails the second one
  ([#1319](https://github.com/katogaming88/WGA-Raid-Hub/issues/1319)).

### Functions

- `battlenet-characters` no longer clears your saved characters when Blizzard
  answers with none. Saving replaces the whole set, and Blizzard returns an
  empty list both for an account with no characters and for a request that
  goes wrong, so a hiccup while saving could delete every character you had
  saved. A save that names characters and matches none of them now says
  Battle.net did not answer and changes nothing. Clearing them on purpose,
  which names none, still works
  ([#1319](https://github.com/katogaming88/WGA-Raid-Hub/issues/1319)).

### Project

- The new app's `/join/<code>` page saves the character you pick before it
  joins, which is what confirms it with Battle.net, and says so if Battle.net
  cannot ([#1319](https://github.com/katogaming88/WGA-Raid-Hub/issues/1319)).

## [3.153.5] - 2026-09-23

### Backend

- New `team_invite_link_join(p_code, p_name, p_realm, p_class, p_spec)`: a
  signed-in person with Discord connected joins the team behind a live invite
  code. It adds their `team_members` row (their guild membership) and puts the
  picked character on the roster, claiming an unclaimed one or reviving an
  unlinked archived one (starting it fresh: on trial, with the backup and
  wishlist/BiS flags an officer set for its last holder cleared), and
  refuses a dead code or a character someone else holds. Writes its own `audit_log` row. Always lands on the roster until the
  character limit (#1259) exists
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)).

### Project

- The new app's `/join/<code>` page (#1264 step 3): opening a team's invite
  link shows "Join Phoenix (WGA)", signs the visitor in with Battle.net,
  connects Discord if the account has none, lets them pick a character from
  their Battle.net list, and joins them through `team_invite_link_join()`. A
  reset, expired or unknown link says it doesn't work
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)).

## [3.153.4] - 2026-09-22

### Backend

- New `team_invite_link_revoke(p_team_id)`: deletes a team's invite code
  outright, so an officer can turn a link off with no replacement rather
  than only ever resetting to a new one
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)).

### Project

- The new app's Invite link page (#1264 step 2): an officer's Team page to
  copy the team's invite link, choose how long a new one lasts (2 weeks, 1
  month, 6 months, or 1 year -- every link has to run out eventually), reset
  it, or remove it outright (with a confirmation dialog), calling
  `team_invite_link_reset()` and `team_invite_link_revoke()`. The
  `/join/<code>` page it points to, and the character-limit flag, are
  separate follow-up PRs
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)).

## [3.153.2] - 2026-09-22

### Backend

- Team invite links: `team_invite_link_reset()` now writes an `audit_log`
  entry and mints the full 8-character code instead of a 6-character suffix
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)), from
  review on [#1316](https://github.com/katogaming88/WGA-Raid-Hub/pull/1316).

### Project

- Added `tests/rls/team-invite-links.test.js` covering
  `team_invite_link_reset()`/`team_invite_link_resolve()` behavior and the
  `team_invite_links` read policy, and classified the table in
  `docs/backup-restore.md`'s coverage map
  ([#1316](https://github.com/katogaming88/WGA-Raid-Hub/pull/1316)).

## [3.153.0] - 2026-09-22

### Frontend

- **A team's season starts on its first raid night.** Attendance
  percentages, the season date range, the new-raider nudge and the
  onboarding checklist all count from the night your team first raided
  this tier, worked out from the reports the sync has already filed,
  instead of a date an officer typed into Season Settings. A team that
  starts a tier a week after it goes live is no longer marked absent for
  the week before it raided. The **Season Start Date** and **Season End
  Date** cards are gone from Season Settings, along with the steps in the
  help tab that asked you to set them for a new tier: there is nothing to
  set now, and the season's end is the tier's own. The Admin tab's
  Properties panel shows the derived night in place of the two typed
  dates, and Close Season records it as the closed tier's start, so the
  books it freezes and the live page count over the same days. Immolation
  and Wrathless, which never typed a date, get a season window at all for
  the first time: the new-raider nudge and the wishlist checklist now
  work there as they do on the other two teams. The new app's profile and
  roster pages read the same night
  ([#1269](https://github.com/katogaming88/WGA-Raid-Hub/issues/1269), the
  third of three pull requests, closing it).

- **The Streams page no longer comes up empty when it is the first page you
  open.** Following a link straight to Streams could render the view before
  the page had its data, which threw and left the grid blank until you
  navigated away and back. It now waits for the data like every other view.

- The Reports tab help and the officer walkthrough no longer say the
  database has no season start date. That stopped being true when the season
  table shipped, and both now say what Season Loot Pace actually measures a
  week from: this team's first tracked loot award of the season, which is
  deliberately not the raid night the season is scored against, so a week
  lines up with the two seasons being compared.

### Backend

- `seasonStart` and `seasonEnd` are removed from every team's settings
  (`20260922123711_retire_season_dates.sql`). The attendance sync stopped
  reading them in the previous release, `close_season()` has recorded the
  derived night since the first, and nothing on the site or in the app
  reads them from this release. For up to ten minutes after the deploy a
  page still open on the old version counts from the day the tier went live
  rather than your first night, and hides its new-raider nudges; no
  percentage actually moves, since no team has an attendance row before its
  own first night this tier, and a reload picks up the new version.

## [3.153.1] - 2026-09-22

### Backend

- Per-team invite links: a `team_invite_links` row per team (code, expiry),
  `team_invite_link_reset()` for officers to generate or reset one, and a
  public `team_invite_link_resolve()` for the future `/join/<code>` page to
  look up a code before sign-in
  ([#1264](https://github.com/katogaming88/WGA-Raid-Hub/issues/1264)). The
  officer settings panel, the join page itself, and the character-limit flag
  are separate follow-up PRs.

## [3.152.4] - 2026-09-22

### Project

- The new app's Loot priority card shows "Updated X ago" from the latest
  approved self-received report, the BiS List half of #290's per-section
  timestamps ([#1311](https://github.com/katogaming88/WGA-Raid-Hub/issues/1311)).
  The other half, a BiS Source link timestamp, does not apply here -- the new
  app's Wishlist tab already replaced that flow with per-slot picks, so there
  is no `bis_link` submission to date.

## [3.152.3] - 2026-09-22

### Project

- The new app's BoE Sales page grows the lifecycle view
  ([#1305](https://github.com/katogaming88/WGA-Raid-Hub/issues/1305)), ported
  from the current site's `js/boe-manage.js`: Open, Awaiting Payout and
  History sections (History paginated 20 rows at a time) plus a summary strip
  (guild income, outstanding payouts, donated total, per-team credit line),
  rendered for anyone signed in beneath the report form. Role-gated actions
  match the old site's split -- a raider sees their own rows read-only, a
  team officer or leader can settle payouts (Mark Paid, Donate to Guild, Undo
  Payout) on their own team's rows, and a BoE manager or site admin gets the
  full set (Record Listing, Record Sale, Retire, Edit, Undo Sale, Un-retire).
  Record Sale carries the first-come-first-served warning for an older open
  find of the same item/track/rank, shown in a proper dialog instead of
  `window.confirm()`. No backend changes: every lifecycle RPC and grant check
  was already in place from #1304 and #770.

## [3.152.2] - 2026-09-22

### Project

- The new app has a "Report a BoE find" page at `/g/:guildKey/boe`
  ([#1304](https://github.com/katogaming88/WGA-Raid-Hub/issues/1304)), ported
  field-for-field from the current site's `js/boe.js`: team, character
  (Name-Realm), item (from the BoE catalog, select-only), track, upgrade
  rank, an optional note, and a donate-my-finder's-fee checkbox. No sign-in
  is required to see or submit it; a visitor signed in with exactly one
  claimed character prefills the team and character the way the current site
  does. On submit it calls `submit_boe_found` (already anon-callable) and
  fires the `boe-webhook` Edge Function with the new row's id, best-effort.
  The Open/Awaiting Payout/History lifecycle view is a separate issue.

## [3.152.1] - 2026-09-22

### Backend

- The five BoE lifecycle RPCs (`boe_record_listing`, `boe_record_sale`,
  `boe_mark_paid`, `boe_retire`, `boe_revert`) write their own audit entry
  inside their own transaction instead of relying on a separate client call.
  A new `boe_edit_item()` RPC replaces the plain-UPDATE edit path (#874) the
  same way. `write_audit_log()` drops the `is_boe_manager()` OR #766 added,
  since the RPCs above no longer need it and the OR let a BoE manager log any
  action on any team
  ([#770](https://github.com/katogaming88/WGA-Raid-Hub/issues/770)).

### Frontend

- `js/boe-manage.js` no longer calls `writeAuditLog()` after a lifecycle
  mutation or a find edit; the database writes those entries itself now
  ([#770](https://github.com/katogaming88/WGA-Raid-Hub/issues/770)).

## [3.152.0] - 2026-09-22

### Functions

- `battlenet-characters` takes an `allLevels` request field: without it, the
  answer is unchanged (max-level characters only, for the profile's alts
  picker); with it, every character on the account is in the pool, though
  only a max-level one still costs a Blizzard summary call for its spec and
  item level ([#1162](https://github.com/katogaming88/WGA-Raid-Hub/issues/1162)).

### Project

- Sign Up's Step 1 picks the character straight from the raider's Battle.net
  account instead of typing name/realm/class by hand
  ([#1162](https://github.com/katogaming88/WGA-Raid-Hub/issues/1162)), the
  piece #1102 shipped without: connecting Battle.net if it is not linked yet,
  then a list of the account's characters (any level, so a character still
  leveling shows up too) with what team, if any, already claims each one.
  Picking one fills in character, realm, class and (when Blizzard knows it)
  main spec; a character claimed by someone else is shown but not pickable.
  There is no manual-entry fallback anywhere in the wizard, editing an
  already-submitted signup included -- a raider whose character is still
  missing is pointed at Discord rather than typing it in unverified. With
  class always coming from Blizzard, the old "Select your class" step and its
  class-mismatch check are gone (that check only ever caught a typed class
  that disagreed with a typed name; a picked character can't disagree with
  itself), so the wizard is three steps, not four. Back/Next/Submit, the step
  count, and the claim-differs confirmation now live in their own card beside
  the step content instead of under it, so they stay in view past a long
  Battle.net character list; the picked character gets an outline and a
  checkmark, not just a background tint, to stay visible in a list of
  near-identical alt names.

## [3.151.1] - 2026-09-22

### Functions

- The attendance sync's **Refresh from WCL** looks for raid nights from the
  day the tier went live rather than from a date each team typed into Season
  Settings ([#1269](https://github.com/katogaming88/WGA-Raid-Hub/issues/1269),
  second of three). A team whose typed date was later than the tier's start
  can now find its earlier nights, and a team with no raid list set counts
  every report since the tier's start as a raid night, as a team with a typed
  date already did. Nothing counts before a team's first report, so no
  percentage moves for the four teams today. The Season Start Date on the
  Season tab still scopes the site's own attendance window until the third
  pull request retires it.

## [3.151.0] - 2026-09-22

### Backend

- A team's season now starts on its own first raid night, worked out from
  the attendance the sync has filed rather than typed by an officer
  ([#1269](https://github.com/katogaming88/WGA-Raid-Hub/issues/1269), first
  of three). A new database function answers the earliest night the sync
  recorded from a Warcraft Logs report for that team in the tier, skipping a
  night an officer excluded and ignoring a row typed by hand, and falls back
  to the day the tier launched when the team has not raided it yet. Close
  Season records that night as a closed tier's start, so the books it freezes
  and the live page count over the same window. Nothing on the Season
  Settings tab changes yet: the typed dates leave with the third pull request,
  after the attendance sync stops reading them in the second.

## [3.150.1] - 2026-09-21

### Project

- The new app's **Sign Up** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)), ported
  from the current site's four-step form: character name and realm, class,
  main/off spec and primary role, then any note for officers. The same
  warnings carry over -- a typed character that does not match the raider's
  own claimed character asks for confirmation before it is recorded as a main
  swap, and picking a class that does not match a matching claim's class
  (since a character's class never changes) asks for confirmation too, using
  the new app's own access data in place of the old single Discord claim.
  Shows who else is already playing a class and, for Tank/Heal, how many are
  signed up against the officer-set target. Editing an existing signup reopens
  the same steps pre-filled (#500), and the summary shown for one already on
  file reads its status in words. Reachable from Guild home's team cards when
  a team has signups open, and directly by address.

## [3.150.0] - 2026-09-21

### Frontend

- The season is the tier: nothing per team names it any more. The Season
  Settings tab's Season Name box is gone, and everything that read it takes
  the current tier from the site's season table instead: loot imports (the
  Import panel names the tier), scores, priority lists and their exports,
  the Reports tab, the roster's "Items This Tier" and every profile card, the
  landing page's loot feed, the Admin tab's Properties ("Current Tier"), and
  the officer toolbar's season dropdown, which lists the tiers that have
  started with the current one marked instead of the team's name plus its
  history. Immolation and Wrathless, which never set a name, had been showing
  career totals under "Items This Tier" and on every profile card; they show
  the current tier's from this release. The new app's profile page reads the
  same table (#938, the fourth of four pull requests, closing it).

### Backend

- `seasonName` is removed from every team's settings
  (`20260921201717_retire_season_name.sql`). Nothing in the database has read
  it since the first pull request, and nothing on the site or in the app
  reads it from this release; the typed Season Start and End stay until
  #1269.

## [3.149.0] - 2026-09-21

### Frontend

- Season Settings > History: **Close Season** replaces Start New Season and
  Unarchive. It closes the books on a tier that has ended (a select appears
  when more than one can be closed): the roster with its attendance over that
  tier's window and the raids the team has progress on are recorded in Season
  History, every player's submitted BiS source, M+ exclusion and Bench status
  reset, and nothing else changes. It starts nothing, so the Season Name, the
  dates and the raid list stay as they are, a tier can be closed before or
  after the raid list is rebuilt for the next one, and there is no undo. The
  Season tab's help and the Help tab's workflow card say the same (#938, the
  third of four pull requests).

### Backend

- `close_season(p_team_id, p_season, p_roster_snapshot)` replaces
  `archive_current_season()` and `unarchive_season()`
  (`20260921194720_close_season.sql`). It refuses a tier the site does not
  know, a tier that has not ended and a tier the team has already closed; the
  entry carries the tier's code, name and dates, the raids folded from the
  tier's own rows, and the roster snapshot; the roster flags reset as before
  and the audit entry is the function's own. The two history entries already
  on production (both Midnight Season 1) gain the tier's code; nothing else in
  them changes.

## [3.148.8] - 2026-09-21

### Frontend

- The new app's **History** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)), at
  `/g/wga/t/phoenix/history`: past seasons' progression and rosters, newest
  first. Each season shows how many bosses are down, the last kill date, and
  the boss the team was working on when it ended, the same recap the current
  site's History tab shows. The roster snapshot behind "View roster" is new
  here: on the current site it was officer-only, on Season Settings; a raider
  can now see it too.

### Project

- Fixed five rows in `docs/revamp-time-log.md` that showed fabricated
  clock-time ranges or an unlabeled "evening, est." while their own notes
  admitted the times were estimated. Replaced with real PR open-to-merge
  windows from `gh pr view --json createdAt,mergedAt` where a PR exists, and
  "not tracked" where none does, rather than a guess dressed up as a
  measurement.

## [3.148.7] - 2026-09-21

### Project

- The new app's sidebar splits Guild and Team officer bios out of the About
  page into their own pages, and moves About, Help and Contact into a new
  Site group at the bottom of the sidebar
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)).
  **Guild officers** (under Guild) and **Team officers** (under Team) show
  the full bio card the current site's officer editor writes: photo,
  pronouns, character name, title, class and spec, and the bio text. **About**
  carries the current site's "What is this?" and "About Kat" text, now
  linking the support Discord instead of a Contact page, which the new app
  does not build: it would only duplicate the support Discord. Help keeps its
  place in the Site group.

## [3.148.6] - 2026-09-21

### Backend

- The one-time data importer (`scripts/import`) stamps season codes
  (`MID2`) on the BoE and legacy loot rows it writes, instead of display
  names the database now refuses. Each range in its `--seasons` file carries
  a `code`, a range without one is refused, and the generated file opens with
  a check that every code it stamps is a row in `seasons`, so a bad file fails
  on its first line rather than at the first foreign key a few thousand rows
  in (#938, the second of four pull requests).

## [3.148.5] - 2026-09-21

### Project

- The new app's **Help** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)), at
  `/g/wga/help`. It leads with a button to the support Discord, so people ask
  there instead of messaging Kat or Rex, then a raider guide with one card per
  task: signing in, setting your wishlist, checking your priority and
  attendance, marking an item you got outside the raid, and asking to stop
  running M+. The guide was rewritten for the new app rather than ported: the
  current site's version described its Discord login, claim prompt and BiS
  source link. Sign Up, the Twitch link and picking characters are left out
  until those pages exist. **Help** and **Support Discord** links now sit under
  the sign-in buttons at the bottom of the sidebar on every page.

## [3.148.4] - 2026-09-21

### Backend

- Fixed: a main swap clears the old character's standing priority rows for the
  current tier on every team. `add_signup_to_roster()` and
  `review_main_swap_request()` had read the season from the team's typed
  Season Name by pattern, so a team with no name set (Immolation and Wrathless)
  kept the swapped-out character's rows in the Priority List, the RCLootCouncil
  export and the addon panel; both read `current_season()` now
  (`20260921192826_cleanups_read_current_season.sql`, the first of #938's four
  pull requests).

## [3.148.3] - 2026-09-21

### Project

- The new app can report its errors to Sentry
  ([#1161](https://github.com/katogaming88/WGA-Raid-Hub/issues/1161)). Every
  failed read and write, and any error the page itself throws, goes there with
  the place it happened, so a failure on a raider's browser can be seen without
  asking them for a screenshot. It reports from the production and preview
  builds (where `VITE_SENTRY_DSN` is set in `app/.env.production`), never from a
  local dev server. Reports carry the signed-in account id and nothing
  else about the person: addresses lose their query and fragment (a sign-in
  return carries a code there), and no cookies or request headers are sent.
  The deploy uploads source maps to Sentry, so the stack traces in a report read
  as the real files, and deletes them afterwards so they are not published. A
  failed upload warns and does not stop the deploy.

## [3.148.2] - 2026-09-21

### Project

- The new app's sidebar shows how many people are live on the **Streams** item
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)): a badge
  with the count, read aloud as "Streams, 2 live", and no badge when nobody is
  live. It counts the same people the Streams page lists under "Live now", from
  the same cached read as the page and the floating panel, so it never adds a
  request.

## [3.148.1] - 2026-09-21

### Project

- The local dev setup guide now says to run `npm run dev:battlenet` after every
  `supabase db reset` or `db:snapshot`, which remove the Battle.net sign-in
  provider and leave the new app's button failing with "custom provider
  custom:battlenet not found".

## [3.148.0] - 2026-09-21

### Frontend

- Signups are per season, picked where they are opened: the Signups tab's
  toggle has a season select beside it (the seasons the site knows that have
  not ended, newest first), and the History sub-tab and the Missing Signups
  panel follow the pick. The Season tab's Signup Season box is gone. Sign Up
  shows on a team page while any season is open; when more than one is, the
  form asks which one. The roster's next-season tab, the guild page's cards
  and the new app's roster and guild pages read the same rows (#934).

### Backend

- `season_signups.season` holds the tier code (`MID2`) and references
  `seasons(code)`; the existing rows converted, and the one row with no
  season took the tier current on the day it was submitted.
  `submit_season_signup()` and `get_own_signup()` take the season the raider
  picked and check the team's `team_seasons` row for it (null takes the one
  open season, for browsers still on the previous bundle); an added signup
  stays editable while that switch is on; `incoming_roster` lists approved
  signups on the seasons the team has taken signups for, open or closed, so
  the tentative roster stays up between Close Signups and Push to Roster.
  `activeSignupSeason`,
  `signupsOpen` and `wishlistOpen` are gone from `team_settings.config`
  (#934).

## [3.147.0] - 2026-09-21

### Frontend

- Officers open signups and wishlist editing per season rather than for the
  team as a whole: the Signups toggle controls the Signup Season set on the
  Season tab, the Wishlist Editing toggle the season shown in Season View (else
  the live season), and each panel says which season it controls. A team with
  no season set sees the toggle disabled with a note saying where to set one.
  The Sign Up button, the guild page's team cards and the new app read the
  same per-season switch, so a Sign up link never leads to a closed form.
  Immolation's Sign Up button closes with this release until an officer sets
  its Signup Season and opens signups, since its switch was on with no season
  named (#939).

### Backend

- New `team_seasons` table: one row per team and season carrying the two
  switches, readable by anyone and written only by the new
  `set_team_season()` database function (the team's leader or a site admin),
  which writes the audit entries the site used to write itself.
  `submit_season_signup()` checks the row for the team's signup season
  instead of the old `signupsOpen` key. Existing switches were carried over
  onto the current season's row; the old keys stay in `team_settings.config`
  until #934 removes them (#939).

## [3.146.1] - 2026-09-20

### Frontend

- Start New Season's confirmation and the Season Settings help no longer say
  a BiS list will be snapshotted and wiped; the archive clears the submitted
  BiS source and resets M+ exclusion and Bench, as it does.

### Backend

- The `bis_items` table is gone, with its triggers, its policies and the
  self-received approval sync that ticked its rows. The priority order and
  the wishlist nudges read the wishlist alone, and Start New Season no longer
  snapshots a BiS list into the season's history (past snapshots stay). The
  second of the two steps that retire the old officer BiS grid
  ([#935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935)).

## [3.146.0] - 2026-09-20

### Frontend

- The BiS Manager's per-player grid editor is gone. BiS Lists shows each
  raider's wishlist BiS count, and every BiS list on the site (a profile's
  BiS List, Contested Items, the roster's BiS search, the priority editor's
  player pool) reads the wishlist alone, which has been the only list
  raiders maintain since the wishlist shipped. The Requests tab's "also
  marked obtained in BiS Manager" hint and the "(Wishlist)" marker on BiS
  List rows go with it, since every row is a wishlist row now. The first of
  two steps that retire the old `bis_items` table; the table itself goes in
  the second ([#935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935)).
- The Sync from Raider.IO button on a raider's own profile is gone. Since
  2026-08-09, when a raider's own player row was locked to the Bonus Roll
  target, its tier-piece count write has been refused for a raider and
  the button only ever ticked BiS grid rows for them; with the grid gone it
  had nothing left to do. Officers still refresh the whole roster's counts
  from the Priority tab. Giving raiders their own refresh back needs that
  lock loosened for the two tier-count columns, a database change filed on
  its own.

### Backend

- The import generator no longer reads `BiS List.csv`; its `bis_items`
  section is gone with the grid it fed
  ([#935](https://github.com/katogaming88/WGA-Raid-Hub/issues/935)).

## [3.145.1] - 2026-09-20

### Frontend

- The BoE report form's item list is the current tier's BoEs for every team,
  including a team that never set a season of its own, and it no longer
  changes with the team picked
  ([#937](https://github.com/katogaming88/WGA-Raid-Hub/issues/937),
  [#922](https://github.com/katogaming88/WGA-Raid-Hub/issues/922)).

### Backend

- A BoE find is stamped with the current tier whatever the reporting team's
  settings say, so a team that never ran Start New Season no longer files
  finds with no season; `boe_items.season` holds the season code (`MID2`)
  rather than the name and references `seasons(code)`, with every row
  converted and the rows that had no season given the tier current on the
  day each was found
  ([#937](https://github.com/katogaming88/WGA-Raid-Hub/issues/937),
  [#922](https://github.com/katogaming88/WGA-Raid-Hub/issues/922)).

## [3.145.0] - 2026-09-20

### Frontend

- Season View stores the season's code and shows its name, so a Season View
  an officer sets now scopes the Priority, BiS and wishlist views and tags
  their saves the way the live season does, instead of writing a season the
  priority tables do not recognise
  ([#933](https://github.com/katogaming88/WGA-Raid-Hub/issues/933),
  [#923](https://github.com/katogaming88/WGA-Raid-Hub/issues/923)). The new
  app's wishlist editor, loot priority card and boss lineup read the same
  codes.

### Backend

- `raid_zones.season` holds the season code (`MID2`) rather than the name,
  matching every other season column the site queries, and a stored Season
  View converts with it. `current_season()` names the tier a date falls in,
  the definition the rest of the Season milestone reads now that the season is
  app-wide ([#1189](https://github.com/katogaming88/WGA-Raid-Hub/issues/1189)).
  `fill_raid_night()` finds a night's season by the code
  ([#933](https://github.com/katogaming88/WGA-Raid-Hub/issues/933)).

### Functions

- `wcl-progression-sync` stamps a raid it meets for the first time with the
  current tier rather than the syncing team's own season name, keeps a raid
  already on file under its tier, syncs a team that never named a season, and
  writes nothing on a day with no tier
  ([#933](https://github.com/katogaming88/WGA-Raid-Hub/issues/933)).

## [3.144.5] - 2026-09-19

### Project

- `CLAUDE.md`, the orientation notes Claude Code writes for itself about this
  repo, is ignored by git rather than committed. It sits beside the `.claude/`
  directory already ignored just above it, so a working copy can carry those
  notes without the repo carrying them for everyone.

## [3.144.4] - 2026-09-19

### Project

- The revamp time log counts the rest of 2026-09-19's planning (team and
  guild plans, invite links, the guild bank ledger and the revamp triage),
  and its estimate takes in the 27 issues from other milestones now dated to
  Revamp 3 and 4, which moves the build's finish to about 2026-10-22 to 10-31
  ([#1109](https://github.com/katogaming88/WGA-Raid-Hub/issues/1109)).

## [3.144.3] - 2026-09-19

### Project

- The revamp time log's estimate carries the new milestone due dates: Revamp 2
  by 2026-09-26, Revamp 3 by 10-17 and Revamp 4 by 10-24, moved in from
  11-30, 12-31 and 2027-01-31 to match the estimate
  ([#1109](https://github.com/katogaming88/WGA-Raid-Hub/issues/1109)).
- The time log counts the team plan planning (1 h 35 m) and folds the team
  plan and the roster audit into Revamp 3's estimate, which moves the build's
  finish to about 2026-10-13 to 10-19
  ([#1259](https://github.com/katogaming88/WGA-Raid-Hub/issues/1259),
  [#1261](https://github.com/katogaming88/WGA-Raid-Hub/issues/1261)).

## [3.144.2] - 2026-09-18

### Frontend

- The officer's Mark Received form says why a report was refused, in the
  database's own words, instead of "Failed. Try again."
  ([#757](https://github.com/katogaming88/WGA-Raid-Hub/issues/757)).

### Backend

- A second Mark Received of the same item, slot and track is refused while
  the first is waiting for review or already approved, with a sentence that
  says which and names the difficulty of the row it found, so a Heroic copy
  on file does not read as blocking the Mythic one; a rejected or deleted one
  can be reported again, and the same rule holds when an officer marks an item
  received by hand
  ([#757](https://github.com/katogaming88/WGA-Raid-Hub/issues/757)).

## [3.144.1] - 2026-09-18

### Project

- The revamp time log (`docs/revamp-time-log.md`) now lists its days in date
  order, adds its totals up from the rows (they had drifted 12 minutes short),
  and ends with the remaining work in Revamps 2, 3 and 4 and an estimate of
  when the new app's build is complete: about 2026-10-08 to 10-13 at the
  logged pace, mid-to-late October allowing for review waits or a slower pace
  ([#1109](https://github.com/katogaming88/WGA-Raid-Hub/issues/1109)).

## [3.144.0] - 2026-09-18

### Frontend

- Officer score commits (attendance scores, performance scores and the
  season-perf seed) name the team on every scoring row they write, and the
  roster's equipped-gear read filters on the team column and pages, so a
  team's gear never comes back cut off at the 1000-row cap
  ([#944](https://github.com/katogaming88/WGA-Raid-Hub/issues/944)).

### Backend

- `scoring` and `player_equipped_gear` carry `team_id`, filled from each
  player's team and required from now on, and every table that files a row
  against a player runs the same team check before a write, `raid_rsvps`,
  `raid_rsvp_reminders_sent` and `player_wcl_season_perf` included: a row
  filed under the wrong team is refused where it is written
  ([#944](https://github.com/katogaming88/WGA-Raid-Hub/issues/944)). The
  scoring import names the team on every row it generates.

### Functions

- `blizzard-gear-sync` stamps every equipped-gear row with the team it read
  the roster for ([#944](https://github.com/katogaming88/WGA-Raid-Hub/issues/944)).

### Project

- The new app's roster reads a team's gear by its team column, a page at a
  time ([#944](https://github.com/katogaming88/WGA-Raid-Hub/issues/944)).

## [3.143.0] - 2026-09-18

### Backend

- A boss can override the raid's own cap
  ([#1244](https://github.com/katogaming88/WGA-Raid-Hub/issues/1244)): a
  nullable `cap` on `raid_encounters`, for a flex fight like Nymrissa
  Wavecaller or Kith'ix that allows more raiders than the rest of its raid.
  `set_encounter_cap()` sets or clears it, for guild officers and site admins
  only -- the table is shared across every team, so there is no team to check
  a plain officer against.
- A team keeps its own tanks-wanted and healers-wanted counts for the boss
  lineup's "Needs a look" check
  ([#1244](https://github.com/katogaming88/WGA-Raid-Hub/issues/1244)), in a
  new `team_lineup_settings`, defaulting to 2 and 4 when a team has no row.
  `set_lineup_role_targets()` sets it, gated like `set_boss_group()`.

### Project

- Both boss grids read the per-boss cap and the role targets from data
  instead of the numbers typed into `app/src/calendar/lineup.ts`. The Boss
  groups page gets a **Role targets** line with an Edit button for any
  officer, and an **Edit cap** button on each boss's column, guild officers
  and site admins only. A raid with a flex boss inside it now reads "20-25 per
  boss" instead of one number that was wrong for two of its bosses. The tanks
  line in "Needs a look" reports the count against the target, the same shape
  as healers, instead of a fixed "needs a second tank" that assumed every team
  wants two; a team wanting none is never told it has none.

## [3.142.0] - 2026-09-18

### Project

- The new app's night page tells a raider **their bosses**
  ([#1216](https://github.com/katogaming88/WGA-Raid-Hub/issues/1216)): a "Your
  bosses tonight" card, above Heads up on a computer and at the top on a phone,
  with one tile per boss on the night saying In or Sitting out, and a line such
  as "In for 7 of 9 bosses. You sit out Vashnik and Coiled Altar." Bosses
  skipped for the night are left off. A night filled from the usual groups that
  an officer hasn't saved yet is marked "Not final yet". Sitting out a boss is
  not missing the night: the raider is still in the night's Coming count and
  isn't listed in Heads up. Raiders see only their own bosses, and a night with
  no boss lineup shows no card, so teams that don't plan by boss see no
  change.

## [3.141.0] - 2026-09-18

### Project

- The new app's **Boss groups** page
  ([#1216](https://github.com/katogaming88/WGA-Raid-Hub/issues/1216)), under
  Officer: the usual group for each boss of the season, the groups every raid
  night starts from. It is the Boss lineup's grid for the groups: everyone on
  the roster by role, a cell per boss to put someone in or take them out, the
  count against the 20 (Mythic) or 25 (mini raid) cap, and the same "Needs a
  look" checks. A cell changed but not saved yet has a ring, the save bar is
  always there at one height, and **Save groups** saves each changed boss on
  its own, holding back one another officer saved first. "Needs a look" also
  names raiders in no group yet and anyone who left the roster but is still
  in a group, and "Coming nights" says what a save changes on nights already
  filled: which bosses follow, which stay as an officer saved them, and which
  are skipped. A raid with no groups yet starts from **Start with everyone
  in**. Leaving with unsaved changes asks first. Nothing on the current site
  changes.
- Saving a boss on the Boss lineup no longer fails when the night still lists
  someone who has left the roster since it was filled; they are left out of
  the save.
- Both boss grids fit without scrolling sideways: every boss column is the
  same width, set by the longest word in a boss name, so a name wraps only
  between words; the page grows past its usual width when the grid needs it,
  and the side panel moves under the grid when both don't fit. Each boss's
  header shows its name, count and warning; the role mix is read to screen
  readers only.

## [3.140.3] - 2026-09-18

### Project

- The RLS test suite runs its files in parallel again, in about four seconds
  instead of twenty-three
  ([#1123](https://github.com/katogaming88/WGA-Raid-Hub/issues/1123), second
  half). Every test that wrote one of the seed's rows (the same raider by 17
  files, the same member by 11, the same team's settings by 8) now mints its
  own player, member, team or signup with the helpers from the first half, so
  two files running at once can no longer take the same row in opposite orders
  and deadlock, which is what `--no-file-parallelism` had been hiding since
  [#1115](https://github.com/katogaming88/WGA-Raid-Hub/issues/1115). 27 files
  converted; `snapshot-personas`, which empties every account to model a fresh
  restore, runs after the others on its own. Measured cold on a 16-core
  machine: five runs in a row with no deadlock, from five in a row with 12 or 13. Nothing on the site changes

## [3.140.2] - 2026-09-18

### Project

- The RLS test suite has one harness and four helpers for rows a test makes for
  itself ([#1123](https://github.com/katogaming88/WGA-Raid-Hub/issues/1123),
  first half). The 27 files that carried their own copy of `withTxn` now use the
  one in `tests/rls/helpers.js`, so every impersonated call in the suite leaves
  nothing behind when it returns
  ([#1131](https://github.com/katogaming88/WGA-Raid-Hub/issues/1131) reached
  only the shared copy before). `seedPlayer`, `seedMember`, `seedTeam` and
  `seedSignup` mint a player, a member with an account, a team with its own
  people, or an approved signup inside the test's transaction; `seedSeason`
  takes its day from the transaction instead of a counter each worker started
  at zero, which is what made two files wait on each other over the same day
  (120 of the 122 deadlocked statements when the suite ran in parallel); and
  each worker's connection pool is capped at 4. Nothing on the site changes

## [3.140.1] - 2026-09-18

### Project

- The new app's sidebar keeps one order on every page: Guild, You, Team, then
  Officer ([#1228](https://github.com/katogaming88/WGA-Raid-Hub/issues/1228)).
  Opening Guild home used to move the Guild group from the bottom to the top,
  so everything shifted under the pointer. The Officer group also no longer
  disappears for a moment while a new page loads.

## [3.140.0] - 2026-09-18

### Project

- The new app's **Streams** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)): every
  streamer in the guild, leading with whoever is live. Live streamers get a
  muted Twitch player, a channel link, their team and their schedule; everyone
  else is listed below them without a player, so the page no longer builds an
  embed per streamer whether they are streaming or not
  ([#797](https://github.com/katogaming88/WGA-Raid-Hub/issues/797),
  [#811](https://github.com/katogaming88/WGA-Raid-Hub/issues/811)). Anyone who
  asked to be shown only on their own team's pages stays off it. "Live" is
  written out beside the dot, and each player is named for its streamer
  ([#796](https://github.com/katogaming88/WGA-Raid-Hub/issues/796))
- Recorded the current site's Streamers tab as browser tests before rebuilding
  it, and added the new page's states to the accessibility suite

## [3.139.0] - 2026-09-18

### Project

- The new app's **Boss lineup**
  ([#1216](https://github.com/katogaming88/WGA-Raid-Hub/issues/1216)): on a
  raid night's page, officers on a computer get a second tab next to "Who's
  coming". Everyone on the roster is listed by role, with a cell per boss on
  that night's plan; a click puts a raider in or takes them out for that boss.
  The night arrives already filled from each boss's usual group, with bench
  raiders out (an "In all night" button puts one in for every boss). A yellow
  dot marks a cell changed for tonight only, and a red "!" marks a raider
  planned in who said they are not coming. The save bar above the grid is
  always there at one height, so nothing moves while cells are clicked: **Save
  tonight** changes this night only, **Save to the group** also makes it the
  usual group for coming nights. Each boss saves on its own, and a boss another
  officer saved first is held back with a "Show their version" button instead
  of being overwritten. A **Skip** button takes a boss off the night. Leaving
  with unsaved changes asks first, and stepping to the previous or next night
  stays on the Boss lineup. A night not planned yet offers **Fill from the
  groups**, and the very first night offers **Start with everyone in**. Each
  boss's column reads its count, warning and role mix to screen readers, and
  the buff squares carry a check or a cross as well as their colour. Nothing on
  the current site changes.
- A button that can't be used yet now looks faded across the new app; until
  now a disabled button looked exactly like a working one.
- The local stack guide notes that the Boss lineup needs raid bosses, which the
  seed does not carry.

## [3.138.0] - 2026-09-18

### Backend

- Officers can plan who is in for each boss on a raid night
  ([#1216](https://github.com/katogaming88/WGA-Raid-Hub/issues/1216)). Each
  boss keeps a standing group (`boss_groups`), the raiders who normally kill it.
  Every raid night in the coming week is filled from those groups
  automatically (an hourly pg_cron job), into `raid_night_bosses` and
  `raid_night_lineups`. Bench raiders start out on every boss, even when they
  are in a group, until an officer puts them in. Officers change a night for
  that night only with `set_raid_night_lineup()`, or change the group itself with
  `set_boss_group()`, which also updates the coming nights nobody has saved
  yet. `plan_raid_night()` fills a night by hand, and
  `set_raid_night_boss_skipped()` marks a boss "not tonight". Every night's
  plan is kept, so it still says who was planned in after the night is over.
  The functions refuse raiders who are archived or on another team, and refuse
  a save made after someone else changed the same lineup, so two officers
  cannot quietly undo each other. The team's raiders, officers, guild officers
  and site admins can read the plan; signed-out visitors and other teams
  cannot. This is for the new app's Calendar page, which comes next; nothing on
  the current site changes.

### Project

- The decision is logged in `docs/database-decisions.md`, the new tables and
  functions are described in `docs/RLS.md`, and `docs/backup-restore.md`
  lists the three tables and the new table count.

## [3.137.6] - 2026-09-18

### Project

- The three build tools Dependabot holds back for the new app (TypeScript,
  eslint and its rule set) now say when the hold can be lifted. A test reads
  the reason for each hold out of the app's lockfile every time that lockfile
  changes and fails the pull request that makes a hold stale, naming the one to
  remove ([#1241](https://github.com/katogaming88/WGA-Raid-Hub/issues/1241)).
  Until now a hold outlived its reason quietly, since Dependabot obeys it and
  never offers the newer version. The check runs on every Dependabot bump for
  `app/`, which no `tests/ci` guard did before.

## [3.137.5] - 2026-09-17

### Project

- Dependabot's weekly pull request for the new app's build and test tools now
  holds eslint major versions back (eslint itself and its `@eslint/js`
  companion, which moves with it), the way it already holds TypeScript
  majors, until the app's accessibility lint plugin can run on them
  ([#1238](https://github.com/katogaming88/WGA-Raid-Hub/issues/1238)). The
  first run bundled eslint 10 into the group and the pull request could not
  install its packages, which would have repeated every week. The test that
  pins the entry's shape pins all three held majors.

## [3.137.4] - 2026-09-17

### Project

- A change to `supabase/functions/.env.example` no longer has to be written up
  as an Edge Functions release
  ([#1223](https://github.com/katogaming88/WGA-Raid-Hub/issues/1223)). That
  file is a template of local settings read only by `supabase functions serve`;
  the deploy never uploads it and no function's version moves, but the
  changelog check counted every path under the directory and demanded a
  `### Functions` entry for it (3.101.3 carries one saying nothing shipped).
  It is now project territory, like `config.toml`. A new test reads six
  representative paths through the changelog rule, the version stamp and the
  deploy selector at once and fails if any one of them disagrees with the
  other two, and it runs on any pull request that touches the functions
  directory. CONTRIBUTING's piece table says so; its drift paragraph no
  longer claims the functions deploy by hand (a merge has deployed them since
  #1083, and the deploy reads the version back since #971), and the PR
  checklist names all five CHANGELOG sections instead of two.

## [3.137.3] - 2026-09-17

### Project

- The new app's checks (typecheck, lint, format, unit tests, the build and
  the browser suite) now also run after every merge to `main`, not only on
  the pull request, so a merge that lands broken is seen within minutes
  instead of at the next pull request
  ([#1182](https://github.com/katogaming88/WGA-Raid-Hub/issues/1182)). Each
  merge gets its own run; a later merge no longer cancels the one before it.

## [3.137.2] - 2026-09-17

### Project

- The file that tells both the current site and the new app what the database
  looks like (`js/database.types.ts`) is now generated from the migrations
  by `npm run db:types`, and the Schema docs check fails a pull request that
  changed the schema without regenerating it
  ([#1181](https://github.com/katogaming88/WGA-Raid-Hub/issues/1181)). It had
  been edited by hand since July and was four tables and seven database
  functions behind; this release carries the first full regeneration. The
  generator is pinned by image so every machine and CI write the same file,
  and nothing is written unless the output is a complete types file.

## [3.137.1] - 2026-09-17

### Project

- The packages the new app in `app/` is built from now get weekly update pull
  requests from Dependabot, the way the site's and the bot's already do
  ([#1180](https://github.com/katogaming88/WGA-Raid-Hub/issues/1180)). Its
  build and test tools arrive grouped in one pull request; the libraries the
  app runs on (React, React Router, TanStack Query, supabase-js) each arrive
  alone so a change to what the app does can be read on its own. TypeScript
  major versions are held back until the lint plugin supports them. Until now
  nothing bumped these packages, so the whole set would have arrived at once
  in the cutover week. A new test in `tests/ci/` pins the entry's shape, and
  the workflow that runs it now also runs on a pull request that edits only
  `.github/dependabot.yml`, so the pin fires on the file it reads.

## [3.137.0] - 2026-09-17

### Project

- The new app's **News** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)): every
  entry in `news.json`, pinned ones first and then newest first, each with its
  date, category and version. Pinned entries and the newest one start open,
  and any entry opens or closes from its header, the body sliding open with
  its arrow unless the reader has asked for less motion
  ([#1041](https://github.com/katogaming88/WGA-Raid-Hub/issues/1041)). The
  sidebar's News item shows a dot until the reader has opened News since the
  newest entry, remembered under the same browser key as the current site so
  it carries over at cutover. Checked against the current News tab's recorded
  behavior (`tests/behavior/news.js`). On purpose: dates read "Sep 7, 2026".
  Nothing on the current site changes.
- The app build now copies `news.json` beside the app, and News and Guild home
  both read it from there the way the current site does, instead of Guild
  home bundling it.
- The revamp time log covers the News page.

---

## [3.136.0] - 2026-09-17

### Project

- The new app's **Guild home**
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)), in the
  layout Kat picked from the design canvas. A card per team, with its raid
  nights, next raid, a boss-by-boss progress bar, its size, "Your team" for a
  signed-in raider with a character there, and Sign up and Logs links when the
  team has them. Under the teams, a full player for each guild streamer who is
  live; beside them the latest news and the guild officers, plus a "Needs your
  attention" panel for officers counting their team's waiting received-item
  reviews, season signups and BoE finds with no price. The app's front
  address now opens Guild home. On guild pages the sidebar leads with the
  Guild group, which gains a Guild home item, and an officer keeps the
  Officer group for the team the sidebar's team links open. Checked
  against the current guild page's recorded behavior
  (`tests/behavior/guild.js`). On purpose: offline streamers stay on the
  Streams page, Wrathless gets a card like any team that is not archived, and
  a raider on two teams sees both marked. Nothing on the current site
  changes.
- A site front page that belongs to no guild, where a new guild can create
  itself, is planned in
  [#1226](https://github.com/katogaming88/WGA-Raid-Hub/issues/1226); until
  then the front address opens WGA's Guild home.
- The revamp time log covers the Guild home design and build.

---

## [3.135.0] - 2026-09-17

### Backend

- A guild now records its Battle.net region and home realm
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)): two
  optional columns on `guilds`, set to US and Tichondrius for We Go Again. The
  new app's Guild home builds the guild's Raider.IO and Armory links from them
  and the guild's name, instead of the two WGA links written into the current
  site's code, and leaves the links out for a guild without them. Anyone can
  read them, the same as the rest of the guild row. Nothing on the current
  site changes.

### Project

- The decision is logged in `docs/database-decisions.md`, and the app's
  database types include the two columns.

---

## [3.134.3] - 2026-09-17

### Project

- The weekly check that compares the migration files in the repo against the
  record of what production has applied now treats a merged migration that
  was never applied as the failure it is, instead of listing it as pending
  ([#1130](https://github.com/katogaming88/WGA-Raid-Hub/issues/1130)). Only
  a pull request keeps the pending allowance, because there the merge is
  what applies the migration; the weekly sweep and a manual run are strict,
  like the check the deploy already runs after its push. Each run now logs
  which mode it took. A new test in `tests/ci/` pins the flag to the event.

## [3.134.2] - 2026-09-17

### Project

- The CI check that lets a database test read through the shared connection
  pool only when it says it writes nothing now takes that note as covering
  one read, not everything starting within the next three lines
  ([#1132](https://github.com/katogaming88/WGA-Raid-Hub/issues/1132)). A
  bare write placed directly under an annotated read used to pass; it is
  reported now. Measured before the change: every annotation in the suite
  already sat on its own single call, so nothing in `tests/rls/` changes.

## [3.134.1] - 2026-09-17

### Project

- The RLS test helper that lets a test act as a signed-in raider now forgets
  who that was the moment the call returns
  ([#1131](https://github.com/katogaming88/WGA-Raid-Hub/issues/1131)).
  Before, the caller's identity stayed set for the rest of the test, so a
  fixture written or a row read back afterwards was still done as that person,
  and each call also left behind a bookmark (a Postgres savepoint) it never
  cleaned up. Both are gone on the success path and the error path, pinned by
  five new cases in `tests/rls/with-txn.test.js`; CONTRIBUTING states the
  guarantee.

## [3.134.0] - 2026-09-16

### Project

- The new app's **Calendar** page
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)), built
  to the design Kat chose on 2026-09-16. It is a big change from
  `calendar.html`.
  - **The month**: a full-width grid where each raid night is a card with its
    time, how many are coming or out, and your own answer. Past nights step
    back, today is circled, optional nights have a dashed edge, extra nights a
    green one, and a cancelled night stays visible, crossed out. "Your next
    raid" sits above the month. On a phone the month becomes a list of its
    nights, with a line where today falls.
  - **A raid night** (`?date=`): your answer on the left, with the night's
    numbers and the latest answers. **Heads up** at the top lists who is out
    and who is late, leaving early or tentative, with their notes. The roster
    sits below in role columns, with the bench and rotators at the bottom of
    each. The arrows move to the previous or next raid night.
  - **Officers** get a pencil beside each raider to change their answer, with
    a required reason the raider sees, or to clear it. A rotator's pencil also
    puts them in (or back out) for the whole week. Officer changes are
    computer-only; your own answer works on a phone.
  - **Who sees what**: officers see everyone's answers and notes. Raiders on
    the team see everyone's answers, but only their own notes, through the
    notes-free read from 3.133.0. Signed out, the calendar shows the schedule
    only.
  - Saving still tells the Discord bot, as today: your answer is posted, and
    the signup sheet refreshes after any change.
  - Deliberate differences from the current site: rotators are counted with
    the bench rather than as coming; choosing **Present** is how you go back
    to the default; and the arrows step between raid nights, not days.
  - The current page's behaviour is recorded first
    (`tests/behavior/calendar.js`, `tests/browser/calendar-recorded.test.js`)
    and the new page is checked against the same expectations
    (`tests/browser-app/calendar.test.js`). Home's calendar widget now shares
    the Calendar page's night rules (`app/src/calendar/nights.ts`).
- `js/database.types.ts` gains the calendar functions (`set_own_rsvp`,
  `officer_set_rsvp`, `officer_set_rotator_week`, `is_optional_raid_night`,
  `team_rsvp_answers`), which the shared types file was missing.

## [3.133.0] - 2026-09-16

### Backend

- Raiders can see their teammates' raid-night answers, without the notes
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)). A new
  read, `team_rsvp_answers(team, from, to)`, returns who answered what for
  which night and when. It answers anyone with an active character on that
  team, the team's officers and leader, guild officers and site admins, and
  refuses everyone else, including signed-out visitors. Notes stay
  officer-only: officers still read them from `raid_rsvps`. Until now a raider
  could only read their own answer, so the calendar showed every teammate as
  Present. This is for the new app's Calendar page, which comes next; nothing
  on the current site changes.

### Project

- The decision is logged in `docs/database-decisions.md`, the new read is
  described in `docs/RLS.md`, and the revamp time log covers the Calendar
  design work.
- The Admin tab's gear sweep test pins the clock it checks staleness against,
  so it no longer starts failing once the real date passes its fixed one.

---

## [3.132.1] - 2026-09-16

### Frontend

- A code comment on the BoE access check now names the rule that still asks
  whether the caller is an officer of any team: the "Officers read BoE manager
  grants" rule on the guild_grants table, which replaced the old boe_managers
  table in [#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942)
  step 2. Nothing behaves differently.

---

## [3.132.0] - 2026-09-16

### Project

- The new app's team **Home** page, second half
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)). Home now
  has everything the current site's landing view has, except the character
  picker, which was dropped on purpose.
  - **Raid progression**: each raid the officers listed in Season Settings,
    with its Heroic and Mythic score in words, a progress bar, and every boss's
    kill dates, pulls and best pull, linked to Warcraft Logs. A boss is matched
    to the Warcraft Logs sync by its encounter id, or by name when it has none.
    Until Ahead of the Curve the card follows Heroic, then it switches to
    Mythic. A mini-raid is always Mythic. These are the current site's rules.
  - **Calendar**: this month's raid nights from the team's weekly schedule and
    its one-off changes. Each raid day links to that day on the Calendar page
    and shows how many raiders are expected, bench left out. Signed in, it
    shows your own answer instead. Each status has its own marker shape as well
    as its own colour.
  - **Live streams**: the floating panel of whoever is live, on every team
    page. It shows this team's streamers and other teams' who have not opted
    out, and remembers whether you closed it.
  - Deliberate differences from the current site: kill dates are written out
    ("Apr 2, 2026"), and the "X is live!" line is the widget's button instead
    of a banner across the top. On a phone the panel starts closed. Stream cards
    have no "View profile" link, since profiles in the new app are only open to
    the raider and their officers.
  - As with the first half, the current page's behaviour is recorded first
    (`tests/behavior/home.js`, `tests/browser/home-recorded.test.js`) and the
    new page is checked against the same expectations
    (`tests/browser-app/home.test.js`).
- `js/database.types.ts` gains the three calendar tables (`raid_schedule`,
  `raid_schedule_exceptions`, `raid_rsvps`), which the shared types file was
  missing.

## [3.131.0] - 2026-09-16

### Project

- The new app's team **Home** page, first half
  ([#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)).
  - A **stats row**: how many raiders are on the roster, and how many items the
    team has been awarded this season. A character with no class and spec is
    not a roster entry and is not counted, and an off-spec or Mythic+ roll is
    left out of the item count, both matching the current site.
  - A **recent loot feed**: the ten newest awards, newest first, with the
    raider, the item, its difficulty in words, and the raid night's own date.
    The search box filters by item name and reaches past the ten, and says how
    many matched. There is still no search by raider, on purpose
    ([#99](https://github.com/katogaming88/WGA-Raid-Hub/issues/99)).
  - The page is titled with the team's name and the season it is showing, and
    it says so plainly when the team has no loot recorded yet.
  - One deliberate difference from the current site: the second number is
    called **Items this season**, not "Items This Tier" -- "tier" now means
    class tier-set gear, and raid content is a season.
  - How the current page behaves is recorded first as browser tests
    (`tests/behavior/home.js`, `tests/browser/home-recorded.test.js`), and the
    new page is checked against the same expectations
    (`tests/browser-app/home.test.js`), which is the #1102 workflow.
- Raid progression and the live stream widget are the second half of Home and
  come next.

---

## [3.130.1] - 2026-09-16

### Project

- On the new app's profile, **Mark received** now sits in its own column on the
  Loot priority card, so the buttons line up
  ([#1195](https://github.com/katogaming88/WGA-Raid-Hub/issues/1195)). They used
  to follow the status text, which is a different length on every row ("Wanted",
  "Received Heroic Catalyst"), so each button started somewhere different. A row
  with nothing to mark leaves the cell empty, and someone looking at another
  raider's profile doesn't get the column at all. At phone width the card's
  table scrolls sideways to reach it, the way the gear and loot tables already
  do.

---

## [3.130.0] - 2026-09-16

### Backend

- A raider can now ask for a **main swap at any time**, not only during a
  signup window ([#631](https://github.com/katogaming88/WGA-Raid-Hub/issues/631),
  [#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 5).
  - New `main_swap_requests` table, with `request_main_swap()`,
    `cancel_main_swap_request()` and `review_main_swap_request()` as the only
    write paths. The raider reads their own request; the team's officers (and
    site admins and guild officers) read the team's.
  - The ask has to name one of their own characters from Battle.net, and a
    spec of that character's class. Only one request per raider per team can
    be waiting at a time.
  - Approving does what a main swap at signup already does: the new character
    joins the roster or comes back to it, the old one leaves it but keeps its
    loot and raid history, and the join date and attendance move across. The
    old character's standing Priority List rows for the live season are
    cleared, and the same two Audit Log lines are written.
  - The raider is told in their inbox either way, with the officer's note.
  - The current site is unchanged; this is for the new app.

### Project

- The new app's **main swap request**
  ([#631](https://github.com/katogaming88/WGA-Raid-Hub/issues/631)).
  - Each alt on the profile's Characters card has **Ask to raid on this one**,
    which asks for the spec you would raid and an optional note. It works on a
    phone, like the profile's other forms.
  - While a request is waiting, that alt says "Waiting for an officer" and
    offers **Cancel request**; the other alts can't be asked for.
  - **Officers** see the waiting swaps in a panel at the top of the Roster
    page, with who moves where, how long it has waited, the raider's note, and
    Approve / Decline with a note back. It moves to the Reviews page when that
    page is built.

---

## [3.129.1] - 2026-09-16

### Frontend

- **The progression panel now counts Mythic kills.** Phoenix sat at "0/8 M"
  with two Mythic bosses down. The nightly WCL sync had been recording those
  kills in `team_raid_progress.mythic_date` the whole time -- the panel just
  never saw the column: the loot-style query that feeds it selected
  `heroic_date` but not `mythic_date`, and the mapper didn't carry it either.
  So the only Mythic kill date the browser had was the one an officer types
  by hand in Season Settings, which nobody had filled in for this raid. The
  giveaway was the panel showing a boss's synced Mythic _pull count_ while
  insisting it wasn't killed -- both numbers come from the same row.
- The Mythic kill date now comes from the sync first, falling back to the
  officer-typed Season Settings date, the same order AOTC already used for
  Heroic. A kill entered by hand -- a raid WCL never saw, or a season from
  before the sync existed -- still shows.

## [3.129.0] - 2026-09-16

### Frontend

- **An OS/M+ roll no longer counts as loot received.** Winning an item on an
  off-spec or Mythic+ roll isn't the council handing you your main-spec
  upgrade, and priority generation has ignored those rolls since #856 -- but
  every screen still counted them, because the loot query never fetched the
  response label in the first place. The label is now read, and an OS/M+ roll
  is left out of the profile's Items Received count, the landing page's Items
  This Tier stat, the roster's loot column and sorting, and BiS completion.
- **Off-spec rolls still show in loot history, now tagged.** They stay in the
  Recent Loot feed and on the profile's expanded item list, with an "OS/M+"
  tag next to the item name so the row is explained rather than quietly
  dropped or silently miscounted.
- **The Priority editor no longer refuses to rank someone over an off-spec
  roll.** It shared the same data, so it blocked adding a raider who'd won the
  item OS/M+ -- while the generated list ranked them normally. The editor and
  `generate_priority_order()` now agree.
- Note: the match rule is deliberately character-for-character identical to
  the SQL's (a standalone "os", or a literal "m+"). A label like
  "Offspec/Greed" or "Mythic+" matches neither side today.

## [3.128.2] - 2026-09-16

### Frontend

- **Quick Actions loot import dropped the RCLC response label and the item
  string.** The officer dashboard's Quick Actions panel has its own paste box
  for the RCLootCouncil export, separate from the Import sub-tab, and it was
  only ever sending eight of the ten fields the import needs. The two it left
  behind are the ones that matter most after the paste: `response`, the label
  the council actually picked (OS/M+, Upgrade, 4 Set), and `itemString`, which
  carries the item's bonus IDs. Without the response, priority generation had
  nothing to exclude on, so an OS or M+ roll counted as a real award and
  suppressed that raider's priority on the item for the rest of the season.
  Without the item string, the gear track fell back to reading the difficulty
  out of the instance name, which drifts when loot is handed out a pull or two
  late. Both fields are now carried through, matching the Import sub-tab.
  Entries imported through Quick Actions before this fix keep their blank
  response and need re-importing to pick the labels up.

## [3.128.1] - 2026-09-15

### Project

- Opening the alts picker now puts the keyboard in the dialog. It aimed at
  the Save button, which is still greyed out while your characters load, so
  the keyboard was left on the page behind the dialog and the first Tab went
  to the close button. Any dialog whose first control starts disabled is
  fixed by the same change (Rex's review of
  [#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 5b).
- The earlier-characters loot read now pages like the roster's own loot read,
  so a season with more than 1000 such rows keeps counting instead of
  stopping silently at 1000.

---

## [3.128.0] - 2026-09-15

### Backend

- New `earlier_characters(team)` finds each raider's earlier characters, so
  their season loot total in the new app counts everything they received
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 5).
  - An earlier character is an old main on the same team, or a character on
    a team they have left. A raider on two teams at once keeps a separate
    total on each.
  - It answers only the team's officers (and site admins and guild officers),
    or the raider about their own characters. Signed-out visitors can't call
    it.
  - The current site doesn't use it, and the Priority List's "already has this
    item" check still looks only at the character itself.

### Project

- The new app's alts
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942) step 5,
  [#1162](https://github.com/katogaming88/WGA-Raid-Hub/issues/1162)).
  - **Choose alts** on your own profile lists your level 90 characters from
    Battle.net, to mark as Alt or Skip. It opens on its own once after you
    connect Battle.net. It works on a computer only.
  - A character already on a roster can't be picked. The picker shows it as
    yours, or as claimed by another player with "Ask your officers to check
    the claim", without naming who.
  - The profile's new **Characters** card lists your roster character first,
    tagged Raiding, then your alts. Only you and your team's officers see it.
  - **Officers** see an alt count beside each raider on the Roster page, and a
    Show alts switch (off to start) that lists alt rows under the raider.
    Raiders and visitors see neither.
  - **Items** on the officer roster, and the profile's items received, now
    include loot from earlier characters. Those items are marked "on
    <character>" for an old main, or "on <team>" for a team the raider left.

---

## [3.127.1] - 2026-09-16

### Project

- `npm run db:snapshot` on a branch no longer treats the branch's own migration
  as already on production when the dump is newer than the commit
  ([#1198](https://github.com/katogaming88/WGA-Raid-Hub/issues/1198)). The
  starting schema is now read from `origin/main` (fetched first) up to the
  branch's merge base with it, so the rehearsal resets to what production had
  when the dump was taken and runs the branch's migrations on top, whatever
  their commit time. Section 12 of the local dev setup says which ref decides.

---

## [3.127.0] - 2026-09-15

### Backend

- A **characters** table holds the alts a raider picks from their Battle.net
  account ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942)
  step 5, [#1162](https://github.com/katogaming88/WGA-Raid-Hub/issues/1162)).
  Nothing uses it on a page yet; the new app's picker comes next.
  - A roster character found on someone's Battle.net list is linked to them
    automatically if nobody has claimed it. One claimed by someone else is
    reported and left alone.
  - The raider and the officers of their teams can see their alts. Nobody can
    write them except the server, after checking the Battle.net sign-in.

### Functions

- New `battlenet-characters`: checks that a Battle.net sign-in belongs to the
  person asking, reads their max-level characters from Blizzard with spec and
  item level, links roster matches, and saves the ones they pick. The
  Battle.net token is only ever sent to Blizzard.

---

## [3.126.0] - 2026-09-15

### Frontend

- A code comment on the notification bell now names the rule that decides
  whose notifications it shows. Nothing behaves differently.

### Backend

- A raider's notifications belong to them, not to their current character
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942), step 4).
  After a main swap, notifications about the old character stay in the bell
  instead of disappearing. The ones already sitting on old characters are
  marked read, so nobody gets a badge for old news.

### Project

- The decision log records that saved preferences stay with the sign-in
  account, since it is the same account whichever way someone signs in.
- From Rex's review: the access-rules doc no longer lists notifications
  among the rules that see only a raider's current character.

---

## [3.125.0] - 2026-09-15

### Frontend

- A code comment in the claim prompt now says what its membership lookup
  filters on. Nothing behaves differently.

### Backend

- Every team access check now finds the signed-in person through their
  person record instead of through each team membership's own copy of their
  account and Discord id
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942), step 3).
  - Nobody's access changes. The migration checks that every membership's
    account and Discord id match its person first, and stops if any do not.
  - A membership's account is now always copied from the person, so it can no
    longer be set by hand. A team leader could previously point a membership
    on their team at another account.
  - Re-granting a team role someone already holds is always refused. It used
    to fill in a missing account link, which can no longer be missing.
  - Officers, site admins and guild officers can read the person record behind
    the memberships they can already see.

### Project

- The access-rules doc and the decision log describe the change. New tests
  cover who can read a person, and that a membership's account cannot be
  pointed elsewhere.
- From Rex's review: the access-rules doc describes the self-received
  auto-approval and the Discord-id lookup through the person, and the setup
  guide's team-role steps drop the repair that can no longer be needed.

---

## [3.124.0] - 2026-09-15

### Backend

- The site admin, guild officer and BoE manager lists are now one list of
  grants, each naming a person, the grant and the guild
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942), step 2).
  - Nobody's access changes. The Admin page lists, grants and revokes exactly
    as before, and the same people can see who holds which grant.
  - A grant finds its sign-in account through the person rather than keeping
    its own copy. The migration stops if any grant's account disagreed with
    its person's, so no one gains or loses access when it runs.
  - The three old list names still answer for reading, for server-side tools,
    until the switch to the new site.

### Project

- The local snapshot script and the persona batch write grants the new way,
  and still work on a production dump taken before this release. The nightly
  backup check counts the new grants table instead of the site admin list.
- The README, the access-rules doc and the backup runbook describe site
  admin access as a grant and count 46 tables.

---

## [3.123.1] - 2026-09-15

### Frontend

- The Admin tab's Features page says when the equipped gear sweep last ran,
  under "Sync Gear Levels Now"
  ([#1174](https://github.com/katogaming88/WGA-Raid-Hub/issues/1174)):
  how long ago, how many raiders it synced and skipped, and the first error
  if it recorded one. The line turns red on a recorded error, when the sweep
  reached raiders and synced none of them, when no sweep has been recorded at
  all, or when the scheduled sweep has not finished in 36 hours, so a sweep
  that stops writing is visible the next morning instead of when a priority
  list looks wrong. An officer's whole-team sync is shown after it and never
  resets that age.

### Backend

- Two columns on `site_settings` hold the gear sweep's last outcome, one for
  the scheduled run and one for an officer's on-demand sync
  ([#1174](https://github.com/katogaming88/WGA-Raid-Hub/issues/1174)).
  Public-read like the rest of the row; only the function writes them.

### Functions

- `blizzard-gear-sync` records what every run did before it answers: when it
  started and finished, the trigger, the counts and the first error
  ([#1174](https://github.com/katogaming88/WGA-Raid-Hub/issues/1174)).
  A refusal from Blizzard other than an unknown character (a rate limit, an
  expired token, an outage) is the run's error rather than a silent skip, and
  a failed read of the track table stops the run before it writes a guessed
  track for anyone. A failure to record is logged and never changes the
  response; a single-raider sync is not recorded.

## [3.123.0] - 2026-09-14

### Backend

- A `seasons` table, one row per raid tier, and every season column a
  foreign key to it
  ([#932](https://github.com/katogaming88/WGA-Raid-Hub/issues/932)).
  Season was a constant, a config key and free text in two formats across
  fourteen columns, with nothing refusing a misspelt or invented one. The
  table holds the two tiers with their dates (from `data/seasons.json`);
  the nine code columns reference `code` and the five name columns
  `display_name`, values unchanged, nulls allowed where they were. Tiers
  cannot overlap, so at most one is open-ended. A new tier is a migration
  that closes the outgoing row and inserts the new one, landed before any
  team names it: from now on a Season Name or Signup Season with no row
  refuses that team's signups, finds, wishlist picks and BiS placeholders
  until the row exists (`docs/updating-fetch-items-for-new-tier.md`).

### Functions

- `wcl-progression-sync` skips a team with raids but no Season Name
  instead of filing its raids under `Unknown`, which the new key refuses
  ([#932](https://github.com/katogaming88/WGA-Raid-Hub/issues/932)). The
  stamp stays the team's own Season Name: `raid_zones` is shared by every
  team per zone and season, and the site scopes a team's progress by that
  name, so it is what keeps teams on different cycles apart. The function
  took the testable shape (`handler.ts`, `deps.ts`), with its aggregation
  measured against the rows the previous build produced.

### Project

- The new-tier runbook gains the `seasons` step, and the decisions log
  records why `raid_zones` keeps the team's stamp
  ([#932](https://github.com/katogaming88/WGA-Raid-Hub/issues/932)).

## [3.122.1] - 2026-09-14

### Project

- The revamp time log catches up on the evening of 2026-09-14: the people
  table row now counts only the time spent on it, including Rex's review and
  the merge, and the season dates decision and the issue and pull request
  writing rules are listed as time not counted toward the revamp.

---

## [3.122.0] - 2026-09-14

### Backend

- A **people** table: one row for each person, however many teams and
  characters they have
  ([#942](https://github.com/katogaming88/WGA-Raid-Hub/issues/942), step 1).
  - Every sign-in account is a person, and so is every Discord id an officer
    lists before its owner signs in. The team membership, site admin, guild
    officer and BoE manager lists each point at the person, so someone on two
    teams is one person with two memberships.
  - Signing in attaches the account to the person already listed. Signing in
    with Battle.net first and connecting a listed Discord id afterwards ends up
    on the listed person, and the empty one is removed.
  - Nothing reads it yet, so nobody's access changes. Access checks, the
    notification inbox and alts move onto it in the next steps.

### Project

- The local snapshot script clears the production account from each person,
  so a local sign-in attaches the way a first sign-in does. The backup runbook
  lists the new table and its account link.
- The decision log records that a Discord account is never disconnected from
  a sign-in once linked, so a person always keeps the same Discord id.

---

## [3.121.1] - 2026-09-14

### Project

- New rules for writing issues and pull requests, in CONTRIBUTING.md.
  - **Plain language:** say what is changing and why so anyone on the team
    can follow it. Use a technical term only when needed, and explain it with
    a short analogy.
  - **Small and focused:** one problem per issue, one issue per pull request.
    Kat can choose to add an unrelated fix to a pull request.
  - **Screenshots and design review:** a change to how something looks, or
    something new on a page, needs screenshots and Kat's design review before
    it merges.
  - **Who reviews:** big database, devops and CI changes go to Rex. Frontend
    and design go to Kat.
- A new pull request template built around those rules: what's changing, why,
  screenshots, database changes, what's left out, how it was tested, and who
  reviews.
- Three issue templates replace the two unused ones, matching how issues are
  actually written: **Bug** (what's going wrong, how to see it, what should
  happen), **Change** (what happens today, what should change, why, done
  when) and **Decision** (the question, options with worked examples, a
  recommendation, done when).

---

## [3.121.0] - 2026-09-14

### Project

- The new app's Roster page, part 2
  ([#870](https://github.com/katogaming88/WGA-Raid-Hub/issues/870)).
  - Each raider has their **spec icon** beside their name, on the current and
    next-season rosters. The 40 icons are Blizzard's, saved into the app
    (`app/public/spec-icons/`) and loaded as files, so only the ones on screen
    download.
  - **Officers** see two more columns: this season's **attendance** and
    **items awarded**, worked out the same way as the profile. Raiders and
    visitors see neither, and the page does not read them for anyone else, so
    the public roster never invites loot or attendance comparisons.
  - Cells are a little tighter so the officer columns fit beside the summary
    panel, and the table can be scrolled with the keyboard when it is wider
    than the screen.
- Alts on the roster still wait for #942.

---

## [3.120.0] - 2026-09-14

### Backend

- A raider can read their own M+ exclusion requests
  ([#868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868)). Only
  officers could, so the current site's "Rejected" message and the officer's
  note never showed for the raider it was about. It does now, on both sites.
- A Mark Received report with the new **Pug raid** source auto-approves even
  when its note says "raid". Other still goes to officer review.
- An **Other** report needs a note. Other goes to an officer, who had
  nothing to judge a report by without one; `submit_self_received()` now
  refuses it.

### Frontend

- Mark Received asks for a note when the source is **Other**: the notes box
  says it is required, and the form sends nothing until it is filled in.

### Project

- The new app's player profile, part 4: **Mark Received** and the **M+
  exclusion request** (#868), each in a dialog.
  - Mark Received sits on each loot priority row until a Mythic copy is on
    file, for the raider's own character. It asks for the difficulty, how
    they got it and a note (required for Other), with **Weekly quest** and
    **Pug raid** added to the sources, and says guild raid drops show up on
    their own.
    A report held for review tells the officers in Discord, as today.
  - The M+ card shows the raider their own status, including a rejected
    request with the officer's note, and offers the request while the team
    takes them. The form still needs Myth track in every M+ slot and at
    least 2 of 3 gem sockets.
  - Both work on a phone, since each has a Submit and a Cancel.
- The loot priority list counts a raid item receipt saved with its catalog
  slot. 43 of 73 approved receipts on live data are saved that way, and the
  new app was ignoring them, so those items did not show as received.
- How both forms behave was recorded from the current site first
  (`tests/behavior/profile-forms.js`), and the same checks run against the
  new app. Form fields have shared styles for the forms still to come.

---

## [3.119.4] - 2026-09-14

### Project

- An inventory of every season column and `team_settings.config` key
  ([#931](https://github.com/katogaming88/WGA-Raid-Hub/issues/931)).
  `docs/season-inventory.md` names, for the fourteen table columns, the
  ten view columns and the 22 config keys, who writes each, who reads it,
  the format it holds, whether it means the guild's tier or a team's own
  cycle, and what the next tier does to it if nothing changes: the input
  to the Season milestone's schema steps. Measured against production on
  2026-09-14.

---

## [3.119.3] - 2026-09-14

### Project

- Decision-log entries name the migration that shipped them, and CI checks
  that the file exists
  ([#943](https://github.com/katogaming88/WGA-Raid-Hub/issues/943)).
  `docs/database-decisions.md` carried 20 `Shipped:` lines that nothing
  read. `scripts/ci/decision-log-check.js` now fails a pull request whose
  line names a file that is not under `supabase/migrations/`, a
  misspelling and a rename included, and a line naming none opens with
  `not yet`, `no migration` or `by hand` to say why. #250 and #258 now say
  which of their bullets shipped and which never did.

---

## [3.119.2] - 2026-09-14

### Functions

- A long report from the Contact form reaches the admin channel
  ([#1129](https://github.com/katogaming88/WGA-Raid-Hub/issues/1129)).
  The post cut a long message to 1026 characters against the 1024 Discord
  allows an embed field, so Discord refused the whole post and the report
  was gone, with "Discord responded with 400" as the only trace. Every
  field is now cut at 1024 with a visible `...`, the team name included,
  and a cut never lands in the middle of an emoji. The BoE found post
  shared the same helper; its name and note budgets are now exact.

### Project

- `npm run stamp` stamps a release that changes a module under
  `supabase/functions/_shared/`. The stamp asks which functions import the
  changed module (#971) but never imported the lookup, so the first such
  release since then failed with `importersOf is not defined`. A test now
  runs that path against a fixture tree.

---

## [3.119.1] - 2026-09-14

### Backend

- Three officer gates refuse a caller with no row on the team
  ([#752](https://github.com/katogaming88/WGA-Raid-Hub/issues/752)).
  `direct_mark_received()`, `admin_grant_team_role()` and
  `admin_revoke_team_role()` compared the caller's team role without
  `coalesce`, and for somebody with no membership on that team the
  comparison was null rather than false, so the refusal never fired: an
  officer on another team, or any signed-in account, could mark a raider's
  item received as approved, and an account with no role anywhere could
  grant itself team leader on any team. Every other officer gate already
  coalesced the comparison. Production's audit log shows the grant path
  used once since it landed, by a site admin.

### Project

- The RLS suite pins the three gates with callers built per test, and a
  sixth whole-schema invariant fails any function body that compares
  `my_team_role()` without `coalesce`. `docs/RLS.md` and the decisions log
  no longer say the null closed the gate.

---

## [3.119.0] - 2026-09-14

### Project

- The new app's player profile, part 3: the **wishlist editor**
  ([#868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868)). The
  Wishlist tab shows the slots across the top as one row of tabs, scrolling
  sideways when they do not fit, each marked when it has a BiS pick, and lists the chosen slot's raid items the raider can use (armor
  type, main stat, weapon types, shields, dual wield, healer and tank
  trinkets, tier tokens named for their class) and marks each one BiS or Pass.
  One BiS pick per slot: a new one unmarks the old one (#1032). A ring or
  trinket is BiS in one of its two slots. Editing follows the team's Wishlist
  open setting and the per-raider exception; officers see it read-only.
- On a phone or tablet the wishlist is read-only, with a note that editing
  works on a computer, since a stray tap could mark the wrong item. The app
  judges this by a touch screen rather than the screen width, so a narrow or
  zoomed-in computer browser can still edit. Other pages can use the same
  switch.
- No notes, and existing M+ or crafted picks show read-only until real items
  arrive (#1166). Old 2nd Choice, Sidegrade and Catalyst Only marks read as
  unmarked.
- The Wishlist card now counts a ring or trinket BiS for one slot, as the
  editor reads it.
- How it behaves was recorded from the current site's My Wishlist first
  (`tests/behavior/wishlist.js`), and the same checks run against the new app.

---

## [3.118.1] - 2026-09-14

### Project

- New app profile: the Equipped gear card spans the full width of the Overview,
  so both columns fit without wrapping, and it never scrolls. A "Champion"
  track no longer overflowed its column and brought up a scrollbar in each
  gear table. A browser test checks it on desktop and phone.

---

## [3.118.0] - 2026-09-14

### Project

- The new app's player profile, part 2: **Loot priority**
  ([#868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868)). Every
  BiS pick on the wishlist for this season, in gear order, with the raider's
  place on each item's Heroic and Mythic list ("#2 of 5") and whether they
  already have it (the best copy from the loot import or a receipt they
  reported). A tier token shows as the piece it becomes for their class, and
  a crafted or M+ pick shows the slot it was picked for. Only BiS picks are
  listed, following the BiS-or-Pass decision (#1032, #1033).
- A Wishlist card counts the slots with a BiS pick and the slots passed.
- The profile is split into tabs so it is not one long scroll: **Overview**
  (the four numbers, equipped gear, loot priority, wishlist count, attendance,
  M+), **Loot** (items received) and **Wishlist** (the BiS or Pass editor
  arrives there next). Each tab has its own address (`/me/loot`,
  `/p/<code>/wishlist`), so a link can open one directly, and the arrow keys
  move between them.
- Equipped gear is laid out like the in-game character pane: Head through
  Wrist on the left, Hands through the trinkets on the right, weapons across
  the bottom. On a phone it is one list with one set of column headings.
- The recorded profile behavior gains the loot priority list, checked against
  the current site's BiS List and the new card.

---

## [3.117.1] - 2026-09-14

### Backend

- The daily equipped-gear sweep runs at 10:07 UTC instead of 10:00
  ([#1095](https://github.com/katogaming88/WGA-Raid-Hub/issues/1095)). At
  10:00 it shared a second with two other scheduled functions on a cold API,
  and on 2026-09-12, 09-13 and 09-14 every database call it made for the next
  minute timed out, so no gear was written and stale rows kept raiders off
  priority lists they belonged on. The same sweep fired by hand later in the
  day wrote every row in twenty seconds. Officers' "Sync Gear Levels Now" is
  unchanged.

---

## [3.117.0] - 2026-09-14

### Project

- The new app has the player profile, part 1
  ([#868](https://github.com/katogaming88/WGA-Raid-Hub/issues/868)). It opens
  for the raider it belongs to (My profile) and for the team's officers, the
  same rule as today; roster names link to it for exactly those people.
  - Header with nickname, spec, role and character, Trial / Bench / Rotator /
    Backup tags, join date, and Warcraft Logs, Raider.IO and Armory links.
  - Item level, attendance, tier pieces and items this season at a glance.
  - Items received this season (newest first, with the last raid night's
    items together), equipped gear, attendance with the season's missed and
    late nights, and M+ exclusion status (officers also see a refused
    request, as today).
  - Still to come: the loot priority list and wishlist, Mark Received, and
    the M+ exclusion request form.
- Recorded behavior for the profile: `tests/behavior/profile.js`, checked
  against the current site's profile (`tests/browser/profile-recorded.test.js`,
  which can now sign in as a raider or officer) and the new page
  (`tests/browser-app/profile.test.js`). Profile states join the app's
  accessibility checks.

---

## [3.116.1] - 2026-09-14

### Project

- New app Roster page: the role filter now sits above both columns, so the
  summary panels start level with the top of the roster table instead of
  with the filter. A browser test checks the two line up.

---

## [3.116.0] - 2026-09-14

### Project

- The new app has its first rebuilt page: **Roster**
  ([#870](https://github.com/katogaming88/WGA-Raid-Hub/issues/870), part of
  [#1102](https://github.com/katogaming88/WGA-Raid-Hub/issues/1102)). It
  appears on the private preview once merged.
  - Raiders grouped by role, sorted by the name they go by, with the
    character name beside a nickname, as today.
  - New: names in class color, spec and class written out, equipped item level
    (from the Blizzard gear sync), tier pieces as pips with the count,
    Trial / Bench / Rotator tags, a role filter, and a summary of the roster
    (role counts, average and lowest item level, armor types).
  - Next season's tentative roster stays a tab, named for the signup season,
    and now works with the arrow keys.
- First recorded page behavior (#1102 step 1): `tests/behavior/roster.js`
  describes the Roster page once, and it is checked against the current
  site's Roster tab (`tests/browser/roster-recorded.test.js`) and the new
  page (`tests/browser-app/roster.test.js`). The Roster page's states join the
  app's accessibility checks.

---

## [3.115.3] - 2026-09-14

### Project

- Decisions logged for the player profile (#868): in the new app, Mark
  Received is for gear from outside guild raids, with Weekly quest and Pug
  raid added as choices that count right away and Other still checked by an
  officer, and the wishlist names real M+ and crafted items instead of a
  generic M+ or Crafted pick (#1166).
- The revamp time log records the decision and corrects the previous row's
  times.

---

## [3.115.2] - 2026-09-14

### Project

- Decision logged for the wishlist and Priority List (#1032, #1033): from
  the new app's launch, raiders mark an item BiS or Pass only, and only a
  BiS pick gets a priority number. 2nd Choice, Sidegrade and Catalyst Only
  entries are removed at that switch. The current site keeps its five
  choices until then.
- The revamp time log records the decision.

---

## [3.115.1] - 2026-09-14

### Project

- Decisions logged for Heroic sale runs (#1070, #1076): a guest from
  another team takes part as a signup on a specific run rather than a second
  roster row, prices come from a guild price list copied onto each sale, and
  each buyer's record carries what they bought. Still open: which team is the
  sales team, and how strict the Heroic parse bar is (moved to #1074).
- The revamp time log records #1108, the end of Revamp 1, and these
  decisions as the start of Revamp 2.

---

## [3.115.0] - 2026-09-14

### Frontend

- **Tier pieces count against the right tier.** When the next tier set is
  added, each raider's tier-piece count (Sync Roster Tier Counts, which
  weights tier-token loot priority) now checks their gear against the season
  being generated only. Before, with two tiers set up, it could check against
  last tier's pieces (#1108).
- **The Priority tab warns when a season has no tier tokens set up.** Until
  a new tier's tokens are added, it says so, and names the season, instead of
  tier weighting quietly doing nothing. It says "could not check" when the
  setup could not be read, rather than claiming nothing is set up.
- **Sync Roster Tier Counts refuses to run** when the season has no tier
  tokens, instead of writing 0 tier pieces over every raider's last count.

### Backend

- `tier_token_map` has a required `season` column (the season code, `MID2`
  for every existing row), and its key is per season, so a new tier's rows go
  in next to the old ones instead of replacing them.
  `generate_priority_order()` only treats a drop as a tier token for the
  season it is generating; no result changes on today's data.

### Project

- `scripts/generate-tier-token-map-sql.js` stamps each row with a `SEASON`
  constant, and `docs/updating-fetch-items-for-new-tier.md` has a new section
  on seeding a tier's tokens: add rows, never replace the last season's, and
  what the Priority tab shows until they are in.
- Decision logged in `docs/database-decisions.md`.

---

## [3.114.2] - 2026-09-14

### Project

- New runbook, `docs/app-preview.md`, for the new app's private preview:
  what a tester needs (an email on the allow list and their own Battle.net
  or Discord, no Cloudflare account), how to add and remove testers, the
  free plan's seat limit, how the preview is deployed and locked, and the
  sign-in problems found while setting it up. Linked from the README.
- The revamp time log records part 4 and the closing of the app shell
  (#1101).

---

## [3.114.1] - 2026-09-14

### Project

- The new app deploys to its own private preview, the last part of the app
  shell ([#1101](https://github.com/katogaming88/WGA-Raid-Hub/issues/1101)).
  Every merge builds `app/` and uploads it to the Cloudflare Pages project
  `wga-raid-hub-app`, after the migrations and functions, the same way the
  current site deploys. It is not linked from anywhere.
- The app has its own browser tests (`npm run test:app-browser`), run by the
  App workflow: WCAG 2.1 AA with axe on every screen in both themes with no
  allowed violations, no sideways scroll at 480px, a visible focus ring on
  every control, the dialog and the narrow-screen menu keeping and returning
  focus, and no motion when the system asks for less.
- Fixed in the app: closing the narrow-screen menu with Escape or the close
  button now returns focus to the menu button. A real browser ignores focus
  on the part of the page the open menu disables; the unit tests could not
  see that, the browser tests did.

---

## [3.114.0] - 2026-09-14

### Functions

- New `discard-empty-account`: removes the caller's own account, only when it
  is a Battle.net sign-in with nothing else on it. It exists for one case: a
  raider who already uses the site with Discord signs in to the new app with
  Battle.net first, which makes a second, empty account that Supabase can't
  merge. The account removed is always the one the caller's token belongs to,
  and the database refuses the delete if anything is attached to it.

### Project

- The new app has sign-in, the third part of the app shell
  ([#1101](https://github.com/katogaming88/WGA-Raid-Hub/issues/1101)). It is
  still not deployed anywhere.
  - **Sign in with Battle.net**, with Discord as a second button. The sidebar
    shows who is signed in, their role and main on the team they are
    viewing, and Sign out.
  - **Both logins on one account.** A Battle.net-only account is asked to
    connect Discord, since roles come from it; a Discord-only account is asked
    to connect Battle.net. Someone whose Discord already has an account gets
    "Use your Discord account", which removes the empty Battle.net sign-in,
    signs in with Discord, and connects Battle.net there.
  - **Roles loaded once** through `resolve_person()` and one `can()` check
    that pages ask. The Officer menu group and the officer pages open only for
    that team's officers, a site admin or a guild officer; everyone else gets
    a plain message instead of an empty page.
  - **Shared dialog and status messages**: one accessible dialog (focus moves
    in, stays in, returns; Escape closes) and one place for success, progress
    and error messages, with errors kept until dismissed.
  - Finding each person's characters from Blizzard is part 3b, with #942.

---

## [3.113.0] - 2026-09-14

### Frontend

- **Connect Battle.net.** The signed-in menu has a new Connect Battle.net
  button. The rebuilt site launching in January signs in with Battle.net, and
  connecting it now, while you're signed in with Discord, means either login
  opens the same account on launch day. Once connected, the menu shows your
  BattleTag. If that Battle.net account is already attached to a different
  login, a message says so instead of failing silently (#1157).
- The officer claims table on the Roster tab has a Battle.net column
  (Connected or Not yet) and a count, so officers can see who still needs to
  connect before the switch.

### Backend

- New `team_battlenet_connections(team_id)`: which of a team's members have
  a Battle.net login on their account. Officers, the team leader, site admins
  and guild officers only. It returns member ids, not Battle.net account
  details.

### Project

- Decision logged: the new app signs in with Battle.net, with Discord linked
  to the same account, tested end to end on the local stack first (#1101,
  #942, #1157).
- `npm run dev:battlenet` adds Battle.net sign-in to the local stack, and
  puts it back after a `supabase db reset` drops it. Local Supabase also
  accepts sign-ins returning to the new app's dev server, allows account
  linking, and can do real Discord sign-in when `supabase/.env` holds the
  secret. It stays off without one, so a stack with no secret still starts.

---

## [3.112.14] - 2026-09-14

### Project

- The build order across the milestones now lives on #1155, sorted by area
  and by priority with schema hardening first; #947 closed at 61 KB with two
  of its five milestones finished. README's Roadmap section and
  `docs/ROADMAP.md` point at the new issue, as the milestone descriptions
  already do.

---

## [3.112.13] - 2026-09-14

### Functions

- Every Edge Function now reports its own version. Each one answers an
  `X-WGA-Version` header on every response, so you can ask a function what
  release it is running instead of guessing from when it was last deployed.

### Project

- The deploy checks its own work: after deploying the functions a merge
  changed, it calls each one and fails the run if the version it answers is
  not the version that just shipped. A function that quietly did not reach
  production is now loud instead of invisible.
- A change to a shared function module redeploys the functions that actually
  import it, rather than every function that mentions the shared directory,
  and an import from a subdirectory is no longer missed.

## [3.112.12] - 2026-09-14

### Frontend

- The realm picker on the signup form and Add Player now includes The Scryers,
  plus other realms that were missing from the list (The Forgotten Coast, The
  Underbog, Sargeras, Ragnaros, Draenor, Warsong, and more).

## [3.112.11] - 2026-09-13

### Frontend

- A character name starting with an accented capital (e.g. Éleanor) is no
  longer rejected as "must start with a capital letter" on the signup form or
  Add Player.

## [3.112.10] - 2026-09-13

### Project

- The new app now reads from the database, part 2 of the app shell
  ([#1101](https://github.com/katogaming88/WGA-Raid-Hub/issues/1101)). Still
  not deployed anywhere.
  - Every address is looked up through `resolve_address()` (#1114): an
    unknown guild or team shows page not found, and a retired key or
    different capitals move to the current address, keeping the page.
  - The sidebar shows the guild's name, and the team switcher lists its
    active teams in team order (by id, not alphabetical); switching keeps the
    page you are on.
  - One shared data layer (TanStack Query) for every read. A failed read
    always shows an error box with the reason and a Retry button, and is
    reported through one function the hosted error tracker will plug into.
    Reads are cached across pages, so coming back to a page doesn't fetch it
    again.
  - Home shows the team's active roster count, the shell's first real read.
  - Which Supabase the app talks to is set per build: the local stack for
    `npm run dev`, the hosted project for `npm run build`.

## [3.112.9] - 2026-09-13

### Project

- Started the new app in `app/`, the first of four parts of the app shell
  ([#1101](https://github.com/katogaming88/WGA-Raid-Hub/issues/1101)). It is
  not deployed anywhere yet and changes nothing on the current site.
  - Vite, React and TypeScript (strict), with its own dependencies.
  - The chosen look as design tokens: blue brand, ember main button, solid
    badges, soft-slate light mode, Onest, in dark and light mode with a
    remembered toggle that follows the system setting until changed.
  - The frame: sidebar grouped Team / You / Officer / Guild, top bar with a
    breadcrumb, and a drawer on narrow screens. Page addresses follow #1100
    (`/g/<guild>/t/<team>/...`, officer tools under `/officer/`), with
    placeholder pages and a page-not-found page.
  - Accessibility from the start: a skip link, one heading per page, visible
    focus, reduced motion respected, a keyboard-safe drawer, 24px minimum
    targets, no text under 12px. A test checks every text color reaches 4.5:1
    on every surface in both modes; the few mockup colors that did not were
    adjusted in lightness only, listed in `app/src/styles/tokens.css`.
  - A new App workflow runs typecheck, lint, format, tests and a build on
    every PR that touches `app/`.

## [3.112.8] - 2026-09-13

### Frontend

- Your account's Discord identity now comes from the record Discord itself
  writes when you sign in, instead of a copy of it that the account could
  edit ([#1135](https://github.com/katogaming88/WGA-Raid-Hub/issues/1135)).
  Nothing changes for anyone signed in with Discord, which is everyone, and
  no roles or links needed repairing.

### Backend

- The database now answers "which Discord account is this" from that same
  record, in every place that asked: the two BoE raider reads, the finder
  stamped on a submitted find, claiming a character, looking a person up,
  and the four officer, team leader, guild officer and BoE manager grant
  tools, which also stopped guessing when more than one account could match.
  The trigger that links a grant to its holder on first sign-in now fires on
  that identity appearing rather than on the account row. The two guards
  shipped earlier today
  ([#1117](https://github.com/katogaming88/WGA-Raid-Hub/issues/1117),
  [#1118](https://github.com/katogaming88/WGA-Raid-Hub/issues/1118)) closed
  the two ways this could be used; this removes the reason they were needed
  ([#1135](https://github.com/katogaming88/WGA-Raid-Hub/issues/1135)).

### Functions

- The Contact form's report names the submitter from the same record, so a
  report can no longer be made to mention somebody else
  ([#1135](https://github.com/katogaming88/WGA-Raid-Hub/issues/1135)).

## [3.112.7] - 2026-09-13

### Project

- Every database function and view now has one file holding its current
  definition, under `supabase/definitions/`
  ([#1107](https://github.com/katogaming88/WGA-Raid-Hub/issues/1107)).
  Changing a function still takes a migration that repeats the whole thing,
  but the PR now also shows just the lines that changed (a one-line rule
  change in `generate_priority_order` reads as a 1-line diff instead of a
  337-line new file), and `git log` on a file is that function's history.
  `npm run db:definitions` regenerates them, and the Schema docs workflow
  fails a PR that forgot to. Supabase's declarative schema was tried first
  and not adopted; the spike is on #1107.

## [3.112.6] - 2026-09-13

### Project

- Added `docs/revamp-time-log.md`, a running record of roughly how long the
  website revamp ([#1109](https://github.com/katogaming88/WGA-Raid-Hub/issues/1109))
  takes: each piece of work with its time, split into Claude's build time and
  Kat's decisions, setup and review, with phase totals.

## [3.112.5] - 2026-09-13

### Backend

- Officer screens that load many rows are faster
  ([#1106](https://github.com/katogaming88/WGA-Raid-Hub/issues/1106)). The
  database used to re-check "what's this person's role?" separately for every
  row it returned; it now checks once per request. Measured on a copy of
  production data as a Phoenix officer: wishlists 127 ms to 5 ms, audit log
  45 ms to 2 ms, BiS demand report 42 ms to 2 ms, self-received items 10 ms to
  1 ms. Everyone sees exactly the same rows as before, and removing someone's
  role still takes effect immediately.

## [3.112.4] - 2026-09-13

### Backend

- Adding a signup from the **Pending Roster** tab now shows up in the Audit
  Log ([#1136](https://github.com/katogaming88/WGA-Raid-Hub/issues/1136)).
  The added character gets a "Player Added" entry, and on a main swap the
  archived character gets "Main Swap: Old Character Removed", naming what
  replaced it. Nothing was logged for these since the move off the
  spreadsheet in June, so the 57 adds made since then (16 of them main swaps)
  still have no entry and can't get one: nothing recorded who made them.

## [3.112.3] - 2026-09-13

### Project

- The RLS test suite runs its files one at a time
  ([#1115](https://github.com/katogaming88/WGA-Raid-Hub/issues/1115)). It ran
  one worker per file against a single database, and because most files write
  the same few seeded rows, Postgres would break the resulting lock cycle by
  killing one of them, failing whichever test happened to lose. It got worse as
  files were added and it depended on how many cores the machine had, so a green
  check in CI did not mean the suite passed locally. Costs about 11 seconds.

## [3.112.2] - 2026-09-13

### Backend

- Signing up with an email address can no longer inherit somebody else's officer
  role ([#1118](https://github.com/katogaming88/WGA-Raid-Hub/issues/1118)). When
  an account is created, the site links it to any roster entry or admin grant
  already waiting on that person's Discord id. It matched on a field the new
  account itself supplies, so an account made with an email address and someone
  else's Discord id was handed their place and whatever it carried. Only an
  account created by signing in through Discord links anything now. Nobody's
  existing access changes: every account on the site was made that way.

### Project

- `npm run dev:login -- --discord-id <id>` mints its local account as a Discord
  signup, so the grant rows still bind under the new rule. The route needs
  `psql` now, which the persona route does not, and it reuses an account the
  stack already holds instead of minting a second one.

## [3.112.1] - 2026-09-13

### Backend

- Claiming a character can no longer take somebody else's place on a team
  ([#1117](https://github.com/katogaming88/WGA-Raid-Hub/issues/1117)).
  `claim_character()` finds the caller's roster entry by their Discord id when
  no account link exists yet, and that id is read from a field the account
  itself can change, so it was possible to be handed an entry that already
  belonged to another person, along with whatever role it carried. The claim is
  now refused when the entry it finds is already linked to a different account.
  Claiming an entry that nobody holds yet is unchanged: that is how a name
  imported from the Discord Claims sheet gets picked up by its owner, and how a
  first claim works for everyone else.

## [3.112.0] - 2026-09-13

### Backend

- Characters stay linked to their person after a main swap
  ([#941](https://github.com/katogaming88/WGA-Raid-Hub/issues/941)). Adding a
  swapped signup to the roster used to clear the Discord link on the old
  character, so its BoE finds, loot and attendance could no longer be traced
  back to anyone. The link now stays, and the old character still can't be
  edited as the raider's own: wishlists, RSVPs, the bonus roll target and the
  other self-service actions only work on their active character.
- Relinked the five archived Phoenix characters behind 8 BoE finds that showed
  no finder (Fluphie, Razuvious, Xyorill, Inquizical, Flamess) to their
  current raiders. All 8 now resolve to the person who found them.
- A character name that differs only by spaces or capitals ("Area 52" vs
  "Area52") is now one character per team. The two archived pairs that had
  already split in two (Fxd, Adrestia) are merged, with their loot kept.
  Re-adding a signup under either spelling brings the archived character back
  instead of making a second one.
- Reviving an archived character for a signup moves its link to the person
  who signed up, if it still pointed at someone else.
- Added `resolve_person()`: everything known about one Discord account
  (roles, BoE manager, and each team's characters, archived included), for
  the person themself, officers of their teams, guild officers and site
  admins.

### Frontend

- The officer **Add Player** form finds an archived character regardless of
  spaces or capitals in its name, and brings it back instead of failing.
- Sign-in landing, the team picker and the "claimed on another team" prompt
  ignore archived characters, now that those keep their link.

## [3.111.0] - 2026-09-13

### Backend

- Added the database side of the new app's page addresses
  ([#1114](https://github.com/katogaming88/WGA-Raid-Hub/issues/1114)), decided
  in [#1100](https://github.com/katogaming88/WGA-Raid-Hub/issues/1100).
  Nothing on the current site uses them yet.
  - A **`guilds`** table, with WGA as its one row (key `wga`), and every team
    now belongs to it (`teams.guild_id`).
  - A team's **slug is its address key** and is unique within its guild
    rather than site-wide. Guild and team keys must be lowercase letters,
    digits and hyphens; a new one gets a random 8-character code unless a
    site admin names it.
  - Every player has a **`url_code`**, a random 8-character code that is
    issued once and can't be changed, so a shared profile link keeps working.
  - Renaming a guild or team key keeps the old one in **`retired_url_keys`**,
    so links already posted in Discord still find the right page.
  - **`resolve_address()`** turns an address's keys into the guild, team and
    player they point at, and says when the address used an old key or
    different letter case so the app can redirect.
  - `admin_create_team()` puts a new team in the guild, and refuses to guess
    once there is more than one guild.

### Project

- The seed data links its teams to the guild. The backup coverage map lists
  the two new tables, corrects the table count (46), and names the seven
  tables still missing from the map for
  [#699](https://github.com/katogaming88/WGA-Raid-Hub/issues/699).

## [3.110.1] - 2026-09-13

### Frontend

- Fixed **My Profile** in the nav dropdown on the officer dashboard reloading
  the dashboard instead of opening your profile on wgaraidhub.com. It built
  the public page's address by replacing `officer.html` in the current path,
  and Cloudflare Pages serves that page as `/officer`, so there was nothing to
  replace. It now links to the public page directly, which works on both the
  new address and the old github.io one.

## [3.110.0] - 2026-09-13

### Functions

- The three webhook posters (`boe-webhook`, `boe-sold-webhook`,
  `contact-webhook`) now send every Discord post where the function is
  running says it should
  ([#1081](https://github.com/katogaming88/WGA-Raid-Hub/issues/1081)). One
  shared module, `supabase/functions/_shared/discord-destination.ts`, reads
  the platform's `SUPABASE_URL`: on the production host a post goes to the
  live channel exactly as before, and on any other host (a local stack, a
  preview, a restore under a new ref) it goes to `DISCORD_TEST_WEBHOOK_URL`
  marked `[local]` with nobody pinged, or is skipped naming that variable
  when it is unset. A developer's stack can no longer post through those
  three into a channel a team operates in, whatever its `.env` holds, and
  nobody edits that file per session any more; `discord-bot-webhook`
  forwards to a bot process over its own protocol and stays outside the rule
  until #959. Production posts are unchanged byte for byte. Each poster logs
  `discord destination <key>: <source> via <name>` once per post Discord
  took, and a skip with a reason logs a warning; never the URL. A misspelt
  destination key is a type error, and a prototype name is unknown rather
  than a post.

### Project

- `tests/edge/_shared/discord-destination.test.ts` pins the resolver (the
  registry and its chains, the production rows, the local rows, the skip
  reasons, the unknown and prototype keys); the sold suite gains the local
  post, the local skip and a bare local preset posting. The harness has one
  env knob: `production(values)` and `local(values)` in the corpus are each
  a complete env for their stack, and a bare `testDeps()` still runs as
  production, so every earlier case keeps its meaning.
  `tests/ci/functions-webhook-destination.test.js` takes its policed names
  from the registry, fails on any of them anywhere in a function outside the
  module, and pins the production host against `js/common.js`;
  `edge-functions.yml` runs the function guards on a functions change, which
  no workflow did before. Seven mutations, six killed; the seventh edits the
  guard's own inputs, which review owns. Rehearsed on the local stack: three
  posts to the sink under `[local]`, none to a live name, three skips with
  the test webhook unset, the info line after Discord's answer and the warning
  on the skip. `.env.example` carries `DISCORD_TEST_WEBHOOK_URL` as the one
  local variable; section 11 of the local dev doc, CONTRIBUTING, the setup
  guide and the restore runbook's step 8 carry the rule. The production secret
  named `DISCORD_TEST_WEBHOOK_URL` stays set: unread on the production host,
  it is where a restore or preview would post, marked `[local]`.

## [3.109.1] - 2026-09-13

### Project

- Every merge to main now also uploads the built site to Cloudflare Pages
  (project `wga-raid-hub`), the host the site is moving to (#1099). It is a
  new job in the Deploy workflow that reuses the GitHub Pages build and runs
  only after the migrations and functions, so the site still never goes live
  ahead of the database. GitHub Pages keeps serving everyone until the
  rebuild's cutover. The job creates the Cloudflare project on its first run
  and skips itself with a notice until the `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` secrets are set.

## [3.109.0] - 2026-09-13

### Frontend

- The notification bell's **Clear read** now remembers what you cleared on
  your account instead of in this browser, so cleared notifications stay
  cleared on another device and after a character rename. Anything this
  browser had already cleared is carried over once, the first time the bell
  loads, so nothing you cleared comes back.
- The "I don't have a character yet" choice on the claim prompt is saved to
  the same per-account store. It behaves the same as before, except that it
  now clears itself once the account claims a character.

### Backend

- Added `account_preferences`, one per-account store for "remember this for
  me" settings (#940), replacing a table per flag. One row per account, team
  and key, with `team_id` null for guild-wide keys; a CHECK lists the allowed
  keys and pins which are guild-wide and which are per team. Each account
  reads and writes only its own rows. It starts with two keys:
  `no_character_dismissed` (guild-wide, moved from `no_character_dismissals`)
  and `notifications_cleared_through` (per team, previously browser-only).
- `no_character_dismissals` is dropped. Its rows moved across, except those for
  accounts that have claimed a character since dismissing the prompt, which is
  11 of the 12 on production: nothing ever cleared that table.
- Linking a character to an account now clears that account's
  `no_character_dismissed` key, through a trigger on `players` so every path
  that sets the link is covered: `claim_character()`,
  `add_signup_to_roster()`'s main swap, and any future one.

## [3.108.1] - 2026-09-13

### Frontend

- Fixed Priority List Conflicts' **Dismiss all** failing with a 409 for
  same-boss conflicts. When one raider held #1 on the same items behind one
  boss on both Hero and Myth, both rows were given the first matching item's
  track, so the bulk insert sent the same dismissal twice and the unique key
  rejected the whole same-boss batch. The same mix-up meant dismissing either
  of those rows one at a time silently hid both. Each group now carries its
  own track straight from the grouping step.

## [3.108.0] - 2026-09-13

### Frontend

- Priority List Conflicts banner gains a **Dismiss all** button at the top of
  the expanded list, clearing every live stale-after-Heroic and same-boss
  conflict in one confirm instead of one click per row. The "N dismissed"
  list gets a matching **Restore all**, scoped to the team and season in view.
  Each writes one bulk insert/delete per dismissal table; if one table's write
  fails, only the other's rows change in the banner.

## [3.107.1] - 2026-09-13

### Backend

- Indexed the self-received lookup behind `priority_order_live_first_prios`, which
  had been timing out (57014) for signed-in officers and silently killing
  Priority Edit's per-row fairness flag -- the blue triangle on the #1 row
  reading "Holds N other #1 priorities" -- along with the "#1 Priorities Held"
  summary and the two views built on top of it. The view re-scanned
  `self_received_requests` once per candidate row -- ~19k row visits for a
  query returning 160 -- and no index matched that probe. Read as
  `claude_readers` that costs nothing (constant read rules); read as an
  officer every visit evaluates SECURITY DEFINER read rules, which is what
  blew the statement limit. Measured on restored production data as a team-1
  officer: **1279.9ms -> 1.05ms** for the fairness flag's query, and
  **1329.8ms -> 1.12ms** for the summary's. No migration ever created this
  index -- not a regression, it simply never existed, and the view only
  crossed the limit as `self_received_requests` grew from 3 rows in July to
  152 in September. The sibling probe against `rclc_loot` is deliberately
  left unindexed: it plans as a single hash build, not a per-row scan, so an
  index there is never chosen and would only cost on every loot import.

### Frontend

- Priority Edit's fairness-warning fetch logs a failed read instead of
  returning silently, so the next breakage of this shape is visible rather
  than presenting as a feature that quietly stopped appearing.

## [3.107.0] - 2026-09-13

### Backend

- Equipped gear now records its real upgrade track, read from the item's own
  bonus IDs, instead of guessing it from item level. The guess could not
  work: the tracks overlap by design (Hero 6/6 and Myth 2/6 are both ilvl
  321), so with this guild's Myth floor of 318 every fully-upgraded Hero item
  read as Myth. Measured against the live roster, only 351 of 712 items were
  classified correctly -- 286 Hero items read as Myth and 75 Champion items
  as Hero, with 53 of 54 raiders holding at least one wrongly-"Myth" piece.
  Because the priority generator removes a candidate outright when it thinks
  they already own the item on Myth, that had been silently pulling people
  off lists they belonged on. New `track_bonus_ids` lookup table (seeded per
  tier, appended never edited), and `player_equipped_gear` keeps the raw
  `bonus_list` so tracks can be re-derived without a re-sync.
- `generate_priority_order()`'s equipped-slot factor now grades in three
  steps by that real track -- Myth in the slot 0.92, Hero 0.96, Champion or
  lower (or an empty slot) no penalty -- rather than a single item-level
  threshold test. Rings and trinkets grade off the **lower** of their two
  slots, so someone wearing one Myth and one Champion trinket still counts as
  wanting a trinket; the old check took the better of the two. Weapons stay
  single-slot, since whether main hand and off hand are a pair depends on
  dual-wielding, which the schema can't know.

### Functions

- `blizzard-gear-sync` reads each equipped item's `bonus_list` from the
  Blizzard API and resolves the track through `track_bonus_ids`. The
  item-level comparison survives only as a fallback for gear carrying no
  track bonus ID at all (crafted, Timewarped and similar).

## [3.106.1] - 2026-09-13

### Backend

- Fixes 3.106.0's equipped-item exclusion, which never actually excluded
  anyone: it compared `player_equipped_gear.item_id` (Blizzard's real
  `wow_item_id`) directly against `p_item_id` (this app's own `items.id`
  catalog key) -- two different id spaces that only ever look alike by
  coincidence. Confirmed live: Soulcialist had Gebbo's Bottomless Bag
  equipped and still ranked for it. Now resolves through `items.wow_item_id`
  before comparing.

## [3.106.0] - 2026-09-13

### Backend

- `generate_priority_order()`'s existing-item exclusion now also checks
  `player_equipped_gear`, not just `rclc_loot` and approved
  `self_received_requests` -- a raider with the exact item equipped but no
  logged loot-council award or self-received report (most commonly a
  self-received drop nobody remembered to log) no longer keeps getting
  ranked for it. Resolves through `tier_token_map` (token -> resolved class
  item) so a tier token's wishlist entry still matches the raider's actual
  equipped, class-specific piece. Requires a team's `player_equipped_gear`
  sync to have run and, for the has_myth/has_hero split, an officer-set
  `trackIlvlThresholds` -- same no-op-without-config behavior the existing
  equipped-slot-ilvl multiplier already has. Independent of and additive to
  that multiplier, which only ever compares ilvl-vs-threshold, never
  item_id.

## [3.105.1] - 2026-09-12

### Frontend

- The Scoring tab's "Refresh from WCL" gains a per-refresh metric picker
  (Ilvl Bracket % / Overall %) instead of always scoring on ilvl bracket
  percentile -- bracket %'s comparison pool grows as the tier goes on (few
  players share an ilvl bracket early, many by the end), so the same
  performance can score lower late in a tier purely from pool size, not
  play. Overall % samples the whole logged playerbase instead, at the cost
  of folding gear level back into the score. Officers pick whichever fits
  the moment rather than a saved team setting.

### Functions

- `wcl-sync`'s `refreshPerformance` accepts a `scoringMetric` request field
  (`'bracket'` | `'overall'`, default `'bracket'`), switching between WCL's
  `bracketPercent` and `rankPercent` fields per pull before they're averaged
  into Recent/Trend/Best.

## [3.105.0] - 2026-09-12

### Functions

- Removed smoke mode from `boe-webhook` and `contact-webhook`
  ([#1086](https://github.com/katogaming88/WGA-Raid-Hub/issues/1086),
  superseding #1007). The mode existed to prove a deploy without a raider
  seeing a test post, back when function deploys were by hand and a local
  run could reach a team's channel; a merge now deploys behind the gates
  (#1083) and a local stack is about to post to the test webhook on its own
  (#1081), so production keeps no test mode. The `smoke` body field, the
  `x-cron-secret` check, the `[smoke]` marker and the test-webhook branch
  are gone from both posters, and `boe-webhook` claims its row on every
  post. A request that still carries `smoke: true` is an ordinary post from
  here: the field is ignored, as it was before #956. Both functions redeploy
  with this merge; `DISCORD_TEST_WEBHOOK_URL` is read by nothing deployed
  after it.

### Project

- `.env.example` drops the test webhook and the smoke sentences, and the
  setup guide and section 11 of the local dev doc lose the smoke curls;
  posting by hand is now the same curl the site sends.

---

## [3.104.4] - 2026-09-12

### Frontend

- The Priority tab's ranked-list rows and BiS pool no longer show a
  redundant `N` (Champion/Normal) badge next to `H`/`M` (Heroic/Mythic) --
  `generate_priority_order()`'s Mythic-track multiplier already treats
  `has_hero` as dominant over `has_champ` once both are true (the same
  0.85x either way), so showing both implied a scoring distinction that
  doesn't exist.

## [3.104.3] - 2026-09-12

### Project

- A merge deploys the Edge Functions it changed
  ([#1083](https://github.com/katogaming88/WGA-Raid-Hub/issues/1083), the
  functions half of #1050). `deploy.yml` gains a `functions` job between
  the migrations and the site: `git diff` over the push's range through
  `scripts/ci/functions-to-deploy.js` picks the changed functions (a
  `_shared/` change picks its importers, a `config.toml` change picks all),
  `supabase functions deploy` runs per name with a token held under
  `SUPABASE_EDGE_FUNCTIONS_DEPLOY_TOKEN`, and the site deploys only after.
  `discord-bot-webhook` is held by name until #959, since `main` needs
  secrets production does not have. A `functions` input on
  `workflow_dispatch` redeploys by hand (`all`, or names), the run summary
  lists the versions, and a failure posts the migrations job's Discord
  embed shape. The CLI pin moves to 2.117.0 in both jobs, the first release
  that accepts the `sbp_v0` token format. From here on a function PR that
  introduces a secret name sets it before the merge, since the merge is the
  deploy.

## [3.104.2] - 2026-09-12

### Functions

- `wcl-sync` refuses a `zoneId` or `teamId` that is not a positive integer
  before it reads anything, as `Invalid zoneId` / `Invalid teamId`, and
  builds every WarcraftLogs query literal through a helper: report codes
  are quoted with `gqlString()` at all six sites and zone and guild ids go
  through `gqlInt()`, in `wcl-progression-sync` too
  ([#1013](https://github.com/katogaming88/WGA-Raid-Hub/issues/1013)). The
  whole request body is now validated ahead of the officer gate; the
  messages a blank field or an unknown action gets are unchanged, and
  every refusal is still the 200 `{ success, error }` body the tabs show.
  Both functions are redeployed after this merges.

### Project

- `supabase/functions/_shared/` exists, holding `gql.ts`, the first module
  two functions share; `wcl-sync` takes the entry half of the testable
  shape (`index.ts` serving `handle(req, deps)` from `handler.ts`, with
  `request.ts` for the body) and 27 cases under `tests/edge/` pin the
  builders, the parsing and every refusal ahead of the gate.
  `tests/ci/functions-gql-literals.test.js` fails on any bare `${zoneId}`,
  `${guildId}` or `${reportCode}` in a function, and
  `tests/ci/functions-config.test.js` reads the function list by the CLI's
  own slug rule so `_shared/` is not taken for a function.

## [3.104.1] - 2026-09-12

### Functions

- `boe-sold-webhook` is split into modules so it can be tested without a
  server ([#1006](https://github.com/katogaming88/WGA-Raid-Hub/issues/1006)):
  `index.ts` serves `handle(req, productionDeps())` and nothing else,
  `handler.ts` holds the gate, the reads and the response codes over a named
  `SaleDb` interface, `format.ts` holds the text of the post, and `deps.ts`
  is the supabase-js side. Every line of behaviour moved rather than
  changed: the post's content and `allowed_mentions` were pinned by running
  the pre-split code over the test rows before the split, and 34 cases hold
  it there. The function is redeployed after this merges so production runs
  the split bundle rather than the old one.

### Project

- The Edge Functions have a test harness and CI runs it
  ([#1006](https://github.com/katogaming88/WGA-Raid-Hub/issues/1006), the
  first PR of #928 Stage 2). `deno task test` runs `tests/edge/` with no
  permission granted and no prompt, so a test that reaches the network or
  the environment fails; the Edge Functions workflow runs it beside
  `deno check` and `deno lint`, Prettier and `deno lint` cover the new
  directory, and the gate test asserts the four files agree.
  `tests/edge/_support/` holds the corpus, a recording fetch and an
  in-memory db with a call log; `tests/edge/boe-sold-webhook/` is the worked
  example. CONTRIBUTING gains a "Testing Edge Functions" section with the
  shape a testable function takes, the five test layers and the
  conventions.

## [3.104.0] - 2026-09-12

### Frontend

- Rejecting a self-received item request can carry an officer note, same
  pattern as the M+ exclusion and BiS request reject flows (`tab-mplus.js`'s
  `confirmRejectMPlusExclusion`): the Reject button swaps in an optional
  reason field, shown to the raider in their notification and kept on the
  row for the Recent decisions list.

### Backend

- `self_received_requests` gains an `officer_notes` column, matching the
  column `bis_requests` and `mplus_exclusion_requests` already carry for the
  same purpose.

## [3.103.3] - 2026-09-11

### Functions

- Five functions take a type-only correction so they pass the new check
  ([#928](https://github.com/katogaming88/WGA-Raid-Hub/issues/928)):
  `blizzard-gear-sync`, `boe-webhook`, `upload-bio-photo`,
  `wcl-progression-sync` and `wcl-sync` typed their Supabase client as
  `ReturnType<typeof createClient>`, which resolves to a client whose every
  table row is `never`; they now say `SupabaseClient<any>`, which is what
  `createClient()` already infers. `wcl-sync` is also reformatted to the
  repo's Prettier style, and the header comments of `blizzard-gear-sync` and
  `wcl-progression-sync` no longer say to deploy with `--no-verify-jwt`,
  since `supabase/config.toml` has carried that setting since 3.99.1 (#958).
  Nothing behaves differently and none of the five was redeployed.

### Project

- Edge Functions are gated in CI
  ([#928](https://github.com/katogaming88/WGA-Raid-Hub/issues/928), Stage 1).
  A new workflow runs `deno check` over every `supabase/functions/*/index.ts`
  and `deno lint` over the directory on each PR that touches them, pinned to
  the Deno release installed locally, with `deno.jsonc` at the repo root
  carrying the frontend's typing stance. Prettier's `format` and
  `format:check` now cover the functions, and the Lint workflow runs on their
  changes. Before this nothing in CI parsed a function, so the first
  execution of a change was in production.

## [3.103.2] - 2026-09-11

### Frontend

- The Requests tab's Recent decisions list gets a search box, filtering by
  player, item, source, or note, so a specific approval or rejection doesn't
  need a scroll through every decision on the team.

---

## [3.103.1] - 2026-09-10

### Project

- Section 12 of the local dev walkthrough no longer sends a reader looking for
  a token that does not exist
  ([#1064](https://github.com/katogaming88/WGA-Raid-Hub/issues/1064)). The
  AWS CLI profile name is introduced as a label you choose on your own
  machine, unrelated to the token's name in Cloudflare, before the first
  command that uses it; the list of who can reach the bucket is replaced by
  how access works, one read-only token per person; and the bucket owner's
  own case is written down: mint yourself a bucket-scoped read-only token and
  hold it in a profile like anyone else, never the account credentials or the
  read-write token. The section's count of what the seeded stack holds (six
  players across four teams since 3.103.0) is corrected in the doc and in the
  two comments that repeat it.

## [3.103.0] - 2026-09-10

### Project

- One persona vocabulary on both local stacks
  ([#1065](https://github.com/katogaming88/WGA-Raid-Hub/issues/1065)).
  `npm run db:snapshot` now mints, from the restored teams table, an officer,
  a team leader and a raider per team plus `admin`, `guild-officer` and
  `boe-manager`: each a real grant bound to a synthetic account, and each
  raider owning a character of its own, so a PR can be rehearsed on
  production data as any role without signing in as a real person. The seed
  names its people the same way (`phoenix-officer`, `phoenix-raider`,
  `hellfire-officer` and so on), so a name means the same person after a
  reset and after a snapshot. `npm run dev:login` with no name lists who the
  running stack holds, and a name it does not hold is refused instead of
  minting an account that signs in with no access. `--discord-id` is
  unchanged. The seed now carries all three people for each of production's
  four teams plus a boe-manager, so it offers exactly the names a snapshot
  mints.

## [3.102.0] - 2026-09-10

### Project

- `npm run db:snapshot` loads the nightly production backup into the local
  stack, so a migration can be rehearsed against the data production actually
  holds rather than against a 27-row seed
  ([#1056](https://github.com/katogaming88/WGA-Raid-Hub/issues/1056)). It picks
  the newest dump out of R2, resets to the newest migration that had merged
  when the dump was taken, empties and reloads every table in `public`, clears
  the links into `auth.users` so a local sign-in can bind to a real person's
  rows, then runs the branch's own migrations on top. `--plan` prints the steps
  and runs nothing. It needs a read-only bucket token, and the result is
  production data on the machine: the next reset wipes it and the downloaded
  file is deleted as soon as the restore succeeds.
- Section 12 of the local dev setup doc covers who can reach the bucket and how
  a token is granted, the one-time profile setup that keeps the account id off
  every command line, signing in with a real Discord id once the seeded
  personas are gone, and the four ways it fails with what to do about each.
- The local dev doc now names the AWS CLI and a Postgres client 17 or newer as
  prerequisites, since the snapshot needs both and neither was listed anywhere.
  Section 12 is marked optional, says what the run actually does when a tool or
  a credential is missing, and no longer claims the nightly backup lands at
  10:00 UTC: GitHub starts it between 13:13 and 15:28, measured over eight
  consecutive days, so before mid-afternoon UTC the newest dump is the previous
  day's. The backup runbook and the workflow header carried the same wrong time.
- The backup runbook named an AWS CLI profile (`wga-backup-ro`) that does not
  exist, so its two commands failed for anyone following them. It now names the
  real one and relies on the endpoint set on that profile rather than repeating
  the account id.

## [3.101.3] - 2026-09-10

### Functions

- `supabase/functions/.env.example` gained the `BOT_WEBHOOK_URL` and
  `BOT_WEBHOOK_SECRET` pair that `discord-bot-webhook` has read since #991, and
  a header pointing every webhook variable at the local sink for a rehearsal
  ([#1055](https://github.com/katogaming88/WGA-Raid-Hub/issues/1055)). Nothing
  deployed and no function changed: that file is only ever read by
  `supabase functions serve`.

### Project

- The local stack no longer calls production
  ([#1055](https://github.com/katogaming88/WGA-Raid-Hub/issues/1055)). Four
  migrations schedule `pg_cron` jobs whose command carries the production
  functions URL, and every `supabase db reset` recreated them, so any developer
  machine and every CI run called production on a schedule. Measured on one
  machine forty minutes after a reset: ten calls, every one refused 401 because
  the local Vault holds no secret. The seed now switches all four off after the
  fixtures. The jobs stay in the catalog, because that schedule is
  production's, and production itself is untouched, since the seed runs only on
  a local or CI reset.
- `npm run dev:sink` catches what the Edge Functions would have posted to
  Discord, printing each body and answering 204 the way an incoming webhook
  does, with `-- --status 500` for the refusal paths. It means a poster can be
  rehearsed without a webhook URL that reaches a channel a team operates in.
- Section 11 of the local dev setup doc covers running the functions against
  the local stack: pointing the webhook variables at the sink, what
  `verify_jwt` decides per function, a smoke-mode post, firing a cron function
  by hand now that the schedule is off, and the Kong restart that cures a fresh
  serve answering nothing.

## [3.101.2] - 2026-09-10

### Project

- A walk-through for rehearsing a migration PR before it merges
  ([#1054](https://github.com/katogaming88/WGA-Raid-Hub/issues/1054)). Section
  10 of the local dev doc is four commands from a new migration file to the site
  on `localhost:3000` signed in as a seeded persona, then what to regenerate
  before the PR, what the PR's own checks run for you, what its ledger check
  means, why pushing to production by hand first can block every deploy, and the
  two local failures a reset cures.

## [3.101.1] - 2026-09-10

### Project

- Anyone working on the site can now sign in to their local copy as one of six seeded people
  ([#1053](https://github.com/katogaming88/WGA-Raid-Hub/issues/1053)): an officer, a team leader,
  a raider, a site admin, an officer on the second team, and a guild officer. `npm run dev:login`
  prints a link that signs the browser in. Until now the only way in was a real Discord login
  against the live site, so a page could be looked at locally but never used as anybody.
- The same command reaches any Discord id rather than only the six, which is what will let a
  restored copy of real data be clicked through as the person it belongs to.
- Two existing tests were repaired rather than adjusted. Both described how the site behaves for
  somebody with no Discord identity and leaned on the seeded raider being one, which this change
  ended. One of them kept passing for a different reason than it was written for, which is the
  worse half. They now set up that person themselves.

## [3.101.0] - 2026-09-10

### Frontend

- The site can now be run against a local copy of the database
  ([#1052](https://github.com/katogaming88/WGA-Raid-Hub/issues/1052)). Pages served from
  `localhost` talk to the local development stack instead of the live one, so a change to the
  database and the page that goes with it can be looked at together before either reaches anyone.
  Nothing about the deployed site changes: it decides purely on the address it is served from, an
  exact match on two names, and there is no setting or link that can point a page on the real
  domain somewhere else.
- `npm run serve` opens the site at `localhost:3000` for that purpose, reusing the small file
  server the accessibility tests already run rather than adding a second one.

## [3.100.1] - 2026-09-09

### Project

- Merging a pull request now applies its database changes and publishes the site in one run,
  in that order ([#1050](https://github.com/katogaming88/WGA-Raid-Hub/issues/1050)). The site
  used to go live about forty seconds after a merge while the matching database update stayed a
  separate step someone ran by hand afterwards, so for a few minutes the live site could ask the
  database for things it did not have yet, and that showed up as scattered errors on whichever
  features happened to need the new part. The new workflow applies the database changes first and
  publishes only if they succeeded, so that gap cannot open. If the database step fails, the site
  keeps serving the previous release and the run says so in Discord.
- Two consequences worth knowing. A merge now takes a minute or two to reach the site rather than
  about forty seconds, and the deploy notification credits the automation rather than whoever
  merged. Applying SQL by hand in the Supabase dashboard leaves the migration record behind, and
  that already failed a check; from now on it also stops the site deploying until the record is
  repaired.
- The migration check on a pull request was rewritten to match, since a change that is committed
  and not yet applied is now what every database pull request looks like before it merges. It
  still fails the cases that would make the merge deploy nothing, and the strict version runs
  during the deploy itself.

## [3.100.0] - 2026-09-09

### Backend

- The database can say which version of itself it is
  ([#969](https://github.com/katogaming88/WGA-Raid-Hub/issues/969)). A new `app_version()` call
  returns the newest applied migration and how many have been applied, readable by anyone the
  site serves, signed in or not. The site deploys the moment a change merges, while the matching
  database update is a separate step someone runs by hand, so until now a page could not tell
  whether the database behind it had caught up: the gap showed as scattered errors on whichever
  features happened to need the new part. This is the fact the boot check in
  [#970](https://github.com/katogaming88/WGA-Raid-Hub/issues/970) will compare against. The
  underlying record stays private, and a test asserts that in the same breath as the call: the
  new call answers one question, it does not open the table behind it.

## [3.99.1] - 2026-09-09

### Project

- The five Edge Functions that run without Supabase's sign-in check now record that in
  `supabase/config.toml` ([#958](https://github.com/katogaming88/WGA-Raid-Hub/issues/958)). They
  have no signed-in caller to check: two are run on a schedule by GitHub, two by the database
  itself, and one relays notifications from the public forms. Each does its own check instead.
  Until now that setting lived only in a comment in four of their files, so deploying the
  functions without naming one would have switched the check on for all five and left every one
  of them refusing the callers it exists for. Deploying by name was the workaround; it is no
  longer needed.
- The roadmap page now points at the milestones, at the issue holding the build order across
  them, and at this changelog. It still described the Google Apps Script backend retired in July,
  and all six of its open items were closed issues.
- Two docs corrected in passing: the setup guide credited two bot secrets to Apps Script, and the
  contributor guide's file map was missing two Edge Functions and had a third filed as scheduled
  when an officer triggers it.

## [3.99.0] - 2026-09-09

### Frontend

- The profile card's **BiS Source** and **BiS List** sections show an "Updated X ago" line
  ([#290](https://github.com/katogaming88/WGA-Raid-Hub/issues/290)), so an officer can see at a
  glance whether a raider is keeping that specific section current instead of one blended
  last-updated figure that could hide which thing actually went stale. It sits on its own line
  under each header rather than crowding in beside the existing completion/tier/sync badges those
  headers already carry. BiS List reflects only self-received-marking activity -- wishlist
  completeness already has its own signal on the officer dashboard's Incomplete Wishlists banner,
  so it isn't folded in here. BiS Source reads its own dedicated column so an unrelated officer
  edit elsewhere on the player row can't make the link look fresher than it is.

### Backend

- `self_received_requests` gets an `updated_at` column and trigger, matching every other request
  table ([#290](https://github.com/katogaming88/WGA-Raid-Hub/issues/290)). The trigger fires on
  insert as well as update -- `submit_self_received()` auto-approves most requests in the same
  insert that creates the row, and that auto-approved self-mark is exactly the BiS List activity
  the signal exists to catch, not just the rarer officer approve/reject of a request that needed
  review. `players` gets a dedicated `bis_link_updated_at`, separate from the generic
  `players.updated_at` that already bumps on unrelated officer edits (bench/trial toggles, etc.)
  and would have made a BiS-source staleness signal meaningless.

## [3.98.1] - 2026-09-09

### Backend

- The import library's JSON helper takes a list as a list now
  ([#1012](https://github.com/katogaming88/WGA-Raid-Hub/issues/1012)). It used to turn one into a
  numbered object, so routing an item's stat columns through it would have stored
  `{"0": "Critical Strike"}` where every page reads a plain list, and an item confirmed to roll
  none of the tracked stats would have been stored as an empty object rather than an empty list.
  The same library also refuses a blank spreadsheet timezone instead of quoting it as nothing,
  which would have left every imported timestamp empty instead of failing where someone would see
  it.

### Project

- The offline SQL generators build their statements through one shared set of quoting rules
  ([#1012](https://github.com/katogaming88/WGA-Raid-Hub/issues/1012)). These are the scripts that
  turn a spreadsheet export, a hand-edited item list or a copied Wowhead table into a file an
  officer pastes into the database each raid tier. Three of them carried their own private copy of
  the rule for quoting text, and four dropped item ids straight in, so a stray character in a
  pasted column could reach the generated file and a typo in a hand-filled column could be applied
  as though it were data. An id that is not a number now stops the run and names itself before
  anything is written, and each generator has its first tests. On clean input the generated files
  are unchanged.

## [3.98.0] - 2026-09-09

### Frontend

- New officer-only **Reassign** sub-tab on the Loot tab ([#1029](https://github.com/katogaming88/WGA-Raid-Hub/issues/1029)):
  pick a player, see their raid-awarded loot, and reassign a specific item to a different roster
  player -- for when loot council awarded it to one raider and it was then traded in-game to
  someone else. No new RPC or migration: `rclc_loot` already has a full officer RLS write policy,
  so this is a plain client update plus an audit log entry, the same pattern already used for
  correcting an attendance report's exclusion flag. Received badges elsewhere are computed live
  from `rclc_loot`, so the correction shows up everywhere else the next time that data loads.

## [3.97.8] - 2026-09-08

### Project

- Supabase's own security linter now runs on every pull request that changes the database
  ([#1011](https://github.com/katogaming88/WGA-Raid-Hub/issues/1011)), against the schema those
  changes build rather than against anyone's local copy. It looks for the shapes that quietly widen
  access: a table published without its access rules, a view that reads with its owner's permissions
  instead of the viewer's, a function that stops pinning where it looks names up. Anything it finds
  fails the build unless the project has already reviewed and accepted it, and the four accepted
  findings are listed in one file with the reason for each. The entry covering a specific object
  fails the build once that object is gone, so a fix takes its own exception with it and a run that
  came back empty cannot be mistaken for a clean result. A weekly job runs the same check against
  the live database and posts to Discord if it finds something, which catches a change made outside
  the usual route.

## [3.97.7] - 2026-09-08

### Project

- The database test suite no longer fails at random
  ([#1021](https://github.com/katogaming88/WGA-Raid-Hub/issues/1021)). Two test files set their
  fixtures up in a way that made them briefly visible to every other test running at the same time,
  so a test about the raid rotator failed on a different case each run and passed whenever it ran on
  its own. The rows were cleaned up immediately, which is why the tables looked innocent afterwards
  and the failure looked like a bug in the test that failed. Both files now write inside a
  transaction that is rolled back, a check in CI refuses the pattern from coming back, and the
  denial tests they contain got stronger on the way through: each one now proves its fixture landed
  before proving the row is hidden, so a setup that quietly failed can no longer pass as a
  successful denial.

## [3.97.6] - 2026-09-08

### Backend

- A database rebuilt from the repository now gets the same season signup function production runs
  ([#1020](https://github.com/katogaming88/WGA-Raid-Hub/issues/1020)). It refuses a submission from
  a visitor with no signed-in session, where the version a rebuild used to end on recorded the
  submitter only when one happened to be present. This is the rest of the difference
  [#1010](https://github.com/katogaming88/WGA-Raid-Hub/issues/1010) found, and like that one it
  changes nothing on production, which has run the correct version since July. What it changes is
  every other copy of the database: a developer's machine, a fresh checkout and the test runs that
  gate every pull request. The function also has its first tests.

## [3.97.5] - 2026-09-08

### Backend

- `submit_self_received()` now sends a request to officer review instead of rejecting it outright
  whenever the note mentions "raid" ([#1025](https://github.com/katogaming88/WGA-Raid-Hub/issues/1025)).
  It previously rejected the whole submission the moment the note mentioned "raid" as its own
  word, regardless of source, so a raider honestly describing a real non-raid pickup ("pugged
  this in a heroic raid, got it from my vault") had no way to get the report through short of
  rewording it. It's still never auto-approved on a "raid" mention -- an officer decides whether
  it's really an undeclared team raid drop (in which case the officer's own loot import already
  covers it) or a legitimate report that happens to say "raid."

## [3.97.4] - 2026-09-08

### Project

- Every pull request a person opens now names a release and writes a changelog
  line, including the ones that change no part of the site itself
  ([#1019](https://github.com/katogaming88/WGA-Raid-Hub/issues/1019)). Work on
  tests, CI, documentation, configuration and the news file logs under a new
  `### Project` heading. Until now a label exempted all of that from every
  check and was applied automatically, so those changes reached the site with
  no version attached and the release history read as though nothing happened
  on the days they landed. Dependency updates opened by the bot stay exempt.
  The old label is left in place on the pull requests that carried it and is
  read by nothing.

---

## [3.97.3] - 2026-09-08

### Backend

- Four invariants over public database functions now run in the RLS suite
  ([#1010](https://github.com/katogaming88/WGA-Raid-Hub/issues/1010), from the read-only spike in
  [#1009](https://github.com/katogaming88/WGA-Raid-Hub/issues/1009)): no function body builds SQL at
  runtime, every function pins its search path, exactly the intended set of functions is callable by
  a signed-out visitor, and one event trigger. The protections were already in place and held by
  review alone, so these check what was true rather than change it.
- The twelve functions with no pinned search path now pin it. Three of them looked up tables in a
  way that depended on the caller's settings, which nothing could reach because no site role may
  create database objects, and which is now closed regardless.
- A local development database no longer hands out permissions production withholds. The Postgres
  image grants every new function to all three site roles; production grants none of them, so a
  missing permission line in a migration could only ever be discovered in production. The set is now
  the same in both places, which surfaced one such gap immediately: a database rebuilt from the
  repository let a signed-out visitor submit season signups. Two migrations from July are stored in
  the opposite order to the one they were written in, so a rebuild ends on the older of the two.
  Production applied them as they were written and never had the gap. The permission is corrected
  here, and the rest of that difference is
  [#1020](https://github.com/katogaming88/WGA-Raid-Hub/issues/1020).

## [3.97.2] - 2026-09-08

### Frontend

- Three of the four independent full-table `attendance` reads (main page load, the officer
  Attendance tab's grid, and the per-player "add raid night" control) now share one cached read
  instead of each paging the whole table on its own ([#837](https://github.com/katogaming88/WGA-Raid-Hub/issues/837)).
  The add-night control in particular ran this fetch once per roster profile opened, so it was
  paying the same growing cost over and over in a single session. The cache is busted by "Refresh
  from WCL," the one action expected to add nights it doesn't know about yet. Commit Attendance
  Scores keeps its own independent read on purpose, since it drives a write and a stale cache
  there could commit scores off data an officer can no longer see on screen.
- The public roster page's Recent Loot widget and "Items This Tier" stat no longer wait on the
  rest of the page's heavy data to render ([#837](https://github.com/katogaming88/WGA-Raid-Hub/issues/837)).
  Loot itself is a small, fast read, but it used to render in lockstep with whichever of the ~19
  other heavy fetches (attendance, priority order, audit log, etc.) happened to be slowest that
  page load. `loadData()` now has an optional third callback that fires as soon as loot resolves,
  independent of the rest of that batch, which stays otherwise unchanged.

## [3.97.1] - 2026-09-08

### Frontend

- A BiS row's received badge now compares tracks across both receive sources instead of
  picking whichever source has any entry at all. A raider's own in-raid loot history and their
  approved self-received requests (e.g. a Great Vault pick) are tracked separately, so an earlier
  Heroic drop from the loot import was always shown even after a later, higher-track Mythic
  self-receive for the same item. The row now badges whichever track is actually higher, and a
  self-received entry with a recognized track renders the same colored H/M/N badge as an
  in-raid receive instead of a plain text label.

## [3.97.0] - 2026-09-07

### Functions

- `contact-webhook` takes the submitter's identity from the JWT instead of from the request
  body ([#957](https://github.com/katogaming88/WGA-Raid-Hub/issues/957)). The contact form is
  public, so the Discord line on a report was whatever the caller sent, and a report could name
  somebody who never wrote it. It now reads the caller's own account off the token the site
  already sends, and a signed-out report says so rather than naming anyone. The team and the
  typed name still come from the body: one is which site the form was on, the other is a name
  somebody typed, and neither is a claim about who they are.
- Smoke mode on that function ([#1007](https://github.com/katogaming88/WGA-Raid-Hub/issues/1007)):
  `smoke: true` with the `x-cron-secret` header posts to the bot test channel and marks the
  message, so a live check never reaches the admin channel. Without the header it refuses, and
  with no test webhook configured it refuses rather than falling back to the live one.

### Frontend

- The contact form sends the team, the typed name and the message, and no identity fields
  ([#957](https://github.com/katogaming88/WGA-Raid-Hub/issues/957)). A field the page never
  sends is one nobody can forge.

## [3.96.0] - 2026-09-07

### Backend

- New `boe_items.found_posted_at`, the one-post-per-row claim behind the BoE found
  Discord post ([#956](https://github.com/katogaming88/WGA-Raid-Hub/issues/956)). Written only by
  the service role, which needed no new policy: `check_boe_status_transition()` is an allow-list by
  subtraction, so a column outside its metadata list is refused to `authenticated` the day it
  exists, and the UPDATE policy already admits neither anon nor a plain raider. Existing rows are
  backfilled from `created_at`, because a row left null would be claimable once by anyone who
  guesses an id at an endpoint that takes no credentials.

### Functions

- `boe-webhook` takes a row id and reads the row instead of posting its request body
  ([#956](https://github.com/katogaming88/WGA-Raid-Hub/issues/956)). The report card is a public
  unauthenticated form, so what reached the endpoint used to be what the guild channel printed.
  The post now says what the database holds, a replay or a race announces a find once, and a
  refused post releases the claim so the find can still be announced later. The Team line reads the
  `teams` table rather than the site's own list.
- Smoke mode on that function ([#1007](https://github.com/katogaming88/WGA-Raid-Hub/issues/1007)):
  `smoke: true` with the `x-cron-secret` header posts to the bot test channel, takes no claim and
  marks the message, so a live check never reaches a channel a team operates in. Without the header
  it refuses, and with no test channel configured it refuses rather than falling back to the live
  one.

### Frontend

- The BoE report form sends the id the submit RPC returns and nothing else
  ([#956](https://github.com/katogaming88/WGA-Raid-Hub/issues/956)). The Discord notification stays
  best-effort, and a failed call can no longer surface as an unhandled rejection.

## [3.95.0] - 2026-09-07

### Backend

- New `players.is_rotator` roster status, parallel to `is_bench`
  ([#924](https://github.com/katogaming88/WGA-Raid-Hub/issues/924), part of
  [#640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)): a rotator is not automatically
  Present/Attending on a raid night, but unlike Bench, is not self-RSVP -- an officer marks a
  rotator "in" for a whole raid week at once via the new `officer_set_rotator_week()` RPC, which
  fans that single action out into one `Rotator-In` `raid_rsvps` row per raid night that week (the
  table stays per-date/per-player; there is no separate week-grain table). A rotator can still
  self-RSVP the normal Late/Leaving Early/Tentative/Absent overrides through `set_own_rsvp()` to
  flag unavailability. `generate_priority_order()` now sorts a rotator below a full-status raider
  but above Bench, a new tier inserted between the existing Trial and Bench ones.

### Frontend

- Roster tab (`js/tabs/tab-roster.js`) gets a Rotator toggle next to Bench, a "Rotator Only" filter
  chip, and its own roster group, all mirroring Bench's existing UI
  ([#924](https://github.com/katogaming88/WGA-Raid-Hub/issues/924)).
- Calendar (`js/calendar.js`) gives a rotator the same "no default Present" treatment Bench already
  has on a normal raid night, shown as a `Rotator` status, and an officer gets a "Set in for
  week"/"Remove from week" action on a rotator's row in the day view roster breakdown.

## [3.94.0] - 2026-09-07

### Backend

- New `team_discord_config` table holds each team's Discord guild id, channel ids, ping role ids,
  and Apps Script/roster script URLs ([#991](https://github.com/katogaming88/WGA-Raid-Hub/issues/991)).
  Locked to the service role only, same shape as `raid_signup_sheets` -- no read use case for an
  officer or end user, and no admin UI writes it yet. Supersedes `team_settings.config`'s
  `discordSignupChannelId`, which had no write path and was never actually set for either team.

### Functions

- `discord-bot-webhook` now relays every action to one shared `BOT_WEBHOOK_URL`/`BOT_WEBHOOK_SECRET`
  instead of resolving `BOT_WEBHOOK_URL_<TEAM>`/`BOT_WEBHOOK_SECRET_<TEAM>` per team
  ([#991](https://github.com/katogaming88/WGA-Raid-Hub/issues/991)), and now forwards `team` inside
  the relayed body so the one bot on the other end can tell which team's config to use. A missing
  shared secret pair is now a real misconfiguration error instead of a silent no-op, since it can no
  longer mean "this team just has no bot yet."

### Bot

- One bot process now serves every team instead of one full deployment per team
  ([#991](https://github.com/katogaming88/WGA-Raid-Hub/issues/991)). Every slash command and relay
  route resolves its team from the Discord guild the interaction came from (or from the relay's
  `team` field) and looks up that team's config from the database at runtime, instead of a single
  team's guild/channel/role ids and script URLs being baked in as env vars for the whole process.
  Slash commands register in every configured guild instead of just one. Nothing changes for a
  raider or officer using any existing command or feature.

## [3.93.1] - 2026-09-07

### Functions

- The Discord post announcing a BoE sale names the two halves of the split **Guild Bank** and
  **Finder's Cut**, in place of Guild Cut and Finder's Fee
  ([#984](https://github.com/katogaming88/WGA-Raid-Hub/issues/984)). The guild's line now says
  where the gold went, and the finder's says it is their cut of the loot rather than a fee owed.
  A finder who gave their cut away is thanked for giving it, in the same words. The four numbers,
  the ping to the finder and everything else about the message are unchanged.

## [3.93.0] - 2026-09-07

### Frontend

- Clicking a raid day, on the full calendar or the Home widget, now opens a day view with its own
  URL (`calendar.html?date=...`) instead of a status-picker modal
  ([#903](https://github.com/katogaming88/WGA-Raid-Hub/issues/903)). It carries the raider's own
  status control at the top, same as the old modal, plus a full roster breakdown grouped by role
  showing everyone's status and note, aggregate in/out/no-response counts, and prev/next arrows
  that move to the adjacent day. An officer can now correct another raider's status inline from
  that roster list.
- The public roster tab, the incoming-roster preview, and the player dropdown all built their
  Tank/Healer/Melee/Ranged grouping the same way in three separate places. That logic now lives in
  one shared helper, reused by the new day view's roster breakdown as a fourth caller instead of a
  fourth copy.

### Backend

- New `officer_set_rsvp()` RPC lets an officer set or clear another raider's RSVP status, always
  with a required note so the raider can see why it changed
  ([#903](https://github.com/katogaming88/WGA-Raid-Hub/issues/903)). `raid_rsvps` keeps its
  SELECT-only RLS -- this is the officer-scoped write path the 2026-09-03 decision on that table
  said any future correction should take, not a blanket write grant.

## [3.92.0] - 2026-09-07

### Frontend

- The site now publishes what version it is, and what version each of its parts is, at
  `version.json` ([#967](https://github.com/katogaming88/WGA-Raid-Hub/issues/967)). One number covers
  the whole project and each part carries the number of the last release that changed it, so a
  question like "which release did the database last move in" has an answer that is written down
  instead of guessed. A second file, `build.json`, records which commit is actually deployed and
  when it was built, filled in by GitHub Pages at deploy time.
- `admin.html` shows the version in its footer like every other page. It was the only one that
  never did, because it does not load the shared script the others read the number from.
- Nothing visible changes anywhere else.

## [3.91.3] - 2026-09-05

### Frontend

- Officer notes and removal reasons are no longer readable by people who should not see them
  ([#925](https://github.com/katogaming88/WGA-Raid-Hub/issues/925)). The roster read that every page
  makes carried them to anyone, so the private note an officer leaves on a raider, and the reason
  behind each removal, came back to signed-out visitors and to every signed-in raider alike. They
  now load through a separate officer-only read. Nothing on the public page changes, and the officer
  dashboard shows and saves them exactly as before.

### Backend

- The three columns move to a new `player_officer_notes` table with officer-scoped policies, and
  drop off `players`. A column-level revoke could not fix this: the public and officer pages share
  one roster query, and officers and raiders share one database role, so the split had to be per row
  rather than per column. `m_plus_note` stays where it is, because the public profile renders it.
- Removing a player goes through a new `archive_player()` function, so the archive timestamp on
  `players` and the reason on the new table are written together instead of as two separate calls
  that could half-fail.
- Both BoE Discord posts read as a matching pair now
  ([#926](https://github.com/katogaming88/WGA-Raid-Hub/issues/926)). Each one opens with a heading,
  puts a bold label on every line and underlines the item name, in place of reading as the retired
  relay bot's output with the brackets taken off. The found post moves off a Discord embed and onto
  plain text so the two share one shape, and its track folds into the item line the way the sold
  post already built it.
- Dropping that embed took a safety net with it, so the found post gained its own. It is an open
  unauthenticated endpoint, and a mention inside an embed never notified anyone while the same
  mention in plain text would. Both posts now suppress every mention type explicitly, `@everyone`
  and `@here` included, and the sold post's ping to the finder who is owed the gold is the single
  exception either of them makes. A submitted note also has any line-leading heading and quote
  markers stripped, and every other value on the post has its line breaks collapsed, so nothing
  sent in can forge a line of the post's own structure.

## [3.91.2] - 2026-09-05

### Frontend

- The BoE Sales page now carries the guild page's full nav instead of two items
  ([#930](https://github.com/katogaming88/WGA-Raid-Hub/issues/930)). Arriving there dropped Teams,
  Streams, News and About, so the only way back to any of them was the browser's back button. They
  return as deep links into `guild.html`, which lands on the section rather than the top of the page.
- The report form on that page sits centred under its own heading. It was pinned to the left edge of
  a full-width section, with the lifecycle list squared off underneath it, which read as a layout
  bug. The fields keep their left edge inside the block.
- The nav item that opens the page is called **BoE Sales** everywhere. It said "BoE" on the guild
  page and on every team page, while the page itself used the longer name in its title, header and
  heading.

### Backend

- New migrations are created with `npm run migration:new -- <slug>`, which stamps the filename from
  the real Eastern wall clock
  ([#927](https://github.com/katogaming88/WGA-Raid-Hub/issues/927)). Supabase applies migrations in
  order of that 14-digit prefix, so it is a sort key shared between machines, and it was coming from
  two clocks: `supabase migration new` stamps UTC, four hours ahead of Eastern in summer. 30 of the
  161 files sort below a migration that was added before them, and two of those refused a
  `supabase db push` outright. `--rename` re-stamps a file when the order moves while a PR is open.
- The migration ledger check enforces both halves of that. It fails a pending file that sorts below
  the newest version applied on prod, and a file stamped ahead of the Eastern clock at the commit
  that added it, each naming the rename command.

---

## [3.91.1] - 2026-09-05

### Frontend

- Fixed removing a player from a team roster failing with
  `Failed: supabaseClient.rpc(...).catch is not a function`. The cleanup step that drops a removed
  player from the season's standing priority order called `.catch()` directly on a Supabase RPC call,
  which returns a thenable query builder rather than a real `Promise` and has no `.catch()` method --
  the call threw immediately and aborted the whole removal before the roster list updated.

---

## [3.91.0] - 2026-09-04

### Backend

- The Discord post for a sold BoE now reaches finders it used to miss ([#918](https://github.com/katogaming88/WGA-Raid-Hub/issues/918)). It resolved a
  finder two ways, the Discord account they submitted from and the character claimed on the finding
  team, and a raider who reports a find while raiding with another team has neither: the first live
  sale to fire the ping went to a name in bold instead of to the person who found it. A new
  `resolve_boe_finder_discord_id()` adds a third step, matching the finder's name across every team
  and including characters that have since left a roster, and refusing to guess when one name reaches
  two different people. That reaches the sale this came from. Six older finds still cannot be resolved
  and keep the plain name: four were reported by people with no character on any roster, and two match
  a character that was removed and never linked to a Discord account. Both posts also read cleaner:
  the item's track is plain text now (`Champion - Pauldrons of the Forgotten Sacrifice`) instead of
  sitting in escaped angle brackets copied from the retired relay bot, and both posts name themselves
  "BoE Sales" rather than inheriting whatever the webhook is called in the channel settings.

### Frontend

- The raid calendar can now open straight to a given date
  ([#900](https://github.com/katogaming88/WGA-Raid-Hub/issues/900), part of the aggregated Discord
  signup sheet). `calendar.html?date=YYYY-MM-DD` jumps to that date's month and opens the RSVP modal
  for it once your Discord login state resolves -- this is what the signup sheet's Discord embed
  links to.
- New "Discord Signup Sheet" settings card on the officer dashboard's Season tab (team leaders and
  site admins only): a channel ID, a Verify button that shows back the actual resolved channel name
  (many of our channels are named nearly identically across teams), and a configurable lead time
  before a raid night's sheet gets posted (default 48 hours before the raid's actual start time).

### Backend

- A new aggregated, always-current Discord message per raid night
  ([#900](https://github.com/katogaming88/WGA-Raid-Hub/issues/900), part of #640) -- shows the whole
  roster's RSVP status at a glance, grouped by role, with Late/Tentative/Absent/Bench each pulled
  into their own section, and edits in place as people respond instead of reposting. Fully separate
  from the existing per-status-change ping ([#893](https://github.com/katogaming88/WGA-Raid-Hub/issues/893)),
  which is untouched. Posted proactively ahead of each raid night (configurable lead time, default
  48h before start) and re-synced on every RSVP change; a Refresh button on the message itself
  manually re-syncs it too. All the logic lives in the Discord bot (wga-raid-bot), using its own
  service-role Supabase client -- the site's role is just the new `raid_signup_sheets` bookkeeping
  table, `claim_raid_signup_sheet()`/`raid_night_info()`, and relaying the trigger through
  `discord-bot-webhook`, which now also forwards the bot's response body so the channel-Verify
  step can work.

---

## [3.90.0] - 2026-09-04

### Frontend

- Optional raid nights now support a real RSVP
  ([#895](https://github.com/katogaming88/WGA-Raid-Hub/issues/895), Phase 4 of the raid calendar).
  Clicking into an optional night's cell on the calendar now offers an `Attending` status alongside
  the existing four, and a raider who confirms attendance renders with the same green dot as a
  normal Present night instead of the amber "flagged" color. Bench raiders, who normally have no
  RSVP picker at all, can now click into an optional night specifically -- there's no default
  status for anyone on one of these nights, bench included, since it's exactly the kind of night a
  bench player might get pulled in for.

### Backend

- A 24h/2h DM reminder sweep for optional raid nights
  ([#895](https://github.com/katogaming88/WGA-Raid-Hub/issues/895)). A new `optional-rsvp-reminders`
  Edge Function runs on a 15-minute pg_cron schedule, finds every optional night in the next couple
  days, and DMs (through the existing Discord bot, via a new `/optional-reminder` bot route) anyone
  -- bench included -- who hasn't set an RSVP status yet, 24 hours out and again at 2 hours out. A
  new `raid_rsvp_reminders_sent` table is a pure dedup log so nobody gets double-DMed on the next
  tick; it carries no read policy for anyone but the service role. `set_own_rsvp()` now accepts
  `Attending`, gated to optional nights only, and its bench guard relaxes for that same case. A new
  shared `is_optional_raid_night()` SQL function keeps the recurring-rule/exception precedence in
  one place instead of duplicating it between the RPC and the Edge Function.

---

## [3.89.0] - 2026-09-03

### Frontend

- Recording a sale now pings the finder in Discord
  ([#873](https://github.com/katogaming88/WGA-Raid-Hub/issues/873)). They used to find out when a
  manager remembered to tell them. The message names the item with its track and rank, lists the
  sale price, the auction house fee, the guild's cut and the finder's own so the four add up, and
  says to see your raid leaders or the BoE manager in the 15 minutes before raid starts for the
  gold, with the manager linked so you can click straight through to whoever holds the grant. Only
  the finder is notified. A
  finder who chose to donate their cut gets a thank-you instead of a contact line. Undo Sale does
  not retract the post; delete it in Discord by hand.

### Backend

- New `boe-sold-webhook` Edge Function behind the same manager or site admin gate as recording a
  sale. It reads the row itself and posts nothing unless that row is still sold, so a replay after
  an undo announces nothing. `BOE_SOLD_WEBHOOK_URL` sends it to its own channel; without it the
  message lands in the found channel, and with no webhook configured at all the function no-ops.

- A team with no roster can be given an officer for the first time
  ([#910](https://github.com/katogaming88/WGA-Raid-Hub/issues/910)). Per-team roles were the only
  grant tier with no RPC: a `team_members` row could only come from claiming a character on that
  team, so a team with no players had no way to get anyone who could settle its BoE payouts. New
  `admin_grant_team_role()` and `admin_revoke_team_role()` resolve the Discord account at grant
  time and return it, so a grant that has not activated yet is visible straight away. The grant
  refuses to change a role that is already set, and revoke demotes to raider rather than removing
  anyone whose character is claimed against the row. Signing in for the first time now also links
  a waiting guild officer grant, which it had never done.

---

## [3.88.0] - 2026-09-03

### Frontend

- Reporting a BoE and following what happened to it are one page now
  ([#891](https://github.com/katogaming88/WGA-Raid-Hub/issues/891)). The report form moved off
  index.html's BoE tab to the top of the BoE page, above the finds it creates. Reporting still
  needs no login. The form picks its own reporting team, so it starts on the team a pinned link
  named, or a lone claimed character's team, and otherwise asks rather than guessing; the item
  list follows whichever team is chosen.
- One **BoE** link in every nav, in place of the BoE tab and the separate BoE Sales link. Every old
  link still works: `index.html?team=<slug>#boe` and `guild.html#boe` both land on the page, and
  the per-team one carries its team into the form.
- The guild page's **Found a BoE?** card is gone. It only ever picked a team and sent you to the
  form, which now picks its own.

---

## [3.87.0] - 2026-09-03

### Frontend

- The BoE Sales page is open to anyone signed in ([#890](https://github.com/katogaming88/WGA-Raid-Hub/issues/890)).
  It used to turn away everyone who was not an officer or a BoE manager, while the read policies
  were already scoping it: a raider now sees the finds reported under their own character, a team
  officer sees the teams they staff and settles those payouts (Mark Paid, Donate to Guild, Undo
  Payout, [#888](https://github.com/katogaming88/WGA-Raid-Hub/issues/888)), and a BoE manager or
  site admin still sees every find with every action. The buttons follow the row rather than the
  page, so an officer gets none on another team's find, and the Actions column drops out of a
  section where nothing is theirs. Guild income is left off a raider's summary, since it would be
  summed over their own handful of finds.
- The BoE Sales links in the guild page's nav and the officer dashboard's site nav are plain links
  now. They shipped hidden and waited on three access checks before appearing; there is nothing
  left to gate them on.

---

## [3.86.2] - 2026-09-03

### Frontend

- Every timestamp on the site now shows its date and time in your own time zone, and each place
  that shows one says so ([#905](https://github.com/katogaming88/WGA-Raid-Hub/issues/905)). The BoE
  page and the Reports tab showed a date only, so a find or sale late on a raid night read as the
  next day to anyone east of Eastern; the notifications panel and the BiS, M+, requests and signups
  tabs each used the browser default with seconds. Raid nights, award dates and join dates are
  calendar facts and stay as they were.

---

## [3.86.1] - 2026-09-03

### Frontend

- Fixed the RSVP status picker's Save button clipping past the modal's edge -- the Cancel/Clear/Save
  row now wraps instead of overflowing ([#893](https://github.com/katogaming88/WGA-Raid-Hub/issues/893)).
- The RSVP note is now required, not optional, so officers always know why a raider changed their
  status.

### Backend

- A find submitted while signed in now records the finder's Discord account on the row, and a
  raider who signs in sees every BoE they reported that way, on any team, with its listings
  ([#889](https://github.com/katogaming88/WGA-Raid-Hub/issues/889)). The typed character name still links the
  roster row as before; the 16 existing rows whose character reached a signed-in member were
  backfilled, and a find reported signed out stays visible to officers and BoE managers only.

---

## [3.86.0] - 2026-09-03

### Frontend

- Officers get a new **Raid Schedule** tab to manage the weekly raid nights raiders see on the
  calendar: add/edit/remove recurring weekly nights, and cancel a single occurrence or add a
  one-off extra night ([#894](https://github.com/katogaming88/WGA-Raid-Hub/issues/894), part of
  [#640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)). Direct writes under existing
  RLS, no new migration needed -- Phase 1 already shipped officer-write policies on
  `raid_schedule`/`raid_schedule_exceptions`.

---

## [3.85.0] - 2026-09-03

### Frontend

- Raiders can now click a raid night on `calendar.html` to mark themselves Late, Leaving Early,
  Tentative, or Absent, with an optional note
  ([#893](https://github.com/katogaming88/WGA-Raid-Hub/issues/893), part of
  [#640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)). Bench raiders get no picker.
  The Discord bot posts a notification embed for every change.

### Backend

- `raid_rsvps` stores a raider's self-declared override for one raid night, written only through
  the new `set_own_rsvp()` RPC (no direct write policy for anyone, officers included)
  ([#893](https://github.com/katogaming88/WGA-Raid-Hub/issues/893)). Forward-looking intent only --
  never synced into `attendance`, which stays the sole source for loot-fairness scoring.
- The `discord-bot-webhook` Edge Function relays a new `rsvp` action to the bot's `/rsvp-status`
  route.

---

## [3.84.0] - 2026-09-03

### Frontend

- Adds a real Raid Calendar: a Home-page widget and a new `calendar.html` page (reachable from a
  new Calendar nav item on both the raider and officer sidebars) showing this month's raid nights,
  replacing the visual-only mock that lived on the redesign branch
  ([#892](https://github.com/katogaming88/WGA-Raid-Hub/issues/892), part of
  [#640](https://github.com/katogaming88/WGA-Raid-Hub/issues/640)). Raiders are shown as Present by
  default unless benched; self-mark RSVP and Discord notifications land in a later PR.

### Backend

- `raid_schedule`/`raid_schedule_exceptions` store each team's recurring weekly raid rule plus
  one-off cancellations/additions ([#892](https://github.com/katogaming88/WGA-Raid-Hub/issues/892)).
  Raid nights are computed on the fly from these two tables rather than stored as per-instance rows.
- Team officers settle BoE payouts for their own team
  ([#888](https://github.com/katogaming88/WGA-Raid-Hub/issues/888)): `boe_mark_paid` and the paid-to-sold
  edge of `boe_revert` now admit an officer or team leader of the row's team through a new
  `can_settle_boe(team_id)` helper, beside the BoE manager grant and site admin. Listing, sale,
  retire, edit and delete are unchanged, and nothing is visible until the BoE page opens to every
  signed-in raider (#890). No officer rows were added for Immolation or Wrathless; the setup guide
  carries the hand-insert recipe for the day one asks.

---

## [3.83.0] - 2026-09-03

### Frontend

- BoE Sales shows the auction house fee on every sold row, between the sale and the finder's
  payout, and the Guild cut column is now the net figure, what the bank actually receives
  ([#861](https://github.com/katogaming88/WGA-Raid-Hub/issues/861)). A donated payout reads as
  the sale net of the fee. The site admin dashboard's payout read-back names the cap: a finder
  never gets more than the sale minus the game's 5% fee.

### Backend

- `boe_items.ah_fee` records the game's fixed 5% auction house fee on each sale
  ([#861](https://github.com/katogaming88/WGA-Raid-Hub/issues/861)). `boe_record_sale` takes it off
  the top and returns it with the split; the finder is capped at the net, so the guild is never
  out of pocket on a sub-floor sale; `finder_payout + guild_cut + ah_fee = sale_price` is now a
  constraint on every sold or paid row. Every row sold before this, the sheet imports included,
  is backfilled: finder payouts are unchanged except on two sub-floor sales, and the fee comes
  out of the guild cut.

## [3.82.3] - 2026-09-03

### Frontend

- The BoE tab now keeps its `#boe` hash, so a refresh (or the pinned per-team Discord link)
  lands back on it instead of the home view. Opening the tab was clearing the hash right back
  out the moment it set it, since it was missing from the write side of the hash-reflection map
  even though the read side already knew `#boe`.

### Backend

- The BoE catalog script drops its alias route (`scripts/boe-names/aliases.txt`, `parseAliasesFile`
  and the alias block in the generated SQL) now that the Google Form is closed (#750): the picker
  sends the catalog spelling, so a misspelled row is a manager's Edit. The generated catalog file
  links rows by name only.
- `npm run db:docs` no longer re-sorts the trigger listings in `dbdoc/`. tbls 1.96.0 (released
  2026-09-03) orders triggers by creation on every platform and `tbls diff` compares in that same
  order, so the name order `scripts/ci/dbdoc-sort.js` imposed failed the schema-docs check on
  every multi-trigger table. The five table docs and `schema.json` are regenerated in tbls' own
  order and the sort script and its test are gone. Nothing in the schema changed.

## [3.82.2] - 2026-09-03

### Frontend

- A tip on the found form warns to report before depositing a BoE in the guild bank: once it's
  banked, it shows the depositor a base item level with no track or upgrade rank, so they can no
  longer read either off themselves.

## [3.82.1] - 2026-09-03

### Frontend

- The found form's donate option is the checkbox and its label alone; the explanation that sat
  above it since 3.81.3 is gone.

## [3.82.0] - 2026-09-03

### Frontend

- The found form asks for the item's upgrade rank (1/6 to 6/6, as the tooltip shows it) and
  will not submit without it or the track (#865): together they say which item was found, since
  two finds of the same item on the same track are only the same item at the same rank.
- The BoE Sales page shows the rank in the Item cell's badge ("Champion 2/6"), the Edit form
  offers the same six ranks (with a blank for rows imported from the sheets), and Record Sale
  asks first when an older find of the same item, track and rank is still open anywhere in the
  guild, naming that finder and date. A warning, not a block.
- The Discord found post carries the rank on its Item line.

### Backend

- `boe_items.upgrade_rank` (#865) under a shape check; `submit_boe_found` gains the argument
  and now requires a track and a rank; the metadata trigger admits the column on a direct
  UPDATE. A backfill sets the rank on the five imported rows whose Form submission carried one
  (moving the two rank-only notes into the column) and keeps the one "(Mythic 279)" level in
  its row's note. No item level column: within a season a track at a rank is one level.
- The BoE importer keeps the "N/N" rank it used to strip, treats a note that is only a rank as
  the rank, keeps a bracketed item level in the note, and no longer flags two finds a minute
  apart at different ranks as a suspected duplicate.

## [3.81.3] - 2026-09-03

### Frontend

- The found form now says what the donate checkbox is for (#862 follow-up): a short note above it
  explains that some finders donate their cut, that there is no obligation to, and that the box is
  how to say so. Raiders had been typing "donate" into the note because nothing on the form said
  the box was there. The checkbox reads "I'd like to donate my finder's fee to the guild".

### Backend

- `npm run db:docs` now sorts every trigger listing in `dbdoc/` after tbls writes it
  (`scripts/ci/dbdoc-sort.js`): on Windows `tbls doc` ignores the config's sort setting and
  writes catalog order, which failed the schema-docs check on untouched tables twice. A CI test
  now fails on any committed doc whose triggers are out of order.

## [3.81.2] - 2026-09-03

### Frontend

- The BoE Sales page's lifecycle buttons (Record Listing, Retire, Edit, Mark Paid, and the rest)
  had no color class, so they rendered as the browser's default gray button instead of the
  site's gold/muted/danger styling; fixed, and the action cells now wrap in a flex group instead
  of one button per line. Undo Sale, Undo Payout, and Un-retire are red (`btn-danger`) to read
  as reversals.
- The found form's Item field is a `<select>` now instead of a free-text input with a datalist
  (#875 follow-up): it can no longer be typed into, only chosen from the season's BoE catalog,
  which also gives it the same native arrow and dark-skinned option list as the Team and Track
  pickers beside it.

## [3.81.1] - 2026-09-02

### Frontend

- A donated payout now reads the way it happened (#862): the History row shows Finder payout 0g
  and the whole amount as guild cut, instead of the policy split beside a Donated badge. The
  totals already counted it that way; the row did not. Undo Payout still restores the policy split.

## [3.81.0] - 2026-09-02

### Frontend

- A finder can give their cut to the guild (#862). The found form has a checkbox, "Donate my
  finder's cut to the guild", off by default; it records the intent, shows as a Donating marker
  on the BoE Sales page, and rides the Discord post as its own field. On the BoE Sales page a
  sold row now offers **Donate to Guild** beside Mark Paid: it settles the row with the cut kept
  by the guild, History reads Donated instead of Paid, guild income counts that cut, and the
  summary shows the donated total on its own line. Mark Paid on a flagged row clears the marker,
  and an undone payout keeps it.

### Backend

- `boe_items.payout_donated` marks a finder's cut kept by the guild (#862). `boe_mark_paid`
  takes a third argument, `p_donated`, and `submit_boe_found` a sixth, `p_donate`; the flag
  is written only through those two. The nine prod rows whose note already said the cut was
  donated are flagged by the migration.

## [3.80.0] - 2026-09-02

### Frontend

- The found-BoE form's item field offers the season's BoEs as you type (#875). Pick one, or
  type its name in any capitalisation, and the find is recorded under the catalog's spelling
  and linked to the item; anything else is still accepted as typed, so a find can be reported
  before the list knows the item. The BoE Sales page's Edit form offers the same list, and a
  Save that matches it writes the link with the name.

### Backend

- `items.is_boe` marks the season BoE catalog (#875). `submit_boe_found` links a find to a
  flagged row only, case-insensitively, and stores the catalog spelling; a same-named boss drop
  no longer links. The catalog rows come from the new `scripts/fetch-boe-items.js`, which
  resolves the names in `scripts/boe-names/` through Wowhead and writes a data file that also
  links the existing rows by name and by known misspelling (17 items across the two Midnight
  raids today).

## [3.79.0] - 2026-09-02

### Frontend

- BoE managers can correct a find from the BoE Sales page (#874). Every row in Open, Awaiting
  Payout and History has an **Edit** button beside its other actions; it opens the item name,
  the track and the note under the row, prefilled. Save writes the three together and puts the
  corrected name in place without a reload; Cancel puts the fields back. A blank name is refused
  on the row, unchanged values write nothing, and the audit log entry (BoE Find Edited) keeps the
  old and new values, so a raider's original words survive a rewrite. Money and lifecycle stay
  with the lifecycle buttons.

## [3.78.2] - 2026-09-02

### Frontend

- Anything you can reach with Tab now shows a gold focus ring (#435). Ten
  controls used to switch their outline off and signal focus with a 1px
  border colour change instead, which is close to invisible: the player
  picker, the officer password box, the roster search and trial-promotion
  inputs, the attendance slider and its two selects, the signup text fields
  and the add-player box. The guild page has had the ring since 3.67.0 (and
  the BoE Sales page shares its styling), and the other three pages have it
  now too. The ring answers the keyboard rather than the mouse, so clicking
  a button or a link does not leave one behind, while clicking into a text
  box or a select does show one.
- Nav tooltips appear when you tab onto a nav item instead of only on hover,
  so they are reachable without a mouse. Clicking a nav item still does not
  pop its tooltip over the view it just opened.
- The signup form can be filled in by keyboard. Its main-spec and role
  radios and its off-spec checkboxes were hidden outright, which took them
  out of the tab order and out of screen readers and left the form
  mouse-only. Arrow keys move between specs now, Space toggles an off spec,
  and the chip you are on shows a ring.

## [3.78.1] - 2026-09-02

### Frontend

- History on the BoE Sales page shows twenty rows at a time. Previous and Next sit under the table, disabled at the ends rather than disappearing, and a line beneath them reads "Showing 1 to 20 of 47". The Open and Awaiting Payout lists stay whole, the totals still count every row, and the page you are on survives a Mark Paid or an undo (#863).

## [3.78.0] - 2026-09-02

### Frontend

- BoE Sales is its own page, `boe.html`, instead of a section at the bottom of the guild page. It was the longest thing on that page once history loaded and officer-facing where everything around it was for raiders. The **BoE Sales** link in the guild page's nav now opens the page, and the officer dashboard's site nav gained the same link; both show only for officers, BoE managers and site admins, whose access the page checks again for itself. Signed out, the page offers Discord sign-in and returns to itself afterwards; signed in without access, it says whom it is for. An old `officer.html?tab=boe` bookmark redirects to the new page. Nobody's permissions changed (#864).

## [3.77.25] - 2026-09-02

### Frontend

- The Priority List export string is now split into separate Heroic and Mythic exports instead of one combined string -- the combined string measured ~91k base64 characters live, large enough to stall the WoW client for several seconds on paste into the RCLootCouncil_PriorityLoot addon's import box, independent of how that box renders text (76-char line wrapping and a single-line box were both tried and didn't fix it -- the string itself was just too large). The Priority tab's export card has a Heroic/Mythic toggle (matching the Priority List sub-tab's own toggle); Quick Actions has two "Copy Priority Export" buttons instead of one. Import both halves in the addon -- each import now adds to what's already there instead of replacing it, so order doesn't matter (#859).

### Backend

- `build_rclc_export()` now takes a required `p_track` ('Hero' or 'Myth') and returns only that track's ranked lists -- the old 2-arg combined-track signature is gone, not kept as a fallback (#859).

---

## [3.77.23] - 2026-09-02

_Duplicate version number: this block is PR #857, which opened a second 3.77.23 heading instead of joining the existing one below. A released number is never reissued, so it stands as it is; #966 adds the CI check that refuses the next one._

### Backend

- `generate_priority_order()` no longer counts an off-spec (OS) or Mythic+ (M+) RCLC roll response as "already received this item" -- previously any imported loot row suppressed/softened a player's future priority for that item regardless of which response they'd actually selected. Loot history/reporting is unaffected; only the priority-generation exclusion/multiplier logic ignores these responses now (#856).

---

## [3.77.24] - 2026-09-01

### Frontend

- Reverted 3.77.23's export-string line wrapping -- it didn't fix the addon-side client stall on paste, because the cost is inherent to the addon's import box laying out its full multiline text, not to the length of an individual unbroken "word". The real fix (a single-line import box) shipped in the RCLootCouncil_PriorityLoot addon instead; the export string here is back to one unbroken line.

---

## [3.77.23] - 2026-09-01

### Frontend

- The Priority List export string is now wrapped to 76-char lines instead of one unbroken run of thousands of characters -- pasting the old format into the RCLootCouncil_PriorityLoot addon's import box made the WoW client's word-wrap layout stall long enough to risk a disconnect. The addon's decoder already strips whitespace before decoding, so this is compatible with existing imports.

### Backend

- New `scripts/import/boe.js` generator imports the legacy BoE history (the Google Form's found events plus the per-season sold sheets) into `boe_items` as one idempotent SQL file. Sales land as paid with the finder and guild cuts the sheet recorded, unsold finds land as open, and every fuzzy name or item match is printed for review before anything is applied (#749).

---

## [3.77.22] - 2026-09-01

### Frontend

- The Priority List sub-tab now has a Heroic/Mythic toggle (Heroic by default) instead of showing both difficulties stacked under every item -- less scrolling to check on one difficulty across 90+ managed items. Unmanaged Items and Priority List Conflicts are unaffected.
- Officers can now dismiss a "stale-after-Heroic" Priority List conflict (a Mythic #1 who already has the Heroic version of that item), the same way same-boss conflicts were already dismissible -- previously these just kept re-flagging forever with no acknowledgment path.

### Backend

- New `priority_stale_dismissals` table, sibling to `priority_conflict_dismissals`, keyed by (team, player, season, item) instead of (team, player, season, boss, track) since a stale entry has no boss/track pairing of its own (#850).

---

## [3.77.21] - 2026-08-31

### Frontend

- Priority Edit now lets an officer lock a player to their current row (lock icon on each ranked row) -- re-clicking "Suggest Order" keeps a locked player at that position and re-ranks everyone else around them, instead of the officer having to remember and re-drag them back after every regenerate.
- Saving Priority Edit with nobody ranked (a legitimate "no one wants this item" outcome) no longer reappears in Unmanaged Items on the next reload or Season View switch -- previously a zero-player save was indistinguishable from an item nobody had ever touched (#847).

### Backend

- New `priority_order_confirmed_empty` table, upserted/cleared automatically by `save_priority_order()` -- one row per team/season/item/track an officer has explicitly saved empty (#847).

## [3.77.20] - 2026-08-31

### Frontend

- Priority List generation now mildly deprioritizes a candidate who already has a Hero- or Myth-equivalent item level equipped in the same slot as the drop being generated, even when it's a different item -- previously only an exact same-item loot-award match counted. A new "Track Item Level Thresholds" admin panel (Feature Flags) lets officers set the season's Explorer/Adventurer/Veteran/Champion/Hero/Myth ilvl floors (pre-filled with this season's published defaults), plus a "Sync Gear Levels Now" button to force a roster-wide equipped-gear refresh on demand (#845).
- A raider's profile page now shows an "Equipped Gear" section (per-slot item, item level, and track where known), visible to anyone viewing the profile -- previously this synced data had no visual display anywhere (#845).

### Backend

- New `player_equipped_gear` table, synced from the Blizzard Character Equipment Summary endpoint by the new `blizzard-gear-sync` Edge Function (daily cron sweep, plus the officer on-demand call above). `generate_priority_order()` gained the new equipped-item-level fairness factor reading it (#845).

## [3.77.19] - 2026-08-31

### Frontend

- Priority Edit's per-row fairness warning ("Holds N other #1 priorities")
  no longer counts a #1 held on the other difficulty -- Hero and Myth are
  separate priority lists, same scoping already applied to the re-click
  nudge (#838) and the existing-load fairness factor (#839). Only the
  same-boss half of this warning was track-scoped before; the general count
  wasn't.

## [3.77.18] - 2026-08-31

### Frontend

- Priority Edit's "BiS Players"/"Show all roster" pool no longer lets an
  officer add a player who already has the item confirmed via an approved
  Mark Received (Great Vault, catalyzed, crafted, or hand-confirmed) --
  previously it only checked actual addon-imported loot history, so someone
  whose receive never went through that import still showed up addable even
  though a regenerated Suggest Order would already exclude them
  (20260831131137).

## [3.77.17] - 2026-08-31

### Frontend

- Priority List Conflicts' same-boss warnings can now be dismissed once an
  officer has reviewed one and confirmed it's expected -- previously there
  was no way to acknowledge one, so it kept re-flagging every render. A
  collapsed "N dismissed" line under the banner lists what's been dismissed
  with a Restore option.

### Backend

- `generate_priority_order()` now excludes a candidate who already has the
  item confirmed via an approved Mark Received (`self_received_requests`),
  not just an addon-imported award (`rclc_loot`) -- a Great Vault pick, a
  catalyzed item, a crafted piece, or anything hand-confirmed through Mark
  Received previously left that raider showing up as a normal candidate for
  the same item/track.
- New `priority_conflict_dismissals` table backing the same-boss dismiss
  feature above.

## [3.77.16] - 2026-08-31

### Frontend

- Fixed "Mark received" reverting back to unreceived on reload for any real
  (non-placeholder) item. The button sent an empty slot on write, but the
  self-received read path back-fills a blank slot with the item's catalog
  slot, so the two never agreed and the approval never visibly stuck even
  though it had saved.
- `refreshBisCompletion()`'s live "X% (n/m)" badge after Mark Received, and
  the Roster tab's "search by BiS item" filter, now include Wishlist-tagged
  BiS picks instead of only the officer's BiS Manager entries -- most BiS
  picks now come from a raider's own Wishlist, so reading officer `bis_items`
  alone was missing almost everything.

## [3.77.15] - 2026-08-30

### Frontend

- Priority Edit's "Suggest Order" re-click nudge no longer treats Heroic and
  Mythic #1 priorities as the same pool. It used to avoid stacking a #1 on
  someone who already held rank 1 on _either_ difficulty for another item,
  so a player's Heroic #1 could bump them out of a Mythic #1 slot (or vice
  versa) even though Heroic and Mythic are separate priority lists. Now only
  counts #1s on the difficulty currently being edited.
- Restored the "(Has Heroic)" status text in Priority Edit's ranked list
  alongside the always-on H badge -- it was dropped in #830 on the
  assumption the badge alone was enough, which wasn't the intent.

## [3.77.14] - 2026-08-30

### Frontend

- Fixed the Officer dashboard getting slower over the season on the Priority
  List, Roster, and Loot Conflicts tabs (#829). Several functions each
  re-scanned the whole team's wishlist data (`item_preferences`, 3000+ rows
  and growing) on every call instead of once: `_prioBestWishlistStatus()`
  ran once per ranked-player row per difficulty per item on every Priority
  List render; `onboardingWishlistNotStarted()` ran once per roster row on
  every Roster tab render; `buildContestedItemMap()` ran once per roster
  member and re-scanned in full on every single item-row expand/collapse
  click on the Loot Conflicts tab. All three (plus two smaller call sites)
  now read from a shared item+player and player-only index built once per
  fetch instead of re-scanning the array per call.

### Backend

- `generate_priority_order()`'s `avg_existing_rank` fairness factor (#714)
  averaged a candidate's existing priority placements across both Heroic
  and Mythic combined, so a great Heroic rank on some other item could
  deprioritize a candidate for a Mythic suggestion, or the reverse. Heroic
  and Mythic are separate priority lists on purpose -- now only averages a
  candidate's placements on the same difficulty being generated.

## [3.77.13] - 2026-08-30

### Frontend

- Officer Reports > Priority Order Health and BiS Demand vs Awards now build
  their season dropdown from the team's real season catalog
  (`raid_zones.season`) instead of only from seasons the report's underlying
  rows happened to touch. A clean current season (no stale entries, no gaps)
  is a healthy result, not a missing one -- deriving options solely from row
  data made the current season disappear from the picker entirely whenever
  it had nothing to flag, leaving stale prior-season data as the only thing
  visible with no way to confirm the current season had even been checked.

## [3.77.12] - 2026-08-29

### Frontend

- The Priority Edit modal (Set Priority) now shows wishlist status, a
  RECEIVED badge, and Champion/Heroic version badges on every ranked player
  and pool candidate at all times -- previously these only appeared after
  clicking Suggest Order, which risked reshuffling an already-correct list
  just to see them. Also fixed `RECEIVED` looking up loot by first name
  instead of full character identity, which could misattribute another
  player's drop of the same name.

### Backend

- `import_rclc_loot()` now derives an item's track (Champion/Hero/Myth) from
  its own bonus IDs first, falling back to the free-text instance string
  only when no bonus ID matches. The instance string can go stale when loot
  is passed out after the raid has already moved to a different pull, which
  silently mislabeled several drops this season.
- The `bis_demand_vs_awards` report view now sources demand from wishlists
  (`item_preferences` rows tagged `bis`) instead of the officer-curated BiS
  Manager grid (`bis_items`), which almost nobody keeps up to date. Reports
  > BiS Demand vs Awards was showing "No BiS demand recorded" for every team
  > as a result.
- `bis_demand_vs_awards` also excludes placeholder items from demand now --
  they're catalog stand-ins (e.g. "any trinket"), not real drops that could
  ever show an awarded count.

---

## [3.77.11] - 2026-08-28

### Frontend

- The Priority tab's Notes sub-tab (and its nav badge count) kept showing
  wishlist notes from players no longer on the roster -- `item_preferences`
  has no archived-player cleanup, so a departed player's note just sat
  there forever and rendered as "Player #123" (the active-roster-only
  lookup had nothing to show for their name). Both now skip any player no
  longer on the roster, matching the underlying data being kept as a
  historical record rather than actively displayed.

---

## [3.77.10] - 2026-08-28

### Frontend

- The self-received request form ("Mark received" on a BiS row) now shows
  the server's actual error message instead of a generic "Failed to
  submit. Try again." -- most usefully for the new raid-loot block below,
  but also for existing cases like an unrecognized item or a character not
  on the roster.

### Backend

- `submit_self_received()` now rejects a note that mentions "raid" as its
  own word, regardless of source. The form only ever offers sources for
  loot earned outside of raid (M+, Great Vault, Crafted, Catalyst, Bonus
  Roll, Other) -- there's no "Raid Drop" option, since actual raid drops
  are recorded by the officer's RCLootCouncil import instead. Raiders kept
  working around that by picking `Other` and describing a raid drop in the
  note, which double-counts the item once the import processes the same
  drop (`20260828125630_submit_self_received_block_raid_note.sql`).

---

## [3.77.9] - 2026-08-28

### Frontend

- Officer Bios tab now splits Team Officer Bios and Guild Officer Bios into
  separate sub-tabs (like Loot, BiS Manager, Signups, and Reports already
  do), instead of stacking both editors on the same page. Also refreshed
  the Guild Officer Bios help text, which still said "only site admins can
  edit this" after guild officers gained write access in #607.
- Fixed Guild Officer Bios sometimes showing "No guild officer bios added
  yet" on the officer dashboard even though bios exist -- they're loaded
  as part of the heavy (non-core) data batch, but the Officer Bios tab
  could render before that batch resolved (e.g. a `?tab=bios` deep link at
  boot). The guild sub-tab now re-renders once the real data arrives.
- Fixed Remove Photo on a Team or Guild Officer Bios card silently
  deleting the photo out from under any _other_ bio card that happened to
  reference the same uploaded file (e.g. one person's photo copy-pasted
  into both their Team and Guild cards). Removing a photo now only clears
  it from that one card; it no longer deletes the underlying file.

### Backend

- `add_signup_to_roster()` carries `team_member_id` and `join_date` from an
  archived character to the new one on a main-swap, but never repointed
  attendance -- `attendance.player_id` FKs straight to `players(id)`, so the
  swapped-from character silently kept all raid attendance history while the
  new character started at zero. Now repoints attendance rows to the new
  character on swap, skipping any raid date the destination already has its
  own row for (a reactivated alt with independent attendance)
  (`20260828122750_add_signup_to_roster_carry_attendance.sql`).
- One-time backfill for two Team 1 main-swaps pushed earlier today, before
  the fix above landed: Atilladapun-Area 52 -> Spoonsakimbo-Area 52 and
  Phluffy-Stormrage -> Fluffyfistz-Stormrage
  (`20260828122825_backfill_mainswap_attendance_2026-08-28.sql`).
- `remove_player_priority_order()` (#821) only got wired into the explicit
  "Remove Player" roster flow -- a main-swap also archives a player but never
  called it, so a swapped-from character kept showing up in the officer
  Priority tab, the RCLootCouncil export, and the addon's Full Priority
  Order panel indefinitely. `add_signup_to_roster()` now clears the archived
  character's live-season `priority_order` rows itself, so it applies no
  matter which UI path does the archiving
  (`20260828124142_add_signup_to_roster_clear_priority_order.sql`). One-time
  backfill for the same two Team 1 swaps above, which had already left 20
  and 26 stale rows in the live season
  (`20260828124211_backfill_mainswap_priority_order_2026-08-28.sql`).

---

## [3.77.8] - 2026-08-28

### Frontend

- Team Officer Bios (Officer Bios tab) failed to save with "Not authorized"
  for any officer who isn't a team leader -- the Save button was never
  gated to team leaders even though the underlying write path was. Any
  officer can now add or edit their team's officer bio cards.

### Backend

- New `set_team_officer_bios()` RPC, the write path for
  `team_settings.config -> 'teamOfficerBios'` -- gated on officer/team
  leader/site admin/guild officer, same admission set as the `players` and
  `attendance` officer-write policies, instead of riding the generic
  `set_team_setting()` RPC whose `team_settings` write policy is
  team-leader-only.

---

## [3.77.7] - 2026-08-28

### Frontend

- Removing a player from the roster now also clears them out of the current
  season's standing priority order, not just the roster itself --
  previously a departed raider kept showing up ranked in the officer
  Priority tab, the RCLootCouncil export, and the addon's Full Priority
  Order panel until every item/track they were ranked on happened to get
  manually re-suggested.

### Backend

- `remove_player_priority_order()` -- new RPC, called by the roster
  removal flow, deletes a player's `priority_order` rows for the given
  team/season only (past seasons are left alone as a historical record).
- `build_rclc_export()`'s wishlist-status attachment double-counted a
  player who has two `item_preferences` rows for the same item (e.g. a
  dual-wieldable weapon's separate Weapon + Off Hand picks) -- they showed
  up twice in the ranked list, with an arbitrary one of their two statuses
  winning. Deduped to one row per player+item, keeping the best-tier
  status, same precedence `generate_priority_order()` already uses.
- One-time backfill: `remove_player_priority_order()` (above) only cleans up
  future roster removals -- anyone already archived before it shipped still
  had stale `priority_order` rows in the live season. Deleted those rows for
  every currently-archived player, scoped to their team's live season only
  (`20260828023851_backfill_archived_players_priority_order.sql`).

---

## [3.77.6] - 2026-08-28

### Frontend

- Removing a player from the roster now also requires a short detail
  alongside the exit-reason dropdown, so officers have the specifics
  (not just the category) on record.

### Backend

- `players.archived_reason_detail` -- new column, sibling to
  `archived_reason`. Cleared when a previously-removed player rejoins.
- `build_rclc_export()`'s wishlist-status attachment (added the same day, `20260826011447_rclc_export_wishlist_status.sql`) never matched a single row -- it filtered `item_preferences` by `season = p_season`, but `p_season` is the short season code (e.g. `MID2`) while `item_preferences.season` is always stamped with the season display name (e.g. `Midnight Season 2`). Every ranked player in the RCLootCouncil export came back with no wishlist status at all. Dropped the season filter, matching how `generate_priority_order()` itself already reads `item_preferences` (`20260828021126_rclc_export_wishlist_status_season_fix.sql`).

---

## [3.77.5] - 2026-08-28

### Frontend

- Removing a player from the roster now asks for a reason (schedule
  conflict, performance, drama, moved guilds, switching mains, other)
  before the removal goes through, so officers can see why people left
  the roster over time.

### Backend

- `players.archived_reason` -- new column, sibling to `archived_at`,
  restricted to a fixed set of reasons via a CHECK constraint. Cleared
  when a previously-removed player rejoins.
- Attendance's "Refresh from WCL" was silently stuck on old raid nights once
  a guild passed 50 WarcraftLogs reports since season start (raid nights plus
  every M+/delve/alt log anyone uploads) -- it only ever fetched the first,
  oldest-first page of results. Paginates through `has_more_pages` now, same
  fix the raid-progression sync already needed for the same reason.
- A raid night was still missing from Attendance after the pagination fix
  above -- its report title was `"Phoenix Heroic 8/27 - The Coiled Altar
(...)"`, and the alt-run exclusion check matched "Alt" as a plain substring,
  so the boss name **Altar** false-flagged a real raid night as an alt run.
  Now matches "Alt" as its own word only.

---

## [3.77.4] - 2026-08-27

### Frontend

- Reduced-motion support now covers the whole site, not just the guild page.
  With "reduce motion" turned on in your OS the loading spinner stops
  spinning, hover and focus transitions stop animating, and the two places
  the site scrolls you somewhere (the team switcher after a character claim,
  and the officer roster's inline profile row) jump instead of gliding.

---

## [3.77.3] - 2026-08-27

### Frontend

- Every page now has a **Skip to main content** link as its first stop, so
  reaching the actual content by keyboard no longer means tabbing through the
  whole header and nav on every page. The guild page already had one, and it
  now moves focus rather than only scrolling.
- Every page now has a single main landmark and a real footer, which is how
  someone using a screen reader jumps straight to the content or to the site
  info. The public page had been repeating its footer ten times, once inside
  each view, and had no main landmark at all.
- The officer dashboard's Season Settings, Officer Bios and Admin panel
  headings, and the site admin page's section headings, sit at the right level
  now. Both pages had been skipping a level, which makes the heading list a
  screen reader builds read as though sections are missing.
- Each page's navigation bars are named ("Site", "Dashboard sections"), so a
  page with both no longer offers two identical unlabelled ones. The officer
  dashboard's own nav item is marked as the current page.

---

## [3.77.2] - 2026-08-27

### Frontend

- The guild page's nav gained a **BoE Sales** item, so officers and BoE managers have a way to reach that section other than scrolling past the report card or knowing the `#boe-manage` anchor. It moved there in 3.76.0 with nothing pointing at it. The item shows only for someone who can open the section, so a signed-out visitor or a raider never sees it.
- The guild page's **BoE** nav item now disappears along with the "Found a BoE?" card when no team is running BoE. It used to stay behind and scroll nowhere.
- The guild page's nav wraps onto a second line on a narrow phone instead of pushing the page sideways. The five public items filled a 480px screen exactly, so the sixth one would have made the whole page scroll horizontally for officers and BoE managers.

---

## [3.77.1] - 2026-08-27

### Frontend

- Loot Import now sends RCLootCouncil's response label (Need/Greed/custom labels like "Top Pick") through to the database on every future import instead of silently dropping it.

### Backend

- `rclc_loot` gains a `response` column, populated by `import_rclc_loot()` going forward. Existing rows stay unset -- not recoverable without each import's original RCLC export.

---

## [3.77.0] - 2026-08-27

### Frontend

- BoE lifecycle steps can be undone. A sale recorded at the wrong price, a payout marked before the finder had their gold, or an item retired by mistake all have an undo now: Undo Sale on Awaiting Payout, and Undo Payout or Un-retire in History. Undoing a sale clears the sale price and the split; undoing money asks first. The backend for this shipped with the tracker and had never been wired to a button, so until now the only direction was forwards.

---

## [3.76.0] - 2026-08-27

### Frontend

- The BoE Sales surface moved off the officer dashboard and onto the guild page, where the Guild link in the top nav reaches it. It was always guild-wide (the read spans every team, and the manager grant is guild-wide), so a per-team dashboard was the wrong home for it. More to the point, a BoE manager who runs the guild bank without staffing a raid team could not open the officer dashboard at all, so the grant landed on someone who then could not use it. Officers on any team still see it read-only; recording listings, sales, payouts and retirements still needs the manager grant. An old `officer.html?tab=boe` bookmark redirects to the new location.
- Audit entries for BoE actions now name the team that found the item. They previously named whichever team dashboard the officer happened to be looking at, so a cross-team find was logged against the wrong team.

---

## [3.75.0] - 2026-08-27

### Frontend

- Loot tab's Import History now lists each player's actual items when you expand an import, instead of just a count. Officers can see what everyone received on a given raid night at a glance.

---

## [3.74.1] - 2026-08-27

### Frontend

- The guild page's Streams section now embeds only the raiders who are actually live and lists everyone else as a name, channel link and schedule note (#790). It used to spend a Twitch player on every streamer, and an offline player is a black rectangle, so with nobody live the section was taller than the three team cards above it. The list is there whether or not anyone is streaming, so you can always see who streams and when, instead of only finding out during raid hours.
- The guild page no longer fails silently: an error while drawing any one section used to take every section below it down with no trace of why.

---

## [3.74.0] - 2026-08-27

### Frontend

- Officers can now upload their own Officer Bios photo instead of sending it to Kat to commit into `assets/officers/` by hand (#625). A file picker next to the existing image field on both the team and guild bio editors uploads directly; the manual path/URL field still works unchanged for existing hardcoded photos. A "Remove Photo" control lets the uploader, or anyone who could already save that bio list, take an inappropriate photo back down.

### Backend

- Added the `bio-photos` Storage bucket and the `upload-bio-photo` Edge Function (#625), the first Storage usage in this project. No client writes to the bucket directly -- the function authenticates the caller, resizes to a max 800px edge, and compresses down to a 300KB cap (rejecting a 5MB+ raw upload or an image that can't compress under that cap) before writing under the uploader's own `auth.uid()` folder, keeping "self-only" enforced at the write layer rather than in the bios data itself (bio entries have never tracked an owner). A team leader, site admin, or guild officer can remove any photo through the same function's delete path.

---

## [3.73.0] - 2026-08-27

### Frontend

- Each team card on the guild page now carries a Logs link to that team's WarcraftLogs, where one is set (#783). WarcraftLogs is per team, so it sits with the team rather than in a guild-level row that would have to name a team beside every link.
- The guild page's Raider.IO and Armory links now come from the same constants the team pages use, instead of a second copy written into that page's markup.

---

## [3.72.0] - 2026-08-27

### Frontend

- The guild page now has an About the Guild section with the guild officer bios (#782). Those bios have been guild-wide since #586, but the only place to read them was the About tab of a team page, which is the wrong home for the one bio list that is not per team. The team officer bios stay where they are, on each team's own About tab.

---

## [3.71.0] - 2026-08-27

### Frontend

- The guild page now shows the three most recent News headlines, with a link through to the full history on your team's News tab (#781).
- It also carries a **Found a BoE?** card: pick the team you were raiding with and it takes you to that team's report form. BoEs are guild property, so the entry point belongs above any one team rather than being a separate pinned link per team. Teams that have turned the BoE feature off are not offered, and the card hides entirely if no team has it on.

---

## [3.70.0] - 2026-08-27

### Frontend

- The guild page now carries a Streams section listing raiders from every team who stream on Twitch (#780). The same list already existed per team, but only under a team's URL, which was backwards for a feature whose whole point was seeing across teams. Anyone who has opted out of appearing outside their own team's page stays out of it.

---

## [3.69.0] - 2026-08-27

### Frontend

- The guild page is now reachable (#779). A **Guild** link sits first in the nav on both the public page and the officer dashboard, and arriving at the site without a team in the link lands you there instead of on the old three-button popup.
- That popup is gone. It asked which team you wanted and did nothing else; the guild page answers the same question and a good deal more. What has not changed is the step before it: sign in and be claimed on exactly one team, and you still go straight to your own roster without seeing the guild page at all.

---

## [3.68.0] - 2026-08-27

### Frontend

- The guild page's team cards now say which teams are taking signups, and link straight to that team's signup form (#778). Recruitment had no entry point above the team level: finding out whether a team was recruiting meant opening its page and looking for the nav item, once per team.
- A card is marked "Your team" when you are signed in and claimed on exactly one team. Claimed on two, or just remembered from a previous visit, does not earn the mark, since neither is evidence of which team you raid with.

---

## [3.67.0] - 2026-08-27

### Frontend

- Added `guild.html`, a guild-wide page that is not scoped to a raid team (#777). Every page here belongs to one team, so a visitor arriving without a team in the URL got a modal with three buttons before they could see anything, and there was nowhere that represented the guild rather than a team. This is the shell: the team list, sign-in, and the accessibility groundwork the rest builds on. Live streams, news, the BoE entry point and About the Guild follow in their own changes, and nothing links to this page yet.
- The new page is built to WCAG 2.1 AA from the start rather than retrofitted: a skip link, a real `<main>` and `<footer>`, one heading per section with the section named after it, a visible keyboard focus ring, and a reduced-motion setting that is honoured. A structural check now runs in CI over its markup, which is the first test in this project that reads HTML at all.
- Maintenance mode now hides page content on any page with a `<main>`, not just ones built out of the older view wrappers. On the new page the banner would otherwise have appeared over a fully visible site.
- Added `npm run stamp`, which rewrites the version and all 43 cache-busting asset tags across the four pages in one pass (#776). No user-visible change, listed here because the previous release's tags were maintained by hand.

---

## [3.66.0] - 2026-08-26

### Frontend

- The officer BoE tab now shows every team's finds in one list (#765). BoEs are guild property, and the manager grant went guild-wide in #766, so showing one team at a time meant a manager had to switch teams in the nav to find work they were already authorized for. It mattered most for Wrathless, which raids with the guild but has no page of its own: its finds landed in a tab reachable only by hand-typing a URL, so they could sit unseen. What each person sees is unchanged in permission terms, since the database was already returning exactly the teams they may read.
- Every find now names the team that found it, in Open, Awaiting Payout and History alike, so the credit outlives the payout. The summary adds a per-team line with finds and gold raised, which is the number worth sharing back with the teams. It stays hidden while only one team has finds, since it would only restate the totals above it.

---

## [3.65.0] - 2026-08-26

### Frontend

- Added a BoE tab to the site admin dashboard (#748). The BoE manager role has been assignable only by hand-editing the database since #745, which meant nobody held it and every BoE action fell back to site admins. Grant and revoke it by Discord user ID here, the same way Site Admins and Guild Officers already work. The list marks a grant as not activated when that Discord account has never signed in, since the grant does nothing until it does, and there was no way to tell that apart from a working one.
- The same tab carries the guild-wide BoE payout settings, the floor and the pivot, which had no edit surface at all before. Under the two inputs a line reads the policy back in words as you change them, so the pivot's meaning is visible before saving rather than after the next sale: with the shipped values it reads "Finder gets 20% on sales above 100,000g, or a flat 20,000g below that, never more than the sale itself."

---

## [3.64.0] - 2026-08-26

### Frontend

- The BoE report card now asks which team the find belongs to (#767). "Reporting for Team X" was a label showing whichever team's page you happened to be on, and submitting from the wrong one filed the BoE against that team with no error and no way for the finder to see their own row again. It is now a dropdown that starts on the right team by itself (an explicit `?team=` link wins, then your claimed character's team, then the page you are on) and stays editable, because raiders sub across teams. Teams that have switched their own BoE flag off are left out, so finds cannot pile up somewhere nobody is watching. Anything you have already typed or picked survives a late login rather than being overwritten.
- Added Wrathless as a hidden team. It raids with the guild but does not otherwise use the site, so it appears in the BoE reporting dropdown and nowhere else: not the team switcher, not the first-visit team picker. `index.html?team=wrathless` still works as an unlisted link.

### Backend

- Added the `teams` and `team_settings` rows for Wrathless (#767), so its BoE finds can be recorded at all. Its BoE feature starts enabled, like any team that has never touched the flag.

---

## [3.63.1] - 2026-08-26

### Frontend

- The officer BoE tab's manager check now asks whether you hold the grant at all, rather than whether you hold it on the team whose page you are on (#766). A BoE manager keeps the action buttons on every team's BoE tab instead of only their own.

### Backend

- The BoE manager grant is guild-wide (#766, reshaping the per-team version #745 shipped). BoEs are guild property, and whoever runs the guild bank runs it for the whole guild regardless of which team they raid on, so `boe_managers` moves to the same `discord_id` + `auth_user_id` shape `site_admins` and `guild_officers` already use, with an argument-less `is_boe_manager()`. Grants are made through a new `admin_grant_boe_manager` / `admin_list_boe_managers` / `admin_revoke_boe_manager` trio, site-admin only and audit-logged, and a grant issued before its holder's first sign-in now activates when they log in. One behavior change worth naming: the old grant self-revoked when someone lost their officer role, and the new one persists until a site admin revokes it. Both BoE tables were empty on production, so nothing was migrated.
- BoE read policies now admit BoE managers, so a manager can see every row they may act on rather than only their own team's. `write_audit_log()` admits them too: without it a manager who holds no officer role anywhere would move money and log nothing, since the frontend only warns to the console when that call fails.

---

## [3.63.0] - 2026-08-26

### Frontend

- New officer "BoE Sales" tab (#747): runs the BoE auction lifecycle end to end. Open items (from the raider BoE form) take Record Listing, Record Sale, and Retire; sold items show the stored payout split and take Mark Paid; paid and retired items land in History. A summary strip totals guild income to date and outstanding payouts. Action buttons appear only for BoE managers (site-admin-assigned grant) and site admins; other officers get the tab read-only. Every lifecycle action writes an audit log entry. The tab rides the existing per-team BoE feature flag, whose Admin-panel label is now "BoE Tracker" since it gates both the raider form and this tab.

---

## [3.62.1] - 2026-08-26

### Frontend

- On a raider's BiS list, a received item's track badge now shows only the highest track on file (a Normal receive no longer keeps showing once a Heroic or Mythic copy of the same item comes in), and a Normal/Champion-track receive reads as a single `N` instead of the full word "Normal", matching the existing `H`/`M` convention.

---

## [3.62.0] - 2026-08-26

### Frontend

- Added a "Recent decisions" section to the officer Requests tab (#756): approved and rejected self-received requests, previously invisible the moment they were decided, now list below the pending queue with two per-row actions. "Revert to pending" sends a decision back to the queue (and notifies the raider); "Delete" removes the row entirely via the new `delete_self_received_request()` RPC, the cleanup path for duplicate submissions. Neither action unticks a BiS Manager "obtained" box the approval may have set -- approved rows whose BiS entry is obtained carry a hint pointing there instead. Approve/reject audit entries now record which item was decided (they previously logged no detail), and the tab's help text no longer claims approval touches loot history or fairness scores.

### Backend

- `build_rclc_export()` now attaches each ranked player's wishlist status (bis/good/ok, from `item_preferences`) to the priority payload as new `<track>_status` sibling keys, plus a top-level `statusLabels` object merging each team's configured Wishlist Tier Labels over the site defaults (#760). Lets the RCLootCouncil_PriorityLoot addon's officer voting frame show whether a rank is a raider's real BiS pick, a lower-tier pick, or not wishlist-backed at all -- previously invisible in the export. Additive only; an addon client that hasn't picked up the new fields keeps working unchanged.

---

## [3.61.1] - 2026-08-26

### Frontend

- Fixed a raider's "Mark received" row going permanently back to unreceived after a duplicate submission. `selfReceivedEntryForRow()` only trusted a slot-less match when it was the _only_ candidate for that item name -- a real (non-placeholder) item never carries a slot of its own, so two duplicate submissions for the same item (e.g. the first confirmation wasn't seen, so the raider tried again) left two slot-less rows that the check then refused to match either of, even though both were approved. A row with no slot of its own now matches any slot-less duplicate, since there's no numbered-slot ambiguity to guess across for a real item in the first place.
- `submitSelfReceivedRequest()`/`submitDirectMarkReceived()` (Mark Received / Submit Request) now show a "Failed to submit. Try again." error if the request promise itself rejects (network drop, etc.) instead of leaving the form frozen on "Submitting..."/"Saving..." with no feedback -- previously only a `result.error` from a _successful_ round trip was handled, so a raider with no visible confirmation had no way to tell whether their click actually went through.

### Backend

- Added `delete_self_received_request()` (`20260826030444_delete_self_received_request.sql`, #756): a SECURITY DEFINER RPC letting a team officer, team leader, or site admin delete a single self-received request row of any status, the correction path for duplicate or mistaken submissions (8 exact duplicates existed on prod when this was designed). Authorization derives from the row's own team, the `Self-Received Deleted` audit entry is written inside the function with a summary-string detail, and the one-way `bis_items.obtained` sync is deliberately untouched. The table keeps no DELETE policy for any role; the RPC is the only delete path. See `docs/RLS.md`.

---

## [3.61.0] - 2026-08-25

### Frontend

- Added the BoE tab (#746): a submit card that replaces the BoE Google Form. Character Name-Realm (prefilled from the claimed character when logged in, editable), item name, track, and an optional note, submitted through the anon-callable `submit_boe_found` RPC, so no login is needed. A per-team deep link (`index.html?team=<slug>#boe`) lands straight on the card with the team preselected, for pinned messages in the team Discord channels, and the card shows which team it will report for. A new `boe` feature flag in both admin panels hides the tab per team (unset reads as enabled). The card ships accessible: labeled native controls, a `role="status"` live region for submit feedback, text-based validation messages.

### Backend

- Added the `boe-webhook` Edge Function (#746): posts each submitted find to the BoE Discord channel as an embed preserving the retired relay bot's message line, reading the channel webhook from the `BOE_WEBHOOK_URL` secret and silently no-opping while the secret is unset. Fired fire-and-forget by the card after the RPC insert succeeds.
- The function also accepts the secret under `BOE-Found-Webhook`, the name it was actually created with on prod, as a fallback to the documented `BOE_WEBHOOK_URL`. Verified live: the channel received the smoke-test embed.

---

## [3.60.36] - 2026-08-25

### Frontend

- Removed the 10-player cap on the Priority Edit modal's ranked list. It was a leftover client-side limit with no matching database constraint, and it silently blocked officers from adding an 11th eligible player to an item's priority order (with a "Maximum 10 players per item." message) once bench depth or wishlist interest ran past 10.

### Backend

- Added the BoE tracker backend (`20260825225243_boe_tracker.sql`, #745): three tables (`boe_items`, `boe_listings`, `boe_managers`), the `is_boe_manager()` grant predicate, and the found/listed/sold/paid/retired lifecycle RPCs with grant-only writes and a per-row snapshot of the guild split (a 20% or 20,000g floor payout on the gross sale, computed from guild-wide `site_settings` constants). Officers without a manager grant are read-only, and the BoE tables carry no public read. Bumped the CI Supabase CLI pin to 2.115.0 to match the regenerated schema docs.

---

## [3.60.35] - 2026-08-25

### Frontend

- The Priority Edit modal's "BiS Players" pool (#742) only surfaced wishlist entries tagged 'bis'. A raider who tagged an item "2nd Choice" or "Sidegrade" instead was still real signal of genuine interest, so the pool now includes 'good' and 'ok' wishlist tiers too, alongside 'bis'. 'catalyst' (wants it only via the Catalyst) and 'pass' (explicitly doesn't want it) remain excluded, since neither is a candidate for a priority order.

---

## [3.60.34] - 2026-08-25

### Frontend

- The Priority Edit modal's "BiS Players" pool (used to hand-add someone to the bottom of an existing item priority order without regenerating the whole list via "Suggest Order") only ever pulled from officer-curated `bis_items`. A raider who joined the team and filled out their own wishlist with a "BiS" tag had no `bis_items` row yet, so they were invisible there -- an officer had to fall back to "Show all roster" and hunt for them in the full roster. The pool now also includes anyone with a wishlist status of 'bis' for that item.

---

## [3.60.33] - 2026-08-25

### Frontend

- Removed the "N slots missing a BiS pick" red count badge from the logged-in nav button. It only ever had a hover title (no click action, easy to mistake for the notification bell's own unread badge right next to it), and its count could be actively wrong -- reported live, a raider with every slot genuinely BiS-tagged saw "7 slots missing," because the badge is computed right after login, before the roster's item catalog has actually finished loading. Rather than patch a confusing, easy-to-break nav element, it's gone; the equivalent count still shows in context on the profile's own Wishlist sub-tab.

---

## [3.60.32] - 2026-08-25

_Duplicate version number: this block is PR #740, which opened a second 3.60.32 heading instead of joining the existing one below. A released number is never reissued, so it stands as it is; #966 adds the CI check that refuses the next one._

### Backend

- A raider marking a self-received item (e.g. a crafted piece) never saw it take effect on their own BiS list, even though the request had already been auto-approved -- `self_received_requests` only had SELECT policies for officers/team_leaders/site_admins, so a raider's own browser query for their own approved rows was silently blocked by RLS and came back empty, while an officer looking at the same player's profile saw it fine. Added a `is_own_player(player_id)` SELECT policy so a raider can read their own rows (`20260824233302_own_self_received_requests_read.sql`). See `docs/RLS.md`.

---

## [3.60.32] - 2026-08-24

### Frontend

- Added a "RECEIVED" badge to the officer Priority List's ranked-player rows -- flags when a player has already been awarded that exact item on that exact difficulty this season, so officers can weigh it during discretion calls. Purely informational; doesn't affect ranking.

---

## [3.60.31] - 2026-08-23

### Frontend

- **Split Drift into its own section on the Priority List sub-tab** -- it used to be a third entry type mixed into the "Priority List Conflicts" banner alongside stale-after-Heroic #1s and same-boss stacking, with no dedicated explanation of what it meant. It's now its own collapsible banner with a help-panel entry: a saved item/track priority order (committed via the Priority Edit modal) whose top 3 no longer matches what the scoring formula ranks today, because a scoring update after the save reordered someone's performance enough to bump them in or out of the top 3.
- **"Priority List Conflicts", "Drift", and "#1 Priorities Held" now start collapsed**, showing a one-line overview (e.g. "2 stale-after-Heroic, 1 same-boss") instead of the full list -- click a section's header to expand it. Previously all three rendered their entire detail list inline every time, which got long once a raid had 30+ managed items.
- Clarified the "Already has this slot" hover tooltip on the Priority List's ranked-player rows -- it used to just restate which item(s) the player already has, without saying why that's worth noticing. Now reads "flagged in case someone else needs this item more."

## [3.60.30] - 2026-08-22

### Frontend

- The Loot Import tab's "Recent RCLC Imports" history used to show a flat list of every individual item ever imported, capped at the last 100 rows -- confirming "did my paste go through" meant scrolling through a long item list with no sense of when an import ran or who ran it. Rebuilt into one row per _import event_ (Time, Imported By, # of Items), grouped from `audit_log` by the fact that every item from one `import_rclc_loot()` call shares the exact same `created_at` (Postgres freezes `now()` for the whole transaction). Click a row to expand a per-player breakdown (name and item count only, not the items themselves). The list is season-scoped via a dropdown, defaulting to the currently active season.

### Backend

- `import_rclc_loot()` now writes `{summary, season}` as its audit-log detail instead of a bare summary string, so the season filter above has something to filter by -- `audit_log` has no season column of its own and `rclc_loot.season` has no reference back to which import wrote it, so this was the only way to make season-scoping possible going forward. Entries imported before this change keep their old plain-string detail and show up under an explicit "Unknown season" bucket rather than being dropped or guessed at (`20260822163718_import_rclc_loot_audit_season.sql`). See `docs/database-decisions.md`.
- The Attendance tab's "Refresh from WCL" was silently excluding real raid nights for teams whose logs mix M+ keys with raid pulls in one continuous WCL session (Hellfire's Aug 18/20 "Normal"/"Normal/Heroic" reports) -- `wcl-sync`'s `refreshAttendance` classified a report's zone from the report's single top-level `zone` field, which reflects whichever zone WCL considers primary for the whole log and can land on the dungeon's zone instead of the raid's for a mixed session. Added a fallback check: a report whose top-level zone doesn't match now gets one more look at its actual fight-level `encounterID`s against the configured raid's boss list before being excluded, so a real boss pull anywhere in the log is enough to count the night.
- The same mixed-session shape (M+ keys logged alongside raid pulls) also broke late-arrival detection: `getFirstPullParticipants` picked "the first fight in the log with a difficulty value" as the raid's first pull, which a dungeon pull qualifies as just as well as a real boss pull -- so once a night's log started with keys, everyone not in that 5-person key got flagged `WCL (Late?)` instead of `Present`. Now filters to the configured raid's own `encounterID` list (same list the zone fallback above uses) before picking "first pull," so a dungeon pull earlier in the log can no longer be mistaken for it.

---

## [3.60.29] - 2026-08-22

### Frontend

- Fixed the Season Loot Pace report's season dropdown showing "Midnight Season 1" twice. `rclc_loot.season` is supposed to store the compact season code (`MID1`), same convention as `priority_order.season`/`scoring.season`, but both RCLC paste-import call sites (`js/tabs/tab-loot-import.js`'s officer Loot Import tab and `js/officer-quick-actions.js`'s public-page quick-actions widget) wrote the raw display name straight through instead of running it through `seasonCodeForDisplay()` first -- so imports landed as literal `"Midnight Season 1"`/`"Midnight Season 2"` rows sitting alongside correctly-coded `MID1` rows, and the dropdown's season translation showed the same label twice (once translated from the code, once passed through unchanged since it didn't match the code pattern). Existing mislabeled rows need a one-time manual data fix (see PR).

### Backend

- A site admin with no `team_members` row on a given team and no `guild_officers` row hit a 400 on every single `players` write against that team -- surfaced live running the Reports tab's bulk Raider.IO tier sync against Hellfire from a Phoenix-team-leader/site-admin session. The RLS policy on `players` already lets `is_site_admin()` through (2026-08-15 sweep), but `restrict_players_self_update_to_bonus_roll()`'s hand-mirrored copy of that same predicate was never updated to match, so it fell through to its raise-exception path on every row. Added the missing `is_site_admin()` clause (`20260822194907_players_self_update_trigger_site_admin.sql`). See `docs/database-decisions.md`.

---

## [3.60.28] - 2026-08-22

### Frontend

- Added a "Tier Sets" sub-report to the officer Reports tab: a roster-wide table of each active player's tier-set piece count, so officers can see who's behind on tier without opening every profile card individually. Reads the same `tier_pieces_equipped`/`tier_pieces_synced_at` data the profile badge already shows, with its own "Sync Roster Tier Counts" button (`syncRosterTierCounts()`, shared with the Priority tab's) to refresh from Raider.IO in place.

---

## [3.60.27] - 2026-08-21

### Frontend

- The public landing page's raid progression card showed a bare "0 pulls" on every boss row before AOTC, reading as a confusing duplicate of the real Heroic pull count on the line right below it. That badge is the Mythic pull count specifically -- always 0 while a team is still working Heroic and hasn't touched Mythic at all -- so it's now hidden whenever there's genuinely nothing to report (0 pulls, not killed), matching what the header/progress bar already do for the same pre-AOTC state.

## [3.60.26] - 2026-08-21

### Frontend

- Fixed the Season Settings > Progression tab's boss rows rendering as a stack of full-width lines instead of one compact row -- the drag handle, boss name, "Mythic kill" date, and remove button each landed on their own line, and the small remove button stretched to fill the whole row width (showing as a big empty-looking box with a tiny "x" in it). The row reused `.prio-drag-item`, a CSS class meant to hold a nested `.prio-drag-item-row` for its actual horizontal layout (see `js/tabs/tab-priority.js`'s priority editor), but never added that inner wrapper.

## [3.60.25] - 2026-08-20

### Frontend

- Marking a wishlist-tagged "Crafted" (or M+/Catalyst) BiS pick as received no longer also marks every other slot tagged with that same source as received. A raider's own wishlist BiS entries never carried the specific slot a "Mark received" click was for, so the request went out with no slot recorded -- and since M+/Crafted/Catalyst are placeholder sources that can legitimately cover several different gear slots at once under the exact same name, an approval for one slot lit up all of them.

### Backend

- `wcl-progression-sync` silently stopped writing any boss progress data weeks ago -- its `reports()` query was hitting WCL's max query complexity limit (50000) on every single call, every team, every cron tick, and failing outright with no thrown error anywhere in the pipeline, so `team_raid_progress` just quietly stopped updating with no indication why. Caught live via diagnostic logging after a raid night with 3 confirmed Heroic kills still showed 0/8 on the public progression card. Halved `REPORT_LIMIT` (100 -> 50 reports per page) to bring the query back under the complexity cap with real headroom against the same regression recurring as the season's report/fight history grows.
- `wcl-progression-sync`'s pg_cron raid-hours window widened from 9:30pm-midnight Eastern to 8pm-2am Eastern -- the old window was too tight around the raid's actual start/end times, so a raid running past its usual bounds could tick past the window before the boss-progress sync ever ran (`20260821010329_wcl_progression_sync_wider_window.sql`). Still DST-safe year-round with no manual twice-a-year edit needed; raid days unchanged.

## [3.60.24] - 2026-08-19

### Frontend

- The self-received request form's note now matches what actually happens: it only says "An officer will review and approve this" when the source is Other (the one source that still requires review), and says the item will be added right away for every other source (M+, Great Vault, Crafted, Catalyst, Bonus Roll). Previously it always said an officer would review, even though tagging your own character auto-approves for every source.

### Backend

- `submit_self_received()` no longer auto-approves a self-tagged receipt when the source is Other, even for a raider tagging their own character -- it now goes to officer review like every other source did before auto-approve existed. Caught live: a raid drop already logged from the RCLC import got self-tagged as Other and auto-approved as a duplicate with no review (`20260819191008_self_received_other_source_requires_review.sql`).
- Auto-approved self-received submissions now write an Audit Log entry ("Self-Received Auto-Approved", with the item/track/source) -- previously an auto-approved submission left no trace anywhere an officer could see it, since it never appears on the Requests tab (pending only) and never logged the way a manual approve/reject does (`20260819191732_self_received_auto_approve_audit_log.sql`).
- `import_rclc_loot()` matched a raider to their `players` row by an exact name+realm string, but RCLC reads the realm straight from the WoW client, which strips the space from a multi-word realm name (e.g. "WyrmrestAccord", "Area52") while the DB's officer-typed `name_realm` keeps it ("Wyrmrest Accord", "Area 52"). Every multi-word-realm raider's match missed on that space, so the import silently created a new, already-archived duplicate player row for each of them and attributed their loot to it instead of their real character. Caught live: 6 raiders' loot from the same raid night (10 items total) landed on invisible duplicates. The match now ignores whitespace on both sides.

## [3.60.23] - 2026-08-19

### Frontend

- A ring/trinket BiS'd on both its numbered slots (e.g. Trinket 1 and Trinket 2) no longer shows twice in the BiS List summary or an officer's read-only Wishlist view -- it's the same physical item either way, so it now lists once.
- On a raider's own Wishlist, the "Already your Trinket 2 BiS pick"-style note and locked buttons now only show on the slot that was auto-synced from the other -- the slot the raider actually tagged stays freely editable with no note, instead of both sides showing the same lock.
- The loot feed no longer shows Normal-difficulty drops as "Other" -- they now correctly show "Normal".

### Backend

- Added `item_preferences.synced_bis` to distinguish an explicit BiS tag from the row auto-mirrored onto its sibling numbered slot (`20260819183224_item_preferences_synced_bis.sql`).

## [3.60.22] - 2026-08-19

### Frontend

- Fixed Commit Scores computing attendance from only part of the season on a team past 1000 attendance rows, and writing that as each player's stored score. Phoenix was already past it, so a player who attended 1000 nights and missed the next 160 was being scored as if they had attended everything. Committing now reads the whole history, and refuses to write anything at all if that read fails (#707).
- Fixed the officer audit log quietly dropping its oldest entries once a team passed 1000 logged actions. The log only ever grows, and Phoenix was at 944 (#707).
- Fixed the "add a raid night" dropdown on a player's attendance panel missing the oldest raid nights on a team past the same cap (#707).
- Fixed the saved priority order truncating once a team accumulates about 1000 ranked rows across seasons. A rollover does not clear the old ones, so this was a season or two away (#707).

## [3.60.21] - 2026-08-19

### Frontend

- The loot, attendance and team wishlist reads now page the same way as everything else, through the shared helper added in 3.60.19. Each had its own hand-rolled loop, and they disagreed about what an empty result meant, how long to wait, and when to stop, so a table whose size landed on an exact multiple of 1000 rows cost an extra request every load (#707).
- The attendance read now has a time limit. It deliberately had none, dating from when a slow read could be answered with the old Google Sheet's data instead, but that sheet has been retired since 3.42.0, so a read that never came back simply left the page waiting forever (#707).
- Loot with no award date is now listed last instead of in an arbitrary position, and an empty loot history is no longer reported the same way as a failed one (#707).

## [3.60.20] - 2026-08-19

### Frontend

- Officer wishlist views now read each item preference's season, so a pick tagged in a previous season no longer shows up as a current BiS entry or hides the officer's own pick for that slot. The raider's own view already filtered these out; the officer side could not, because it never fetched the column (#707).
- A failed wishlist load now says so instead of showing every raider as having an incomplete wishlist. One failed request used to read as "nobody tagged anything" for the rest of the session, with the notes tab empty and the Wishlists Completed card at zero, and nothing retried (#707).

## [3.60.19] - 2026-08-19

### Frontend

- Fixed the officer Attendance grid quietly dropping the oldest raid nights once a team passed 1000 attendance rows. The read behind the grid had no pagination, so Supabase's row cap truncated the result and returned it as an ordinary success with no error. Because the read was ordered newest-first, what went missing was the start of the season, both from the grid and from the raid-night dropdown. Phoenix was already past the cap when this was found.
- Fixed the same truncation in the "Not on Roster" backfill that runs when a player is added mid-season. That path reads every raid night the team has before the player's join date and then writes a row for each one, so a capped read did not just display less: it wrote an incomplete attendance history that afterwards looked like real data. It also read without any ordering, which meant which nights got filled in could vary between runs.
- Both reads, and the player's own attendance read alongside them, now page through a shared helper. Paging is keyed on row id with an exact count taken on the first page, so a result that is an exact multiple of the page size does not cost a wasted request, a short page part-way through does not end the read early, and each page gets its own timeout rather than sharing one budget across the whole read. A failed or timed-out read now returns nothing at all rather than the rows it had managed to collect, so a partial result can never be mistaken for a complete one.

## [3.60.18] - 2026-08-19

### Frontend

- Fixed the officer Roster, Attendance and player profile views showing every raider at 0% attendance whenever the attendance data had not finished loading, or had failed to load. The percentage came from a field that was filled in by the old Apps Script payload and has been empty since that was retired, so what the pages actually had was no attendance at all, displayed as a confident zero. The visible damage was mostly in the things built on top of it: the "low attendance" roster filter matched every player on the team, the below-threshold list on the Attendance tab named everyone, sorting by attendance did nothing, the Avg Attendance stat read 0%, and each roster row drew a full red bar. Unknown attendance now shows as a dash, sorts to the bottom, and is left out of the average instead of counted as a zero.
- The Trial Promotions panel and the Attendance tab's below-threshold list now say when attendance is still loading or could not be loaded, rather than rendering as an empty list. Both of those read as a real answer ("no trials are ready", "everyone is above the threshold") when in fact nothing had been measured yet.
- Fixed archived seasons storing a blank attendance column for every player. The season archive copied the same empty field, so both archived seasons on the site show a dash for every raider's attendance. Archiving now works the percentage out at the time it runs, and refuses to archive at all while attendance is unavailable, since archiving cannot be undone. A player with no raid nights inside the season is stored as blank rather than 100%, so "never raided" stays distinguishable from a perfect season. Repairing the two archives already stored is tracked separately in #702.
- Archived season snapshots now record each player's ID alongside their name. The name was the only link back to the roster, so anyone who transferred or renamed after a season was archived no longer matched their own history.

## [3.60.17] - 2026-08-18

### Frontend

- Wishlist "Catalyst Only" status no longer shows on rows where it can't actually apply: the tier token row itself (the actual class tier piece never goes into the catalyst -- it's the other, non-tier item in that slot that gets catalyzed into it), and any slot the catalyst can't touch at all (Neck, Finger, Trinket, Weapon, Off Hand -- only the 9 armor slots are catalyst-eligible).

## [3.60.16] - 2026-08-17

### Frontend

- The Priority List sub-tab now shows each ranked player's current wishlist tag for that item (e.g. BiS, 2nd Choice, or "No wishlist tag" if they never tagged it) right next to their name -- previously an officer had to leave the tab and check the raider's own wishlist separately to see what they'd actually set.

## [3.60.15] - 2026-08-16

### Frontend

- Redesigned the Priority tab's two conflict views, which had grown confusingly redundant now that a raid has 30+ managed items:
  - **Priority List** sub-tab: replaced the "players holding 2+ #1 priorities" outlier banner (nearly the whole roster once item count grows) with an always-visible "#1 Priorities Held" table -- every player currently holding at least one #1, their total count, and a flag if any of those #1s share a boss (an actual same-kill scheduling conflict). The narrower "Priority List Conflicts" banner (stale-after-Heroic #1s, same-boss stacking, top-3 drift) stays, just without the redundant duplicate-#1s entries. Rows with 4+ #1s get a red-highlighted count as worth a look.
  - **Contested Items** sub-tab: now merges the officer's BiS grid with every raider's own wishlist BiS tags (previously read the officer grid only, so a team relying mainly on raider self-tagging saw this tab read as almost empty). Items are collapsed by default -- name, slot, and contestion count -- click to expand and see who wants it and their current priority rank. Dropped the old "flags any player holding 1st priority on more than one item" badge here, since that's now the Priority List sub-tab's job. Only lists items wanted by 6+ players -- below that it's not rare enough to be useful information once wishlists fill out.

### Backend

- `generate_priority_order()` now factors in how much priority a candidate already holds across the _rest_ of the priority order, not just whether they hold a #1 elsewhere. A new `avg_existing_rank` sort tier (each candidate's average rank across every other item/track they're placed on this season, excluding the exact item/track being generated) sits after tier-piece catch-up and before raw score: someone already well-prioritized elsewhere gets deprioritized against further stacking, and someone who's been sitting at rank 10+ everywhere (or nowhere at all) gets a real boost -- not just avoiding a #1-vs-#1 collision, the whole ranked list now spreads priority more fairly. Never overrides an actual BiS/tier need. See `docs/database-decisions.md` (2026-08-17).

## [3.60.14] - 2026-08-16

### Frontend

- The Priority Order edit modal's "Suggest Order" re-click behavior (3.60.13) now handles the case where every eligible candidate already holds a #1 priority elsewhere: instead of giving up when nobody's at zero, it promotes whichever candidate holds the fewest #1s.
- An officer viewing a raider's wishlist (Roster tab profile card) now sees the same rank pill (e.g. "1 H", "2 M") next to each item that the raider already sees on their own wishlist -- previously only visible on the raider's own view, so an officer had to leave the card and open that item's Set Priority modal separately just to see where it currently ranked.

### Backend

- `build_rclc_export()`'s `players` (BiS-fallback wishlist) section always came back empty: it read from `bis_items`, which has been effectively dead since raiders/officers moved to self-service wishlist tagging in `item_preferences` (see `20260725135340_bis_items_item_preferences_season.sql`). Every `/rcpl` export was shipping `players: {}` regardless of team, which the addon's import screen surfaced as "Import succeeded but contained no player entries" even when the ranked priority data came through fine. Now reads `item_preferences` rows tagged `status = 'bis'` instead.

## [3.60.13] - 2026-08-16

### Frontend

- The Priority Order edit modal's "Suggest Order" button now avoids stacking two #1 priorities on the same raider on a re-click. The first suggestion still always shows the algorithm's raw top pick as-is, even if that person already holds rank 1 on another item/difficulty's saved priority order; clicking Suggest Order again promotes the next eligible candidate (no existing #1 elsewhere) into the #1 slot instead, leaving the rest of the ranking untouched.

## [3.60.12] - 2026-08-16

### Frontend

- Renamed the default wishlist tier labels "Good"/"OK" to "2nd Choice"/"Sidegrade" (teams with a custom label override in the admin panel are unaffected). Also reworded the tier-slot wishlist note: raiders were defaulting to tagging the tier-set piece as BiS even when a non-tier piece in the same slot had better stats, since the old note only explained the Catalyst Only tag and never said not to default to the tier piece. It now says explicitly not to default to the tier piece, and to tag the non-tier piece BiS with the tier piece as 2nd Choice/Sidegrade/Pass (whichever fits) instead of reaching for Catalyst Only, which is reserved for a piece that isn't your best stat pick but you'd still take for the set bonus.

## [3.60.11] - 2026-08-15

### Frontend

- Fixed the officer Priority Order edit modal ("Set Priority") so a long ranked list no longer overflows past its own scroll boundary and renders behind the Suggest Order / Cancel / Save Priority button row. The player list now scrolls in its own internal region while the header and action buttons stay fixed in place.

## [3.60.10] - 2026-08-15

### Frontend

- The `#profile/<name>` URL deep-link now accepts an optional `#profile/<name>/<subtab>` form to land directly on a specific profile sub-tab (Overview/BiS/Wishlist/Stream) instead of always opening on Overview -- added for the Discord bot's missing-setup DM to link straight to a raider's Wishlist tab (wga-raid-bot#8). Falls back to Overview (no error) if the subtab is invalid or unavailable (e.g. a stale `/wishlist` link on a team with the BiS/wishlist feature off).

## [3.60.9] - 2026-08-15

### Frontend

- Site admins (and officers) can now use the "Look Up a Raider" dropdown on index.html for a team they haven't personally claimed a character on -- it used to hide the whole card and show only the "claim your character" prompt whenever the logged-in account had no linked character on the currently-viewed team, which locked admins out of browsing any team's roster except the one they'd personally claimed on. Combined with the existing team switcher, an admin can now switch to any team and look up any of its raiders' profiles.

### Backend

- `is_site_admin()` is now OR'd into every remaining officer-write RLS policy (`players`, `attendance`, `bis_items`, `item_preferences` note-clear, `player_wcl_season_perf`, `priority_order`, `rclc_loot`, `scoring`, `streamers`, `team_raid_progress`) -- a site admin with no `team_members` row on a given team hit RLS write rejections there, surfaced live as a rejected "Fetch WCL Performance" on a team the admin hadn't personally claimed a character on. See `docs/database-decisions.md` for the full writeup.
- New `wishlist_setup_status()` function, callable with the service-role key, gives the Discord bot a per-team list of active raiders missing a wishlist, missing a BiS source link, or missing a real BiS pick on one or more wishlist rows -- reproduces `wishlistCompleteness()`'s missing-BiS-pick rule (sibling mirroring, one-hand/off-hand requirement, officer `bis_items` picks) rather than a simpler "every slot tagged" check. See `docs/database-decisions.md` for the full writeup.

## [3.60.8] - 2026-08-15

### Frontend

- Fixed the officer/admin Wishlist section silently showing a raider's wishlist as partially or entirely untagged once a team's `item_preferences` grew past 1000 rows -- the team-wide fetch backing that view had no explicit ordering or pagination, so Supabase's row cap quietly dropped whatever fell past it (in practice, whichever rows happened to land outside the returned page, which skewed toward recently-tagged/recently-edited items). The raider's own wishlist view was unaffected since it queries only its own rows. The fetch now pages through all rows for the team.

## [3.60.7] - 2026-08-14

### Frontend

- A raider's wishlist can now hit "100% tagged" (every eligible item has some status) while no slot actually has a real BiS pick -- everything tagged Good/OK, for example -- and the BiS List quietly falls back to a "(Wishlist)" pick for every slot. The Wishlist section (both the raider's own view and the officer profile card) now separately flags which slots are still missing an actual BiS-status tag, and the officer badge no longer reads green 100% when that's the case.
- Added a notification badge for raiders missing a BiS pick somewhere: a count badge on the logged-in nav button (sitewide) and another on the profile's Wishlist sub-tab, both reflecting the same missing-slot count above.

## [3.60.6] - 2026-08-12

_Duplicate version number: this block is PR #688, which opened a second 3.60.6 heading instead of joining the existing one below. A released number is never reissued, so it stands as it is; #966 adds the CI check that refuses the next one._

### Backend

- Editing a season signup that's already `approved`/`added` no longer bounces it back to `pending` review when the edit doesn't actually change anything -- confirmed live, a raider re-submitted their already-added signup unchanged and it landed back in the officer review queue with nothing to review. Also fixed the edit form (and this new no-op check) showing a stale character name/class/spec after an officer manually renamed/reclassed the linked roster player directly -- it now reflects the roster's current state. See `docs/database-decisions.md` for the full writeup.

## [3.60.6] - 2026-08-11

### Frontend

- The Priority Order editor's wishlist status text (next to each ranked raider) now uses the team's own custom status label overrides instead of hardcoded "Wishlist: Good"/"OK"/"Catalyst Only" text -- every other wishlist status display on the site already respected these. Also fixed an empty "()" rendering for a raider with no other status text to show.
- Fixed the Priority Order editor's ranked list wrapping its Score/status text mid-word when the row ran out of horizontal space -- the score/status text now always sits on its own line below the name, instead of squeezing into whatever space was left on the name's row.

### Backend

- `generate_priority_order()` now returns the raw wishlist status (`bis`/`good`/`ok`/`catalyst`) as its own column instead of baking pre-formatted text into `status_label`, so the client can apply the team's label overrides. Also fixed a real bug this surfaced: `check_priority_order_drift()`'s hardcoded positional column list was silently misreading the new column as the row-ordinality value, scrambling its "current top 3" comparison. See `docs/database-decisions.md` for the full writeup.
- Wishlist status is now a hard sort tier for every item (BiS/untagged-BiS-pick > Good > OK/Catalyst, tied), not just a score multiplier -- previously a well-performing Good/OK/Catalyst raider could out-rank a lower-performing BiS raider on a regular (non-tier-token) item. Tier tokens keep their existing binary BiS-vs-sidegrade split, unaffected.
- The WCL season-performance-baseline seed (`_seedScoringFromSeasonPerf()`, Season tab's "Fetch WCL Performance") now logs a console error if the `scoring` upsert fails instead of failing completely silently.

## [3.60.5] - 2026-08-11

### Frontend

- Wishlist notes now mirror across Finger 1/Finger 2 and Trinket 1/Trinket 2 the same way BiS/Good/OK/Catalyst/Pass status already does -- editing a note on one numbered slot updates the other too (when it's already tagged), instead of the two notes silently drifting apart for what's the same physical item. Weapon/Off Hand stay independent, matching status's own behavior there.
- Other Sources (M+/Crafted/Catalyst) rows now only show the BiS status button instead of all 5 -- those rows are always BiS the moment they're added and lock permanently from there (a real raid item tagged BiS for the same slot removes the placeholder outright rather than demoting it), so Good/OK/Catalyst Only/Pass could never actually be used and only ever rendered as dead, disabled buttons.

## [3.60.4] - 2026-08-10

### Frontend

- Fixed the Priority > Notes sub-tab (and its badge count) showing the same note twice when a raider tagged an identical note on both Finger 1/Finger 2 or Trinket 1/Trinket 2 for the same item -- those are two separate rows under the hood for the same raider opinion, now deduped to one. A genuinely different note per numbered slot still shows separately.

## [3.60.3] - 2026-08-10

### Frontend

- The BiS Source submission error message now shows the actual reason (e.g. "You already have a BiS submission pending officer review") instead of a generic "Failed to submit."
- The officer-facing profile card's Wishlist section header now shows a completion badge (e.g. "70% (14/20)", red until complete, green once every eligible item is tagged) -- a quick visual clue that a raider missed slots, without opening/scrolling into the section.
- **Fixed the Priority > Notes sub-tab (and its nav badge count) silently dropping notes on Finger 1/2, Trinket 1/2, Weapon, and Off Hand items.** It used "has a slot" as a proxy for "is a placeholder" (M+/Crafted/Catalyst), which broke once those 6 rows started giving real items an explicit slot too -- any note tagged there was invisible to officers. Now keyed off the item's own placeholder identity instead.

### Backend

- Blocked a raider from submitting a second BiS Source link while one is already pending officer review -- `submit_bis_link()` had no guard, so resubmitting piled up duplicate pending requests in the officer queue. See `docs/database-decisions.md` for the full writeup.

## [3.60.2] - 2026-08-10

### Frontend

- Clarified the tier-slot BiS-vs-Catalyst-Only guidance shown on Head/Shoulder/Chest/Hands/Legs Wishlist cards -- now explicitly says a non-tier piece with the best stats should be tagged BiS (not Catalyst Only) if you plan to catalyze it, reserving Catalyst Only for a piece you'd only take to fill the set-bonus slot. Made more visually prominent (gold, bolded call to action) since it was getting missed.
- **Fixed the Finger 1/Finger 2 and Trinket 1/Trinket 2 card headers showing mismatched "N tagged" counts and missing dots/highlighting for the same item.** The previous completeness fix (3.60.1) only corrected the top summary's math -- the card header count, colored dots, and button highlighting still looked up a row's status via an exact-slot-only match, so a ring/trinket tagged under one numbered slot displayed as untagged under its sibling. Also: a slot card now shows green/"all tagged" once its real BiS is covered by an Other Sources (M+/Crafted/Catalyst) tag, even if not every raid item underneath has its own status -- matches the raider's actual plan for that slot instead of asking for redundant tagging.
- **Fixed an officer's open player card duplicating on the page** whenever it re-rendered without a full roster table rebuild -- most visible clicking "Show all N other tagged items" on a player's Wishlist section, which appeared to open a second full profile view instead of just expanding the list.
- The officer-facing "N other tagged items" Wishlist list now lays out in 2 columns (auto-collapsing to 1 on narrow screens) instead of one long single-column stack, since it can run 30+ rows deep.
- Officer-view Wishlist rows now show the Wowhead item hover tooltip (icon/name is a linked, tooltip-enabled item link) -- previously plain text, unlike every other item row on the site.
- The "Submitted -- pending officer review" confirmation after submitting a BiS Source link is now larger, bold, red text -- it was easy to miss at the previous plain/muted size.

### Backend

- Extended `item_preferences` read access to site admins and guild officers -- previously only an officer/team leader on that specific team could see a raider's wishlist tags at all, so a site admin (or guild officer) covering another team saw nothing. Same view-only precedent as `audit_log`/`team_members`. See `docs/database-decisions.md` for the full writeup.

## [3.60.1] - 2026-08-10

### Frontend

- **Fixed Wishlist completeness wrongly requiring the same ring/trinket to be tagged twice.** Finger 1/Finger 2 and Trinket 1/Trinket 2 show the same candidate items since either slot can hold the same physical item -- but completeness was treating a status set on one side as not covering the other, so a fully-rated ring could still show as "missing" under its second slot. Tagging either side now counts for both (a status set on one numbered slot always applies to its sibling for that same item). The Wishlist summary also now shows both counts together, e.g. "16/16 slots tagged (45/45 items tagged)."

## [3.60.0] - 2026-08-10

### Frontend

- **Wishlist completeness is now tracked per item, not per slot.** Previously a slot counted as "done" the moment any one item on it had a status -- a raider could tag a single BiS pick per slot and show as 100% complete while every backup/sidegrade option sat untagged. Now every eligible item in a slot needs its own status (BiS/Good/OK/Catalyst Only/Pass) before that slot clears, with the raider's own Wishlist summary, the officer BiS Lists badge, and the Roster tab's completeness stat all showing remaining item counts (e.g. "Neck (2)") instead of just a bare slot name.
- Officers can now clear a raider's wishlist note directly from the Priority > Notes sub-tab ("Clear Note" button) -- useful for wiping redundant/noisy notes (e.g. restating a status that's already obvious) without touching the raider's actual tag.

### Backend

- Fixed a real regression in `generate_priority_order()`: it had matched wishlist tags by `item_id` _and_ `slot = null` since Wishlist ranking first shipped, which silently stopped working once Finger/Trinket disambiguation (#623) and the Weapon/Off Hand dual-wield fix (#673) started writing an explicit slot on real items. Any status tagged on one of those rows since -- including `Pass` -- was invisible to priority-order generation. Now matches by `item_id` alone and takes the most-favorable status across a player's rows for that item. See `docs/database-decisions.md` for the full writeup.
- Added a narrow officer UPDATE policy + restrict trigger on `item_preferences` so an officer can null out a raider's `note` column (and only that, and only to `NULL`) -- backs the new Clear Note button above.

## [3.59.0] - 2026-08-09

### Frontend

- **Raiders can now declare which boss they're planning to spend their weekly Bonus Roll on** -- a new "Bonus Roll" section on their own profile lets them pick a current-raid boss (or clear it once they've gotten what they wanted), highlighted in gold when set. Purely informational: it has no effect on Priority order. Officers see it at a glance as a 🎲 badge next to the raider's name on the Roster tab.

### Backend

- Added `players.bonus_roll_encounter_id` (nullable, FK to `raid_encounters`), a narrow self-service UPDATE policy (`is_own_player(id)`) plus a restrict trigger locking non-officer updates through that policy to just that one column. See `docs/database-decisions.md` for the full writeup, including two rounds of test-driven fixes to the trigger's exemption logic.

## [3.58.2] - 2026-08-09

### Frontend

- **Fixed a raider's tagged Wishlist BiS picks not showing up in their BiS List when viewed by anyone other than themself.** The BiS List's wishlist merge only ever worked for the raider's own logged-in view of their own profile -- anyone else browsing their profile from the public roster (officer, teammate, guildmate) saw only the officer's curated `bis_items` picks, silently missing every item the raider had tagged BiS on their own Wishlist. Now reuses the same cached wishlist data the profile's Wishlist tab already fetches for that view.
- **Fixed the BiS List showing a tier token's generic name (e.g. "Venomwoven Idol") instead of the raider's own resolved class piece.** The profile card's BiS/Priority row never applied the class-specific tier-token resolution tab-bis.js's own grid already does -- every viewer, including the raider looking at their own BiS List, saw the raw token name for any tier-slot pick. Now resolves for display the same way, while keeping every underlying lookup (priority rank, received/self-received matching, Mark Received) on the token's own name so nothing else breaks.

## [3.58.1] - 2026-08-08

### Frontend

- The officer-facing compact Wishlist row (#672 follow-up) now shows each item's slot next to its name, color-coded to match the same slot colors used elsewhere -- the compact single-line row had dropped the slot entirely, leaving no way to tell what a tagged item was for without expanding it.

### Backend

- `generate_priority_order()`: a raider with the dropping tier token tagged as their actual BiS (or an untagged `bis_items` pick for it) now outranks anyone who only tagged it as a sidegrade (Good/OK/Catalyst Only), regardless of tier-piece count -- `tier_rank` (#651) now only breaks ties among raiders who are all keeping the piece for real. See `docs/database-decisions.md` for the full writeup.

## [3.58.0] - 2026-08-08

### Frontend

- **The read-only Wishlist view an officer (or teammate) sees on someone else's profile is now compact and BiS-first.** Every tagged item used to render as a full detail card (icon, slot/armor/stat pills, boss line, status badge) all at once regardless of status, which got noisy fast on a filled-out wishlist. Rows are now a single compact line (icon + name + status), only BiS picks show by default, and everything else (Good/OK/Catalyst/Pass) sits behind a "Show all N other tagged items" toggle. A tagged item's note, if any, is now a hover tooltip instead of its own line.
- Fixed a `ReferenceError: escHtml is not defined` on that same view (and on the roster nickname-edit field) -- both called a same-named function that only exists in `js/tabs/tab-attendance.js` (officer.html-only), so it threw the moment either rendered on index.html, which never loads that file. Both now use `_esc()`, the escaper already meant to be common.js-safe on both pages.
- `CLASS_WEAPON_TYPES` (Kat-curated) now allows Demon Hunter one-handers to include Daggers, not just Axe/Sword/Fist Weapon/Warglaive -- Wishlist and BiS grid Weapon-row filtering were silently hiding a legal DH weapon type.

## [3.57.0] - 2026-08-08

### Frontend

- **Dual-wield classes (Death Knight, Demon Hunter, Monk, Rogue, Shaman, Warrior) can now tag a second one-handed weapon for Off Hand** on both the raider Wishlist and the officer BiS grid. Previously the Off Hand row only ever accepted true off-hand-slot items (shields, tomes/orbs), so a Frost DK dual-wielding two one-handers had nowhere to tag their off-hand pick at all -- reported by a raider stuck exactly there.

## [3.56.0] - 2026-08-08

### Frontend

- **New raiders now get a nudge to fill out their gear wishlist.** For anyone who joined the roster after the current season started (and within the last 30 days), a "Wishlist not started" badge shows on the officer roster table, a "New Raider Onboarding" alert card lists everyone still onboarding on the officer dashboard, and the raider's own profile card shows a welcome banner linking to the Wishlist tab -- all three disappear immediately once the raider adds their first wishlist entry, or once 30 days pass (#478).

## [3.55.0] - 2026-08-08

### Frontend

- **The public progression card now tracks Heroic the same way it already tracks Mythic** -- each boss shows a live Heroic kill date (once cleared) or current pull count and best % remaining, with a report link when available. AOTC now updates itself automatically from the last boss's Heroic kill date instead of requiring an officer to click "Fetch from WCL" + Save in Season Settings (#629).
- **The card's header score now shows Heroic progress (`x/y H`) while a raid is still working toward AOTC**, alongside Mythic (`x/y M`) once mythic pulls exist too -- instead of a static "0/x M" that looked like no progress at all while a guild farmed Heroic bosses ahead of AOTC. Switches to Mythic-only, permanently, the moment AOTC is achieved. The progress bar follows the same switch.

### Backend

- `wcl-progression-sync` now aggregates both Mythic and Heroic from a single unfiltered `fights` query per report (bucketed by `fight.difficulty`) instead of a Mythic-only filtered one, avoiding a second WCL API round trip per zone. `team_raid_progress` gained `heroic_pulls`/`heroic_best_pct`/`heroic_report_code`/`heroic_fight_id` alongside its existing (previously unused) `heroic_date` column.

## [3.54.0] - 2026-08-07

### Frontend

- **A raider already added to the roster can now edit their signup while the team's signup window for that season is still open**, instead of seeing it hard-locked as soon as an officer promoted them. Editing sends the signup back through officer review (reverting to Pending) rather than writing the roster directly -- an officer still has to approve the change before it takes effect.

### Backend

- `update_own_signup()`: allows editing an `added` signup while its `season` still matches the team's active signup season (the same condition `get_own_signup()` already requires to show the raider that row at all). The edit reverts the signup to `pending` for re-review instead of touching the `players` roster row directly.

## [3.53.3] - 2026-08-07

### Frontend

- **Fixed the Player Settings panel logging a spurious "Spec Changed" audit entry on every save, even when only the nickname (or another field) actually changed.** Class/Spec always wrote to the database and audit log because the dropdowns always hold a valid selection (they're required fields) -- that was mistaken for "always changed". Now compares the selected class/spec against the player's current values and only writes/logs when they actually differ, same as Name/Realm, Joined Date, and Nickname already did.

## [3.53.2] - 2026-08-07

### Frontend

- **Fixed the officer dashboard's "Items Distributed" stat card (and the public landing page's "Items This Tier" stat) counting every season instead of just the current one.** `DATA.lootCounts` aggregates loot across the team's entire history with no season filter, so both cards were summing the pre-computed all-time `count`/`heroicCount`/`mythicCount` fields on each entry. Both now filter each player's individual loot entries by the active season, same approach the public roster page's recent-loot feed already used.

## [3.53.1] - 2026-08-06

### Frontend

- **Fixed the public roster's character profile card showing career-long Items Received and attendance instead of the current season's.** Only officer.html sets the season filter used to scope those sections (`ACTIVE_SEASON`, set via the officer dashboard's Season dropdown); index.html's profile card shares the same rendering code but never set it, so it silently stayed on "all seasons" forever, mislabeled "this tier" -- new-season loot/attendance never appeared cleared because it was actually still showing everything ever received/recorded. index.html now defaults it to the live season on load, same as officer.html does.
- The attendance trend graph (the dots under the % bar) also ignored the season filter even on officer.html -- it always showed full raid history regardless of which season was selected, unlike the % number above it. Now scoped to the selected season's date range, same as the percentage.
- Same fix for the public profile card's "click to expand" attendance detail list (No Show/Excused/Late nights) -- was also full history, so a new season's card still surfaced the previous season's flagged nights.
- An officer explicitly viewing "All Seasons" on the officer dashboard now sees an honest "N items — all-time" label instead of the misleading "N items this tier".

## [3.53.0] - 2026-08-06

### Frontend

- **The officer dashboard's Player Settings panel can now edit a roster member's nickname**, not just set one when first adding a player. Previously the only way to change an existing player's nickname was to overwrite it via the Name/Realm field, which actually renames the character record. Saves together with the rest of the panel's fields.

## [3.52.2] - 2026-08-06

### Frontend

- **"Start New Season" now also wipes M+/Crafted/Catalyst BiS placeholder entries**, not just real item picks -- every BiS list/wishlist is per-season, and what a raider wants from a Mythic+ vault or has crafted can target a completely different slot next tier, so there's no reason to carry a stale placeholder forward any more than a stale real-item pick. The archive confirmation dialog's copy was updated to match (previously said these entries were kept).

### Backend

- `archive_current_season()`'s `bis_items` wipe dropped its `is_placeholder` exclusion -- see Frontend note above. The season-history snapshot was already unfiltered by `is_placeholder`, so nothing changes about what's preserved in history. See `docs/database-decisions.md` for details.
- Fixed `add_signup_to_roster()` setting a new character's `join_date` one calendar day ahead in the evening -- it used the DB session's `current_date` (UTC), not the raid's local date. Past ~8pm EDT / 9pm EST, UTC had already rolled to the next day. Now computed explicitly in America/New_York. See `docs/database-decisions.md` for details, including which live rows needed a manual date correction.
- Fixed `import_rclc_loot()` leaving `track` null (shown as "Other" in the Loot feed) on Mythic Flex raids like Sporefall, whose RCLC instance string has an extra hyphen after the difficulty word ("Sporefall-Mythic - Flexible Raiding") that broke the old "everything after the last hyphen" parser. Now searches the whole instance string for the difficulty word instead. See `docs/database-decisions.md` for details.

## [3.52.1] - 2026-08-05

### Frontend

- The Roster tab's Discord Claims sub-tab now shows "N of M roster members have claimed a character" plus a list of who hasn't yet, so officers can see claim progress -- and who to nudge -- at a glance instead of cross-referencing the roster by hand.

### Backend

- Fixed `add_signup_to_roster()` silently resetting a raider's tenure to today on a main-swap: the new character was always a plain insert with `join_date = current_date`, since a genuine main-swap has no `(team_id, name_realm)` conflict to preserve an existing date through. Now carries the archived character's `join_date` forward, same fix pattern as the earlier `team_member_id` carry-over. See `docs/database-decisions.md` for details.

## [3.52.0] - 2026-08-05

### Frontend

- **The "claim your character" prompt stopped nagging raiders who don't need it.** Two fixes: (1) an account already claimed on a different team no longer gets the auto-popping claim modal when just visiting a team it's not on -- the inline "switch teams" card already handled this correctly, the modal just never checked; (2) the claim modal now has an "I don't have a character yet" option ([#512](https://github.com/katogaming88/WGA-Raid-Hub/issues/512)) that permanently dismisses both the modal and the inline card for that account, instead of reappearing on every visit forever.

### Backend

- Added `no_character_dismissals` (global, keyed on `auth_user_id`, no team scoping) -- a raider manages their own row directly via RLS (`auth_user_id = auth.uid()`), no RPC needed. See `supabase/migrations/20260805130058_no_character_dismissals.sql`.

## [3.51.2] - 2026-08-04

### Frontend

- **Fixed resolved class tier items showing up as duplicate, unmanageable entries on the Priority tab** -- the 65 class-specific resolved tier items added in #650 (e.g. "Damned Necrolyte's Charred Grasps") were appearing in Unmanaged Items alongside their own drop token (e.g. "Venomwoven Idol"), even though priority is only ever generated and matched against the token. Officers could accidentally set priority on the resolved item itself, which loot tracking would never actually use. Now excluded, matching the same filter Wishlist/BiS already applied.

## [3.51.1] - 2026-08-04

### Frontend

- **History tab now shows what the team was working on when a season ended** -- if a boss wasn't killed before archiving, its Mythic pull count and best % (as of the last WCL progression sync before archiving) now shows alongside the season's kill count, instead of that progress being silently lost.

### Backend

- `archive_current_season()` now folds each boss's `team_raid_progress` row (pulls/best %) into its `seasonHistory` snapshot at archive time -- the raw data was already durably stored, just never joined in. See `supabase/migrations/20260804140752_archive_season_boss_progress.sql`. Snapshot only, not a running history -- reflects progress as of the last sync before archiving.

## [3.51.0] - 2026-08-04

### Frontend

- **Priority order for tier-token drops now accounts for a raider's overall tier-set progress** -- a raider closer to finishing their 5-piece class set (especially anyone one piece from a 2pc/4pc bonus) now outranks a raider further along, on top of the existing score/wishlist/status math. A new "Sync Roster Tier Counts" action on the Priority tab refreshes every roster player's tier-piece count from Raider.IO in one pass (meant to be run right before generating priority); every individual "Sync from Raider.IO" click (raider's own profile or officer's BiS editor) keeps it fresh too, at no extra cost. A raider's own profile now also shows a raw "Tier: N/5" progress badge, separate from BiS-tagged completion %.

### Backend

- Added `players.tier_pieces_equipped`/`tier_pieces_synced_at` and rewrote `generate_priority_order()` to weight tier-token candidates by that count -- no new RLS needed, officers already had full write access to `players`. See `supabase/migrations/20260804140751_tier_pieces_priority_weighting.sql` for the exact ranking rule.

## [3.50.0] - 2026-08-04

### Frontend

- **Raiders and officers can now sync tagged tier picks against Raider.IO's equipped gear** -- a "Sync from Raider.IO" action, on both the raider's own profile (BiS List) and the officer's BiS editor, fetches equipped gear from Raider.IO's public character-profile API and auto-checks `obtained` for any of the 5 tier slots (Head/Shoulder/Chest/Hands/Legs) where the equipped item matches the tagged BiS pick. Matching is purely item-id based against the already-seeded resolved tier items (#650) -- no token or bonus-ID resolution needed, since Raider.IO reports the final resolved piece. The Omni-Curio stays out of scope, same as #650.
- The raider's own **BiS List** now starts expanded on their profile instead of behind a click -- it has its own top-level sub-tab there already, so the extra collapse was a click behind a click. The officer's inline embedded view is unchanged (still collapsed by default).

### Backend

- `bis_items` writes were officer-only; raiders can now UPDATE `obtained` on their own rows too (`is_own_player(player_id)`), needed for the self-service Raider.IO sync above. A trigger locks every UPDATE -- officer or raider -- to that one column, since `item_id`/`player_id`/`slot`/`season` are only ever set at insert.

## [3.49.50] - 2026-08-04

### Frontend

- **Wishlist and BiS grid now show the actual class tier piece instead of the generic drop token** -- Midnight Season 2's tier gear doesn't drop as the wearable item itself; bosses drop a generic per-armor-type token (e.g. "Venomwoven Idol"), which a raider manually converts into their class's named piece (e.g. "Damned Necrolyte's Charred Grasps") via an NPC. Both views now resolve and display the viewing raider's own class piece via a new token-to-class mapping, while the underlying wishlist tag/BiS pick still records the token itself -- matching what RCLootCouncil actually logs, so priority generation needed no changes.

### Backend

- Added `tier_token_map` (token_item_id, class, resolved_item_id) and seeded it for all 13 classes' 5 tier slots this season -- see `scripts/fetch-tier-resolved-items.js` and `scripts/generate-tier-token-map-sql.js`.
- Imported the 65 class-specific resolved tier items into `items` (flagged `is_ptr = true`, matching the rest of this pre-release tier's catalog rows until 12.1 ships live) and backfilled their `secondary_stats`/`main_stats`/`weapon_subtype` via `scripts/fetch-item-stats.js`.

## [3.49.49] - 2026-08-03

### Frontend

- **Wishlist/BiS grid now hide gear a class can't actually use** -- the Weapon and Off Hand rows previously showed every class's weapons/shields mixed together (a Mage could see Maces and Polearms, any class could see Shields), since neither armor type nor main stat rules out the wrong weapon type. Now filtered by a class-eligible weapon-type/shield table, on top of the existing armor/main-stat filters.
- **Filtered out healer-only and tank-only trinkets from wrong-role wishlist/BiS views** -- a trinket whose only value is healing/protecting allies (e.g. a healing-triggered proc, or an ally-shield on-use ability) now only shows to a Heal-role viewer, and one whose only value is reducing/absorbing damage the wearer takes now only shows to a Tank-role viewer, instead of every spec that happened to match its stats (or, for one healer trinket, every spec at all -- it carried no stat restriction whatsoever).

### Backend

- Added `items.weapon_subtype` (nullable text, e.g. `'Sword'`/`'Staff'`/`'Shield'`), backfilled by `scripts/fetch-item-stats.js` in the same pass as `secondary_stats`/`main_stats` -- no extra API calls needed. See `docs/database-decisions.md` (#609) for the class-weapon-type table and its sourcing.
- Fixed `add_signup_to_roster()` silently orphaning a raider's account link on a main-swap: archiving the old character never carried its `team_member_id` to the newly added character, leaving the account linked to an inactive, archived row. Now transfers the link forward. See `docs/database-decisions.md` for details.

### Frontend

- **Fixed wishlist item names wrapping mid-word on the Profile/Priority/BiS cards** -- the wider custom wishlist status labels (BIS/2ND CHOICE/SIDEGRADE/CATALYST ONLY/PASS, #515) pushed the shared item-name column below its intended minimum width, since its `flex:1` gave it an effective 0% flex-basis that the wrap calculation ignored. Now uses a matching flex-basis so the status-button row properly wraps onto its own line instead of squeezing the name. Also moved the priority-rank pill up next to the item icon/name (top-right) instead of sitting to the left of the status buttons, using the space freed up by that wrap fix.
- **Wishlist now flags a raid-drop slot already covered by an Other Sources BiS pick** -- tagging M+/Crafted/Catalyst as BiS for a slot lives on a completely separate card from that slot's own raid-drop card, so there was no indication when opening the raid-drop card that the slot was already spoken for. It now shows a heads-up note naming the source (e.g. "You already have Crafted tagged as your Other Sources BiS for this slot").
- **Linked the WGA Priority Loot addon from the Wishlist and officer Loot pages** -- officers running the Priority Order system need the addon in-game to see it; raiders can optionally install it too, to see their own Priority rank on items as they drop.

## [3.49.47] - 2026-08-03

### Frontend

- **Removed the Season Code Prefix setting and simplified Season Name/Signup Season to number inputs** -- the code/display prefix (e.g. `MID` / "Midnight Season") is now a hardcoded constant updated alongside the existing per-tier `CURRENT_SEASON` constant at an expansion boundary, instead of an officer-editable per-team setting that risked different teams drifting to different prefixes for the same real-world expansion. Both the Season Name and Signup Season boxes in Season Settings now take just the season number (e.g. `3`) and compose the full label automatically, removing the chance of a typo in the prefix wording. No effect on existing data -- every team's stored season name already matched the default pattern.

## [3.49.46] - 2026-08-03

### Frontend

- **Fixed the public site's browser tab title staying stuck on "-- Roster"** -- index.html has several client-side views (Roster, Profile, Signup, History, ...) switched via `showView()` with no per-view title update, so the tab title went stale the moment a visitor navigated anywhere else. Now reads `WGA Raid Hub -- <Team>` regardless of view; officer.html's `-- Officer` title is unaffected since that page genuinely is always the officer dashboard.

## [3.49.45] - 2026-08-03

### Frontend

- **Fixed the BiS list's "Mark received" button disappearing after a Heroic-only receive** -- a Heroic receive (in-raid or self-reported) hid the button entirely, blocking a later Mythic mark-received for the same item. Only a Mythic receive now retires the row.
- **The mark-received form's difficulty dropdown no longer defaults to Mythic** -- it opens blank and now requires an explicit choice, matching the existing validation on the source field.

## [3.49.44] - 2026-08-03

### Frontend

- **Officer attendance grid now surfaces the WCL sync's "probable late arrival" flag** -- rows with the new `source = 'WCL (Late?)'` (unclassified, status left blank) render the source in gold so an officer notices it needs a manual Late (with notice) / Late (no notice) call. A pending flag no longer scores as a 0% miss in the meantime (`computeSeasonAttendancePct` now excludes unset-status rows the same as a night with no row at all).

### Backend

- `attendance.status` is now nullable (was `NOT NULL DEFAULT 'Present'`) and `attendance.source` gained a new allowed value, `'WCL (Late?)'`, to support the flag above.
- `wcl-sync`'s `refreshAttendance()` now also detects whether a present player missed the raid's first logged pull (a new `fights`/`playerDetails` query per new report, separate from the existing kill-only `rankings` fetch so wipe-heavy progression nights don't skew the "first pull" baseline) and writes the flag instead of guessing which Late status applies. See [#633](https://github.com/katogaming88/WGA-Raid-Hub/issues/633) for the full decision writeup.

## [3.49.43] - 2026-08-02

### Frontend

- **Added "Late (with notice)" and "Late (no notice)" attendance statuses** -- 90% and 50% attendance weight respectively, alongside the existing 7 statuses. Available in the officer attendance grid, the player profile card's history and "Add raid night" dropdowns, and reflected in the attendance trend chart, roster attendance %, and the below-threshold officer detail view. See [#633](https://github.com/katogaming88/WGA-Raid-Hub/issues/633) for the full decision writeup.
- **Widened the attendance grid's source column** so "Auto (Bench)" no longer truncates to "Auto (Be..." ([#626](https://github.com/katogaming88/WGA-Raid-Hub/issues/626)).

### Backend

- New migration widens `attendance.status`'s CHECK constraint to allow the two new Late statuses.

## [3.49.42] - 2026-08-02

### Frontend

- **Fixed a syntax error opening the Priority Edit modal's player pool for names/realms containing an apostrophe** -- the pool list's `onclick` handler encoded names with `encodeURIComponent`, which doesn't escape `'`, so an apostrophe broke out of the inline handler's string and threw "missing ) after argument list", breaking the entire page script. Now matches the existing item-name encoding fix and escapes apostrophes explicitly.
- **Fixed the Priority tab getting stuck on "No priority data found" on page load** -- the boot sequence's core-data pass builds whichever tab is named in a `?tab=` deep link (including `?tab=priority`) before the heavy-data fetch that actually populates `DATA.priorityOrder` has landed, so the panel rendered against an empty `{}` and nothing ever rebuilt it once the real data arrived a moment later (switching Priority sub-tabs happened to mask this, since each sub-tab's build call picks up whatever's in `DATA` at that point). The heavy-data callback now re-renders whichever Priority sub-tab is visible once its data is actually in.
- **Fixed the Priority tab also going stale after changing Season View** -- `DATA.priorityOrder` (and its fairness-warning companions) were filtered to a season code once at load and never re-derived, so saving a new Season View on the Season Settings tab left an already-open Priority tab locked to the old season until a full page reload. Season View changes now re-derive the priority data from cached raw rows and refresh the visible Priority sub-tab immediately.
- **Fixed the Priority List's "Already has this slot" warning false-flagging Trinket and Finger (ring) drops** -- the warning treated any existing same-slot item this season as spoken for, but Trinket and Finger are dual-equip slots a player can legitimately hold two of at once. It now only flags once both slots are already filled.

## [3.49.41] - 2026-08-01

### Frontend

- **Fixed the claim modal's "wrong team" hint leading with the wrong likely cause** -- the hint told a raider who doesn't see their character to check whether they're on the wrong team, but the far more common reason is that an officer hasn't added them to the roster yet (the dropdown only lists unclaimed active players on the current team). Now leads with "ask an officer to add you" and mentions the wrong-team possibility second.

## [3.49.40] - 2026-08-01

### Frontend

- **Renamed "BiS Link" to "BiS Source"** (#627) -- "BiS Link" and "BiS List" were one word apart and easy to conflate in conversation, and "BiS Link" didn't read as what it actually does: a reference URL an officer reads and manually reflects into the BiS Manager grid, not a live-updating list. Updated the profile section label, the raider's "Submit/Update BiS List" button (now "Submit/Update BiS Source" -- it was itself a case of this exact confusion), the officer's update button, the save confirmation and audit log entry, the roster table column, the officer "No BiS Source" filter chip, and the "My BiS Changed (Same Link)" flag button (now "Same Source"). "BiS List" and "Wishlist" are unchanged. `players.bis_link` and `bis_link_requests` are left as-is -- whether the DB-level naming should follow is an open follow-up decision, not made here.

## [3.49.39] - 2026-08-01

### Frontend

- **Fixed setting a BiS ring/trinket removing the BiS tag from the other ring/trinket slot** -- the raider Wishlist tagged every ring/trinket item with `slot: null`, so tagging a BiS pick for Trinket 2 looked like a conflict with whatever was already BiS in Trinket 1 and silently demoted it. Finger 1/Finger 2 and Trinket 1/Trinket 2 now save with an explicit row so the two slots track independently. Since the same item now lists under both cards, a row already BiS on its sibling slot is now fully locked there (every status button disabled, not just BiS) with a note explaining why -- the only way to free it up is replacing it as the sibling slot's BiS pick. Tagging any other status (Good/OK/etc.) on a ring/trinket now mirrors into its sibling slot too, since a backup item doesn't care which numbered slot it ends up filling.

## [3.49.38] - 2026-07-31

### Frontend

- **Fixed Wrist showing every armor type's bracers instead of just yours** -- both the raider Wishlist tab and the officer's BiS search picker had `Wrist` wrongly listed alongside genuinely armor-agnostic slots (Neck/Back/Finger/Trinket/Weapon), so it skipped armor-type filtering entirely. Bracers are real armor (Cloth/Leather/Mail/Plate) like Chest/Legs/etc., confirmed every Wrist item in the catalog carries a real armor type -- it's now filtered the same as every other gear slot.

### Backend

- **`generate_priority_order()` now sorts bench/trial raiders by tier instead of discounting their score** -- previously a trial or bench raider's `weighted_total` was shrunk by a second status multiplier stacked on top of their role weight, and a flat 0.85 for trial Ranged/Melee turned out to be higher than a full-status healer's own role weight (0.75), letting a trial DPS outrank a permanent healer for the same item. Status now only decides which tier (full/trial/bench) a raider sorts into -- no bench/trial raider of any role can outrank a full-status raider regardless of score -- and `weighted_total` is `raw_score * role_mult` for everyone, so officers see a bench/trial raider's real score instead of an artificially discounted one. See `docs/database-decisions.md`'s 2026-07-31 entry.

## [3.49.37] - 2026-07-31

### Frontend

- **Added a "Clear My Wishlist" button** to a raider's own Wishlist tab -- previously the only way to reset a wishlist was removing every gear-slot tag and Other Sources pick one at a time. Clears everything in one action (with a confirmation prompt first), gated by the same wishlist-editing-open rule as every other edit on that tab.

## [3.49.36] - 2026-07-31

### Frontend

- **Starting a new season now also clears every player's submitted BiS link**, alongside the existing real-item BiS list wipe. A BiS link points at a specific tier's loot table, and there's no way to tell whether the site behind it happens to update in place for a new tier -- so it's cleared unconditionally rather than left for a raider to notice it's stale. Updated the archive confirmation dialog and the Officer Guide's "Season reset workflow" card to say so.

### Backend

- `archive_current_season()` now also nulls `players.bis_link` for the whole active roster, alongside its existing real-item `bis_items` wipe and `m_plus_excluded`/`is_bench` resets. Not added to the historical `bis_items` snapshot -- this is "clear it going forward," not "start preserving a historical record of it" -- and `bis_requests` (the submission/approval queue) stays untouched, same as its existing precedent of staying intact independent of season resets.

## [3.49.35] - 2026-07-31

### Frontend

- **Fixed the Roster tab's Recent Score column throwing repeatedly in production** (`column scoring.team_id does not exist`) -- #616 added a `.eq('team_id', ...)` filter against the `scoring` table, but that table has no `team_id` column at all (it's scoped by `player_id`/`season` only, and "Public read scoring" has no team restriction at the RLS level either). Fixed to scope by `.in('player_id', ...)` against the roster already loaded in `DATA`, which is what should have been there from the start.

## [3.49.34] - 2026-07-31

### Frontend

- **The attendance trend chart's monthly tooltip now shows "attended/total" raids for that month** -- previously it showed only this player's own recorded-night count (e.g. "88% (8 raids)"), which silently excludes any night they have no row for at all (a mid-month roster join, or a genuinely unrecorded night), with no way to tell that apart from "the team only raided 8 times." The total now comes from the distinct raid dates across every player that month, not just this one; the attended count is Present/Bench nights specifically (Excused/Medical Leave/Extended Leave/No Show don't count as attended, even though they still factor into the displayed percentage).

## [3.49.33] - 2026-07-31

### Frontend

- **Added a "Recent Score" column to the officer Roster tab** -- the exact committed `scoring.performance_score` value `generate_priority_order()` reads for DPS priority, previously only visible on the Scoring tab. Color-coded with the same thresholds the Scoring tab already uses. Tank/Heal roles show `--` (Priority uses Attendance only for them, regardless of whatever's stored in that column) instead of a number that isn't actually what their priority is based on.

## [3.49.32] - 2026-07-31

### Frontend

- **Season History now shows whether the WCL Performance Baseline fetch has already been run** for the newest archived season -- a live "Already fetched (N players)" / "Not fetched yet -- do this before generating Heroic priority" label next to the existing "Fetch WCL Performance" row, since nothing previously indicated this one-time step was outstanding, or reminded an officer it only stays available for the _newest_ history entry. Also added the missing step to both the in-app "Season reset workflow" reference card (Officer Guide tab) and `docs/officer-walkthrough.md`'s rollover checklist, neither of which mentioned this step before.

## [3.49.31] - 2026-07-31

### Frontend

- **Priority List now flags when a saved item's top 3 has drifted from a scoring update** -- previously a saved priority order was a frozen snapshot with nothing checking it against current performance/attendance, so a player tailing off or spiking could sit stale in a saved order indefinitely. Folds into the existing Priority List conflicts banner/badge; runs automatically right after committing Scoring tab performance updates, plus a new "Check for Drift" button for on-demand checks. Non-blocking -- nothing is auto-reordered, resolving a flag is still a deliberate re-save through the Priority Edit modal.

### Backend

- New `check_priority_order_drift(team_id, season)` function -- compares each saved `priority_order` item/track's top 3 against a live `generate_priority_order()` call (reusing that function rather than re-implementing its weighting) and returns only the ones that changed. Same non-blocking, security-invoker pattern as the existing fairness warning views (`20260713150512_priority_order_fairness_warnings.sql`).

## [3.49.30] - 2026-07-30

### Frontend

- **Added a "Guild Officer" access tier for cross-team officer dashboard access** -- a standalone, site-admin-granted role (new "Guild Officers" tab on the site admin dashboard, granted/revoked by Discord ID) for people with guild-wide authority who aren't necessarily an officer/team_leader on any one team's own roster. On a team a guild officer isn't natively an officer of, they get full view+edit access to that team's Roster (players, attendance) and can add/edit Guild Officer Bios; read-only access to Reports, Audit Log, and Priority Order (no edit/regenerate); and no access at all to Approvals (M+ Exclusions, Signups, BiS link requests), Season Settings, Priority generation/editing, Loot Import, or the Admin tab.

### Backend

- New `guild_officers` table (mirrors `site_admins`) and `is_guild_officer()`, OR'd into the `players`/`attendance` write policies, the `audit_log`/`team_members` read policies, and the `write_audit_log()`/`set_guild_officer_bios()` function gates. Deliberately not OR'd into `bis_requests`, `mplus_exclusion_requests`, `season_signups`, `self_received_requests`, `team_settings`, or the `priority_order`/`rclc_loot` write policies, so those stay RLS-blocked for a guild-officer-only caller regardless of what the frontend renders.

## [3.49.29] - 2026-07-30

### Frontend

- **Officers can now see a raider's full Wishlist on any profile view they open, not just their own** -- previously `ownWishlistSectionHTML()` only ever rendered on a raider's self-view; an officer viewing someone else's profile (officer.html's Roster tab, or index.html's officer-only character lookup) saw nothing beyond whatever wishlist-tagged BiS items were already folded into the "BiS List" merge. Shows every tagged item (Good/OK/Catalyst Only/Pass included, with notes), sorted head-to-toe. Read-only; branches on whether the viewer actually owns the profile rather than which page it's viewed from, reusing the Priority tab's already-loaded wishlist data on officer.html or a scoped single-player fetch on index.html.
- **"My List Changed (Same Link)" renamed to "My BiS Changed (Same Link)"**, and now also shown on the Wishlist tab (not just BiS) so a raider doesn't have to switch tabs to flag it.

- **Added a per-raider "Allow Wishlist Edit" exception** -- mirrors the existing "Allow BiS Submit" toggle. Wishlist Editing was previously an all-or-nothing team-wide toggle; there was no way to reopen just one raider's Wishlist while it's closed for everyone else. New toggle on a raider's officer-view profile card, checked alongside the team-wide toggle in every Wishlist editing gate (`js/wishlist.js`).
- Also synced the raider and officer walkthrough docs with several changes since their last full pass (v3.48.0): the "Bios" nav rename to "About" (Team/Guild/About/Contact sub-tabs, including the previously-undocumented Contact form), Backup Tank/Backup Healer profile badges, per-character WarcraftLogs/Raider.IO/Armory quick-links, the signup capacity nudge, the Recent Loot search box, and a clearer explanation of how the profile's "BiS List" is a live merge of the officer's BiS Manager grid and a raider's own Wishlist BiS tags.

### Backend

- Added `players.wishlist_allowed` (boolean, default false) -- same officer-write RLS rule already covering `players` gates the toggle, no new RPC needed since (unlike BiS Submission, which runs unauthenticated on the public roster page) Wishlist editing only ever happens for an already-authenticated, already-claimed raider.

## [3.49.28] - 2026-07-29

### Frontend

- **Wishlist help tip now covers multi-spec raiders** -- explains that only one item per slot can be BiS, so a raider playing multiple specs with different stat priorities (e.g. a warlock swapping Aff/Demo/Destro) should tag their main spec's item BiS and any other spec's different pick Good/OK with a note saying which spec it's for. Pairs with #610's officer-side Notes tab, which is where those notes actually surface.

## [3.49.27] - 2026-07-29

### Frontend

- **Added a Notes sub-tab to the officer Priority tab** -- surfaces every item that has a raider-written wishlist note (`item_preferences.note`) and who wrote it, e.g. a pure-DPS raider explaining why an off-spec item is tagged "Good" instead of "BiS". Previously the note only ever rendered back on the raider's own wishlist editor; officers had no way to see it. Styled to match the raider wishlist card itself (icon/name/stat-pill header via the shared `itemNameBlockHtml()`, status-tier-colored row, class/spec badge, note in the same box style as the wishlist's own note field). A gold count badge on the sub-tab button flags that notes exist, deliberately kept off the main Priority nav badge since a note is context, not something needing action. Read-only: doesn't feed `generate_priority_order()`'s weighting, meant purely to inform officer discretion on sequencing calls.
- **Priority List now flags a ranked player who already received a different item in the same slot this season** -- e.g. a raider ranked for the Destro belt who already has the Aff/Demo belt. Read live from `DATA.lootCounts` at render time (not baked into `generate_priority_order()`, which only reflects reality whenever that item's list is next regenerated -- this stays current regardless of generation cadence).

## [3.49.26] - 2026-07-29

### Frontend

- **Filtered Trinket/Weapon/Off Hand wishlist and BiS-grid rows by main stat** -- those rows had no `armor_type` to scope on, so every class saw every item regardless of Strength/Agility/Intellect. Added `items.main_stats` (jsonb array, mirrors `secondary_stats`) and a `specMainStat(class, spec)` lookup in `js/common.js` (spec-keyed, not class-keyed, since e.g. Death Knight Frost and Mage Frost share a spec name but not a stat), applied in `wishlistBucketRealItems()` and `bisSlotOnInput()` the same way the existing armor-type filter works. Neck/Back/Wrist/Finger are left unfiltered -- they never roll a main stat in this expansion's itemization.

### Backend

- **`scripts/fetch-item-stats.js` now backfills `main_stats`** alongside `secondary_stats` in the same pass, from Blizzard's Game Data API and a Wowhead PTR fallback (including a new effect-text fallback for trinkets whose stat restriction only shows up in their Equip:/Use: description, not a raw stat entry).

## [3.49.25] - 2026-07-28

### Frontend

- **Added a Wishlists Completed officer stat card and an All/Hero/Myth difficulty selector** -- the officer stats bar now has a fifth card tracking how many roster members have every wishlist slot tagged (or covered by the officer BiS list), sourced from `getIncompleteWishlists()` (now roster-overridable so the card can pass the full roster). It shows `-` until `_teamItemPreferences` finishes loading rather than flashing a misleading "all complete". The Items Distributed card's single cycling difficulty badge is replaced with an All/Hero/Myth button group, color-matched to the existing rank-pill colors. "Raiders" and "BiS List" (renamed from "BiS Submitted") now count the full roster including bench, since gear prep isn't limited to active raiders.

## [3.49.24] - 2026-07-28

### Frontend

- **Fixed the trial promotion alert still not showing on a fresh officer login** -- #604 fixed 3 of the 4 places the officer dashboard reloads, but missed `_grantOfficerAccessViaDiscord()` (officer.html's inline script), the path taken whenever there's no existing `sessionStorage` session -- a first Discord login, or reopening officer.html in a new tab (`sessionStorage` doesn't survive a tab close, unlike a same-tab refresh). That path had the same `loadData()` shape as the other three, missing `buildTrialPromoAlert()` from its heavy-data callback. Same fix applied.

## [3.49.23] - 2026-07-28

### Frontend

- **Fixed the trial promotion alert never showing a player past both thresholds** -- `buildTrialPromoAlert()` only ran from the officer dashboard's core-data callback, before `DATA.rawAttendanceData` was loaded; at that point every player's computed attendance falls back to `0%`, which always failed the attendance threshold check regardless of their real attendance. Now also re-runs once heavy data (attendance included) arrives, at all three call sites that reload the dashboard (initial officer.html load, after a player rename, after archiving a season).

## [3.49.22] - 2026-07-27

### Frontend

- **Fixed the Priority nav badge going stale after changing Season View** -- the Priority tab's item list itself already rebuilt correctly on every tab switch, but its nav badge (unmanaged + conflict counts) is computed by a separate `updatePriorityBadges()` that only ran on initial page load or after a priority-list save/generate, not when Season View changed what counts as in-scope. `saveSeasonView()` now calls it directly after a successful save.

## [3.49.21] - 2026-07-27

### Frontend

- **Fixed stale content in the officer Officer Guide tab** -- the attendance status list was missing _Extended Leave_, and the "Season reset workflow" reference card still described a "Clear All Loot History" step that doesn't exist (deliberately removed in #219, since there's no safe way to isolate paste-imported rows from legacy-merged ones). The card now points at Season Settings' "Start New Season" (renamed from "Archive Current Season") and reflects that it auto-fills the season name and resets BiS/M+ exclusion/bench status, and drops the loot-clearing step entirely since loot history stays in place, filtered by its season tag.

## [3.49.20] - 2026-07-26

### Frontend

- **Fixed the officer Audit Log tab showing two rows for a single settings change** -- every toggle/save routed through `saveTeamSetting()` (M+ Exclusions, BiS Submissions, Wishlist Editing, Signups open/closed, Season Name/Start/End/Code Prefix, WarcraftLogs Guild URL, Raid Progression, Roster Targets, Trial Thresholds, Wishlist Tier Labels, Team Officer Bios, Season History Cleared) was logging twice: once from the DB's own generic `team_setting_updated` entry (added by a prior migration to audit every `team_settings` write) and again from an older, friendlier-named client-side `writeAuditLog()` call that predates it. `saveTeamSetting()` now takes an optional `skipAudit` flag, passed as `true` from every call site above so only the friendly entry lands -- feature flags, `seasonView`, and `activeSignupSeason` (which have no friendly entry of their own) keep the automatic generic logging as their only audit trail. "Season Archived" also gets its incidental follow-up save's generic entry suppressed, since it only describes an auto-filled season name, not the archive itself -- the meaningful "Season Archived" entry already covers that.

### Backend

- `set_team_setting()` gets a new trailing parameter (`p_skip_audit boolean default false`). Adding it produced a second, distinct function overload rather than replacing the original in place (same pitfall as `add_signup_to_roster()` in #593/#594) -- the migration drops the stale 2-arg overload and re-grants the new 3-arg one explicitly (`authenticated` only).

## [3.49.19] - 2026-07-26

### Frontend

- **Added designated Backup Tank / Backup Healer roster flags** -- two new independent toggles in the officer Player Settings panel, alongside Trial/Bench. Multiple raiders can hold either designation at once (no exclusivity), and it's not restricted to a player's own current role (a DPS with a tank offspec can be flagged Backup Tank). Shows as a badge on the profile page (public, same visibility as the Trial/Bench badges) and as a status tag in the officer roster table. Also added to the Pending Roster promotion flow -- two new checkboxes alongside the existing Trial checkbox, threaded into `add_signup_to_roster()` at promotion time the same way Trial already is (there's no column on `season_signups` itself).

### Backend

- Added `players.is_backup_tank` / `players.is_backup_healer` (boolean, default false) and two new trailing parameters on `add_signup_to_roster()`. Adding parameters this way produced a second, distinct function overload rather than replacing the original in place (confirmed against a local `db reset`) -- the old 3-arg overload is dropped and the new 5-arg one gets fresh, explicit `authenticated`-only grants, since a genuinely new function doesn't inherit the original's and Postgres grants EXECUTE to `PUBLIC` (`anon` included) by default.

## [3.49.18] - 2026-07-26

### Frontend

- **Added URL-based view routing to index.html (#517)** -- Home, Roster, Streamers, and Profile now reflect into the URL hash (`#roster`, `#streams`, `#profile/<name>`) as you navigate, and a reload restores the same view instead of always dropping back to Home. Extends the one-way hash deep-link officer.html's nav already used (#354) into a two-way one. Loading `#profile/<name>` directly is gated to the profile's own owner or an officer viewer -- anyone else's link falls back to Home, since a hand-edited URL is reachable without the existing "View My Profile" button's implicit self-only reach. Sign Up/History/About/News/Help stay out of scope for now.
- **Same treatment for officer.html's tabs (#517)** -- switching tabs now keeps the existing `?tab=` param (already used for one-way deep links from index.html's Officer Access nav, #354) in sync, so a reload restores whatever tab you were on instead of dropping back to Roster. No ownership gate needed here -- the whole page is already officer-only.

## [3.49.17] - 2026-07-26

### Frontend

- Fixed the officer Audit Log tab showing "[object Object]" for any save whose diff includes an array value (bios lists, `seasonHistory`, `raidProgression`, etc.) -- `humanizeAuditValue()` only knew how to flatten nested objects, so an array fell through to `String()`, which stringifies an array of objects as `"[object Object]"` per element. Now shows a plain item count instead (e.g. "Team Officer Bios: 2 items").

## [3.49.16] - 2026-07-26

### Frontend

- **Fixed Guild Officer Bios not appearing on every team's site** -- they were stored per-team (`team_settings.config.guildOfficerBios`), so a bio saved on Phoenix's site never showed up on Hellfire's or Immolation's. Now sourced from a genuinely guild-wide store, the same list everywhere. Editing is now restricted to site admins (a team's own officer/leader isn't automatically authorized to edit guild-wide content) -- a non-admin officer still sees the current list on officer.html's Bios tab, read-only, with a note explaining why the controls are disabled.

### Backend

- Added `site_settings.guild_officer_bios` (the existing guild-wide singleton settings table, alongside `maintenance_mode`) and a new `set_guild_officer_bios()` RPC, `SECURITY DEFINER` and gated by `is_site_admin()` -- mirrors `admin_set_maintenance_mode()`'s shape exactly. Existing data backfilled from whichever team had it set, then the dead `guildOfficerBios` key removed from every team's `team_settings.config`.

## [3.49.15] - 2026-07-26

### Frontend

- Updated the Officer Bios editor's photo instructions (Team and Guild) -- officers now send Kat the image they want to use rather than committing it into the repo themselves.

## [3.49.14] - 2026-07-25

### Frontend

- **Fixed the officer dashboard's top nav being out of sync with the public site** -- `officer.html` had its own hardcoded copy of the nav item list, which still said "Bios" and was missing "News" entirely (drifted since #582/#509 only updated `index.html`'s copy). The nav item list (labels/order/tooltips/deep-link targets) is now defined once in `js/common.js` (`SITE_NAV_ITEMS`) and rendered per-page by a shared `renderSiteNav(mode)` -- future nav changes only need to happen in one place.
- Fixed a related latent bug found while consolidating this: officer.html's non-Home nav links (Roster, Streams, History, About, News, Help) never carried the `?team=` query param when switching away from Phoenix, silently dropping a non-default team's officer back onto Phoenix's public site when clicked. Also fixed the `#bios` deep-link hash in `js/roster.js` still mapping to a `showView('bios')` call that no longer does anything post-#582 -- it's `#about` now.

## [3.49.13] - 2026-07-25

### Frontend

- Added a total count and a per-role count to the public Roster tab's pending ("Next Season Roster (Tentative)") view -- a "N Pending Raiders" line above the table, and each role's group header now shows its own count (e.g. "Tanks (2)").
- Signup Step 3 (Spec/Role) now shows who else already plays the selected class, and, for hybrid classes picking Tank or Healer, a capacity advisory against a new officer-set "Target Roster Sizes" setting -- once the count meets or exceeds the target, raiders see a nudge to consider DPS/backup instead, or talk to an officer. Always counts already-approved incoming-roster signups; the confirmed active roster is counted too only when a team's live raiding season already equals the season being signed up for (i.e. officers push approved signups straight onto the roster instead of leaving them pending) -- otherwise the roster reflects a prior season and would wrongly count someone who simply hasn't signed up yet for the season in question. Pending (not-yet-officer-approved) signups aren't counted -- `season_signups` RLS keeps those officer-only, and there's no privacy-safe way to name other still-under-review applicants here. A returning roster member who resubmits for continuity, or genuinely swaps to a different main, no longer shows up twice in that comparison.

### Backend

- `incoming_roster` view now also exposes `swap_from_name_realm`, so a true main-swap signup can exclude the old character it replaces from the signup-time class comparison above instead of double-counting one real person under two names. Not a security change -- character names are already public elsewhere in this app.

## [3.49.12] - 2026-07-25

### Frontend

- Added a Contact sub-tab to the public About tab (#577) -- a form for reporting site issues, posted through a new `contact-webhook` Edge Function to a single fixed admin Discord channel regardless of which team's site it was submitted from. Unlike the existing `discord-bot-webhook` (a per-team relay to each team's own self-hosted bot server), this posts directly to a Discord native incoming webhook with no per-team routing. No email field -- a logged-in submitter's Discord snowflake ID rides along instead, rendered as a clickable `<@id>` mention in the Discord embed so a reply is a right-click away. Needs the `CONTACT_WEBHOOK_URL` Edge Function secret set and the function deployed before it actually delivers anywhere -- missing the secret is a silent no-op, same as `discord-bot-webhook`'s missing-per-team-secret case.
- Fixed the About tab's Team/Guild/About/Contact sub-tab sections rendering too narrow and left-aligned instead of centered -- their wrapper divs now use `display:contents` so each section's content becomes a direct centered flex child of the page body again, matching every other tab.

## [3.49.11] - 2026-07-25

### Frontend

- **Hotfix:** the footer version-number id list still referenced the old `versionNumBios` id from before the Bios -> About rename (#582), which no longer exists in the DOM. `document.getElementById(id).textContent=...` threw on the missing element inside a `forEach`, which silently killed the rest of that inline boot script -- including the team switcher population and every nav-visibility update that ran after it. Every visitor since #582 merged saw a broken nav bar and an empty team switcher. Now points at `versionNumAbout`.

## [3.49.10] - 2026-07-25

### Frontend

- Added an "About" sub-tab to the public About tab (#577) -- static copy on what WGA Raid Hub is and who built it. Since this content always exists, the About nav item is no longer hidden for teams without Team/Guild officer bios yet, and its pill sub-tab bar now shows whenever 2+ of Team/Guild/About are populated.

## [3.49.9] - 2026-07-25

### Frontend

- Renamed the public "Bios" nav tab to "About", split into Team and Guild sub-tabs (#577). Team shows the existing officer bios unchanged; Guild is a new, separate officer-authored bio list (`team_settings.config.guildOfficerBios`) for the guild's own officers, since not every team officer holds a guild officer rank and vice versa. The pill sub-tab bar only appears once both sections have entries -- a team with only one populated section just sees that content directly. The "About" nav item itself still stays hidden until at least one of the two has an entry.

## [3.49.8] - 2026-07-25

### Frontend

- Renamed the internal `blazeCommanderBios` key/variable to `teamOfficerBios` throughout the Officer Bios editor and public Bios tab (#577). "Blaze Commander" was We Go Again's own guild-specific officer rank name, baked into a field every team uses regardless of what they call their own leadership rank; no visible UI or behavior change.

### Backend

- Renamed the `team_settings.config.blazeCommanderBios` jsonb key to `teamOfficerBios` for all teams (#577).

## [3.49.7] - 2026-07-25

### Frontend

- Fixed the officer BiS Lists tab (grid editor, BiS count, completion %) and a raider's own Priority List section showing every season's officer picks forever instead of respecting the selected season view -- `bis_items` has no `season` column, so unlike Wishlist and the Priority tab, nothing was checking `isItemInSeasonScope()` against it. All BiS displays now scope to the season view the same way Wishlist already does.
- Tagging a raid item as BiS for a slot that already had a Wishlist Other Sources placeholder (M+/Crafted/Catalyst) in it now deletes that placeholder outright instead of demoting it to Good. Those rows lock permanently once set (#515 follow-up), so demoting one left a stale, un-editable "Good" row behind rather than actually freeing the slot.
- Fixed the Wishlist's own "officer BiS set" row label crediting an officer's `bis_items` pick from a different season view -- `wishlistCompleteness()`'s officer-bucket lookup had the same missing season filter as the BiS Lists tab above, so a slot only actually covered by a prior season's officer pick wrongly showed as settled.
- Fixed Other Sources placeholder rows (M+/Crafted/Catalyst, in both the officer BiS Lists editor and a raider's own Wishlist) never disappearing once the season view moved on -- unlike real items, these aren't tied to a raid zone, so the season filter above didn't do anything for them at all. They now carry their own `season` (#580), stamped when tagged, and are hidden once that season no longer matches the one being viewed. Existing rows were backfilled to each team's currently-configured season name.

### Backend

- Added a nullable `season` text column to `bis_items` and `item_preferences`, backfilled to each team's `team_settings.config->>'seasonName'` (#580).

## [3.49.6] - 2026-07-25

### Frontend

- Fixed the Priority List conflicts banner (stale-after-heroic #1s, same-boss #1 conflicts, duplicate #1s) showing entries from other seasons regardless of which season a team was actually on -- the underlying queries had no season filter at all. Both are now scoped to the team's current season, matching the ranked Priority List itself.
- Priority Edit's save/generate/fairness-warning calls, and the ranked Priority List's own read, were tagging/filtering by the live raid season only, ignoring a team's `seasonView` (a forward-looking season pointer used to prep a future season's catalog/BiS/Wishlist ahead of time). A team pointed at a future season while still raiding the current one had no way to actually save priorities under that future season -- they'd silently land tagged as the live season instead. All of these now respect `seasonView` when it's set.

## [3.49.5] - 2026-07-24

### Frontend

- Added a "Remove" button to Wishlist Other Sources rows (M+/Crafted/Catalyst). Those rows lock permanently once a status is set (#515 follow-up) so a raider can't casually retag them, but that also meant a mis-clicked slot had no way back short of an officer fixing it directly in the DB. Remove deletes the `item_preferences` row outright, freeing the slot back up in the "+ Add" dropdown.

## [3.49.4] - 2026-07-24

### Frontend

- Restored "Catalyst" as a Wishlist Other Sources option, scoped to Back/Wrist/Waist/Feet only. Corrected understanding of the catalyst mechanic: those 4 non-tier slots come out of the catalyst with fixed stats regardless of the item fed in, so tagging "how did you get it" is meaningful for them the same way it is for M+/Crafted. The 5 actual tier slots (Head/Shoulder/Chest/Hands/Legs) still keep the input item's own stats when catalyzed, so a source tag there remains meaningless -- unchanged from before.

## [3.49.3] - 2026-07-23

### Frontend

- Fixed item hover-tooltips (Priority tab, Wishlist) always rendering at the same horizontal position regardless of cursor location. Root cause, found by reading the Wowhead widget's own source directly: `itemNameBlockHtml()`'s `<a class="wowhead">` (the actual hover target) had `flex:1` applied to itself, stretching it to span the entire row width instead of just the visible icon+name. The widget anchors its tooltip off the hovered element's own bounding box, not raw cursor pixels -- since every row's anchor shared the same right edge (each `flex:1`-stretched to fill its row identically), every tooltip landed at the same X. `flex:1`/`min-width` now live on a non-interactive wrapper for layout; the `<a>` itself sizes to just its visible content so the widget anchors correctly. Confirmed cross-browser (Edge, Brave with Shields fully disabled), ruling out extensions/fingerprinting-protection as the cause.
- `officer.html` now also sets `window.whTooltips` (`{colorLinks: true, iconizeLinks: true, iconSize: 'small'}`) before loading the Wowhead widget script, matching `index.html` -- this page was running the widget entirely unconfigured, missed when item-hover tooltips were added to the Priority tab (#567), which only wired the config into `index.html`. Not the root cause of the above, but a real gap worth closing regardless.

## [3.49.2] - 2026-07-23

### Frontend

- Fixed Priority tab / Unmanaged Items nav and tab-pill counts not applying season scoping (`isItemInSeasonScope()`, #549) -- `getUnmanagedItems()` now filters by season directly, so `updatePriorityBadges()`'s counts (which read its `.length`) agree with the actual filtered list instead of counting every season's unmanaged items. Surfaced live: Hellfire's Unmanaged Items list correctly showed 99 Season-2-scoped items, but its badge and the Priority nav badge still showed 212 (every season).

## [3.49.1] - 2026-07-23

### Frontend

- Fixed `input[type="date"]` calendar-picker icons rendering black (invisible) against the dark background. Their `filter:invert(1)` predates `:root`'s `color-scheme: dark` (#568); the browser now renders the icon white natively on its own, so the leftover invert filter was flipping it back to black -- removed.
- Raid Progression's "List" button (Season Settings, queries WCL's static zone data -- works before any fights are logged) now renders each encounter as a checkbox instead of inert text, with "Select All"/"Select None" and an "Add Selected as Bosses" button that appends them straight into the raid's boss list using WCL's exact names. Lets an officer set up a season's full boss list ahead of the raid going live without retyping (and risking misspelling) every boss name by hand; re-clicking skips encounters already added by `wclEncounterId`.

## [3.49.0] - 2026-07-23

### Frontend

- New "Season View" setting (Season Settings tab, #549) replaces `raidProgression`-based item scoping and all four "Show all seasons" checkboxes (Priority tab, Unmanaged Items, BiS grid, Wishlist) with one nullable `team_settings.config.seasonView` picker sourced from `raid_zones.season`. Left unset, everything keeps reading the live raiding season exactly as before (fail-open when a team has no `raid_zones` rows configured yet). Set explicitly, an officer can prep a future season's item catalog/wishlist/BiS -- or audit a past one -- without touching the live `raidProgression`, and filtering becomes strict (no `raid_zones` row for that season means an empty view, not a silent fallback). Fixes a real gap surfaced by Hellfire's Season 1 -> 2 rollover: `raidProgression` gets wiped to `[]` by every "Start New Season" archive (#537), which used to make every item show up unfiltered (fail-open with nothing configured) until an officer manually repopulated Raid Progression. Deliberately does **not** touch signups -- see decision note below.
- Priority tab and raider Wishlist item rows now show each armor piece's armor type (Cloth/Leather/Mail/Plate) as a colored label next to the slot, via the shared `itemNameBlockHtml()` -- a quick visual guide for whether an item fits a given class, no filtering behavior attached.

## [3.48.1] - 2026-07-23

### Frontend

- "Start New Season" now archives and auto-fills the next season's name in one click (#537), instead of leaving Season Name blank for an officer to retype after archiving. The new name comes from a single code-level `CURRENT_SEASON` constant (`js/common.js`, Kat-updated once per tier, same manual-per-tier-edit pattern as `scripts/fetch-items.js`'s `ZONE_ID`), so every team's "Start New Season" click applies the same name instead of officers typing it independently and risking drift.

## [3.48.0] - 2026-07-23

### Frontend

- M+ exclusion request form now gates submission on two qualifying checks instead of accepting any Raider.io link + notes (#564): a checkbox confirming 6/6 Myth in every M+ obtainable slot, and a "gem sockets filled (Helm/Bracer/Belt)" select that must be 2 of 3 or better -- `submitMPlusExclusionForm()` blocks with an inline error until both are satisfied. Still self-attestation only (no schema change); officers review the Raider.io link and notes same as before. Also declared `color-scheme:dark` on `:root` so the new select's native dropdown popup renders dark instead of the browser's light default, and trimmed some stale/inaccurate copy on the form (it referenced "loot priority" instead of the actual weekly M+ requirement, and a leftover caveat about playing a different M+ character that didn't apply to this raid-roster form).

## [3.47.3] - 2026-07-23

### Frontend

- Restyled Priority tab item rows (Priority List and Unmanaged Items) and the raider Wishlist: a large item icon beside the name/detail-line stack, Epic-purple item name, then slot/stat-pills ("Crit"/"Haste"/"Mastery"/"Vers", whichever the item actually rolls, per `items.secondary_stats`) on one line and the boss on its own line below (#561). New shared `itemNameBlockHtml()`/`statPillListHtml()` helpers in `js/common.js` -- both tabs previously had separate near-identical implementations (`wishlistItemNameHtml()` in `js/wishlist.js` had no stat pills and only a boss line), now consolidated into one so they can't drift apart. Item level and quality/rarity color stay out of scope: the team evaluates items by max-upgrade track regardless of displayed ilvl, and raid drops are effectively always Epic, so both would be clutter or a hardcoded value not worth fetching. The Wowhead hover-tooltip widget link now points at `/ptr/item=<id>` instead of the live URL for items still on PTR (`items.is_ptr`), so the tooltip shows real stats instead of coming back empty against live-only data -- same root PTR-data-lag issue as #560's backend fetch, just on the client-side widget this time.

### Backend

- Added `items.is_ptr` (#561 follow-up) so `itemNameBlockHtml()` knows which items still need a `/ptr/`-prefixed Wowhead link. Backfilled true for the current tier (`wcl_zone_id = 53`); flip back to `false` once it ships live, same time as the existing `WCL_ZONE_ID`-into-`raid_zones` go-live step (`docs/updating-fetch-items-for-new-tier.md`).

## [3.47.2] - 2026-07-23

### Frontend

- Fixed the Priority tab's boss filter dropdown not picking up newer-season bosses when "Show all seasons" was checked -- `populateBossFilters()` hardcoded the current-season-only scope and only ran once at data load, so toggling the checkbox never refreshed it. Now each dropdown (Priority List, Unmanaged Items) rebuilds independently against its own tab's checkbox state, re-running on toggle instead of just once.

### Backend

- Added `items.secondary_stats` (which of Crit/Haste/Mastery/Vers an item rolls) and `scripts/fetch-item-stats.js`, which backfills it from Blizzard's Game Data API, falling back to Wowhead's `dataEnv=2` tooltip endpoint for anything still-PTR that Blizzard's static item database 404s on (#560). All 201 real items now have real data -- no waiting on a tier to ship live.
- The nightly backup now checks how full the R2 bucket is after each upload and warns in Discord once it reaches 80% of the 10 GB free allotment (#547). R2 has no native percent-full alert, and nothing prunes old dumps yet, so without this the first sign of trouble would be an overage charge. Crossing the threshold warns without failing the run; a check that cannot read the bucket fails it, so the alert cannot quietly stop watching.
- Executed the first restore drill (#544) against a real R2 dump and recorded it in the runbook's drill log: full restore clean (every ignored error matched the documented expected list), row counts matched prod exactly, per-table selective restore rehearsed. One finding folded back into the runbook: `season_signups`'s sequence is `signups_id_seq` (legacy name), so sequence resets must go through `pg_get_serial_sequence()` rather than guessed names.

## [3.47.1] - 2026-07-22

### Frontend

- Fixed the Discord field on the New Raid Signup notification always showing "(not provided)" -- it was reading a free-text `discord` field that's been defunct since signups moved to Discord-authenticated sessions. It now sends the raider's actual logged-in Discord username. Also added a Main Swap field showing whether the signup is a swap and, if so, which character it's swapping from.

### Backend

- Added the restore runbook to `docs/backup-restore.md` (#544): getting a dump out of R2, selective restore after a bad delete (trigger, FK-order, and sequence caveats), and full project rebuild -- including `supabase migration repair` (a restored project has no migration history, so an unrepaired one would replay every migration on the next `db push`) and recreating the four `auth.users` FKs that cannot restore against an empty auth store. Plus a drill procedure and drill log; restores get rehearsed, not just documented.
- `.github/workflows/db-backup.yml` now posts a Discord embed (reusing the existing `DISCORD_WEBHOOK_URL` deploy-notification channel/secret) when a nightly backup run fails, naming which step failed and linking straight to the run (#545). Scheduled-workflow failure emails only reach whoever last touched the file; this puts it where the team already watches deploy status. Fires on any failure, including the missing-secret guard -- intentionally noisy, since an unprotected database should nag nightly until it's fixed.

## [3.47.0] - 2026-07-22

### Frontend

- Scoped the item catalog to the current raid tier (#535): the Priority tab (item list, boss filter, Unmanaged Items), the BiS 16-slot grid editor, and the Raider Wishlist now default to showing only items whose `wcl_zone_id` matches a zone in the team's current `raidProgression`, with a "Show all seasons" checkbox to see everything. Previously every item ever imported showed up in all three places forever, regardless of tier. Placeholder items (M+/Crafted/Catalyst) are always shown, and items with no zone tag or teams with no `raidProgression` configured fail open rather than disappearing.
- Fixed Unmanaged Items listing M+/Crafted/Catalyst placeholders as items needing a rank -- they aren't raid drops and were never meant to be ranked, but nothing in `getUnmanagedItems()` excluded them.
- Fixed most armor items landing in the Priority tab's "Other" bucket instead of their real slot section -- `ARMOR_SLOT_ORDER`/`getItemGroup()` still used the pre-normalization slot vocabulary (`SHOULDERS`, `GLOVES`, `CLOAK`, `BRACERS`, `BELT`, `BOOTS`) after the item-catalog slot normalization migration moved `items.slot`/`getSlotColor()`/the BiS grid to the canonical singular names (`SHOULDER`, `HANDS`, `BACK`, `WRIST`, `WAIST`, `FEET`).

### Backend

- Added `items.wcl_zone_id` and backfilled every existing (Season 1) item to Voidspire's zone id (46), the zone all current `item_bosses` rows resolve to.
- `scripts/fetch-items.js` now emits `wcl_zone_id` (from the existing `ZONE_ID` constant) into `items.csv` for each new tier's import.
- Fixed `scripts/fetch-items.js` writing Wowhead's own zone id (`ZONE_ID`) into `items.wcl_zone_id` instead of the actual Warcraft Logs zone id -- the two are unrelated numbering schemes (e.g. Voidspire is Wowhead zone id in the 16000s but WCL zone 46), so every item imported through it would've been tagged with an id no `raid_zones` row could ever match, silently breaking the season filter (#535) for any tier seeded this way. Added a separate `WCL_ZONE_ID` constant for the correct value.
- Added `scripts/items-csv-to-sql.js`, converting a finalized `items.csv` into a ready-to-paste `insert into items` statement (correct `null` handling and quote-escaping for ~90 hand-typed rows was too easy to get wrong manually).
- Documented (`docs/updating-fetch-items-for-new-tier.md`) how to reconcile `item-bosses-sql.js`'s output against `items.csv` before importing -- Wowhead's Items-tab paste includes housing decor/companion items that aren't real catalog entries, and separately can miss real non-equippable items (e.g. a `Curio`-slot class-set token) that need adding by hand rather than dropping.
- Added `.github/workflows/db-backup.yml` (#543): a nightly `pg_dump` of the Supabase database to Cloudflare R2, with same-run restore verification (a bare `postgres:17` service container proves last night's actual dump artifact restores cleanly, not just that migrations apply) so a broken or incomplete dump fails the run loudly instead of sitting undetected in the bucket. First backup of any kind for this project -- see `docs/backup-restore.md` for what's covered and what isn't.

## [3.46.6] - 2026-07-22

### Frontend

- Fixed a signup being permanently recorded as a main swap "from" the exact same character being signed up for, when the raider's Discord claim hadn't finished resolving yet by the time they reached step 1 of the signup form (a DB round trip, see `getDiscordSession()`). Whether the typed character matched their claim was only ever computed once, at step 1 -- if the claim resolved moments later while they were still on steps 2-4, the stale "differs" result was still used at Submit, so a raider whose claim just loaded late got flagged as swapping off their own character. Now rechecked against the current claim on every step-4 render and again right before Submit, matching the fix #500 already applied to the edit-signup path.

## [3.46.5] - 2026-07-21

### Frontend

- Renamed the public Roster tab's "Incoming" sub-tab to "{signup season} Roster (Tentative)" (e.g. "MN Season 2 Roster (Tentative)"), pulled from the officer-set `DATA.signupSeason` so it names next season directly and stays correct without a code change once a new season's signups open, rather than the vague "Incoming" label.
- Fixed the progression panel silently dropping a boss's pull/kill data after its display name was edited in Season Settings (e.g. shortening "Belo'ren, Child of Al'ar" to "Belo'ren"). The join from `team_raid_progress` to a season's boss list matched purely on normalised boss name, and Season Settings' "Fetch from WCL" button was discarding the WCL encounter ID it fetched instead of saving it -- so a renamed boss no longer matched WarcraftLogs' own (unrenamed) encounter name and its progress just vanished with no error. Boss entries fetched from WCL now carry their `wclEncounterId`, and the progress join tries that first before falling back to the name match, so renaming a boss's display name can no longer break this. Existing boss lists need one more "Fetch from WCL" click in Season Settings to pick up the id and reconnect.

## [3.46.4] - 2026-07-21

### Frontend

- Wishlist rows now show a priority-rank pill (same one used on the BiS List) for every item, not just BiS picks -- `getRank()` was already keyed by item name and worked for any item, but only the BiS List ever called it, so raiders had no way to check their priority on a non-BiS wishlist item. Other Sources rows (M+/Crafted) skip the pill since they aren't real raid drops with a priority order. Also: a wishlist slot card now notes when the officer's BiS grid already has a pick for that slot ("N tagged -- officer BiS set"), so a slot the raider never tagged themselves doesn't misleadingly read as unaddressed -- the tag count and its green/grey styling still reflect only the raider's own tags.

## [3.46.3] - 2026-07-21

### Frontend

- Fixed the priority-rank pill next to each BiS item on a raider's own profile always showing "-", even when the item had a real priority order. `getRank()` treated `DATA.priorityOrder[itemName]` as a flat array, but it's actually `{heroic?: [...], mythic?: [...]}` -- so the lookup loop never ran and always returned no rank. The identical bug was fixed independently in the officer Contested Items view a while back, but this copy was never touched. Now searches both tracks and looks the player up by full character identity instead of first name, so two roster characters sharing a first name can't collide here either.
- Reworked the BiS list's rank/received display for readability: a separate small pill per track ranked on (Heroic green, Mythic purple, e.g. "2 H"/"1 M" side by side) instead of one combined pill; the "received" indicator is now a colored letter pill (same Heroic/Mythic coloring) plus the date, and the whole row now highlights green when the Mythic version was received, gold when only Heroic was. Also fixed the BiS List's column header ("Prio / Slot / Item / Source") not lining up with its own rows -- every column but Item now has a fixed width instead of "auto" (each row is its own CSS grid, so an auto-sized column computed a different width per row depending on content, e.g. two rank pills or a received badge vs. a bare "Mark received" button, throwing off the shared Item column's centering) -- and widened the profile view (`680px` -> `820px`) to give the wider rows room.

## [3.46.2] - 2026-07-21

### Frontend

- Fixed the BiS List editor, BiS list display, and Priority tab's ranked-list/pool (#529, companion to #359) merging two rostered characters that share a first name into one entry -- both editors could show/edit the union of each other's BiS items, and the Priority tab's "Suggest Order"/manual-rank Save flow could silently resolve a ranked character to the wrong twin's `player_id` when saving. `DATA.bisList` and `DATA.priorityOrder`'s ranked arrays are now keyed by full character identity (name + realm) instead of first name alone.

## [3.46.1] - 2026-07-21

### Frontend

- Fixed the loot display (player profile card, Recent Loot feed on the landing page, Roster tab's Items column, and the Fairness chart) merging two rostered characters that share a first name into a single entry -- both showed the union of each other's loot, and Recent Loot mislabeled drops with whichever nickname happened to write the shared key last (#359). `DATA.lootCounts` is now keyed by full character identity (name + realm) instead of first name alone. The BiS list and Priority tab's pool lookup still key by first name and can still collide for now -- re-keying those is a larger, separately-scoped follow-up.

## [3.46.0] - 2026-07-20

### Frontend

- Added a "News" tab (#509): a lightweight reverse-chronological feed of what's shipped -- date, category tag (Feature/Fix/Change), version, and a one-line title, expanding on click to a short write-up. Deliberately not a full blog -- no screenshots, no multi-section posts, closer to a single CHANGELOG.md entry. Source of truth is a new hand-maintained `news.json` at the repo root (same authoring workflow as CHANGELOG.md), not generated from the changelog itself -- changelog bullets aren't categorized and mix raider-facing and officer-only changes in the same line, so a naive filter could leak officer-only tooling into this raider-facing feed. A red dot on the News nav item flags an unread entry, tracked via a `localStorage` "last seen" version cleared on visiting the tab -- keyed on version rather than date, since entries shipped the same day would otherwise never register as new after the first visit -- no new table needed. An entry can also be marked `"pinned": true` in `news.json` to always sort to the top regardless of date (for an announcement an officer wants every raider to see); the pinned entry and the single chronologically latest entry both auto-expand by default, everything else stays collapsed until clicked.

## [3.45.1] - 2026-07-20

### Frontend

- The Priority tab's boss filter dropdown (and the matching Unmanaged Items filter) now sorts by actual raid kill order instead of alphabetically, using the boss order already tracked in Season Settings' raid progression list. A boss with no match there (progression not set up yet, or a name mismatch) falls back to sorting alphabetically after every known boss.

## [3.45.0] - 2026-07-20

### Frontend

- Wishlist completeness indicator (#515): a raider's own Wishlist tab now shows "N/16 slots tagged" (green once every required slot is covered, red with a list of what's missing otherwise) -- Off Hand only counts as required once a One-Hand item is tagged BiS for Weapon. A slot the officer's `bis_items` grid already has a pick for counts toward completeness too, even if the raider never touched their wishlist -- otherwise every raider who's fully handled by their officer would show as permanently incomplete. Officers get a compact "Incomplete Wishlists" name list above the Priority List (visible before generating priority order for the night), plus a per-raider "Wishlist incomplete (N)" badge on the BiS Manager > BiS Lists row, hover for exactly which slots -- kept off the Priority tab itself since a full per-raider breakdown there was a wall of near-identical text while adoption is still low.
- Fixed the BiS List display (profile card, both the raider's own view and the officer's read view from the Roster tab) rendering rows in whatever order they happened to come back from the database instead of canonical gear-slot order -- rows now always sort Head > Neck > Shoulder > Back > Chest > Wrist > Hands > Waist > Legs > Feet > Finger 1 > Finger 2 > Trinket 1 > Trinket 2 > Weapon > Off Hand.
- Fixed the officer's read view of a raider's profile (Roster tab) never showing that raider's own wishlist-tagged BiS items -- the read-time wishlist/`bis_items` merge only ever ran on the raider's own profile view. Both views now share the same merge logic.

### Backend

- Wishlist ranking integration (#515, final piece): `generate_priority_order()` now factors in a raider's own `item_preferences` tag for the item being ranked, alongside the officer's `bis_items` pick it already used. A raider who tagged the item themselves (and isn't in `bis_items` at all) is now a candidate too -- BiS keeps today's 1.0 multiplier, Good is 0.90, OK is 0.60, Catalyst Only is 0.75, and Pass excludes the raider from the suggested order entirely, even overriding an existing `bis_items` pick. An untagged raider who's only in `bis_items` is unaffected -- identical math to before this change. The Suggest Order modal's status text picks up a new "Wishlist: Good/OK/Catalyst Only" segment automatically (silent for BiS/untagged) since it already reads the RPC's `status_label` column.

## [3.44.0] - 2026-07-20

### Frontend

- Officers can now open/close raider wishlist editing independently of the `bis` feature flag, same "pause editing without hiding it" shape as BiS Submissions and M+ Exclusions -- new "Wishlist Editing" toggle next to BiS Submissions on the officer BiS Manager tab. When closed, raiders still see their existing tags (colored, read-only) instead of the tab disappearing; status buttons and the note field are disabled, with a red "Wishlist editing is currently closed" notice. Useful for locking the list right before generating priority order for the night so it can't shift mid-decision. Stored as a new `team_settings.config.wishlistOpen` key, same `SEASON_CONFIG_KEYS` pattern as the other two toggles -- no migration.
- Reworked the Wishlist tab's layout, which had become an endless undifferentiated scroll: each gear slot is now a collapsible card (collapsed by default, with a colored-dot count of tags already set, turning green once every item in that slot has a status) instead of a plain heading. The M+/Crafted placeholder rows -- previously repeated in _every one_ of the 16 slot sections (32+ rows before counting any real items) -- move into a single "Other Sources -- Not From Raid" card instead: each source lists only the slots it's actually been tagged for, plus a "+ Add" control (which saves straight to BiS -- tagging a source for a slot at all already means it's the intended plan) to tag a new one; once a slot is tagged under one source it locks in permanently and drops out of the other source's dropdown, since only one can cover a given slot.
- Catalyst is intentionally **not** one of the Other Sources options -- catalyzing keeps an item's own stats/cantrip rather than replacing them, so it was never a distinct "source" the way M+/Crafted are. Tag the real item you want directly and use the existing "Catalyst Only" status button on it instead. Added a reminder of this on the 5 tier-set slot cards (Head/Shoulder/Chest/Hands/Legs) specifically, where it's most likely to matter.
- The Wishlist help text now leads with "this is your BiS list, expanded" (next to the header, not buried in the collapsed tip) and calls out that BiS choices tagged here also show up on the BiS List tab.
- Real raid-drop items now show the boss they drop from underneath the item name (from the existing `DATA.itemBosses` lookup), so a raider doesn't need to already know the loot table to tag a slot.
- Opening a slot card now auto-collapses any other open card, so the page doesn't grow into another long scroll as more slots get tagged -- except Finger 1/Finger 2, Trinket 1/Trinket 2, and Weapon/Off Hand, which can stay open together since raiders often want to compare both rows at once, and Other Sources, which stays independent of the 16 gear cards.
- Only one item can be BiS per slot at a time now. Tagging a new item BiS auto-demotes whatever was previously BiS for that slot to Good instead of leaving two items both claiming it.

## [3.43.1] - 2026-07-20

### Frontend

- Fixed the raider wishlist failing to save any new tag (`400 Bad Request` on `item_preferences`) -- `wishlistUpsert()`'s insert path never set `team_id` (a NOT NULL column), so every first-time tag on an item failed silently in the console rather than actually saving. Caught live right after Phase 2 shipped; added a frontend test asserting the insert payload's shape so this can't regress unnoticed again.
- Each wishlist status button now has its own color (matching the officer admin panel's tier-label dots: BiS gold, Good green, OK blue, Catalyst Only purple, Pass red), and selecting one tints the whole item row that color instead of just highlighting the button.

## [3.43.0] - 2026-07-20

### Frontend

- Officers can now rename the raider wishlist's 5 status tiers (default BiS/Good/OK/Catalyst Only/Pass) per team -- new "Wishlist Tier Labels" panel under Admin > Feature Flags, 5 text inputs with a shared Save button. Leaving a field blank keeps that tier's default text; colors stay fixed per tier regardless. Phase 2 of #515 -- no schema change, stored as a new `team_settings.config.wishlistStatusLabels` key via the existing `set_team_setting` RPC, same no-migration pattern the Officer Bios feature already uses.
- The wishlist (both the profile's Wishlist tab and the BiS tab's wishlist-merged rows) now shares the existing `bis` feature flag rather than always being on -- a team with BiS Lists turned off no longer sees either. Previously the wishlist had no feature-flag gate at all.

## [3.42.0] - 2026-07-20

### Frontend

- Added a raider-facing "My Wishlist" section on the raider's own profile page (same self-service pattern as the "Your Stream" section -- only renders, and is only writable, when the logged-in session's claimed character matches the profile being viewed; no separate nav tab, since a wishlist isn't something a visitor browsing the roster should stumble into on someone else's profile): tag any catalog item -- not just one BiS pick per slot -- as BiS/Good/OK/Catalyst Only/Pass, with an optional note per item. Scoped to the raider's own armor type (a Warlock never sees Plate/Mail/Leather rows). Each item shows its real Wowhead icon (from a new `items.icon` column, not dependent on the Wowhead tooltip widget's external script actually loading -- ad-blockers commonly block it) and links out to a Wowhead hover tooltip with rarity-accurate coloring when that script does load (`whTooltips = {colorLinks:true, iconizeLinks:true}` + `power.js`, now loaded on the public site too). Purely additive: doesn't touch the existing officer BiS grid, and has no effect yet on priority-order generation. First slice of #515; ranking integration, a completeness indicator, and officer-configurable tier labels are later phases of the same issue.
- Split the raider's own profile view into 4 sub-tabs (Overview, BiS, Wishlist, Settings) instead of one long stacked scroll -- Attendance/Items Received under Overview, BiS Link/BiS List under BiS, the new Wishlist section gets its own tab instead of being buried at the bottom, M+ Exclusion/Your Stream under Settings. Reuses the Roster page's existing sub-tab CSS/pattern. Officer inline profile view is unaffected. Added clarifying copy on both the BiS and Wishlist tabs explaining the difference between the two (officer-curated single pick vs. raider-tagged multiple options), since having both was a likely source of confusion.
- The BiS tab's BiS List now merges in the raider's own wishlist "BiS" tags -- read-time only, nothing written back to `bis_items`. Where a raider has tagged an item "BiS" in their Wishlist, it supersedes the officer's pick for that slot in this display (marked "(Wishlist)"); slots the raider hasn't tagged still show the officer's `bis_items` pick as before. Reduces duplicate officer data entry without creating duplicate storage -- `bis_items`, `getBisItems()`, and every other consumer of it (conflict detection, priority generation, the officer's own 16-slot grid) are untouched.

### Backend

- New `item_preferences` table backing the above: one row per player+item(+slot override for the shared M+/Crafted/Catalyst placeholder rows), RLS-gated to the owning raider for writes and to officer/team_leader for read (not public, unlike `bis_items` -- these tags are more personal/opinionated). `slot` override and its unique index mirror `bis_items`' own `20260710120000_bis_items_slot_override.sql` fix for the same reason.
- New nullable `items.icon` column (Wowhead icon slug), captured by `scripts/fetch-items.js`; re-run it and import the refreshed `items.csv` through the SQL Editor as usual to backfill existing rows -- new tiers get it automatically going forward.
- `scripts/fetch-items.js` no longer needs a hand-pasted item-ID list each tier -- it now reads the raid's full loot table (item id, name, equip slot, boss source) directly off the Wowhead zone page in one fetch, and only queries Wowhead per item for the icon, via its lightweight tooltip JSON endpoint rather than the full item page/XML. Cuts per-run Wowhead requests roughly in half and removes the two fetches that were most prone to getting rate-limited/blocked; per-tier setup is now just `ZONE_ID`/`ZONE_IS_PTR` plus `TOKEN_SLOT_KEYWORDS` (see `docs/updating-fetch-items-for-new-tier.md`).

## [3.41.0] - 2026-07-16

### Frontend

- Season signups now require a Discord login -- no more anonymous entries. Visiting Sign Up while logged out shows "You must sign in with Discord to do this" with a login button in place of the form; the "Sign Up" nav item stays visible either way. The main-swap option (checkbox + free-typed "switching from" character) is also removed entirely for accounts with no claimed character -- it's now only ever offered/auto-filled from a verified claim, never free-typed. (#513)

### Backend

- `submit_season_signup` now rejects anonymous callers (`Not signed in`) instead of opportunistically recording `auth_user_id` when present; `anon` loses execute on the function entirely. Reverses the #403 decision that required it to stay anon-callable for un-logged-in prospective recruits.

## [3.40.0] - 2026-07-16

### Frontend

- Added a "Bios" tab (public site nav) showing officer bio cards: photo (or initials fallback), name/pronouns/character name, title, class/spec badge, and a short bio, in officer-controlled display order. Hidden until a team adds at least one. New "Officer Bios" tab in officer.html to author them -- add/remove/reorder/save, same round-trip pattern as Raid Progression; adding one can start from an existing roster player (prefills name/character/class/spec, a one-time copy not a live link) or be filled in from scratch for someone not on the roster. No new table or migration -- saved as a new `team_settings.config.blazeCommanderBios` key through the existing settings RPC. Second slice of #477; a second, guild-wide bio tier is a separate follow-up (needs its own `site_settings` column/RPC). (#477)

## [3.39.0] - 2026-07-16

### Frontend

- Added a new "History" tab (public site nav) with a plain-text "Progression History" list: one line per archived season (newest first) with the season's aggregate Mythic kill count and the date of its last boss kill. Needs no new data -- everything is already stored on `DATA.seasonHistory` from the existing season archive flow. First slice of #477; officer/guild-wide bio cards are a separate follow-up. (#477)

## [3.38.0] - 2026-07-16

### Frontend

- Added a small outbound-link icon box to the header (index.html and officer.html), separate from the internal site-nav row: Raider.IO and Armory link to the guild-wide pages (static, since neither site splits by team), and a WarcraftLogs icon links to this team's own WCL guild page (Phoenix and Hellfire log separately despite being one guild) once an officer sets it in Season Settings > Settings. Hidden until set, no live data pulled from any of the three. (#288)
- Every raider's profile card now shows the same Raider.IO/Armory/WarcraftLogs icon links, built client-side from their name and realm -- no submission or API call needed. The M+ exclusion request form's Raider.io URL field is now pre-filled with this same link instead of asking a raider to paste it every time they submit or re-submit a request. (#289)

## [3.37.0] - 2026-07-16

### Frontend

- The public landing page's Recent Loot feed now has an item-name search box. Searching shows every matching item for the current season (no 10-item cap); with the box empty it's still just the last 10, same as before. No player-name filter by design -- a raider's full item history stays un-browsable, matching the #99 login gate. (#279)

## [3.36.0] - 2026-07-15

### Frontend

- Signing up now checks for an existing signup first: a raider who already submitted this season sees a summary of it (status, class/spec, their own note) with an Edit button, instead of a blank fresh form. A pending or approved-but-not-yet-rostered signup can be corrected (typo, realm transfer, mislabeled main swap) without officer involvement; an approved edit reverts to pending for re-review. A signup already added to the roster, or denied, is shown as locked. (#500)

### Backend

- Added `season_signups.auth_user_id`, captured by `submit_season_signup()` from `auth.uid()` when the submitter is signed in at submission time.
- Added `get_own_signup()` and `update_own_signup()` (both SECURITY DEFINER), the read/edit path backing the above -- the only way a raider can see or change their own signup; `season_signups` itself still has no read or write rule for a raider role. (#500)
- One-time backfill: links `auth_user_id` on signups submitted before this shipped (never captured until now) to their submitter's claimed account, where an unambiguous claim already exists -- so the currently pending/approved signups already in the system get self-edit access too, not just new ones going forward. Covers main-swap signups too (matched via `swap_from_name_realm`, the claimed old character, since the new character usually isn't a roster row yet to match against directly). (#500)

## [3.35.1] - 2026-07-15

### Frontend

- Fixed Missing Signups incorrectly flagging a raider's current main as missing when they'd already submitted a mainswap signup under their new character's name (Discord-claim-verified swaps only). The old character name is now recorded at signup time so the check can match on it.

### Backend

- Added `season_signups.swap_from_name_realm` and a matching `submit_season_signup` parameter to persist the verified-claim mainswap's old character name, previously computed client-side and discarded.

## [3.35.0] - 2026-07-15

### Frontend

- The public Roster tab now has an "Incoming" sub-tab (next to "Current Roster") listing approved signups awaiting their roster add for the current season, grouped by role the same way as the main roster (name + class/spec badge only -- no attendance, items, BiS, or notes, unlike the officer-only Pending Roster worklist). Only appears when there's actually someone incoming. (#499)

### Backend

- Added `public.incoming_roster`, a narrow-columned public view over approved-unpromoted `season_signups` rows, scoped to each team's active signup season, powering the above.

## [3.34.0] - 2026-07-15

### Frontend

- Visiting the site with no `?team=` and no team chosen yet this session no longer silently defaults to Phoenix's roster. A logged-in raider with a claimed character on another team is now redirected there automatically; everyone else sees a "Which team are you viewing?" picker instead.

## [3.33.39] - 2026-07-14

### Frontend

- Season History now has a "View BiS" button per archived season, showing each player's BiS list (item, slot, obtained) as it stood at archive time -- same read-only snapshot pattern as the existing "View Roster" button.
- The Archive Season confirmation message now says what's actually about to happen to BiS items, M+ exclusion, and Bench status, not just the season name/dates.
- The public site's "Officer Access" nav link is now hidden for plain raiders -- previously visible to everyone regardless of role, which no longer makes sense now that officer access is Discord-only (#495). Stays visible for officers, team leaders, and site admins.

### Backend

- `archive_current_season()` now also resets state that had no season concept in the schema at all, and so persisted forever across every archive: real-item `bis_items` rows are snapshotted into the season-history entry (placeholders included, for a complete record) and then wiped -- a new tier's loot table is almost always a different set of items, so last tier's real-item BiS rows were dead weight. Placeholder entries (M+/Crafted/Catalyst) survive the wipe untouched, since they aren't tied to specific gear. `players.m_plus_excluded` (and its `m_plus_note` reason) resets to false for the active roster, since that flag means "doesn't need gear right now" and a new tier means everyone needs gear again. `players.is_bench` also resets to false for the active roster -- `is_trial` is deliberately left alone, since trial status is still a specific Trial Promotions decision, not something a new tier changes on its own. `rclc_loot` (actual loot-award history) is unaffected either way -- it's an independent child of the shared item catalog, not of `bis_items`.

## [3.33.38] - 2026-07-14

### Frontend

- Added `attendance` and `requests` feature flags (Admin > Feature Flags, both the per-team self-serve version and the site-admin dashboard). Attendance previously had no flag at all; Received Item Requests previously shared the `loot` flag even though it's a distinct raider self-mark-received workflow, so toggling Loot off also hid Requests as a side effect. The raider-facing "Submit request" button (on their own profile) is now gated on `requests` too, so disabling the flag stops the workflow end-to-end instead of just hiding the officer's approval queue tab while raiders could still submit into it unseen. The officer's own direct "Mark received" shortcut is unaffected either way, since it doesn't go through the approval queue.

## [3.33.37] - 2026-07-14

### Frontend

- Fixed WCL performance scores leaking between teams -- the Scoring tab's cache key (`_WCL_SCORES_KEY`) wasn't scoped per team, unlike every other session/local storage key in this app, so refreshing scores on one team and then switching to another team in the same browser session would render the first team's cached scores on the second team's Scoring tab.
- Removed the shared per-team officer password. Officer access is now Discord OAuth only -- RLS already gates every officer read/write on a genuine `auth.uid()`, so the password never granted real backend access, and it sat in plaintext in a public JS file besides. A brand-new team's first officer can still be bootstrapped before their first login by inserting a `team_members` row with their Discord ID and `role='officer'` directly (no dedicated Admin UI for this yet) -- `claim_character()` already looks up an existing row by `discord_id` on first login and links it, so the role carries over.

## [3.33.36] - 2026-07-14

### Frontend

- Fixed the officer Roster tab's Player Settings panel collapsing itself the moment a Spec was picked -- the post-save `buildRosterTable()` rebuild reset every panel to its default collapsed state, making it look like the picker closed itself out from under the officer. Class, Spec, Name/Realm, and Joined Date now commit together via one "Save Player Settings" button instead of each field auto-saving or having its own Save button, and the panel's expanded/collapsed state now survives the rebuild (#489).
- Fixed the `<input type="date">` calendar-picker icon rendering black and nearly invisible against this app's dark theme (Player Settings' Joined date, Raid AotC / boss-kill dates, season start/end, add-player Join Date) (#490).
- Increased the border contrast on `.filter-chip` (Roster/Discord Claims sub-tabs, filter/role/sort chips) and `.btn-muted` (the default secondary-button style used site-wide: Cancel, Refresh, Log out, Paste Loot, and similar non-primary actions) -- both used a barely-visible white border (7-12% opacity) against the dark background, making unstyled-looking buttons hard to tell apart from a real CSS bug when actually just low contrast.
- Admin > Officers now shows a read-only "Team Leader: <character>" line above the officers table -- previously a team leader (a distinct top tier that already grants full admin access without the `officer` role) was invisible on this panel, so a team with only a team leader claimed and no other officers showed a bare "No officers yet." that read as a bug (#491).
- Buff Coverage (Roster tab and Pending Roster's pre-push preview) names now link to their Wowhead spell page with a hover tooltip -- officers previously had to recognize each ability by name alone. Also moved Hunter's Mark from Raid Buffs to Boss Debuffs: it's applied to the boss, not the raid, so it was miscategorized.

### Backend

- `build_rclc_export()` now excludes already-awarded recipients from the ranked `priority` object at export time, the same way `generate_priority_order()` already does at generation time -- a Mythic `rclc_loot` row drops a player from both tracks, a Heroic row drops them from the Heroic track only. Previously the export just re-shipped whatever `priority_order` last had saved, so the RCLootCouncil addon could show a stale rank instead of "Awarded" for an item an officer forgot to regenerate since it last dropped (#480).

## [3.33.35] - 2026-07-13

### Frontend

- Fixed the "Look Up a Raider" dropdown on the public/index page (shown to officers) excluding bench players -- the adjacent Roster tab already listed them, so a bench player was invisible in the one place officers use to pull up any raider's profile.

### Backend

- Replaced GitHub Actions' scheduled trigger for `twitch-live-check` and `wcl-progression-sync` with `pg_cron` + `pg_net` calling both Edge Functions directly from Postgres -- GitHub Actions' scheduled-workflow trigger never actually honored either cron expression in practice (real gaps of 1-3 hours), stale enough that a live raider could show as offline on the landing page for up to an hour. See `docs/database-decisions.md` (2026-07-13 entry) for the full writeup.

## [3.33.34] - 2026-07-13

### Frontend

- **Priority List conflict badge.** The Priority tab's nav badge total previously included a silent "stale-after-Heroic #1" count with no visible home of its own, so the total could be higher than the Unmanaged Items badge with no way to tell where the difference came from. Added a badge on the Priority List sub-tab covering all three fairness/health checks: stale-after-Heroic #1s, same-boss #1 conflicts, and players holding 2+ #1 priorities team-wide -- plus a banner naming the actual item(s)/player(s) behind each one, so a conflict is no longer just a bare number.

## [3.33.33] - 2026-07-13

### Frontend

- Fixed the Pending Roster tab resetting a row's Trial checkbox and archive-player dropdown back to their defaults whenever any row's selection checkbox was toggled (the whole list re-renders on selection change, and those two controls weren't remembering their manually-set values).

## [3.33.32] - 2026-07-13

### Frontend

- **Priority order fairness warnings.** The Priority Edit modal now shows a non-blocking ⚠ next to whoever's in the #1 slot if they already hold a #1 priority on another item, or on another item from the same boss -- officers can still save either way. Importing loot now immediately refreshes a "saved Mythic #1 but the player already got the Heroic version" check and updates the Priority nav badge, without needing to reload the page or revisit the Priority tab. Also added a "Mythic #1 Possibly Stale" section to the existing Priority Order Health report.

### Backend

- Added `priority_order_live_first_prios`, `priority_order_first_prio_counts`, `priority_order_same_boss_conflicts`, and `priority_order_stale_after_heroic` views backing the above.
- Folded approved `self_received_requests` into `priority_order_live_first_prios` and `priority_order_stale_after_heroic` alongside `rclc_loot` -- an officer-approved self-received item is just as real a receipt as an RCLootCouncil import, and previously only the latter cleared a player's live #1 / triggered the stale-after-heroic flag.

## [3.33.31] - 2026-07-12

### Frontend

- **officer.html's nav now matches index.html.** The officer dashboard's top nav was missing Roster, Streams, Sign Up, and Help -- officers had no way to reach those pages without manually editing the URL. Added them as links back to index.html (which now honors a `#roster`/`#streams`/`#signup`/`#help` deep-link on load to open the right view) (#354). Renamed the officer dashboard's own sidebar "Help" tab to "Officer Guide" to avoid confusion with the new raider-facing "Help" link that now sits right next to it in the top nav.

## [3.33.30] - 2026-07-12

### Frontend

- **Added a raider-facing Help tab.** index.html now has a Help tab covering the core raider workflows (claiming a character, submitting BiS, signing up, requesting a received item, checking priority/attendance), plus contextual `?` tooltips next to the relevant sections -- parity with officer.html's existing Help tab, reusing the same `toggleHelp()`/`.help-tip` pattern (#409).

## [3.33.29] - 2026-07-12

### Frontend

- **Denied signups no longer linger on the Signups subtab.** Denying a signup now removes its card immediately, matching the approve flow, and the subtab only ever shows pending submissions on reload -- denied signups still show up under History.

## [3.33.28] - 2026-07-12

### Frontend

- **Added a Patreon link to the public site's footer.** A small icon-only link (Kat's Patreon) next to the existing Changelog link, on every public-facing view.

## [3.33.27] - 2026-07-12

### Frontend

- **Killed bosses on the progression card now show in green (#285).** The boss name, kill date, and pull-count badge all pick up `--heal` once a boss is killed, matching the green used for other "done" indicators (BiS checkmarks, etc.) instead of the same muted color as an in-progress boss.

## [3.33.26] - 2026-07-12

### Frontend

- **Landing page now shows mythic pull count / best % on the progression card (#285).** The current work-in-progress boss shows its pull count and best % remaining so far; already-killed bosses show their total pulls next to the existing kill date, matching WCL's own reports view. Clicking either links straight to the relevant WCL report/fight. Sourced from new `raid_zones`/`raid_encounters`/`team_raid_progress` tables, synced by a new `wcl-progression-sync` Edge Function on a GitHub Actions cron (every 30 min, Tue/Thu/Mon 9:30pm-midnight Eastern raid hours only) -- see `docs/database-decisions.md` for why this isn't a JSON blob or manual-only refresh.

### Backend

- Added `raid_zones`/`raid_encounters` (shared WCL reference data) and `team_raid_progress` (per-team sync target) tables, plus the `wcl-progression-sync` Edge Function and its GitHub Actions cron workflow (#285).
- **Fixed `wcl-progression-sync` undercounting mythic pulls (#285).** Its `reports(guildID, zoneID, limit)` call only fetched one page (100 reports); an active progression guild's report count for a single zone across a season can exceed that, silently dropping the oldest reports and undercounting `mythic_pulls` relative to what WCL's own boss page shows (confirmed live: 145 pulls shown here vs. 174 on WCL). Now paginates via `has_more_pages` until exhausted (capped at 20 pages as a runaway guard).

## [3.33.25] - 2026-07-12

### Frontend

- **Fixed the officer player-settings panel closing when the browser tab regained focus.** Supabase's auth client re-validates the session (and re-fires a `SIGNED_IN` event, not just `TOKEN_REFRESHED`) whenever `officer.html` regains visibility, even though the session itself hadn't changed. That handler always ran the full login-complete pipeline, which shows the loading overlay and rebuilds the officer dashboard from scratch -- wiping an open player-settings panel and only reopening it once the reload finished. `js/discord.js`'s `onAuthStateChange` handler now tracks the last user ID it actually processed a `SIGNED_IN` for and skips the pipeline on a repeat fire for the same user, resetting on `SIGNED_OUT` so a genuine re-login still runs it.

## [3.33.24] - 2026-07-12

### Frontend

- **Officers can now leave a note when approving a BiS submission (#278).** Approving a Pending BiS entry (a fresh link or a "same link" flag) swaps the Approve/Reject buttons for an inline optional note field, mirroring both the existing BiS rejection flow and M+ exclusion's approve flow. Stored in `bis_requests.officer_notes`, same column the rejection note already uses.

## [3.33.23] - 2026-07-12

### Frontend

- **"Clear read" in the notification bell dropdown.** A header row with a "Clear read" link appears whenever the dropdown has at least one already-read notification, hiding it from view -- and staying hidden across refreshes and future logins. Doesn't touch the `notifications` table at all (no new raider-writable delete path): a per-character "cleared through" id is kept in `localStorage`, so this resets if the raider ever clears site data, which also logs them out of Discord at the same time anyway.

## [3.33.22] - 2026-07-12

### Frontend

- **"My List Changed (Same Link)" flag on a raider's own BiS section (#278).** Until now, `submitBiS` only fired when the link itself changed, and even then only during an open submission window or with an officer's individual allow-list -- so a raider whose Raidbots/sheet contents changed in place (link unchanged) had no way to signal officers to go recheck their tracked items. This new action is always available (no submission-window or allow-list gate) whenever the raider already has a link on file, and lands in the same Pending BiS review queue with a "Same link -- items changed" badge so officers know to go recheck the BiS Lists tab rather than treat it as a new link. Also fires the same Discord bot notification as a regular BiS submission (reusing the `bis` webhook action, distinguished by a `sameLink` flag), so officers are pinged in Discord the same way a fresh link submission already was.
- **Officers can now leave a reason when rejecting a BiS submission (#278).** Rejecting a Pending BiS entry (a fresh link or a "same link" flag) swaps the Approve/Reject buttons for an inline optional note field, mirroring the M+ exclusion rejection flow -- the raider's in-app notification includes the reason when one's given.

### Backend

- **`flag_bis_list_changed()` (#278).** SECURITY DEFINER, granted to anon like `submit_bis_link()` (#404) -- re-queues the player's existing `players.bis_link` into `bis_requests` without the submission-window/allow-list gate, since it isn't granting a new link. Collapses into the existing pending row if one's already queued for the same link, so repeat clicks don't pile up duplicates.
- **`bis_requests.officer_notes` (#278).** Same shape as `mplus_exclusion_requests.officer_notes` -- an optional reason an officer can attach when rejecting a request, surfaced to the raider via `notify_player()`.

## [3.33.21] - 2026-07-12

### Frontend

- **In-app notification bell (#151).** A raider now sees a bell in the nav (index.html and officer.html) when they've claimed a character, with a red badge for unread notifications. Opening it shows their last 20 notifications and marks the unread ones read. Fires when an officer approves or rejects their BiS list link, self-received item, or Mythic+ exclusion request -- rejection notifications for M+ exclusions include the officer's rejection reason, which the UI already collected "to be shown to the raider" but had no way to actually deliver until now. Season signup approve/reject deliberately isn't wired to this: an applicant has no `players` row (and so nothing to notify) until their signup is promoted to the roster, well past that step.

### Backend

- **`notifications` table + `notify_player()` (#151).** No direct INSERT policy for anyone, including officers -- `notify_player()` (SECURITY DEFINER, same shape as `write_audit_log()`) is the only way a row gets written, so a notification can't be forged or misattributed. A raider reads and marks-read their own rows via `is_own_player(player_id)`, the same self-service predicate `streamers` introduced.

## [3.33.20] - 2026-07-12

### Frontend

- **Site admins no longer need a team's password to open its officer dashboard.** The Discord-login gate only checked `session.isOfficer` (a `team_members` role on that specific team), so a site admin with no roster row on a given team fell back to the password prompt even though they have global access. Now accepts `session.isOfficer || session.isAdmin`.
- **The Priority tab's unmanaged-items nav badge could silently stay wrong (usually hidden) after a fresh Discord login.** It reads `DATA.priorityOrder`/`DATA.itemSlots`, both populated by `loadData()`'s heavy batch, but the Discord-login grant path only recomputed the badge from the core batch (before that data exists) and never again once the heavy batch actually resolved. Now recomputed after the heavy batch too, matching the session-restore reload path that already did this correctly.
- **Switching teams (or, less often, plain navigation) could load with the wrong CSS/fonts until a hard refresh.** `switchTeam()` reloaded via `location.href = location.pathname`, which is the exact same URL the page is already on whenever there's no `?team=` query string -- some browsers treat that as a soft reload that can reuse stale cached/in-memory resources instead of a genuine fresh fetch. Now always includes the destination team in the query string so the URL actually changes.
- **Raid Progression's boss list can be reordered by drag-and-drop** instead of only add/remove -- boss WCL encounter IDs don't always come back in kill order, so getting boss #4 assigned before boss #3 was common and previously meant deleting and re-adding rows to fix the order.
- **Small text raised noticeably across the whole site** (every card/box, tab, and inline-styled label in the CSS and JS) -- Rajdhani is a fairly thin font that was blurring at the smallest sizes previously in use (mostly 0.65rem-0.97rem), so this went beyond a light nudge to a consistent, larger bump everywhere that pattern showed up.

## [3.33.19] - 2026-07-12

### Frontend

- **Guild-wide Twitch streams (#286) are wired to real Supabase data.** The landing-page live banner, floating widget, Streams tab, and the self-service editor on a raider's own profile now read/write the real `streamers` table instead of a hardcoded mock array. Two real bugs caught in the process: the self-service editor called an HTML-escaping helper (`_esc()`) that was never actually defined anywhere, which would have thrown the moment a raider's own profile rendered; and every raider-controlled field the stream cards render site-wide (display name, channel, schedule note) went out unescaped, harmless with hardcoded mock data but a real gap now that it's genuine user input -- both fixed, with a test that reverts the fix and confirms a `<script>`/`<img onerror>` payload is caught.
- **The live-streamers banner now sits below the officer quick-actions bar**, not above it -- was pushing the officer-only controls down a row for no reason.

### Backend

- **`streamers`' officer-write RLS policy fixed before ever reaching production.** It checked `my_team_role(team_id) = any('officer','admin')`, but `team_members.role` never holds `'admin'` (that's the separate, global `site_admins` concept) -- team leaders could never have written via the officer-override path. Fixed to `'team_leader'`, matching every other officer-write policy in the schema.
- **`twitch-live-check` Edge Function + a GitHub Actions cron** (every 5 minutes) keep `streamers.is_live`/`last_checked_at` current by polling Twitch's Helix API for every linked channel. No cron/pg_net infrastructure exists in this project yet, so GitHub Actions is the trigger rather than new Postgres extensions. Needs manual setup before it does anything: a Twitch Developer app (`TWITCH_CLIENT_ID`/`TWITCH_CLIENT_SECRET`), a shared `TWITCH_LIVE_CHECK_SECRET` (Supabase Edge Function secret + matching GitHub Actions repo secret), and deploying with `--no-verify-jwt` since the cron calls it with no Supabase session at all -- see the function's own header comment for the exact steps.

## [3.33.18] - 2026-07-11

### Frontend

- **Apps Script is retired (#225).** Every remaining live GAS call site is gone: `loadData()`'s core/heavy JSONP chunk fetch (the primary roster/loot/BiS/priority/attendance load for Phoenix and Hellfire -- Immolation already used the GAS-independent path from #426, now made universal), the Danger Zone's seven "Clear ___ Sheet" ops, the Quick Actions "Refresh Attendance" button (which was still calling GAS directly while the real Attendance tab already used the `wcl-sync` Edge Function -- the same two-different-paths bug #335 fixed for priority export), the profile card's attendance-history GAS fallback, and the "Clear Cache" button (meaningless once there's no GAS script cache to clear). `jsonpRequest()` and its audit-attribution helper are deleted; `WEB_APP_URL` is gone. `TEAMS[team].gasUrl` stays as a historical record of which deployment served which team -- nothing reads it anymore, and (per Kat's call) the `gs/` Apps Script source itself is kept for now rather than deleted outright.
- **A Supabase failure now shows an empty state, not a stale GAS fallback.** This is a real behavior change, not just a refactor: previously, if a Supabase query genuinely errored, several read paths (roster, BiS, priority order, self-received, attendance history) fell back to whatever GAS last had. With GAS gone there is nothing to fall back to, so those paths now show empty/error states directly -- correct given the circumstances, but worth knowing if something looks emptier than expected right after this ships.
- **The Danger Zone's "Clear \___" ops are Supabase-native**, matching the fix #423 already made for Clear Season History. Five new SECURITY DEFINER RPCs (site-admin only) handle the four request tables plus the narrower "Pending Roster" subset (approved-but-not-yet-added signups, distinct from clearing every signup outright); Loot Data clears via a direct client delete, since officers already hold a grant on `rclc_loot` for their own team. Status messages now show the actual row count cleared. **"Clear Pasted Loot Sheet" is retired outright, not migrated** -- #219 replaced the old paste-to-sheet-then-import flow with a direct paste-to-RPC import with no staging table, so there was nothing left for it to clear.

### Backend

- **Five new `danger_clear_*` RPCs** for the Danger Zone's request-table clears (`danger_clear_bis_requests`, `danger_clear_season_signups`, `danger_clear_pending_roster`, `danger_clear_mplus_exclusion_requests`, `danger_clear_self_received_requests`), all SECURITY DEFINER, `is_site_admin()`-gated, returning the deleted row count.

## [3.33.17] - 2026-07-11

### Frontend

- **Fixed Danger Zone's "Clear Season History" clearing the wrong store (#423).** Since #221 moved season config onto Supabase, archived seasons live in `team_settings.config.seasonHistory` -- but this op still called the GAS `dangerClearSeasonHistory` action, which cleared Script Properties (a store nothing has read since #221) and left the real archived seasons untouched. Officers who ran it saw "Done." while their Season History list stayed exactly as it was. Now clears `config.seasonHistory` directly through the same `saveTeamSetting()`/`set_team_setting` RPC the Season Settings tab already writes through -- team-leader-gated, same as before -- and updates `DATA.seasonHistory` and the Season tab's rendered list immediately, no reload needed. `season_snapshots` (the table the op's old description named) was never the actual store; nothing has ever written it, so it's left untouched.

## [3.33.16] - 2026-07-11

### Frontend

- **Dropped the item-slot synonym tables (#453).** `getSlotColor()` had to list every pair (`BOOTS` and `FEET`, `GLOVES` and `HANDS`, `CLOAK` and `BACK`...) and `BIS_CATALOG_SLOT_TO_ROWS` existed largely to translate, because `items.slot` spoke a different dialect from `bis_items.slot`. Both now use the canonical in-game/Wowhead names, so what's left is only the mapping that can't be reduced: an item's slot is a _type_ (a ring fits either finger), while a BiS row is a _position_, so `Finger`/`Trinket` still fan out to both numbered rows and every weapon type collapses to the single `Weapon` row.
- **Fixed `scripts/fetch-items.js`, which was broken.** It fetched Wowhead's `/tooltip/item/{id}` endpoint, which Wowhead has removed -- it now 404s for _every_ item, so the next tier fetch would have failed outright. Now reads the `&xml` endpoint, whose `<inventorySlot>` gives the canonical slot straight from the game data (no per-tier `SLOT_FROM_TYPE` guesswork for real items) and reports no slot at all for tier tokens, which is exactly the case the existing name-parsing fallback covers.

### Backend

- **Normalized the item catalog's slot vocabulary and de-duplicated it (#453).** `items.slot` held a vocabulary hand-typed into the retired GAS "Item Lookup" spreadsheet (`Boots`, `Gloves`, `Belt`, `Bracers`, `Cloak`, `Shoulders`, `Ring`, `1H/2H`, `OH`, `Unknown`) that matched neither the game, Wowhead, nor `bis_items.slot`. Every slot was re-derived from Wowhead by `wow_item_id` rather than translated from the old words -- a string mapping can't split `1H/2H` into One-Hand (12 items) / Two-Hand (5) / Ranged (2), and can't recover `Unknown` at all.
- **Deleted 19 duplicate catalog rows and added a unique index on `wow_item_id`.** The catalog held 132 rows for 113 distinct items: every tier token existed twice, once hand-filed with a slot and once seeded bare as `Unknown`. They slipped past the `unique(lower(name))` index because the hand-filed rows carried an armor-type suffix and the seeded ones didn't, and there was no unique constraint on `wow_item_id` to catch it. Nothing referenced the duplicates (verified across `bis_items`, `rclc_loot`, `priority_order`, `self_received_requests` and `item_bosses`), so they're deleted rather than merged, behind a guard that refuses to run if that's ever untrue.
- **Tier-token names no longer repeat their armor type.** `Alnforged Riftbloom (Plate)` becomes `Alnforged Riftbloom`, since `items.armor_type` already stores `Plate` -- the suffix was how the spreadsheet told four identically-named tokens apart, and the column does that job now. Only a suffix that literally repeats `armor_type` is stripped, so `Chiming Void Curio (Tier)` (a class-set trade token, no armor type) is left alone.
- **`build_rclc_export` learned `Held In Off-hand`.** It keys off `coalesce(bis_items.slot, items.slot)`, and its CASE already covered the canonical names but had no arm for the legacy ones -- a BiS row with no slot of its own and a legacy catalog slot fell through to `null` and was dropped from the RCLootCouncil export. Nothing hit that in practice, and the normalization removes the possibility; the one genuinely new value (Wowhead's name for off-hand-only tomes and orbs) now maps to the addon's `oh` key alongside shields.

## [3.33.15] - 2026-07-11

### Frontend

- **"Mark received" now ticks the matching BiS item as obtained (#386).** #217 gave officers an "Obtained" checkbox on `bis_items` and #406 moved the self-received flow onto Supabase, but nothing linked them -- a raider marking an item received (or an officer direct-marking it) left the BiS row unticked, so an officer had to repeat the action in BiS Manager. Approving a self-received item now flips the matching `bis_items` row automatically, keeping BiS Manager as the one place officers actively _edit_ a list while "Mark received" is just the received-state signal. The "Mark received" button now sends the raw `bis_items.slot` of the row it was rendered for, rather than the displayed slot name -- the two diverge routinely (the item catalog says `Boots`/`Gloves`/`Trinket` where `bis_items` says `Feet`/`Hands`/`Trinket 1`), and only the raw value identifies which row an approval fills.

### Backend

- **`self_received_requests.slot` + a trigger that syncs `bis_items.obtained` (#386).** New nullable `slot` column records which BiS row a request was raised against. It's needed because `bis_items` is unique on `(player_id, item_id, coalesce(slot, ''))`: the placeholder items (`M+`, `Crafted`, `Catalyst` -- `items.is_placeholder`) name a loot _source_ rather than a piece of gear, so one player legitimately lists `M+` against six different slots, and an approved `M+` previously could not say which of them it filled. `submit_self_received()` and `direct_mark_received()` gain a `p_slot` argument (dropped and recreated rather than replaced, since adding a parameter would otherwise leave the old 6-argument overload resolvable). The flip itself lives in a trigger rather than in those two functions, because there is a third path to `approved` -- the officer Requests tab updates `status` directly -- so a trigger catches all three and can't be bypassed by a fourth. It is deliberately one-way: approving sets `obtained = true`, but rejecting or reverting never clears it, since an officer may have ticked the box by hand and silently undoing that would be worse. A request with no slot (rows predating this) only infers a target when the item occupies exactly one slot for that player.

## [3.33.14] - 2026-07-11

### Frontend

- **Fixed accented roster names silently escaping the priority pool's loot-exclusion rule (#360).** `DATA.lootCounts` is keyed by diacritic-stripped names (`normalise()`), but `prioEditLootFlags()` looked its entry up with `lootCounts[firstName.toLowerCase()]`, which preserves accents -- so an accented name could never match its own key and always came back with no loot. The visible symptom was a missing "has the Heroic version" badge, but the same function backs `prioEditIsBlocked()`, which enforces the exclusion rule shared with `generate_priority_order()`: a mythic recipient is done with an item and a heroic recipient is blocked from the heroic track. Because the lookup silently missed, **an accented player who had already received an item could be ranked for it again**, in both the pool render and the "Show all roster" add path. Now goes through the existing `getLootEntry()` helper, which normalises both sides -- the same thing every other loot consumer already did. Consolidating on that helper also leaves exactly one place that knows how `lootCounts` is keyed, which is what #359 will want to change.

### Frontend

- **Cache-bust CSS/JS with a `?v=<VERSION>` query on every asset tag (#431).** GitHub Pages serves every static asset with `Cache-Control: max-age=600`, so for up to 10 minutes after a deploy a browser with the site already open could run fresh HTML/JS against a stale cached CSS (or vice versa) -- the reported symptom of pages rendering with visibly wrong styling until a hard refresh. Every local `<link rel="stylesheet">`/`<script src="js/...">` in `index.html`/`officer.html`/`admin.html` now carries `?v=<VERSION>`, so every version bump forces a fresh fetch of every asset. The query string is hardcoded per tag (not injected) because `VERSION` is a runtime JS constant only known after `common.js` itself loads -- the one tag most likely to be served stale otherwise. External CDN/font URLs (jsDelivr, Google Fonts) are pinned upstream and left untagged. A new `asset-version-check` CI job (`tests/ci/asset-version-check.test.js`) keeps the ~30 tags in sync with `js/common.js`'s `VERSION`, failing the PR if a bump leaves any tag stale or a new asset tag ships without one.

### Frontend

- **Immolation home/officer pages no longer time out (#426).** A team with no GAS deployment (`gasUrl:''`, as Immolation was created directly in Supabase) previously hit a 15s "Request timed out." on every load: `loadData()` unconditionally injected the core/heavy JSONP `<script>`s from the team's `gasUrl`, and an empty base URL made them resolve to the current page -- which loads as a script, never 404s (so `onerror` never fires), and never calls the roster callbacks, so `DATA` stayed null. `loadData()` now detects the empty `gasUrl` and builds `DATA` entirely from the existing `fetchSupabase*` reads instead, stubbing the GAS chunks with empty payloads. The page renders from whatever Supabase has for the team (empty roster/attendance until it's seeded) rather than hanging. The core/heavy overlay logic was extracted into shared `applyCoreData()`/`applyHeavyData()` helpers so the GAS and GAS-independent paths run identical merges, and the heavy fallbacks now default to empty objects so the write paths in `tab-bis.js`/`tab-priority.js` can't index `undefined`.

## [3.33.11] - 2026-07-11

### Frontend

- **Renamed the Scoring tab's "Commit to Scoring Sheet" button to "Commit Performance Scores" (#242).** It's been writing directly to `scoring.performance_score` in Supabase since #432 (#223 stage 2) -- the label and its help text (including the confirm-banner prompt) still described the old GAS behavior of copying a "Recent Score" spreadsheet column into a "Performance" column, which was actively wrong, not just stale phrasing. The Attendance tab's matching button was already renamed to "Commit Attendance Scores" in an earlier pass; this finishes the other half. Also fixed a handful of leftover "Scoring sheet"/"Commit Scores to Sheet" references in the Season Rollover Guide help card, `docs/officer-walkthrough.md`, and `README.md` that no longer matched the current button labels, and corrected stale wording claiming healers get an automatic WCL performance score (they're manual, same as tanks).

### Frontend

- **Officer-triggered WCL season performance fetch (#264).** Season History's most recently archived season now offers a "WCL Performance Baseline" fetch: pick a raid tier from that season, pull each DPS roster player's best character-page performance average from WarcraftLogs (whichever difficulty they actually logged highest -- mythic if any, heroic otherwise, matching the character page's own "Highest Difficulty" filter), and write it to `player_wcl_season_perf` (new `fetchSeasonPerf` action on the `wcl-sync` Edge Function). Tanks/healers are excluded, same as every other WCL-derived performance path in this app -- their score is always officer-set. Queries each character directly by name/realm/region rather than through WCL guild membership -- live testing against the real Phoenix roster found guild membership silently misses real players currently tagged to a different guild on WCL's side (a large parent/community guild rather than the specific raid-team guild `teams.wcl_guild_id` points at), so a per-character lookup is what actually reaches everyone.
- **Seeds `scoring.performance_score` for the new season from that fetch (#394-lite).** Before this, heroic priority generation had nothing to read until an officer ran a real "Commit Performance Scores" pass against current-season raid reports -- now the fetch above also seeds a starting number per player, but only for players with no `scoring` row yet this season (`ignoreDuplicates: true` upsert), so it can never clobber a real commit. No blended/weighted formula between previous-season baseline and current-season data -- that's deliberately deferred; this is a one-time fallback that real commits simply overwrite once they happen.
- The raid-tier picker dedupes by WCL zone rather than listing every raid-progression entry -- a season with multiple separate raid releases can still have WCL scope its rankings to one season-wide zone spanning all of them (confirmed live on a real season with 3 raids sharing one zone), so listing each entry separately offered 3 options that silently returned identical data under different labels.

## [3.33.9] - 2026-07-11

### Frontend

- **Removed the dead "Sync % to Roster Sheet" button (#419 follow-up).** Left over from before #434 (#223 stage 3) moved the roster table's Attendance % column onto Supabase -- the button pushed computed percentages into the old GAS Roster sheet, which the roster view stopped reading once that migration shipped, but nobody removed the button itself. Already flagged as legacy in its own help text; now the button, its `syncAttendancePct()` handler (`js/tabs/tab-season.js`), and the matching GAS action (`gs/wgaWebApp.gs`) are gone.

## [3.33.8] - 2026-07-11

### Frontend

- **Discord bot notifications off Apps Script (#224).** Signup, self-received-loot, BiS-link, and M+ exclusion notifications now post through the new `discord-bot-webhook` Edge Function instead of GAS's `sendToBot()`. Fixes a silent regression from Phase 5: self-received/BiS/M+ exclusion stopped notifying the bot entirely once their write paths moved to Supabase RPCs with no GAS relay (only signup's stopgap relay in `js/signup.js` still worked) -- all four now notify again, and signup's relay is replaced with a direct Edge Function call rather than generalized. `js/common.js`'s `submitSelfReceivedRequest`/`submitBiSForm`/`submitMPlusExclusionForm` each fire a best-effort `discord-bot-webhook` call after their RPC succeeds (self-received only when not auto-approved, matching GAS's prior behavior).
- **Removed the Admin tab's Bot Config sub-tab.** Bot URL/secret now live in Supabase Edge Function secrets (`BOT_WEBHOOK_URL_<TEAM>`/`BOT_WEBHOOK_SECRET_<TEAM>`), which aren't writable from a running web app -- unlike GAS Script Properties, there's no API for the app to change them, so the in-app "type a value, click Save" form could no longer do anything real. Changing them now happens in the Supabase dashboard. The Properties sub-tab's Bot URL/Secret rows are also gone, and `getAdminProperties`/`setBotUrl`/`setBotSecret` are dropped from `gs/wgaWebApp.gs`.

### Backend

- **Grants base DML privileges to `service_role`** (#332): the baseline schema pull granted `service_role` only REFERENCES/TRIGGER/TRUNCATE/MAINTAIN on every table, never SELECT/INSERT/UPDATE/DELETE, mirroring the gap #312 fixed for `anon`/`authenticated`. `service_role` bypasses RLS but not base grants, so a service-role write would have failed with permission denied before RLS was ever consulted -- nothing hit this yet since no Edge Function currently uses the service-role key, but it would have broken the first one that did. Also grants sequence USAGE, the second half of the same gap #383/#384 found for `anon`/`authenticated`.

## [3.33.7] - 2026-07-11

### Frontend

- **WCL sync off Apps Script, stage 3 of 3 -- final stage (#223).** The Attendance tab's "Refresh from WCL" now calls the `wcl-sync` Edge Function's new `refreshAttendance` action, writing directly into `attendance` (source='WCL'/'Auto (Bench)') instead of GAS's Attendance sheet. This also unblocks the Manage grid's read side, which was explicitly waiting on this stage (`js/tabs/tab-attendance.js`'s old #218 comment) -- `getAttendanceGrid` now queries `attendance` directly, grouping rows by raid night and filling in blank/no-status entries for any roster player without a row yet so officers can still fill gaps in from the grid. "Commit Attendance Scores" is a direct client read+aggregate+write into `scoring.attendance_score`/`attendance_pct` (no WCL secret needed, same reasoning as stage 2's commit), with a session-only manual-edit flow -- no more round trip to a GAS cell nothing ever read back.
- **Roster attendance %, the Scores sub-tab's "below threshold" list, and the bench-fairness trend now also read from Supabase** (`DATA.rawAttendanceData`/`attendanceDetails`/`recentAttendanceTrend`, `js/common.js`) instead of GAS's heavy payload -- those were built by reading the same Attendance sheet the refresh above stops writing to, so leaving them GAS-sourced would have made every attendance display in the app freeze the moment this shipped. Falls back to the GAS heavy payload only if the Supabase query itself fails, not merely because it's empty (Supabase is authoritative for attendance from here on).
- Extended Leave (a status already present in `attendance`'s schema but never given a GAS weight) counts as full credit (1.0), same as Present/Bench/Medical Leave.
- Both "Refresh from WCL" buttons (Attendance and Scoring) now show an indeterminate progress bar (`.wcl-progress-bar`, `css/styles.css`) while the request is in flight -- these are single request/response Edge Function calls with no real progress to report, so this is "still working" feedback, not a completion percentage.

### Backend

- **Adds `attendance.source`/`attendance.report_title`** (#223): `source` (WCL/Officer/Auto (Bench)) is what lets a refresh tell which existing rows are safe to overwrite vs. an officer's manual edit, mirroring the column GAS's Attendance sheet used for the same purpose. `report_title` is a nullable per-row echo of the WCL report title, purely so the night-selector shows something more useful than a bare date. `report_id` (added in stage 1, never actually written until now) is also now populated, and used as the incremental-refresh cache key.

## [3.33.6] - 2026-07-11

### Frontend

- **Fixed audit log layout drift between `admin.html` and `officer.html`.** `.admin-page`'s max-width (1100px) had fallen out of sync with `#officerView`'s (1600px), so the site-admin Audit Log rendered noticeably narrower than the officer dashboard's despite sharing the same table markup/CSS -- now matched exactly (max-width and padding). Also centered the Detail column (`.audit-table td:last-child`, `css/styles.css`) on both pages, which had been left-aligned while every other column in `.roster-table`-based tables centers by default.

## [3.33.5] - 2026-07-11

### Frontend

- **WCL sync off Apps Script, stage 2 of 3 (#223).** The Scoring tab's "Refresh from WCL" now calls the `wcl-sync` Edge Function's new `refreshPerformance` action instead of GAS's `refreshWclPerformance`, using the same per-team `wcl_guild_id` and forwarded-JWT auth pattern stage 1 established. The "Commit" and manual-score-edit steps, however, move to **direct Supabase writes from the client** rather than more Edge Function actions -- GAS's `setManualScore`/`commitPerformanceScores` only ever wrote to sheet cells the app never read back (the frontend has always sourced its state from a `sessionStorage` cache of whatever `refreshWclPerformance` returned), so there was no server-side "draft" to actually replace. Manual edits (including "use best score") now update the cached score array synchronously with no network round trip; "Commit" upserts straight into `scoring` (`recent_score`/`trend_score`/`best_score`/`performance_score`) via the same officer-RLS + `writeAuditLog()` pattern every other officer write in this app already uses (e.g. `js/tabs/tab-attendance.js`'s attendance status writes). Also fetches each report's WCL rankings once instead of GAS's up-to-3x redundant refetch across the overlapping recent/trend/best windows, to stay well inside the Edge Function's execution limit.

## [3.33.4] - 2026-07-11

### Frontend

- **First piece of WCL sync off Apps Script (#223, stage 1 of 3).** Season Settings' raid progression picker ("List Encounters"/"Fetch from WCL" on each raid card) now calls a new `wcl-sync` Supabase Edge Function instead of GAS's `getWclZoneEncounters`/`fetchWclProgression` actions. Read-only, no Supabase writes -- chosen as the first stage specifically to validate the new Edge Function scaffolding, auth pattern, and secrets access with minimal risk before the larger write-heavy stages (WCL performance scoring, attendance sync) build on top of it. No service-role key: the function forwards the caller's own session JWT (auto-attached by `supabase.functions.invoke()`), so RLS/`my_team_role` gate everything exactly like every other direct-write call site in this app already does -- the only real secret is `WCL_CLIENT_ID`/`WCL_CLIENT_SECRET` (kept off the client, already configured per #205). Response shapes are unchanged (`{zoneName, encounters}` / `{success, bosses, aotcDate}`), so the rest of the raid-progression UI needed no changes.

### Backend

- **Adds `supabase/functions/wcl-sync/index.ts`** (first Edge Function in this repo) and **`teams.wcl_guild_id`** (#223): a nullable per-team column, since GAS hardcoded this per-deployment (`gs/Config.gs`, Phoenix's guild only) but the new Edge Function is one shared multi-tenant function. Set directly via the SQL Editor for now, same as every other one-off admin value in this schema -- Hellfire's guild ID still needs to be backfilled before its raid progression picker will work end-to-end.

### Frontend

- **Per-team feature flags now actually do something (#231).** #232 already built the storage (`team_settings.config.features`) and a site-admin cross-team toggle grid, but nothing in the app read the flags -- toggling one had zero visible effect. Two things land together: a team-leader self-serve toggle panel (new "Feature Flags" sub-tab on the officer dashboard's Admin tab, `js/tabs/tab-admin.js`, same `saveTeamSetting()`/`set_team_setting` write path #232's grid uses -- no new backend), and the actual gating logic. `js/common.js`'s `applyTeamSettingsToData()` now stashes `config.features` onto `DATA.features`; a new `featureEnabled(key)` helper (missing key/object reads as enabled, same fallback `js/admin.js` already used) is the single source of truth both officer.html and index.html check. **loot** hides the Loot tab's Import/History sub-tabs, the Received Item Requests nav-item, and the public self-received request form -- the Loot nav-item itself only fully disappears if `fairness` is also off, since Loot Fairness lives inside that same tab. **priority** hides the Priority nav-item. **bis** hides the BiS Manager nav-item and the profile card's BiS Link/BiS List sections (form and read-only display alike). **scoring** hides the Scoring nav-item (there's no separate WCL score display elsewhere to gate). **mplus** hides the M+ Exclusions nav-item and the profile card's M+ Exclusion section. **fairness** hides the Loot tab's Fairness sub-tab and the Attendance tab's Bench Fairness sub-tab. **bench** hides the per-player bench toggle button on the roster profile card (the read-only Bench status tag/roster grouping stay, since a team simply never sets `isBench` if unused). `resetLootSubTab()` now picks a visible default sub-tab instead of hardcoding Import, so a team with only Fairness enabled doesn't land on a blank hidden panel; `applyFeatureFlagVisibility()` also bounces off a tab the user is currently on if it just got hidden by a live toggle.

## [3.33.2] - 2026-07-11

### Frontend

- **Site-wide maintenance mode (#245).** A new Maintenance tab on `admin.html` lets a site admin flip a toggle (with an optional custom message) that immediately blanks both `index.html` and the officer dashboard (`officer.html`) with a "Down for Maintenance" banner, checked before any data loads or login prompt shows -- `js/roster.js` and `js/officer.js`'s boot sequences now gate everything behind a `checkMaintenanceMode()` call in `common.js`. `admin.html` itself is never blocked (it doesn't include `common.js` at all, by the same standalone design from #232), so the toggle can always be turned back off. Every toggle writes to the cross-team Audit Log (`maintenance_mode_enabled`/`maintenance_mode_disabled`, with the message in Detail).

### Backend

- **Adds `site_settings` (singleton) and `admin_set_maintenance_mode()` (#245)**: a fixed id=1 row (`maintenance_mode boolean`, `maintenance_message text`) with public SELECT (every page, including anonymous visitors, needs to read this before anything else loads) and no write policy at all -- `admin_set_maintenance_mode()` (`SECURITY DEFINER`, gated on `is_site_admin()`) is the only write path, same shape as `bis_requests`/`self_received_requests`. Updates `docs/RLS.md` and `tests/rls/` (a new `maintenance-mode.test.js`, plus `site_settings` added to the public-read matrix) since this is the first genuinely new RLS policy since #232 started (public SELECT + a `claude_readers` policy).

## [3.33.1] - 2026-07-11

### Frontend

- **New standalone site admin dashboard: team management, site admin grant/revoke, cross-team feature flags, and a cross-team audit log (#232).** `admin.html` + `js/admin.js` -- not tied to any team, gated on the existing `is_site_admin()` RPC (Discord login required; non-admins see a denied screen). Organized as four tabs using the exact same `.nav-item`/`.tab-panel`/`switchTab()` setup as the officer dashboard (`officer.html`/`js/officer.js`), so it reads as the same app rather than a bolted-on page. Teams tab lets a site admin create a team, edit its name/slug, and archive/unarchive it, without switching into a specific team's officer dashboard. Deliberately standalone rather than reusing `common.js`/`discord.js`: both are built around a single active team (`_teamCfg`, `TEAM_SLUG`-keyed session storage), which doesn't fit a page with no team context. Site Admins tab lists current site admins (Discord display name once they've logged in at least once, otherwise their raw Discord user ID) and lets a site admin grant access by Discord user ID or revoke it. Grant resolves `auth_user_id` immediately when the account has already signed in before (matched by Discord snowflake, same lookup `link_auth_user_to_member()` uses); a brand-new grant with no matching login yet is backfilled automatically the first time that account signs in, same as officer links. Revoke is blocked server-side if it would leave zero site admins, so the dashboard can't be locked out from itself. Feature Flags tab is a per-team flag grid (Loot/Priority/BiS/Scoring/M+/Fairness/Bench) covering every team at a glance, matching #231's `team_settings.config.features` schema; toggling a checkbox writes immediately via the existing `set_team_setting` RPC (no new write path needed -- its RLS access rule already allows `is_site_admin()` cross-team, not just a team's own `team_leader`). A missing `features` key, or a missing flag within it, reads as enabled, since no team's webapp checks these yet and every existing team has no `features` key at all -- unset has to mean "on" or this tab would dark every feature for every team the first time it saves. Audit Log tab is a cross-team audit log (adapted from the officer dashboard's `js/tabs/tab-audit.js`), with a team filter (All Teams / Site-level / a specific team) and the same search-by-officer/action/target/detail box; no new read path needed either -- `audit_log`'s existing "Officers read audit_log" access rule already lets `is_site_admin()` through with no `team_id` restriction, the per-team officer tab just never exercises that branch. Detail rendering (both here and, now, the officer dashboard's own audit tab) handles the plain-string convention older write paths use as well as jsonb objects, humanized rather than dumped raw -- `{"features":{"bench":false}}` reads as "Bench: Off": nested objects flatten to their leaf key/value pairs (dropping the uninformative parent key), keys title-case (`bis`/`mplus` overridden to "BiS"/"M+"), and booleans render as On/Off. Matches `officer.js`'s `switchTab()` in one more way: each tab's data refetches on every switch (not just once at login), so a change made on one tab (a flag toggle, say) shows up immediately on Audit Log rather than only after a full page reload. **Known limitation**: `TEAMS` (`js/common.js`) is still a hardcoded per-team config (`gasUrl`/`officerPass`/`supabaseTeamId`) that the rest of the site reads from -- a team created here won't get a working officer/public dashboard until a `TEAMS` entry is added by hand. Closing that gap is follow-up work, not in scope for this stage.

### Backend

- **Adds `teams.archived_at`, `site_admins` grant/revoke/list RPCs, and team CRUD RPCs (#232)**: `admin_create_team`/`admin_update_team`/`admin_set_team_archived` and `admin_grant_site_admin`/`admin_revoke_site_admin`/`admin_list_site_admins`, all `SECURITY DEFINER` and gated on `is_site_admin()`, following the same definer pattern as `write_audit_log()`/`claim_character()`. Neither `teams` nor `site_admins` has a direct client write grant -- these are that write path, and every call writes an `audit_log` row via `write_audit_log()`. `admin_create_team` also inserts a default `team_settings` row for the new team, since every other write path (`set_team_setting`, `fetchSupabaseSettings`) assumes one already exists. `audit_log.team_id` is now nullable -- site admin grants aren't scoped to a team, and `write_audit_log(null, ...)` already reads as site-admin-only under the existing "Officers read audit_log" access rule (`my_team_role(null)` resolves to no row) with no rule changes needed. No new write path for feature flags -- reuses `set_team_setting`, whose access rule already covers `is_site_admin()` cross-team. `set_team_setting` itself now calls `write_audit_log()` on every save (`team_setting_updated`) -- previously no `team_settings` write left any audit trail at all, site admin or team leader alike, so a site admin toggling a team's feature flags (or a team leader editing season settings) was invisible. Detail is a diff of old config against the merged result, one level deep, not the raw `p_updates` -- the jsonb `||` merge is shallow, so a single-flag toggle has to resend the whole 7-key `features` object every time to avoid wiping out the other flags, and logging that verbatim would show all 7 on every save instead of just the one that changed. A no-op save (re-sending values that already match) skips logging entirely rather than writing an empty row.

## [3.33.0] - 2026-07-11

### Frontend

- **The Admin tab now honors the officer/team-leader split the RLS policies already enforce (#317).** Team leaders (Discord login, `team_members.role = 'team_leader'`) now see the Properties, Bot Config, and Officers sub-tabs plus Clear Season History in the Danger Zone -- previously they got only the Officers sub-tab, even though the `team_settings` and `season_snapshots` policies already accept them. Data Export and the seven sheet-wipe danger ops stay site-admin only ("no change intended there" per the #294 decision), and plain officers still see no Admin tab. The sub-tab map lives in a new `adminSubTabVisibility()` (`js/tabs/tab-admin.js`) that both `showAdminTab()` (`officer.html`) and the landing-sub-tab pick share, and `renderDangerZone()`/`executeDangerOp()` filter ops through `visibleDangerOps()`. The internal access level string `'officers'` was renamed to `'team_leader'` since it now grants more than the Officers sub-tab. UI-only change: the visibility filter is not a security boundary (RLS is, where Supabase backs the write).

## [3.32.14] - 2026-07-10

### Frontend

- **Season codes translate automatically for every future season, not just `MID1` (#341).** `seasonDisplayName()`/`seasonCodeForDisplay()` (`js/common.js`) now derive `MID2`, `MID3`, etc. <-> `Midnight Season 2`, `Midnight Season 3`, etc. from a pattern instead of requiring a hardcoded `SEASON_LABELS` entry per season -- the previous single-entry map would have silently mistranslated (or failed to translate) every season after the first until someone remembered to add it. `SEASON_LABELS` survives as an explicit override for anything that doesn't fit the pattern. Even the `MID`/`Midnight Season` prefixes themselves are no longer hardcoded: a new "Season Code Prefix" field in Season Settings (`team_settings.config.seasonCodePrefix`/`seasonDisplayPrefix`) lets officers repoint the pattern at a new expansion's naming without a code change, defaulting to today's values when unset.

## [3.32.13] - 2026-07-10

### Frontend

- **Unified the two "Copy Priority Export" entry points onto one data source (#408).** The Priority tab's Generate/Regenerate button (`js/tabs/tab-priority.js`, #335) already called the `build_rclc_export` Supabase RPC (live `bis_items`/`priority_order` data); Quick Actions' "Copy Priority Export" button (`js/officer-quick-actions.js`, on the public page) still called the GAS `getExportString` action, which recomputed from the Google Sheets "BiS List"/"Priority Order" tabs -- both of which stopped being the live data source once the BiS List Editor (#391/#393) and priority generator (#220) migrated to Supabase. Whichever button an officer reached for first determined whether the export reflected current reality or a stale spreadsheet snapshot. Quick Actions now calls the same RPC; the shared UTF-8-safe base64 encoding step (`_utf8ToBase64`, #360) moved from `tab-priority.js` to `common.js` so both pages can use it.

## [3.32.12] - 2026-07-10

### Frontend

- **Wired player rename and officer notes to Supabase (#407).** `renamePlayer` and `savePlayerNote` (`js/tabs/tab-roster.js`) were the last two officer roster writes still GAS-only -- renaming updated only the GAS Roster sheet, and officer notes lived in a GAS Script Property keyed by name-realm. Both now write straight to `players` (rename updates `name_realm` in place by `id`, so historical `rclc_loot`/`bis_items`/`attendance` rows stay linked; notes use the new `players.officer_notes` column, see Backend). `officer_notes` is now part of the roster's normal Supabase read (`fetchSupabaseRoster`), replacing the separate `DATA.playerNotes` GAS map. Renaming now triggers a full data reload (rather than patching the roster row in place) so the profile card's Items Received/BiS List -- both keyed client-side by name -- resolve correctly under the new name instead of staying blank until a manual page reload. **Known gap, tracked as #419**: the roster table's summary Attendance % is still a name-matched merge from the GAS Roster/Attendance sheet (not yet migrated, #218), so it goes stale for a renamed player until that sheet's own name is corrected too -- the player detail card's real per-night attendance (Supabase, linked by id) is unaffected.

### Backend

- **Adds `players.officer_notes` (#407)**: #407's premise -- that this column already existed in the schema but was simply unused -- was wrong. The column that actually exists is `mplus_exclusion_requests.officer_notes`, a different table; `dbdoc/public.players.md`'s relations diagram embeds that table's full column list next to `players`' own for the FK diagram, which is what got misread as a `players` column, both when the issue was filed and when this fix's PR first shipped without the column. Confirmed against the live database only after roster loads started failing with `column players.officer_notes does not exist`.

## [3.32.11] - 2026-07-10

### Frontend

- **Fixed BiS list editor rejecting real items for Hands/Waist/Feet/Weapon/Off Hand (and, less visibly, Shoulder/Back/Wrist/Finger).** `BIS_CATALOG_SLOT_TO_ROWS` (`js/tabs/tab-bis.js`) mapped a slot vocabulary (`Hands`/`Waist`/`Feet`/`Two-Hand`/`One-Hand`/`Ranged`/`Off Hand`) that never matched what `items.slot` actually stores -- confirmed against the live table, which uses `Gloves`/`Belt`/`Boots`/`Bracers`/`Cloak`/`Shoulders`/`1H/2H`/`OH` (the literal values the Item Lookup sheet's "slot" column uses). Only `Head`/`Neck`/`Chest`/`Legs`/`Trinket` happened to match by coincidence, which is why those slots worked while the rest only ever offered the M+/Crafted/Catalyst placeholders in the item search. `getSlotColor` (`js/common.js`) had the same wrong vocabulary baked in, silently graying out slot-color coding on the Priority and Conflicts tabs and player profiles for the same items; extended it to recognize both vocabularies.
- **Zebra-striped the BiS list editor's slot rows** -- with every row the same bordered box and background, a dense 16-slot list was hard to scan row-to-row; alternating rows now get a faint background tint.

## [3.32.10] - 2026-07-10

### Frontend

- **Wired self-received loot requests to Supabase (#406).** `self_received_requests` already had "Officers read/update" RLS in place and fit the live feature's fields exactly (`track`/`source`/`note`) -- it just never had an INSERT path or any frontend reference, so raider submission, officer approve/reject, and officer direct-mark were all still GAS-only. Adds `submit_self_received()` and `direct_mark_received()` (both SECURITY DEFINER, since request tables have no INSERT policy for anyone, officers included), moves the officer Requests tab onto direct Supabase reads/updates, and switches a player's approved self-received items to a Supabase-sourced read with the Apps Script heavy chunk as fallback. The GAS auto-approve-on-matching-Discord-session check is replaced with a real `auth.uid()` lookup through `players.team_member_id -> team_members.auth_user_id`, now that #222 has login itself on Supabase Auth -- no more trusting a client-supplied legacy session token.

### Backend

- **New `submit_self_received()`/`direct_mark_received()` RPCs (#406)**: both SECURITY DEFINER, since `self_received_requests` allows no direct INSERT for anyone, officers included. `submit_self_received()` is granted to `anon`+`authenticated` (raider submission) and auto-approves when the caller's linked character matches the one submitted for; `direct_mark_received()` is granted to `authenticated` only and checks the officer/team_leader/site_admin role in the function body.
- **Site admins can now read/update the four request tables cross-team (#413)**: `season_signups`, `bis_requests`, `mplus_exclusion_requests`, and `self_received_requests` were the only officer-scoped tables missing the `OR is_site_admin()` clause every other one already has (`audit_log`, `team_members`, `team_settings`, `season_snapshots`). A site admin who isn't personally an officer/team_leader on a given team saw zero rows in these four for that team -- found while verifying #403's historical Hellfire signup backfill actually landed (it had; the officer viewing it just wasn't a `team_members` row on that team).

## [3.32.9] - 2026-07-10

### Frontend

- **Fixed Pending Roster card layout and Trial defaulting.** The card header's `justify-content:space-between` (shared with the Signups tab, which has no selection checkbox) spread the checkbox/name/badges across the row once a checkbox was added for the selection-based push feature, leaving the name visually adrift from the class/spec line below it -- grouped checkbox+name+New/Update badge into one flex item so they stay clustered at the left edge. The `Trial` checkbox also no longer defaults on for every card: roster signups are normally returning raiders re-upping for next season, not new recruits, so it now defaults on only for genuinely new characters (and off for main-swap signups, which are always a returning raider under a new name even when the name itself is new to the roster).

## [3.32.8] - 2026-07-10

### Frontend

- **Wired the M+ exclusion request/approval flow to Supabase (#405)** -- `submitMPlusExclusion`/`getMPlusExclusions`/`approveMPlusExclusion`/`rejectMPlusExclusion`/`setMPlusExcluded`/`clearAllMPlusExclusions` were still 100% GAS despite `mplus_exclusion_requests` existing since day one; the roster's `mPlusExcluded`/`mPlusNote`/`mPlusRejected`/`mPlusRejectionNote` fields all still came from the GAS core payload. Raider submission now calls the new `submit_mplus_exclusion` RPC; the manual roster toggle and bulk-clear write `players.m_plus_excluded` directly; the pending-request nav badge switched to Supabase.
- **Approve now sets the roster's exclusion flag directly**, instead of only marking the request approved and leaving a separate manual toggle for the officer to remember (GAS's actual behavior -- an approved request could sit approved without the player ever actually being excluded). Reject leaves the request rejected; the raider's "Rejected" badge is derived live from the most recent rejected request per player rather than a persisted column, since `players` has no rejection-state columns of its own.

### Backend

- **New `submit_mplus_exclusion` RPC**: SECURITY DEFINER, granted to `anon` (same trust model as the GAS action it replaces -- submission runs unauthenticated on the public roster page). Re-validates `mPlusExclusionsOpen` server-side. No schema changes needed otherwise -- `mplus_exclusion_requests` already fit the feature exactly, unlike `bis_requests` (#404).

---

## [3.32.7] - 2026-07-10

### Frontend

- **Wired the BiS link submission/approval flow to Supabase (#404)** -- `submitBiS`/`getPendingBiS`/`approveBiS`/`rejectBiS`/`updateBisLink`/`allowBisForPlayer`/`revokeBisForPlayer` were still 100% GAS despite `bis_requests` existing in Supabase since day one; a freshly-approved link never reached the roster's Supabase-sourced `players.bis_link` read. Raider submission now calls the new `submit_bis_link` RPC; officer approve/reject and manual link edits write `bis_requests`/`players` directly (existing officer-write RLS already covered both). The pending-BiS nav badge also switched to Supabase.
- **Per-player BiS submission gating moved to `players.bis_allowed`** (a boolean column) instead of a GAS Script Property array, so `allowBisForPlayer`/`revokeBisForPlayer` stay usable by any officer -- routing it through `team_settings`/`set_team_setting()` instead would have restricted the toggle to team leaders only.
- Moved `findRosterPlayerByNameRealm()` from `js/signup.js` (index.html-only) to `js/common.js` (loaded on both pages), since the BiS toggle on officer.html now needs it too.

### Backend

- **Repurposed `bis_requests` (#404)**: dropped `bis_req_item_id` (a mandatory FK to `items` that never fit this feature -- the live flow submits a whole BiS list URL, not a per-item request) and added `bis_link text not null`/`player_note text`. Table had zero rows and zero references anywhere, confirmed before altering.
- **New `submit_bis_link` RPC**: SECURITY DEFINER, granted to `anon` (submission runs unauthenticated on the public roster page, same trust model as the GAS action it replaces). Re-validates the submission gate server-side (`bisSubmissionsOpen` team-wide or the player's own `bis_allowed`) rather than trusting the client's decision to show the form.
- Added `players.bis_allowed boolean not null default false`.

---

## [3.32.6] - 2026-07-10

### Frontend

- **Fixed the public signup form writing to a Sheet no officer screen reads (#403)** -- since the officer Signups/Pending Roster tabs switched to Supabase-only reads in #328, `submitSignup` kept writing exclusively to the GAS "Roster Responses" Sheet, so every real signup submitted since then was invisible to officers. `js/signup.js` now calls the new `submit_season_signup` RPC as the write of record; the existing GAS `submitSignup` call is still fired afterward, unchanged, purely for its Discord bot notification side effect (#224 will move that to an Edge Function). The free-text "Discord Name" field is dropped from the form per the #340 decision -- the verified Discord link now lives on `team_members` via the Claims flow. `getMissingSignups`/the signups+pendingRoster nav badge counts also switched from the orphaned GAS sheet to Supabase (`season_signups`/`pending_roster`/`DATA.roster`).

### Backend

- **`submit_season_signup` RPC (#403)**: SECURITY DEFINER, granted to `anon`, gated on `team_settings.config.signupsOpen` -- season_signups had no INSERT path of any kind before this (officer read/update only).
- **One-time historical backfill (#403)**: ~21 real MID2 signup rows recovered from Hellfire's GAS "Roster Responses" sheet into `season_signups`, so the officer Signups tab isn't blank post-cutover. Two approved-but-never-rostered rows (`Dhbruh-Dalaran`, `Poplockndots-Thrall`) land as `status = 'approved'` so they surface in Pending Roster for an officer to act on.

---

## [3.32.5] - 2026-07-10

### Frontend

- **Retired the dead GAS Discord OAuth code path (#222, Phase 6)** -- `discordTokenExchange`/`discordApiGet`/`discordOAuthCallback`/`generateSessionToken` (and the `discordCallback` action that called them) read `DISCORD_CLIENT_ID`/`DISCORD_CLIENT_SECRET` from Script Properties to mint a `discordSession_*` token, but nothing has called that route since `discord-callback.html` was deleted when login moved to Supabase Auth's Discord provider (#363) -- confirmed via a full grep of `js/` and every `.html` page for any reference to `discordCallback`/`discord-callback.html`, found none. `validateDiscordSession`/`claimCharacterForSession` and their routes are left in place (they don't read either secret, and `resolveChangedBy()`/`requestSelfReceived`'s `sessionToken` param still call `validateDiscordSession` for any pre-#363 session that might still be live) -- only the code that actually read the two Script Properties is removed. `DISCORD_CLIENT_ID`/`DISCORD_CLIENT_SECRET` still need to be deleted from the Apps Script project's Script Properties by hand (a separate store from Supabase, no CLI/SQL path to it). `WCL_CLIENT_SECRET` and `BOT_WEBHOOK_SECRET` stay in Script Properties -- they're still the live path for WCL sync and bot notifications; their Edge Function replacement is Phase 7 ("Integrations"), not yet built, despite the values already sitting dormant in Supabase's Edge Function secrets vault since Phase 1.

---

## [3.32.4] - 2026-07-10

### Frontend

- **Season config migrated off Apps Script Script Properties, onto Supabase (#221, Phase 6)** -- the Season tab (name/start/end dates, trial promotion thresholds, raid progression, archive/unarchive) and the Signups/BiS/M+ Exclusions open-closed toggles now read from and write to `team_settings.config` instead of Script Properties. Archiving a season now embeds the roster snapshot (nameRealm/role/isTrial/isBench/joinDate/attendance, computed client-side same as always) directly on the `seasonHistory` entry instead of a separate `rosterSnapshot_<timestamp>` Script Property, so "View Roster" on an archived season renders instantly with no round trip. The Admin tab's Properties Inspector now shows these same fields from `DATA`; Bot URL/Secret stay on the Apps Script `getAdminProperties` action (#222 scope). Both live teams' current Script Properties values need a one-time backfill into `team_settings.config` via the Supabase SQL Editor before this ships live -- see the PR description.
- **Fixed: `write_audit_log` 400 on every season/toggle save (#221 follow-up)** -- caught during manual verification. These new call sites passed `''` for `p_target_id` (there's no specific record ID for a team-level setting), but that column is an `integer`, and Postgres rejects casting an empty string -- every save silently failed to log while still succeeding at the actual write. Now passes `null` for both `targetType`/`targetId` on all seven call sites, matching how other id-less audit entries are logged elsewhere.

### Backend

- **`set_team_setting`/`archive_current_season`/`unarchive_season` (#221)** -- three new `SECURITY INVOKER` RPCs on `team_settings`. All three rely entirely on the existing "Team leaders write settings" RLS rule (unchanged) for authorization -- a caller without team_leader/site_admin gets a clear "Not authorized" exception rather than a silently-discarded write, since a plain `update ... returning x into v` with 0 rows affected otherwise leaves `v` NULL with no error raised.

---

## [3.32.3] - 2026-07-10

### Frontend

- **Manual attendance entry from the player detail panel (#241)** -- the officer roster tab's player-profile Attendance history card previously could only edit a raid night the player already had a row for; if a player was added mid-season and had zero attendance rows at all, it just showed "No attendance records found" with no way to create one. The card now always shows an **Add raid night** control (date + status dropdowns, reusing the same `attendance` upsert + `write_audit_log` shape `saveAttendanceFromCard` already established) offering every team raid date the player has no row for yet, on or after their join date. Adding a player with a join date also now bulk-writes `Not on Roster` for every earlier raid night the team has any attendance row for, so a mid-season add doesn't leave the whole pre-join history blank/editable -- those nights display read-only, matching how an existing `Not on Roster` row already rendered. Existing rosters added before this ships aren't backfilled retroactively; only new adds going forward get it.
- **Attendance history card now reads from Supabase, not Apps Script (#241 follow-up)** -- caught during manual verification: `getPlayerAttendanceFull` (the card's read source since before #218) reads the Attendance Google Sheet, which has no visibility into writes this card -- or the pre-existing per-row edit dropdown, live since #218 -- make straight to Supabase. A saved change reverted on the next page load because the Sheet-sourced read never saw it, for both the new "add" feature and the older edit path. `loadAttendanceHistory` now queries `attendance` directly (the full historical CSV import in #320 already backfilled it, so an empty result means the player genuinely has none), falling back to the old GAS action only on a query error, the same convention as the roster/BiS/priority_order reads migrated earlier in Phase 5.

---

## [3.32.2] - 2026-07-10

### Frontend

- **RCLootCouncil priority export string migrated to Supabase (#335, Phase 5)** -- the Priority tab's Generate/Regenerate button now calls the new `build_rclc_export()` RPC and base64-encodes the JSON client-side, instead of reading a value cached from a Google Sheets custom menu action (`exportPriorityData()`) that no longer has a home once Sheets is retired. The `players` object is unchanged in shape; `priority` is a new shape, `{ [wow_item_id]: { H: [...], M: [...] } }`, split by `priority_order.track` instead of GAS's single flat per-item list -- the old sheet never distinguished Heroic/Mythic priority, but merging both into one list risked surfacing a Mythic-only-ranked player during a Heroic award (or vice versa). The companion addon, `RCLootCouncil_PriorityLoot` (separate repo), reads the raid's live difficulty via `GetInstanceInfo()` at vote/award time to pick the right track -- see that repo's own changelog for the corresponding update. The "no export string found, run the spreadsheet menu action" empty state is gone; generation is now always live.

### Backend

- **`build_rclc_export(p_team_id, p_season)` (#335)** -- new `SECURITY INVOKER` RPC building the export payload from `bis_items`/`priority_order`/`items`/`players` directly. Slot key for the `players` object prefers `bis_items.slot` (the BiS Manager's 16-slot grid override, #320) and falls back to `items.slot` for legacy rows, defaulting to the first numbered row (ring1/trinket1) for the Finger/Trinket ambiguity that column can't resolve either. Rows on a placeholder item (M+/Crafted/Catalyst, no `wow_item_id`) are excluded -- RCLootCouncil needs a real item id to award against.

---

## [3.32.1] - 2026-07-10

### Frontend

- **Selection-based push to roster for the Pending Roster tab (#273)** -- replaces the implicit "push everything" model with an explicit checkbox per pending card (unchecked by default) and a filter-aware **Select All** control, so an officer can push a chosen subset without deleting entries they don't want first. The **Add Selected to Roster** button loops `add_signup_to_roster()` once per checked signup, reusing each card's own trial-toggle/archive-picker values, and reports a per-batch summary (e.g. "8 of 10 added, 2 failed: ..."). A main-swap row with no archive target picked, or a server-rejected row, fails only that row without blocking the rest of the batch. Does not port the old GAS `pushPendingToRoster(removeAbsent)` roster-purge behavior -- no Supabase equivalent exists and it's out of the scope agreed on the issue.

---

## [3.32.0] - 2026-07-10

### Frontend

- **Officer signup review and Add to Roster UI migrated to Supabase (#328, Phase 5)** -- the Signups and Pending Roster tabs now read/write `season_signups` and the `pending_roster` view directly instead of the Apps Script payload. Approve/Deny update `status`/`reviewed_at`/`reviewed_by`/optional `signup_officer_note` under the existing "Officers update signups" RLS policy (Discord-logged-in officers now carry a `teamMemberId` in their session for this; password-only officers leave `reviewed_by` null, which the column allows). Pending Roster gets a new per-row **Add to Roster** control -- trial toggle (default checked) and, for main-swap signups, an old-character picker -- that calls `add_signup_to_roster()`. **Remove from Pending** now sets `status = 'rejected'` instead of deleting. The old bulk "Push to Roster" area is removed: it operated on Apps Script Sheets row indices, which don't exist in the signup_id-keyed Supabase data; #273 will build its per-row-selection replacement. GAS handlers (`getSignups`, `approveSignup`, `denySignup`, `getPendingRoster`, `removePendingRoster`, `pushPendingToRoster`) are left in place, unused, per the established Phase 5 retirement convention. The raider-facing signup submission form still writes to the Apps Script Sheet -- no Supabase INSERT path exists yet, so `season_signups` stays empty until that's built separately.

---

## [3.31.0] - 2026-07-10

### Frontend

- **New officer "Reports" tab, reading directly from Supabase (#227, Phase 5)** -- four sub-tabs, each backed by one of the new views below: **Raid Nights Since Last Item** (role and sort filter chips, plus severity coloring on the nights-since count scaled to the highest value currently shown, so the color bands stay meaningful as a season's raid-night count grows); **BiS Demand vs Awards** (season filter, ranks items by active-roster BiS demand next to how many times each was actually awarded); **Priority Order Health** (season filter, two panels -- "Stale Entries" for priority-order rows pointing at now-archived players, and "Missing From Priority Order" for active non-bench players absent from priority order entirely for a season); **Season Loot Pace** (season/track/slot filters, items awarded per week of season next to the same week in the prior season alphabetically). None of these have an Apps Script equivalent or fallback -- they only exist in Supabase.

### Backend

- **Four new officer report views (#227)**: `rnlsi`, `bis_demand_vs_awards`, `priority_order_stale_entries`, `priority_order_gaps`, `season_loot_pace` -- all `SECURITY INVOKER`, all built on the now-fully-migrated loot/attendance/BiS/priority tables (#216-#220). None take a season/team parameter (views can't be parameterized); each returns `team_id`/`season` as output columns for the caller to filter on. `season_loot_pace`'s "week of season" is proxied from the earliest tracked loot award per season, since there's no season-start-date column yet (that's #221's scope, Phase 6, not landed).

---

## [3.30.0] - 2026-07-10

### Frontend

- **Priority generator migrated to Supabase (#220, Phase 5)** -- the "Suggest Order" and "Save Priority" actions in the priority edit modal now call the new `generate_priority_order()`/`save_priority_order()` RPCs instead of the Apps Script `?action=generatePriorityOrder`/`?action=savePriorityOrder` endpoints. The blend the issue flagged as needing to be resolved first turned out not to be a live formula at all: it's the Scoring sheet's Weighted Total column, `=IFERROR(Performance*0.5 + Attendance*0.5, "")`, confirmed from the live cell formula -- the new RPC reads `scoring.performance_score`/`attendance_score` directly, exactly like the sheet does today. Role/status/item-ownership multipliers (bench/trial stacking, mythic/heroic "already has item" penalties and bonuses) are ported verbatim from `generatePriorityForItem()` (`gs/wgaWebApp.gs`) -- the web-app implementation, not the sheet-menu version in `gs/PriorityGenerator.gs`, which lacks the item-ownership penalties. The priority-order _read_ path (`DATA.priorityOrder`, used by the Priority List and Unmanaged Items tabs) now also reads directly from Supabase's `priority_order` table, with the Apps Script heavy chunk kept as a fallback if that query fails -- same pattern already used for `bis_items`/roster. GAS's `generatePriorityForItem`/`savePriorityOrderForItem` are left in place, unused, per the established Phase 5 convention of retiring GAS write handlers all at once once the whole migration finishes rather than per-issue.

### Backend

- **`generate_priority_order()`/`save_priority_order()` (#220)** -- new `SECURITY INVOKER` RPCs (RLS already grants officers direct read/write on every table touched, the same reasoning that moved `import_rclc_loot()` (#219) off `SECURITY DEFINER`). `save_priority_order()` fully replaces (delete+reinsert) any existing ranks for the given `(team_id, season, item_id, track)` in one transaction and writes exactly one `audit_log` entry per save. Note: `priority_order.track` uses `'Hero'`/`'Myth'` (#343's difficulty->track rename), not the `'Heroic'`/`'Mythic'` values the original issue text predated.

---

## [3.29.0] - 2026-07-10

### Frontend

- **BiS Manager editor redesigned around a fixed 16-slot grid instead of a search-then-add flat list (#393)** -- a BiS list only ever has one item per slot, so the editor now shows every slot (Head/Neck/Shoulder/.../Finger 1/Finger 2/Trinket 1/Trinket 2/Weapon/Off Hand) up front; an empty row gets a "+ Add" that opens a search scoped to items that actually fit that slot (plus M+/Crafted/Catalyst placeholders, always offered everywhere), a filled row shows its item with Obtained/remove inline. This replaces the 3.28.0 placeholder-only slot picker -- `bis_items.slot` is now set for every row added through the editor, real items included, not just placeholders, since "Finger"/"Trinket" alone can't say which of the two numbered rows a real ring or trinket is for either. Legacy rows added before this feature (no `bis_items.slot` recorded) fall back to a best-effort placement by their catalog slot; anything that still doesn't land in a row (unrecognised slot, or both numbered rows already taken) surfaces in an "Other" section below the grid so nothing silently disappears.
- **BiS editor rows are now bordered and zebra-striped** so each row's Obtained checkbox and remove button stay visually paired with its slot/item text across the empty space a wide panel leaves between them -- previously plain flex rows with no visual grouping, which got confusing once multiple rows could share the same item text (e.g. "M+" on both Finger slots).
- **`getSlotColor()`'s slot-name vocabulary corrected to match `items.slot`** (`js/common.js`) -- it was still checking the old GAS sheet's plural naming (`SHOULDERS`/`GLOVES`/`BOOTS`/`CLOAK`/`BRACERS`/`BELT`, `RING`), which never matched Supabase's singular `items.slot` values (`Shoulder`/`Hands`/`Feet`/`Back`/`Wrist`/`Waist`, `Finger`) seeded by `fetch-items.js` -- real armor pieces were silently rendering in the default text color instead of their role color. Found while building the slot grid, where the mismatch was immediately visible.

---

## [3.28.0] - 2026-07-10

### Frontend

- **Item catalog now reads exclusively from Supabase's `items`/`item_bosses` tables (#391)** -- the GAS "Item Lookup" sheet (`getItemSlots()`/`getItemArmorTypes()`/`getItemBosses()` in `gs/wgaWebApp.gs`) is retired as a data source for the web app. `scripts/fetch-items.js` already seeds `items`/`item_bosses` from Wowhead every tier, so there's no reason to maintain two parallel catalogs; the PR #390 stopgap (merging Supabase on top of GAS) is replaced with a Supabase-only read. A failed/empty Supabase query now resolves to an empty catalog rather than silently falling back to stale GAS data, matching how loot reads behaved after #209/#358. The GAS functions themselves are left in place, unused, for now -- officer-side spreadsheet tooling (dropdown validation, Export.gs) still depends on the "Item Lookup" sheet existing.
- **Placeholder BiS entries (M+, Crafted, Catalyst) can now be given a real slot, and shown up to twice for dual-slot gear (#393)** -- these entries previously showed the literal word "Placeholder" as their slot, since `items.slot` is `NOT NULL` and those stand-ins store that sentinel (they name a loot source, not a gear slot). The BiS Manager's item search now prompts for a slot (Head/Neck/Shoulder/.../Finger 1/Finger 2/Trinket 1/Trinket 2/Weapon/Off Hand) when adding a placeholder item, written to a new `bis_items.slot` override column; a real item still adds in one click and keeps deriving its slot from `items.slot` as always. This also lets the same placeholder be aimed at two different slots for one player (e.g. both Finger slots at "M+"), previously blocked outright since two placeholder rows for a player always shared `item_id`. The original per-row slot data from the old GAS BiS List sheet was already lost at the #217/#320 migration and can't be restored -- this only fixes the slot going forward.

### Backend

- **`bis_items.slot` (#393)** -- nullable officer-chosen slot override, used only for placeholder BiS rows (`items.is_placeholder`). `bis_items_no_dupe_item_key` moved from a plain `(player_id, item_id)` unique constraint to a `(player_id, item_id, coalesce(slot, ''))` expression index so two placeholder rows can coexist for the same player when their slots differ, while real items (slot always null) still dedupe exactly as before.

---

## [3.26.0] - 2026-07-09

### Frontend

- **Priority tab now opens on Priority List by default** -- it was defaulting to Contested Items, despite Priority List being the plain read-only view most officers want first.
- **The Discord claim modal's "wrong team" hint is now a real team-switcher dropdown inside the modal itself**, not a link that closed the modal to open the nav bar's separate switcher. A guess-based "auto-switch to the one other team we know about" approach was tried first, but doesn't hold up with more than two teams (a raider could have claims on several other teams, or the target team's slug might not even resolve) -- a real dropdown scales to any number of teams without guessing. The nav bar's switcher is unchanged; this is a second, independent instance of the same picker, reusing `initTeamUI()`'s existing per-element population loop.
- **Discord Claims list now shows the actual Discord display name alongside the raw Discord ID** (Roster tab), resolved via a new `resolve_discord_display_name()` function, so officers can visually confirm the right account claimed the right character instead of only seeing an opaque snowflake id.
- **Fixed a stale-session bug**: the cached mapped Discord session (`localStorage`, keyed per team) wasn't invalidated when a _different_ Discord account signed in on the same browser, so a browser that previously had an officer's cached session could briefly show officer status for a newly-signed-in, non-officer account until the fresh check completed. The cache now checks the signed-in user's id before rendering anything from it.
- **Added Immolation as a third team** (`TEAMS.immolation`, `js/common.js`) -- it already existed in Supabase (`teams.id = 3`) but had no client-side config, so nothing team-related (switcher, claims) could resolve it. Known limitation: it has no Apps Script deployment (created directly in Supabase, unlike Phoenix/Hellfire's pre-migration Sheets), and `loadData()`'s core/heavy chunk loading is still GAS-dependent regardless of migration progress elsewhere -- so the site won't actually load data for this team until enough of that pipeline no longer needs a GAS backend. Not addressed here; this just gives team-switching/claims code something correct to point at.
- **Fixed the BiS Manager's item search silently missing an item that's actually in the GAS "Item Lookup" sheet.** The immediate cause was a stale `CFG.itemDataStart` row offset in `gs/wgaWebApp.gs` (a sheet cleanup shifted every row up by one; the hardcoded start-row didn't move with it, so row 2 was silently skipped) -- but the deeper issue is that item search has depended solely on that GAS sheet the whole time, with no fallback to Supabase's own `items` table, which has carried the real item catalog since #217/#219. Item search now merges Supabase's `items` on top of the GAS-sourced list as a safety net regardless of sheet alignment; full retirement of the GAS sheet as the item-catalog source is tracked separately (#391).
- **Renamed "Team Phoenix" to "Phoenix"** for naming consistency with Hellfire Rollers and Immolation, neither of which carries a generic "Team" prefix.

### Backend

- **`resolve_discord_display_name()` RPC** -- small `SECURITY DEFINER` function reading `auth.users`' Discord display name for the Discord Claims list, gated the same officer/team_leader-or-site-admin way as `resolve_actor_name()` (#376). Deliberately not a reuse of `resolve_actor_name()`: that function's resolution order prefers a linked character's nickname first, which is the wrong priority for verifying which real Discord account performed a claim.

---

## [3.25.0] - 2026-07-09

### Frontend

- **RCLootCouncil paste import moved to Supabase (#219, Phase 5)** -- both the officer dashboard's Loot Import tab and the public-page officer quick-actions bar's paste widget (two separate call sites, both migrated) now import through `import_rclc_loot()` instead of the Apps Script `appendLootRows` action. Each import resolves the player (creating an archived stub for an unrecognized name-realm, never a null link), resolves the item by its numeric item ID first and name as a fallback, derives the track (Champion/Hero/Myth) from the instance string's difficulty suffix, and reads the boss straight off the export -- all server-side in one RPC call instead of the old chunked JSONP round-trips. Duplicate protection is a real unique constraint (`dedupe_key`, team + RCLC id) rather than app-level checking, so re-importing the same export is a safe no-op. Every newly-imported row logs itself via `write_audit_log()` (#214); the confirmation banner now also reports items that couldn't be resolved against the season's Item Lookup. The "Import History" sub-tab now shows the last 100 imports sourced from the audit log instead of the (permanently empty, going forward) Apps Script sheet -- no "Clear All" button in this version, since there's still no safe way to select only paste-imported rows out of `rclc_loot` for deletion (see `docs/database-decisions.md`).

### Backend

- **`import_rclc_loot()` RPC** (#219) -- `SECURITY INVOKER` function that resolves player/item, derives track, computes the dedupe key, and inserts into `rclc_loot` with `on conflict (dedupe_key) do nothing`, logging one `audit_log` entry per newly-inserted row. Uses `INVOKER` rather than `DEFINER` since officers already have full RLS write access to both `players` and `rclc_loot` directly (same reasoning as `add_signup_to_roster()`); an unresolved item is left `item_id = null` rather than auto-created, since that would require `DEFINER` (`items` grants no authenticated role a direct write).

---

## [3.24.0] - 2026-07-09

### Frontend

- **Attendance status/exclusion writes moved to Supabase (#218, Phase 5)** -- setting a player's per-night attendance status (both from the Attendance tab's per-night grid and the player profile's "Attendance" history card -- two separate write paths, both migrated) and toggling a raid night's report-exclusion flag now write straight to `attendance` instead of the Apps Script `setAttendanceStatus`/`setReportExcluded` actions, each logging itself via `write_audit_log()` (#214). Added the missing `Extended Leave` status to both status dropdowns to match what the database has always allowed. Unlike roster and BiS, the attendance grid's _reads_ deliberately stay on Apps Script for now -- the weekly WCL sync that actually populates new raid nights hasn't moved to Supabase yet (a separate issue, #223), so migrating reads today would show an empty grid for any team without a historical import. Known interim quirk: since writes go to Supabase but reads still come from the untouched Sheet, an officer's edit persists only for the rest of that browser session until reads migrate alongside #223 (see `docs/database-decisions.md`).

### Backend

- **`attendance.player_id`'s FK reconciled to `ON DELETE SET NULL`** (#218) -- matches `rclc_loot` and the decision #250 already called for but never actually migrated (the baseline schema dump still showed `ON DELETE CASCADE`). Safety net only, in case a `players` row is ever hard-deleted outside the app's soft-delete path.

---

## [3.23.0] - 2026-07-09

### Frontend

- **BiS list edits moved to Supabase (#217, Phase 5)** -- adding an item, removing an item, and a new "mark obtained" toggle on the officer BiS Lists editor now write straight to `bis_items` instead of the Apps Script `setBisItems` action, each logging itself via `write_audit_log()` (#214). The editor no longer stages changes behind a Save button -- each action fires its own instant write, since `bis_items` supports true per-row inserts/updates/deletes (the old GAS handler only supported rewriting a player's whole BiS column at once). "Obtained" is a brand-new concept with no Sheet equivalent; it's separate from the existing loot-based BiS completion badge on the profile page, which still derives from actual RCLootCouncil/self-received history. BiS list _reads_ also moved to Supabase in this same release (ahead of the issue's literal writes-only scope) so a page reload always reflects the true current state instead of a stale Apps Script snapshot the moment any write landed. Apps Script keeps its `setBisItems` handler in place, unused, until the whole Phase 5 write migration is verified.

---

## [3.22.0] - 2026-07-09

### Frontend

- **Roster edits moved to Supabase (#216, Phase 5)** -- add player, remove player, and the trial/bench/join-date/class/spec field edits on the officer Roster tab now write straight to `players` instead of going through the Apps Script `addPlayer`/`removePlayer`/`updatePlayerField` actions; every write logs itself via `write_audit_log()` (#214). "Remove player" is a soft-delete (`archived_at` set, not a hard delete) so historical loot/BiS/attendance rows referencing the player stay intact; re-adding a previously archived name-realm un-archives the same row instead of erroring or duplicating. Apps Script keeps its roster-write handlers in place, unused, until this path is verified side by side. The Player Settings panel's standalone Role dropdown is gone -- role is now a read-only derived display, since the migrated schema resolves it from a single class+spec pairing (`class_spec_id`) rather than storing it independently; picking a new Class only repopulates the Spec dropdown, and the write fires once Spec is chosen (see `docs/database-decisions.md`, 2026-07-09).

---

## [3.21.0] - 2026-07-09

### Frontend

- **Audit Log tab rewired to Supabase (#378)** -- the officer dashboard's Audit Log tab read from the legacy GAS `?action=getAuditLog` JSONP endpoint; it now reads `audit_log` directly. Columns collapse the old From/To pair into a single DETAIL column, holding the human-readable summary string `write_audit_log()` (#214) and the #377 backfill both write. CHANGED BY resolves `actor_id` through `resolve_actor_name()` (#376) instead of showing a raw uuid; TARGET resolves `target_type = 'players'` rows to a character name (no other `target_type` is written by any flow yet, so nothing else resolves). Historical rows (before #214) have no `actor_id`/`target_type` and permanently lost their original TARGET value in the #377 backfill, so CHANGED BY and TARGET show blank for anything from before this shipped -- accepted, not a bug.

### Backend

- **anon/authenticated granted USAGE on public sequences (#383)** -- #312 granted base table DML to anon/authenticated so RLS could be reached on a write, but never granted USAGE on the identity sequences behind serial columns; found when #216's Add Player flow hit `permission denied for sequence players_id_seq` despite the row-level policy permitting the insert. Same class of gap #332 flagged for service_role. One additive migration, same shape as #312.

---

## [3.20.0] - 2026-07-09

### Frontend

- **Officer claim management and promotion on Supabase (#365)** -- The roster tab's Discord Claims table and the admin tab's officer promotion picker read live `DATA.discordClaims`/`DATA.officerDiscordIds` from the GAS core payload, which went stale the moment #212 moved claim writes to Supabase; the admin tab's promote action was already dead code since #211 moved officer access to `team_members.role`. Both panels now read through a shared `fetchTeamClaims()` (`js/discord.js`): claimed, unarchived players on the team joined to their linked `team_members` row for `discord_id` and `role`. Removing a claim clears `players.team_member_id`; granting/revoking officer access updates `team_members.role` directly between `raider` and `officer` through PostgREST, covered by the existing "Officers write players" and "Team leaders write team_members" policies -- no new SQL needed. The claims table now shows Discord ID instead of a display name and drops the claimed-date column, since neither is stored anywhere in Supabase. Team leaders are intentionally excluded from the officer picker -- it only replaces the old flat officer on/off toggle, not the separate team-leader tier.
- **Team leaders can now reach the Officers sub-tab without site-admin access (#365 follow-up)** -- The Admin tab was a single site-admin-gated nav item, so a team leader had to go through a site admin to promote a raider to officer even though the "Team leaders write team_members" policy already let them make that write. `showAdminTab()` now takes a tri-state access level (`adminAccessLevel()` in `js/discord.js`: full for site admins, `'officers'`-only for team leaders, none otherwise) instead of a plain boolean; a team-leader-only session gets the Admin nav item but only the Officers sub-tab -- Properties, Bot Config, Data Export, and Danger Zone stay hidden and reachable only by site admins.

### Backend

- **Audit log write path (#214)** -- `audit_log` had no client write path (anon/authenticated hold no INSERT grant on the table), so no Phase 5 officer write feature would have anywhere to record its action. `write_audit_log(p_team_id, p_action, p_target_type, p_target_id, p_detail)` is now the one SECURITY DEFINER function meant to ever insert into it: same definer pattern as `is_site_admin()`/`claim_character()`, gated to officer/team_leader-or-site-admin callers, `actor_id` always set from `auth.uid()` rather than a caller-supplied value.
- **Actor-name resolution for the audit log (#376)** -- `resolve_actor_name(p_actor_id, p_team_id)` resolves an `audit_log.actor_id` uuid to a display name for the upcoming Audit Log tab rewire: the linked player's nickname, else the character-name part of their `name_realm`, else (for a site admin acting on a team they don't belong to) their Discord display name read from `auth.users`. Since that last path surfaces another person's PII, the function re-checks the same officer/team_leader-or-site-admin gate `"Officers read audit_log"` already enforces, rather than relying on the `EXECUTE` grant alone.
- **Backfilled historical audit_log.detail to the summary-string convention (#377)** -- the Stage C import (#320) had written the raw `{target, from, to, changed_by}` shape into `detail`; existing rows now carry a single human-readable summary string matching what `write_audit_log()` (#214) and the Audit Log tab rewire (#378) expect. Legacy `changed_by` values are dropped, not preserved -- every historical row's `actor_id` is null and always will be, so CHANGED BY was never going to resolve for these rows regardless.

---

## [3.19.2] - 2026-07-09

### Frontend

- **Added a team switcher to the public page (#368)** -- `index.html`'s nav had no way to move between teams; only `officer.html` exposed the `teamSwitcherSelect` dropdown. A raider landing on the wrong team's link (bad bookmark, stale Discord link) had to manually edit the `?team=` query param. Reuses the existing shared `initTeamUI()`/`switchTeam()` plumbing, so it inherits Discord session carry-over across the switch for free.
- **Added a "wrong team" hint to the claim modal (#212)** -- A raider who doesn't see their character in the claim dropdown had no signal that they might be viewing the wrong team's roster. The hint now names the currently-viewed team and links straight into the new public team switcher (`goToTeamSwitcher()` in `js/discord.js`) rather than just stating the problem. This was the last remaining piece of #212, deliberately deferred behind #368 landing first.
- **The landing "Claim your character" prompt now recognizes a claim on the other team** -- `resolveDiscordSession()` scopes its `team_members` lookup to the current team, so a raider who already claimed a character on the other team looked identical to one who'd never claimed anything -- same generic prompt, no signal they were just on the wrong page. `findClaimElsewhere()` in `js/discord.js` uses the `Members read own team_members` policy (#212), which isn't team-scoped, to check the other team for an existing claim; if found, the landing card swaps to "You've already claimed {character} on {team}" with a button that calls `switchTeam()` directly instead of the generic claim flow.

---

## [3.19.1] - 2026-07-09

### Frontend

- **Fixed the claim prompt getting stuck on "Checking your account..." after login (#371)** -- `js/roster.js` and `js/officer-quick-actions.js` both declared a global `onDiscordSessionRestored` function. `roster.js` loads last on `index.html`, so its declaration silently won the naming collision -- `officer-quick-actions.js`'s version, the one that refreshes the officer bar, player selector, and claim prompt, has been dead code since #370 shipped. It only went unnoticed because most logins fire a `SIGNED_IN` event (a different, non-colliding hook); a `getSession()`-restored session firing `INITIAL_SESSION` instead hit the collision and never updated the UI. Fixed by having `roster.js`'s version call `_qaRefresh()` itself and removing the shadowed duplicate.
- **Added loading feedback while a Discord session resolves** -- The gap between a Discord login completing and the mapped session resolving (a `team_members` lookup, then a `players` lookup and an `is_site_admin` check) had no visual feedback. If the tab lost focus during that window, the browser would defer those requests until it regained focus, so login could look like it silently failed for several seconds. The nav button now shows a disabled "Signing in..." state during that gap, and the persistent "Claim your character" box (#370) shows a "Checking your account..." placeholder instead of staying invisible. Both are skipped when a cached session is already available, so returning users don't see a pointless flash. The lookup itself is now bounded by a 15-second timeout, so a stalled request (accepted but never answered, which the browser's own `fetch()` has no default timeout for) falls back to a retryable logged-out state instead of leaving the loading state on screen indefinitely.
- **Reworded the claim prompt** -- "Link your Discord to a character to see your priority standing and mark loot you receive" is now "Link a character to your account to unlock your raider profile," a general framing that doesn't call out specific features.

---

## [3.19.0] - 2026-07-08

### Frontend

- **Raider character claim flow (#212)** -- Claiming a character now writes through Supabase. The claim dropdown lists only unclaimed roster members, read live from the database instead of the old Apps Script claims list, and confirming a claim calls the `claim_character` function, which links the character to your Discord identity and rejects one that is missing, archived, or already taken. On login the site resolves your claimed character through the canonical `players.team_member_id` link, so your profile and priority standing show up. A persistent "Claim your character" box on the home page gives you a way back to claiming whenever you are logged in without a character, not only the one-shot modal right after login.

### Backend

- **Raider character claim flow, backend half (#212)** -- Added `claim_character(team_id, name_realm)`, a `SECURITY DEFINER` function that links a raider's chosen character to the person layer: it sets `players.team_member_id` to the caller's `team_members` row, creating that row with `role = 'raider'` on a first claim and reusing an unlinked row imported from the Discord Claims sheet (#338) rather than duplicating it. It refuses a character that is archived, missing, or already claimed. A new self-read RLS policy lets a member read their own `team_members` row, which the login session read (`resolveDiscordSession`) needs for a raider's `nameRealm` to resolve. A one-time backfill links the pre-migrated claims to their `players` rows on the canonical `team_member_id` model. The frontend that calls this ships separately (v3.19.0). Also captures the `on_auth_user_created` trigger in a migration: it was created by hand in the dashboard and existed only on production, so local and CI stacks could not exercise the claim path against it until now.

---

## [3.18.1] - 2026-07-08

### Frontend

- **Audit log records the acting officer again (#364)** -- The Supabase login swap (#211) dropped the Discord session token from the client session, and that token was the only thing that told Apps Script who made a change. Officer writes still served by Apps Script (attendance, BiS, received items, and the rest until Phase 5) were logging a blank "changed by" as a result. The site now sends the signed-in officer's Discord username as `changedBy` instead, and Apps Script uses it when no token is present (old cached sessions that still send a token keep working). Both team deployments need a redeploy for the Apps Script half to take effect; until then attribution stays blank, the same as before this change.

---

## [3.18.0] - 2026-07-08

### Frontend

- **Discord login now goes through Supabase Auth (#211)** -- Replaced the hand-rolled popup OAuth flow (`discord-callback.html`, `window.open`, `postMessage` relay, CSRF `state` param) with Supabase's `signInWithOAuth()` full-page redirect. `js/discord.js` maps the resulting Supabase auth session to the `{ username, nameRealm, isOfficer, isAdmin }` shape `officer.js` already consumes via `onDiscordLoginComplete` / `onDiscordSessionRestored` / `onDiscordInitNoSession` / `onDiscordLogout`, so no changes were needed there. Role and admin tier come from `team_members` and `is_site_admin()` respectively. Login mechanism only -- the character-claim write (#212) and removing the now-redundant GAS OAuth redirect (#213) are separate follow-ups; `discord-callback.html` is deleted since the new flow no longer needs a relay page.

---

## [3.17.2] - 2026-07-08

### Frontend

- **Removed the Apps Script loot fallback (#210 cutover cleanup)** -- Both team GAS deployments were redeployed to drop `lootCounts` (retired in #358), confirmed live via the `heavy` chunk. The frontend no longer falls back to `heavy.lootCounts` when the Supabase loot query fails; it now resolves to an empty loot feed instead, since there is no longer an alternate source to fall back to.

---

## [3.17.1] - 2026-07-08

### Frontend

- **Fixed unreadable Discord reauth button on the officer password prompt** -- `.site-nav-discord` is styled for the transparent top-nav bar, but the reauth "Continue with Discord" button in the officer prompt pairs it with `.btn` instead of `.site-nav-item`, so it had no background set and fell back to the browser's default white button with `--text-muted` text on top -- washed out and hard to read. Added a `.btn.site-nav-discord` variant with a blurple-tinted background matching the surrounding reauth box.

---

## [3.17.0] - 2026-07-08

### Frontend

- **Public loot reads from Supabase (#209)** -- The loot feed (player cards, Recent Loot, landing totals, fairness and priority views) now builds from the `rclc_loot` table instead of the Apps Script heavy payload. Rows are remapped client-side to the exact shape the Apps Script emitted -- same first-name keys, award dates formatted in the sheet's Eastern timezone, Hero/Myth/Champion tracks shown under the Heroic/Mythic/Other labels the UI expects, and the stored season code shown under its sheet display name -- so nothing changes visually. The query fetches every season for the team and pages past PostgREST's 1000-row cap; on any failure it falls back to the Apps Script loot feed while that still exists. The Apps Script stops serving `lootCounts` (both team deployments need a redeploy after this merge). One sheet-era artifact is deliberately not reproduced: the old feed collapsed a genuine same-minute double drop into one entry, so phoenix's item total now reads 156 where the sheet showed 155.

---

## [3.16.0] - 2026-07-07

### Frontend

- **Public roster reads from Supabase (#208)** -- Both pages now load the roster from the `players` table (with class/spec/role joined from `classes_specs`) instead of the Apps Script payload. The rows are mapped to the exact shape the Apps Script emitted, so nothing changes visually. Attendance and the M+ exclusion fields still merge in from the Apps Script payload: attendance is computed live from the Attendance sheet, and the M+ request flow stays officer-gated until Phase 5. If the Supabase query fails, times out, or returns nothing, the page falls back to the Apps Script roster and keeps working. New frontend unit tests (`npm run test:frontend`) cover the mapping and the fallback, with their own CI job.

### Backend

- **Departed characters keep their loot history (#209)** -- The loot importer now creates archived stub players rows for names no longer on the Roster (the same treatment attendance and scoring always had) instead of leaving `player_id` null, so every imported loot row carries character attribution. A one-time relink script backfills the 67 phoenix rows imported before the change (24 departed characters); the upcoming Supabase loot read depends on it, since a player-keyed read would otherwise drop those items from the public loot totals and Recent Loot feed.
- **Roster re-imports reconcile instead of insert-only (#208)** -- Re-applying a team's generated import now updates changed player fields from the Roster export (spec swaps, nicknames, trial/bench flags, BiS links, join dates), revives a returning player's archived row in place (keeping their history), and archives active players who left the sheet roster. Unchanged rows are not touched, so `updated_at` still means a real edit, and a second apply reports zero affected rows. All other sections stay insert-only. This is the roster refresh path while the site reads players from Supabase but roster edits still happen on the sheet (until Phase 5): regenerate from a directory holding just a fresh Roster.csv (see the header of scripts/import/generate.js) and re-apply. The M+ exclusion fields are never overwritten on update.

---

## [3.15.2] - 2026-07-07

### Added

- **Type checking for the frontend JS (#331)** -- `js/common.js` now opts into TypeScript's checker with `// @ts-check` and JSDoc annotations, and a new "Type check" step in the lint CI runs `tsc --noEmit` (also available locally as `npm run typecheck`). There is still no build step: the `.js` files ship exactly as they are, and a new `js/globals.d.ts` declares the window globals (the supabase CDN client and the JSONP callbacks) for the checker only. The remaining `js/` files opt in as they get touched; generated Supabase types come after the Phase 2 schema settles, per the issue.

---

## [3.15.1] - 2026-07-07

### Fixed

- **`scripts/fetch-items.js` runs again (#301)** -- The script still used a CommonJS `require` after `scripts/` became an ES module package, so `node scripts/fetch-items.js` threw before doing anything. The require is now an import, and the script only starts its Wowhead fetches when executed directly, so the test suite can load it without hitting the network.

---

## [3.15.0] - 2026-07-07

### Changed

- **Loot columns store item track, named and valued as track (#343)** -- The `difficulty` columns on `rclc_loot`, `self_received_requests`, and `priority_order` are renamed to `track` and store the real upgrade-track names: Champion, Hero, Myth (previously the hybrid Champion/Heroic/Mythic). The columns always meant track: the app translated Normal drops to "champion", and self-received uses the values for vault/crafted/catalyst items that never dropped at a raid difficulty. The migration updates existing rows in place; the importers translate the sheet's difficulty words on the way in; priority_order stays Hero/Myth only, since Champion loot is handled by loot council outside the priority system. The sheet and current UI keep their vocabulary until the Phase 2/5 switches.

---

## [3.14.0] - 2026-07-07

### Added

- **Discord Claims import into team_members (#338)** -- The importer now reads a team's Discord Claims tab and backfills each claim as a `team_members` row (`role = 'raider'`), so the auth trigger can match a raider's Discord ID on their first Supabase login and existing claims carry over instead of everyone re-claiming. A claim for an already-seeded officer or team leader keeps the existing role and only fills in a missing `name_realm`. Claim IDs mangled by sheet number formatting (scientific notation loses digits) are skipped with a printed warning, since a truncated ID would silently never match at login. Verified on the local stack: 6 of hellfire's 7 claims import (one skipped for a mangled ID), seeded officer rows keep their roles and gain their character links, and a second apply changes nothing.

---

## [3.13.3] - 2026-07-07

### Fixed

- **Roster import accepts the full-sheet export layout (#320)** -- The hellfire Roster export ships the sheet's two banner rows (title and description) above the header, which the roster parser rejected because it expected the header in row 1. The parser now locates the header row by content within the first few rows, so both the cleaned phoenix layout and the full-sheet hellfire layout import. Verified against the hellfire export on the local stack: 15 players and 59 audit rows import, and a second apply inserts zero rows. The hellfire signup-flow tabs (Pending Roster, Discord Claims, Roster Responses) are out of scope for the historical import and stay in the sheet until the signup flow itself moves.

---

## [3.13.2] - 2026-07-07

### Added

- **`.env.example` template is now tracked** -- the root `.gitignore` was ignoring the example env file along with the real one, so the template never traveled with the repo. The ignore rule now covers only `.env`/`.env.local`; `.env.example` documents the expected variables (Supabase URL and keys, pooler `DATABASE_URL`) with empty values.

---

## [3.13.1] - 2026-07-07

### Changed

- **Clarified the Admin Danger Zone's "Clear M+ Exclusions" label** -- renamed to "Clear M+ Exclusion Requests" to distinguish it from the M+ Exclusions tab's own "Clear All Exclusions," which clears a different thing (the active exclusion flag on players, not the request history).

---

## [3.13.0] - 2026-07-07

### Added

- **supabase-js client on both pages (#207)** -- index.html and officer.html now load the supabase-js v2 library and initialize a shared client in `js/common.js`, and each team's config carries its Supabase team id (verified against the live `teams` table). Nothing reads from Supabase yet: the JSONP backend stays in charge of every feature, and if the CDN script fails to load the site works exactly as before. This is the foundation for the Phase 2 public read switches (#208, #209).

---

## [3.12.2] - 2026-07-07

### Fixed

- **Loot Data import accepts the export's two-digit-year dates (#320)** -- The real Loot Data export writes its date column as `3/19/26`, which the import date parser rejected (it only knew 4-digit years). The parser now accepts `M/d/yy` with or without a time, expanding to `20yy`. Verified against the phoenix export on the local stack: all 156 loot rows import (102 Heroic, 54 Mythic, season MID1, Eastern timestamps), 19 old-tier items auto-created, and a second apply inserts zero rows.
- **Schema reference doc matches the live difficulty vocabulary** -- `docs/database-schema-reference.md` still described the `rclc_loot.difficulty` CHECK as Normal/Heroic/Mythic; the live constraint is Champion/Heroic/Mythic with Normal translated to Champion on import (decided on #320).

---

## [3.12.1] - 2026-07-07

### Fixed

- **Import generators match the real CSV exports (#320)** -- The parsers were written against the raw sheet tab layouts, but the actual exports are flattened: headers sit in row 1, the Roster and Scoring tabs carry different column sets, and player names arrive as "First-Realm - Nickname". The Roster, Scoring, and Item Lookup parsers now read the exported layouts, dash-separated nicknames are stripped everywhere names are matched, and M/d/yyyy join dates are accepted. The Item Lookup's "Crafting" placeholder row is renamed to "Crafted" on import to match the app vocabulary the BiS cells already use, and the Attendance parser skips the export's excluded-reports trailer and blank-status rows with a printed warning instead of aborting. Verified end to end against the phoenix exports on the local stack: full generate, apply, and a second apply inserting zero rows.

---

## [3.12.0] - 2026-07-06

### Added

- **Signup-to-roster promotion in the database** -- The old sheet's Pending Roster tab is now a signup state instead of a table: approved signups waiting for the roster add are exactly `season_signups` rows at `status = 'approved'`, readable by officers through the new `pending_roster` view. A new `add_signup_to_roster()` function performs the add as one transaction: it creates the player (or unarchives a returning character, or links an already-active member without resetting their trial flag and join date), archives the old character on a main swap, and marks the signup `added`. A CHECK constraint guarantees a signup can only link to a player once it is `added`. Authorization rides on the existing officer policies; applicant names stay invisible to the public until the add happens.

---

## [3.11.0] - 2026-07-06

### Added

- **Self Received Requests import (#320, decided in #322)** -- Migration adds `difficulty`, `source`, and `note` columns to `self_received_requests`, and a new generator imports the tab with the mixed Source values split the same way the app reads them: a "Mythic:"/"Heroic:" prefix wins, a bare value defaults to Mythic, and the base tier stores as Champion. The legacy loot export's response and note columns are dropped on import per the same decision.

---

## [3.10.0] - 2026-07-06

### Added

- **One-time data migration tooling, stage C (#320)** -- Import generators for loot, the M+ request history, and the officer audit log. Loot merges Pasted Loot and the legacy external tracker export, translates the base difficulty tier to Champion (per the decision on #320), derives legacy seasons from a date-ranges config, creates items rows for old-tier gear the Item Registry never knew, and dedupes on team-prefixed keys so a re-apply or a refresh export inserts only new rows. Audit rows keep their action text verbatim with the target/old/new/changed-by context folded into a jsonb detail blob. Timestamps convert from the spreadsheet's wall-clock timezone at apply time, so DST is Postgres's problem, not the generator's.

---

## [3.9.0] - 2026-07-06

### Added

- **One-time data migration tooling, stage B (#320)** -- Import generators for the three history tables. Attendance locates its columns by header text (the #228 cleanup changed the export layout), validates statuses against the schema's allowed list, and flags duplicate player/date rows; departed players referenced only by history import as archived stub rows. The BiS grid and priority ranking grid reshape from their wide sheet layouts into normal rows, with duplicate BiS cells collapsed and every item reference checked against the Item Lookup export before apply.

---

## [3.8.0] - 2026-07-06

### Added

- **One-time data migration tooling, stage A (#320)** -- New `scripts/import/` generators turn per-team CSV exports of the Google Sheet tabs into one reviewable, transactional SQL file per team (`node scripts/import/generate.js --team phoenix --season "..."`). This stage covers items + item_bosses (with a cross-team registry mismatch report), players (M+ exclusion state derived from approved requests, departed players kept as archived stubs so history FKs hold), and scoring. Re-applying a file inserts only new rows, so the pre-cutover refresh is a plain re-run. CSVs and generated SQL live in the new gitignored `data/` directory.
- **Natural unique keys on the reference tables** -- Migration adds `unique (class, spec)` on classes_specs and a unique index on `items (lower(name))`, giving the import SQL real ON CONFLICT targets. A double-applied import (SQL Editor or psql) now converges instead of duplicating reference rows; the classes-specs generator from #321 emits the matching conflict clause.
- **Import test suite** -- `npm run test:import` runs vitest unit tests for the CSV parsing, name normalization (diacritics, nicknames), SQL escaping, and per-table generators.

---

## [3.7.4] - 2026-07-05

### Added

- **Generated database schema docs** -- New `dbdoc/` directory with a markdown page and Mermaid ER diagram per table, generated from the migrations with [tbls](https://github.com/k1LoW/tbls) (`npm run db:docs`). A new schema-docs CI check fails any PR whose migrations no longer match the committed docs, so the diagrams cannot silently drift.
- **RLS policy reference** -- `docs/RLS.md` documents the row-level-security policy matrix for all 20 tables (tbls cannot introspect policies). CI requires it to be updated whenever a migration touches policy SQL. Writing it surfaced two policy defects on `player_wcl_season_perf`, filed as #293.
- **Raw RLS policy export** -- `docs/rls_policies.csv` holds every policy as one spreadsheet-friendly row, generated straight from `pg_policies` with `npm run db:rls`. CI regenerates it and fails the PR if the committed CSV is stale.

---

## [3.7.3] - 2026-07-05

### Changed

- **Split officer promotion out of the Discord Claims tab** -- The Roster tab's Discord Claims sub-tab showed Grant/Revoke Officer buttons alongside claim data, duplicating the Admin tab's Officers sub-tab. Discord Claims is now purely a read-only view of who claimed what character, with a consistent "Remove" action for every viewer (previously only non-admins had it). The Officers sub-tab now lists only current officers (with Revoke), plus a new "Promote a claimed character to officer" picker built from claimed users who aren't officers yet -- replacing the old free-text Discord ID field, which required knowing a raw ID that was never shown anywhere in the UI.

---

## [3.7.2] - 2026-07-05

### Fixed

- **Stale "Who are you?" label on the profile selector card** -- The public landing page's card only ever renders once someone's already logged in with Discord and claimed a character, so asking "who are you?" no longer made sense. Now reads "Your Profile" for raiders (just their own "View My Profile" button) and "Look Up a Raider" for officers (who get the full character dropdown).

---

## [3.7.1] - 2026-07-04

### Added

- **Public Roster tab** -- A new "Roster" nav item on the public landing page shows who's currently on the roster (name, class, spec) grouped by role, with no login required. Read-only -- no attendance, loot counts, or BiS data, and no edit controls (those stay behind the officer-only profile dropdown). Reuses the same class-badge styling as the officer BiS Lists tab.

---

## [3.7.0] - 2026-07-04

### Added

- **Signup mismatch confirmations for logged-in Discord users** -- If a signer is logged in with a claimed character, two new checks now catch likely mistakes before submission:
  - **Different Name-Realm than the claim** -- typed at Step 1, this is checked immediately, before any class/spec is picked. A typo can land on a genuinely different real character (e.g. typing `Katorri` when your claim is `Katorrí`, which happens to be someone else's actual character on the same realm), so this is no longer silently assumed to be an intentional main swap. Step 1 shows exactly what's claimed vs. what was typed, naming both characters, and requires an explicit confirmation before continuing. If confirmed, the claimed character is automatically recorded as the main-swap source later at submission -- no manual re-typing needed.
  - **Same Name-Realm, different class** -- the character's class can't actually change, so picking a class that doesn't match the claimed character's roster record is almost certainly a misclick. A confirmation checkbox naming both the recorded and selected class appears at the spec step and blocks progress until checked.
  - The original checkbox + manual Name-Realm entry (added in 3.6.8) is unchanged for signers with no claimed character on file.

---

## [3.6.9] - 2026-07-04

### Fixed

- **Main-swap checkbox not obvious as a checkbox** -- The "I'm switching mains this season" toggle used the hidden-input/pill-button style meant for grouped chip selections (like off-spec), so as a standalone full-width control it read as a static label rather than something clickable. It now renders as a visible native checkbox with a gold accent, matching the pattern used elsewhere on the site (e.g. the Pending Roster "remove absent" toggle).

---

## [3.6.8] - 2026-07-04

### Fixed

- **Main swap on the signup form was an auto-filled text box** -- The field silently pre-filled with the signer's own claimed character, making it look like everyone was swapping mains by default. It's now a checkbox ("I'm switching mains this season"). If the Discord user has a claimed character, it's shown read-only; otherwise a text box appears, validated with the same name-formatting rules as character names (catches malformed entries like `mmyumbeans - Illidan` before submission).

### Added

- **Pending Roster diff preview** -- The push banner now shows how many entries are new vs. updates vs. missing signups, computed against the live roster, before confirming a push.
- **Pending Roster conflict highlighting** -- Cards with a main swap get a highlighted border, a New/Update badge, and a note on whether the old character is still on the roster (so officers know if "remove absent" is needed to clean it up).
- **Pending Roster sort/filter controls** -- Role chips, a "Main Swap Only" toggle, and Name/Class sort for the pending entry list.

---

## [3.6.7] - 2026-06-29

### Added

- **Devotion Aura buff coverage tracking** -- Devotion Aura (provided by all Paladins) is now included in the raid buff coverage panel.
- **Signup history viewer** -- A new History sub-tab on the Signups tab shows all Roster Responses entries for the current signup season, grouped by status (Approved / Pending / Denied). Read-only reference view so officers can see the full signup picture alongside the active submission queue.

---

## [3.6.6] - 2026-06-29

### Fixed

- **Roster push overwrite bug** -- When multiple signups were pushed to the roster in one batch, any player whose role was stored as `DPS` or `Healer` (raw signup form values) was written to the sheet with an invalid role string. The next player's insertion point calculation skipped that row, causing them to be written to the same row and clobbering the previous player (root cause of Dayned being lost). The backend now resolves `DPS` and `Healer` to the correct `Melee`/`Ranged`/`Heal` value based on the player's main spec before writing to the roster.
- **Pure DPS class role defaulting to Melee** -- Warlock, Mage, and Rogue signups had no role radio buttons, but the resolved role defaulted to `Melee` for all of them. Each class now carries a fixed role in `CLASS_SPECS` (`Ranged` for Warlock/Mage, `Melee` for Rogue).
- **Hunter role not accounting for Survival (Melee)** -- Hunter previously defaulted to `Ranged`. Since Survival is a melee spec, Hunters now see a `Melee`/`Ranged` radio button on the signup form.
- **Hybrid DPS/Healer role not resolving at signup time** -- Players selecting `DPS` or `Healer` on the signup form now have their role resolved to the specific raid role (`Melee`, `Ranged`, or `Heal`) based on their selected main spec before the signup is submitted.

### Added

- **Character name validation** -- The public signup form and the officer Add Player modal now reject names that don't follow WoW naming rules: 2-12 characters, first letter capitalized, no additional capitals. Invalid names show an error with a corrected suggestion (e.g. "Did you mean Glizzygary?").

---

## [3.6.5] - 2026-06-29

### Added

- **Signup Season setting in Season Settings** -- Officers can now set the signup season label directly from the Season Settings tab. Previously the backend supported this but had no UI, meaning all signups were recorded with a blank season field. The field is now exposed, loaded on page open, and validates against empty saves.

---

## [3.6.4] - 2026-06-28

### Fixed

- **Attendance and WCL scores now pull from the Roster sheet** -- Player lists for attendance refresh, attendance score commit, WCL score refresh, and performance score commit were previously read from hardcoded rows 4-33 in the Scoring sheet (30-player cap). All four now source players directly from the Roster sheet, so anyone added to the Roster is automatically included. The Scoring sheet still stores scores per player but is no longer the source of truth for who is on the roster.

---

## [3.6.3] - 2026-06-28

### Fixed

- **Buff coverage styling** -- Buff names are now colored by their provider class (e.g. Druid orange for Mark of the Wild). Multi-class buffs (Heroism, Combat Res) remain white. Font size increased from ~0.77rem to 0.88rem on both the Roster and Pending Roster panels.

---

## [3.6.2] - 2026-06-28

### Fixed

- **Buff coverage not rendering on Roster tab** -- `buildRosterBuffCoverage` was only called in the heavy-data callback, so it never ran on initial load or after player saves. Moved the call into `buildOfficerDashboard` so it renders consistently.

---

## [3.6.1] - 2026-06-28

### Added

- **Buff/debuff coverage panel** -- Pending Roster tab now shows a collapsible Buff Coverage section (between Missing Signups and the Push area) with Raid Buffs, Boss Debuffs, and Utility grouped into three sections. Each buff shows a green checkmark (2+ players), yellow warning (1 player), or red X (not covered). Hovering a buff chip shows which players provide it.
- **Compact buff summary on Roster tab** -- A compact always-visible buff/debuff summary appears above the roster table, showing the same green/yellow/red indicators for the current active roster (bench excluded).

---

## [3.6.0] - 2026-06-28

### Added

- **3-stage roster signup flow** -- Signups are now a full season registration flow: players submit a signup (class/spec/role/discord/mainswap/notes), officers approve into a Pending Roster staging area, then push to the official roster in bulk when signups close.
- **Active signup season setting** -- A new Settings sheet stores a `signupSeason` key (e.g. `MN S1`) independent of the attendance season start date, so pre-season signups are attributed to the correct season. Officers set it via a new `setActiveSignupSeason` action.
- **Season stamping** -- Every signup submission and pending roster entry is now stamped with the active signup season.
- **Re-signup support** -- Approving a player who already has a Pending entry overwrites it rather than creating a duplicate, so players can update their class/spec before the push.
- **Missing signups** -- New `getMissingSignups` action (and `/missing-signups` bot command via bot issue #3) returns roster members who have not submitted a signup for the current season.
- **Push to Roster** -- New `pushPendingToRoster` action bulk-applies all Pending entries to the official roster (add new players, update existing class/spec/role). Optionally removes roster members not in the pending set.
- **Pending Roster tab redesign** -- Stats panel (total + role breakdown), collapsible missing signups section grouped by role, simplified cards with mainswap/season indicators, and a two-step Push to Roster confirm flow with optional remove-absent checkbox.

### Changed

- **Pending Roster sheet columns** -- Extended from 6 to 12 columns: Character-Realm, Class, Main Spec, Off Specs, Role, Discord, Mainswap, Notes, Season, Submitted At, Approved At, Status.
- **Approve signup** -- Removed the old duplicate-on-roster guard (players are expected to already be on the roster for season re-registrations). Now passes mainswap, notes, and season through to the Pending Roster sheet.
- **Officer.html help text** -- Updated Signups tab help to describe the push-based flow.

### Fixed

- **ESLint no-useless-escape** -- Removed unnecessary `\/` and `\-` escapes in two date-parsing regexes.
- **ESLint no-empty** -- Added `Logger.log()` bodies to previously-empty catch blocks.
- **ESLint no-redeclare** -- Converted `var` to `const`/`let` in `getItemRecipients` loops to eliminate cross-loop re-declarations.

---

## [3.5.5] - 2026-06-23

### Added

- **Supabase migration plan** -- Added `docs/supabase-migration-plan.md`, a proposal for moving the Raid Hub off Google Sheets to Supabase and PostgreSQL: phased roadmap, security model (Row Level Security as the access boundary), data migration approach, the loot-feed retirement, and the decisions and setup needed to begin. Planning only; no application changes.

---

## [3.5.4] - 2026-06-23

### Fixed

- **Grant/Revoke Officer and Remove buttons broken on Roster tab** -- Same double-quote collision as the Admin tab fix in 3.5.3; the Roster tab's Discord Claims section had identical unescaped `JSON.stringify` calls in its `onclick` attributes. Also fixes the Remove button (`removeDiscordClaim`) on the same row.

---

## [3.5.3] - 2026-06-23

### Fixed

- **Grant/Revoke Officer buttons broken in Admin tab** -- The onclick attributes used `JSON.stringify` to embed Discord ID and username, which wraps strings in double quotes. Because the attribute itself also uses double quotes, the browser truncated the attribute at the first inner `"`, leaving an incomplete JS expression that threw `SyntaxError: Unexpected end of input`. Replaced the inner quotes with `&quot;` HTML entities so the onclick is valid.

---

## [3.5.2] - 2026-06-23

### Fixed

- **"Invalid or expired session" when claiming a character on Hellfire Rollers** -- The Discord login popup could not read `sessionStorage` from the opener window, so it always called Phoenix's GAS backend to create the session. Claiming a character on Hellfire's page then failed because Hellfire's GAS had no record of the token. The team slug is now encoded directly in the OAuth `state` parameter so the callback knows which backend to call without any cross-window storage coordination.

---

## [3.5.1] - 2026-06-23

### Fixed

- **Discord session lost when switching teams** -- Switching to a different team via the nav dropdown now preserves your Discord login. Previously the per-team session key (`wga_discord_<slug>`) caused the new page to find no stored token, forcing a re-login. The session is now copied to the destination team's key before navigation.

---

## [3.5.0] - 2026-06-23

### Changed

- **"Who are you?" selector is now gated behind Discord login** -- The player selector card on the landing page is hidden unless the visitor is logged in via Discord with a claimed character. This prevents anonymous profile browsing now that Discord auth is live.
  - **Non-officers** see a "View My Profile" button that opens their own profile -- no dropdown.
  - **Officers** see the full player dropdown for browsing plus a "View My Profile" button.
  - **Unclaimed / not logged in** -- the card is hidden entirely.

---

## [3.4.2] - 2026-06-23

### Fixed

- **Officer quick-actions bar disappears on hard refresh** -- The bar now renders immediately from the cached Discord session in localStorage instead of waiting for the async token-validation JSONP call to complete. The validation callback still corrects the bar if the token has since been invalidated.

---

## [3.4.1] - 2026-06-23

### Changed

- **Officer quick-actions: attendance refresh links to dashboard** -- After a successful WCL attendance refresh from the index page quick-actions bar, the status message now includes a "Review in Dashboard" link that opens `officer.html` directly on the Attendance tab.
- **Officer dashboard: `?tab=` deep-link support** -- `officer.html?tab=attendance` (or any other tab name) now opens the dashboard with that tab active. Uses `openTab()`, a new programmatic helper that finds and clicks the correct sidebar nav button.

---

## [3.4.0] - 2026-06-23

### Added

- **Officer quick-actions bar on the index page** (#99) -- A compact bar appears below the site nav on the public roster page whenever a Discord-authenticated officer is logged in. Three actions are available without navigating to the full officer dashboard:
  - **Copy Priority Export** -- fetches the current priority export string from the backend and copies it to the clipboard in one click.
  - **Refresh Attendance** -- triggers a WCL attendance pull with inline progress and result feedback.
  - **Paste Loot** -- toggles an inline RCLootCouncil JSON paste form with the same chunked import logic as the officer dashboard loot import tab.
  - The bar shows/hides reactively on Discord login, logout, and session restore.

---

## [3.3.2] - 2026-06-23

### Changed

- **Attendance: auto-Bench players not in WCL log** -- Roster players who do not appear in the WCL log for a main raid night are now automatically marked `Bench` (source: `Auto`) instead of left blank. Officers can override individual rows to No Show / Excused as needed; manually set statuses are preserved on subsequent refreshes.

---

## [3.3.1] - 2026-06-23

### Changed

- **Attendance refresh: fewer WCL API calls** -- Three optimizations reduce the number of WCL queries on each pull:
  1. If `Season Start` is set, the initial report list query is filtered to that date (`startTime` param), so only current-season reports are fetched instead of the last 50 regardless of age.
  2. Reports whose date is already in the Attendance sheet skip zone + participant fetches entirely when either raid progression zone IDs are configured or a season start date is set (3 queries -> 0). When neither is set, only participant fetches are skipped (3 -> 1).
  3. Zone filtering now uses the zone IDs from the configured Raid Progression rather than heuristically detecting the "current" zone from the most recent report. This correctly handles mid-season tier additions (e.g. Sporefall in 12.0.7) -- any zone listed in the season's raid progression is treated as valid. Falls back to the previous heuristic if no progression is configured.
  - Typical re-run savings: a 10-night season with 8 nights already cached goes from ~30 WCL API calls to ~6.

---

## [3.3.0] - 2026-06-23

### Added

- **Attendance: exclude report from web app** -- Each raid night in the Attendance > Manage tab now has an "Exclude Report" / "Remove Exclusion" toggle button. Toggling updates column F of the Attendance sheet directly, immediately reflects in the night selector label (`[EXCLUDED]`), and writes an audit log entry.

---

## [3.2.0] - 2026-06-23

### Added

- **Audit log: officer identity** (#112) -- All officer-initiated actions now populate the "Changed By" column in the Audit Log with the officer's Discord username. The Discord token is auto-injected into every backend request when a Discord session is active. Discord Claims (user self-service) are marked "N/A" in that column since no officer performs the action.

---

## [3.1.0] - 2026-06-23

### Added

- **Signup: Main Swap field** (#181) -- Raiders switching mains can enter their current character (Name-Realm) on the signup form. If Discord-authenticated, the field pre-fills with their claimed character. Officers see the main swap on the signup card (highlighted in gold). On approval, the old character is automatically removed from the Roster sheet and their Discord claim is cleared.
- **Season archive: Roster snapshot** (#79) -- Archiving a season now captures a read-only snapshot of the roster (name, role, trial/bench status, join date, attendance %). Officers can expand a "View Roster" table for any archived season in the Season History tab.

### Fixed

- **Duplicate signup guard** (#180) -- Approving a signup for a character already on the Roster sheet now returns a descriptive error to the officer rather than silently creating a duplicate entry.

### Changed

- **Admin-only visibility** (#157) -- The team switcher dropdown in the nav bar is now hidden for non-admin officers (same gate as the Admin tab).

---

## [3.0.10] - 2026-06-23

### Fixed

- "My Profile" in the Discord nav dropdown now works on the officer dashboard. Clicking it navigates to the public roster page and automatically opens your character profile there.

---

## [3.0.9] - 2026-06-23

### Fixed

- Switching teams on the officer dashboard while Discord-authenticated no longer drops you to the password prompt on the new team. A "Continue with Discord" banner now appears at the top of the access prompt so you can re-authenticate with one click. The password form remains available below as a fallback.

---

## [3.0.8] - 2026-06-23

### Fixed

- Column headers in the Discord Claims and Officers tables now align with their data cells (headers were center-aligned by browser default while data was left-aligned).

### Added

- Discord Claims table now shows a Role column (Officer/Raider) for each claimed user.
- Admins see Grant Officer / Revoke buttons directly in the Discord Claims table; non-admin officers see only the Remove button.

---

## [3.0.7] - 2026-06-22

### Changed

- Discord login no longer auto-navigates to your character profile on login, session restore, or after claiming a character.
- A persistent **My Profile** entry now appears in the Discord nav dropdown (when a character is claimed) so you can navigate to your profile on demand.

---

## [3.0.6] - 2026-06-22

### Changed

- Discord Claims moved from Admin to a new subtab under Roster, accessible to all officers.
- Column widths in the Discord Claims table are now fixed to prevent content from spreading unevenly.

### Added

- Officer management UI in the Admin tab (Officers subtab). Admins can grant or revoke officer dashboard access per Discord user, or manually grant by Discord ID for users who have not yet claimed a character.
- Admin tab is now hidden from officers logged in via Discord; only users whose Discord ID is listed in the `adminDiscordIds` GAS Script Property can see it. Password login always shows Admin.
- `isOfficer` is now controlled by an explicit `officerDiscordIds` GAS Script Property rather than roster priority rank.

---

## [3.0.5] - 2026-06-22

### Changed

- Discord Claims moved from Admin to a new subtab under Roster, accessible to all officers.
- Column widths in the Discord Claims table are now fixed.

---

## [3.0.4] - 2026-06-22

### Added

- Discord Claims subtab under Admin on the officer dashboard. Shows all claimed characters with Discord username, character, and claimed date. Officers can remove a claim if a raider linked the wrong character -- the raider's active session is updated immediately and they will be prompted to re-claim on next login.

---

## [3.0.3] - 2026-06-22

### Fixed

- Claim character dropdown is now sorted alphabetically by Name-Realm.

---

## [3.0.2] - 2026-06-22

### Fixed

- Discord nav dropdown now anchors below the button instead of floating to the right edge of the screen.
- Nav dropdown shows a "Claim your character" option when logged in but no character has been claimed yet.

---

## [3.0.1] - 2026-06-22

### Fixed

- Claim character dropdown now shows `Name-Realm Class` instead of `Name-Realm (Class Spec)` -- drops spec and parentheses to reduce visual noise.
- Discord OAuth redirect URI corrected to match GitHub Pages URL casing (`WGA-Raid-Hub`). Fixes #166.

---

## [3.0.0] - 2026-06-22

### Added

- **Discord OAuth login.** Closes #25. Raiders and officers can now sign in with Discord -- the largest feature this app has shipped and the foundation for Phase 6 post-auth work.
  - **Login flow:** "Login with Discord" button in the site nav opens a popup. Discord redirects to a new `discord-callback.html` relay page on GitHub Pages, which forwards the authorization code to GAS server-side. The client secret never touches the browser.
  - **Session management:** GAS exchanges the code for a Discord access token, fetches the user profile, and creates a 30-day session token stored in `PropertiesService`. The frontend stores the token in `localStorage` (survives tab close and refresh).
  - **Character claiming:** On first login, a modal prompts the raider to select their character from the roster. One claim per Discord ID and one claim per character, enforced server-side. Claim is stored in a new "Discord Claims" sheet.
  - **Auto-redirect:** After login (or on page load with a valid session), the raider's own profile opens automatically -- no need to pick from the dropdown.
  - **Officer Discord login:** Officers whose claimed character has Raid Leader or Officer priority (1 or 2) bypass the password prompt entirely when logging in via Discord. The password prompt remains available as a fallback.
  - **Self-mark auto-approve:** When a Discord-authenticated raider submits a self-received item for their own character, GAS auto-approves it immediately instead of queuing it for officer review. Implements the long-standing TODO comment in the codebase. Partially closes #74.
  - **`discordClaims` in core payload:** The `chunk=core` response now includes a `discordClaims` array so the officer page can display and manage claims (officer claim management UI ships in #45).
- New GAS actions: `discordCallback`, `validateDiscordSession`, `claimCharacter`, `discordLogout`.
- New GAS helpers: `discordOAuthCallback`, `validateDiscordSession`, `claimCharacterForSession`, `isOfficerCharacter`, `ensureDiscordClaimsSheet`, `getDiscordClaims`, `generateSessionToken`, `discordTokenExchange`, `discordApiGet`.
- New files: `discord-callback.html`, `js/discord.js`.

### Setup required (before going live)

1. Create a Discord application at discord.com/developers. Enable `identify` scope. Register redirect URI: `https://katogaming88.github.io/WGA-Raid-Hub/discord-callback.html`.
2. Set `DISCORD_CLIENT_ID` (public) in `js/discord.js` (already set to the app client ID).
3. Set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` as Script Properties in both GAS deployments (Phoenix and Hellfire).

---

## [2.29.0] - 2026-06-22

### Added

- **Trial promotion improvements.** Closes #145.
  - Officers can now promote a trial player directly from the promotion alert with a "Promote" button on each row -- no longer need to navigate to the player profile.
  - Trial period duration and attendance threshold are now configurable in Season Settings and persisted to GAS script properties. Thresholds default to 4 weeks / 75% if not set.
- **Season Settings reorganised into subtabs.** Settings (name, dates, trial thresholds), Raid Progression, and History (archive + season history) are now separate subtabs instead of one long scroll. Card order also corrected: Season Name now appears before Start Date.

---

## [2.28.0] - 2026-06-22

### Added

- **Team switcher in officer dashboard.** A dropdown in the officer nav bar lets the admin switch between team deployments (Team Phoenix, Hellfire Rollers). Selecting a team saves to sessionStorage and reloads the page against that team's GAS backend. Auth is namespaced per team so switching prompts for the correct officer password automatically. Switcher is officer-page only -- not visible on the public roster.
- **Admin panel for super-admin.** A new Admin tab (officer page only) gives the admin full control over both team deployments:
  - **Properties Inspector** -- live read of all script properties (season name/dates, feature flags, bot URL, masked bot secret).
  - **Bot Config** -- set or clear the bot base URL and webhook secret via the officer UI without touching GAS directly.
  - **Data Export** -- one-click download of the full in-memory DATA object as a timestamped JSON file.
  - **Danger Zone** -- eight targeted destructive operations (clear season history, clear any data sheet) each requiring the admin to type the exact team name before executing.
- New backend GAS actions: `getAdminProperties`, `setBotUrl`, `setBotSecret`, `dangerClearSeasonHistory`, `dangerClearSheet`.

---

## [2.27.0] - 2026-06-22

### Added

- **Archived seasons view and unarchive capability.** Season History now shows rich cards (name, date range, raid count) in reverse-chronological order, each with an Unarchive button. Officers can restore any past season as the active season with a confirmation step -- the dialog warns if an active season would be overwritten. A new `unarchiveSeason` backend action handles the restore and logs it to the audit log. Closes #143.

---

## [2.26.0] - 2026-06-22

### Added

- **Priority over-allocation detection.** The Contested Items view now shows a warning banner listing any player who holds 1st priority on two or more item/difficulty combinations, helping officers spot over-allocation before loot decisions are made. Each affected player's chip in the item cards is also flagged with a red `!` badge. Closes #12.

### Fixed

- **Rank labels now display in Contested Items.** Player chips in the Contested Items view were never showing rank numbers (#1, #2, etc.) due to a bug where the per-difficulty priority object was treated as a flat array. Ranks now render correctly with a difficulty suffix (e.g. `#1H`, `#2M`).

### Changed

- **Contested Items moved from Loot tab to Priority tab.** It is a planning tool, not a loot history tool, so it now lives alongside Priority List and Unmanaged Items.
- **Priority subtabs reordered to match officer workflow.** New order: Contested Items -> Unmanaged Items -> Priority List (what's being fought over -> what still needs a decision -> what's been decided). Contested Items is now the default landing subtab when opening Priority.

---

## [2.25.0] - 2026-06-21

### Added

- **Active M+ exclusion list in officer tab.** The M+ Exclusions tab now shows a "Currently Excluded" section above the pending request queue, listing every player whose exclusion is active with their officer note. No extra network call -- populated from the already-loaded roster data on tab switch. Closes #149.
- **Rejection reason on raider card.** When an officer rejects an M+ exclusion request they are now prompted for an optional rejection reason (matching the existing approve note flow). The reason is saved to the sheet and shown on the raider's public card as a "Rejected" badge with the officer's note. If requests are open, the raider sees a Re-submit button. Closes #144.

---

## [2.24.0] - 2026-06-21

### Added

- **Champion (Normal) loot tier tracking in priority scoring.** The priority generator now recognises Normal-difficulty receipts from all three loot sources (Pasted Loot sheet, Loot Data IMPORTRANGE, and Self Received Requests). For Mythic priority, players with only a Normal receipt receive a 1.07x bonus (vs the 1.15x "No Version" bonus they incorrectly received before). For Heroic priority, Normal holders receive a 0.90x penalty and a "Has Champion" status label -- they are lower priority than players with no version, but still eligible. Self-received source prefixes "Champion:" and "Normal:" both route to the champion tier.

---

## [2.23.0] - 2026-06-21

### Changed

- **BiS List cleared on season archive.** When a season is archived via the officer dashboard, all player item columns (col B onwards from row 3) are now wiped so the sheet is ready for the next season's BiS lists. Slot labels and the player header row are preserved.

---

## [2.22.0] - 2026-06-21

### Changed

- **JSONP timeout handling across all data loading.** Added a `jsonpRequest(url, callback, timeoutMs)` helper to `common.js` (default 90s timeout, 120s for WCL refresh). All 50+ JSONP call sites across every officer tab now use this helper. If GAS hangs or is slow to respond, the request times out cleanly, re-enables the button, and shows "Request timed out. GAS may still be processing -- try again in a moment." instead of leaving the UI stuck indefinitely. Network errors show "Request failed. Check your connection."

---

## [2.21.0] - 2026-06-21

### Added

- **WCL Performance Scores tab** in the officer dashboard (`js/tabs/tab-scoring.js`). Officers can refresh WCL performance scores and commit them to the Scoring sheet without opening the spreadsheet.
- **Three scoring windows**: Recent (last 2 reports), Trend (last 8 reports), Best (last 20 reports). Scores are ilvl bracket percentile / 10, giving a 0-10 scale. Best Score uses the single highest percentile across all 20 reports rather than an average.
- **Inline score editing**: clicking any Recent Score cell opens a number input to manually override the value. The override is saved to the draft column (J) immediately via GAS and the cell updates in place.
- **"Use Best" button** on each Best Score cell copies the best score into the Recent Score column (both the spreadsheet draft and the in-page cache), so the next Commit will use the best score rather than the recent average.
- **Committed badge**: after committing, each eligible player's Recent Score cell shows a "committed" label so officers can see which scores have already been pushed to the Performance column.
- **sessionStorage caching**: scores are stored in `sessionStorage` after each refresh. Returning to the Scoring tab within the same browser session restores the table immediately with a "cached N mins ago" status, avoiding a redundant WCL fetch.
- **Color legend** always visible on the Scoring tab: green (>=7 Strong), gold (>=5 Average), dim (<5 Below average), purple (trend fallback), red (No data), muted (Excluded - Tank/Healer).
- **Healer exclusion from WCL scoring**: healers are now fully excluded from WCL data collection alongside tanks. Both roles are marked "Excluded" in the draft columns with a blue background.
- **Attendance-based scoring for tanks and healers** in the Priority Generator: instead of using the WCL performance score (col E), tanks receive `attendance * 0.50` and healers receive `attendance * 0.75` as their raw score, reflecting that these roles are not meaningfully ranked by DPS bracket percentile.

### Changed

- `refreshPerformanceScores()` and `commitDraftScores()` in `WCL.gs` now delegate to extracted core functions (`refreshWclPerformanceCore`, `commitPerformanceScoresCore`) so the same logic is callable from the web app without triggering `SpreadsheetApp.getUi()` alerts.
- `getRecentReports()` in `WCL.gs` now accepts a `limit` parameter instead of hardcoding 20, so all three scoring windows can share a single GQL fetch sliced in memory.
- `BEST_REPORTS = 20` added to `Config.gs` alongside existing `RECENT_REPORTS` and `TREND_REPORTS` constants.

---

## [2.20.0] - 2026-06-21

### Added

- **Multi-tenant support.** A single frontend now serves both Team Phoenix and Hellfire Rollers. The active team is selected via `?team=phoenix` or `?team=hellfire` URL param (defaults to `phoenix`) and persists in `sessionStorage` so dropping the param mid-session doesn't reset the team. Each team has its own GAS backend URL, team name, and officer password in the `TEAMS` config in `common.js`. Closes #136.
- **Team-scoped session storage keys** (`phoenix_officer` / `hellfire_officer`) prevent officer auth from bleeding between teams in the same browser.
- **Inter-page link passthrough.** Officer Access, Back to Roster, and Cancel links now carry the `?team=` param so navigation stays on the correct team.

### Fixed

- **Officer player card race condition.** Opening a player card then switching seasons triggered `buildRosterTable()` to wipe the inline card. Added `reopenSelectedPlayer()` which restores the card after every roster rebuild.
- **Loot not showing in officer view after copying spreadsheet.** Loot Data sheet entries were added to `lootCounts` without a season tag, so the season filter excluded everything. `getLootCounts()` now reads `seasonName` from Script Properties and tags Loot Data entries accordingly.

### Changed

- GAS web app file renamed from `PhoenixRosterWebApp.gs` to `wgaWebApp.gs`.
- Removed `REPORT_NAME_FILTER` constant — WCL report fetching now returns all guild reports without filtering by title, accommodating teams with inconsistent report naming.
- Changelog and footer links updated from `Phoenix-Roster` to `WGA-Raid-Hub` repo.

---

## [2.19.0] - 2026-06-20

### Added

- **BiS Manager tab** replaces the old BiS Submissions nav item. The tab now has two sub-tabs: Submissions (existing approve/reject workflow, unchanged) and BiS Lists. Closes #128.
- **BiS Lists sub-tab** shows all roster players grouped by role with their current item count. Clicking Edit on any player opens an inline editor below their row with: a list of their current BiS items (each removable), an item search/autocomplete field sourced from the Item Lookup sheet, and Save/Cancel actions. Saves write back to the BiS List sheet and invalidate the heavy cache.
- **Armor type filtering** in the BiS editor item search: results are automatically narrowed to items matching the player's armor type (Plate/Mail/Leather/Cloth derived from their class). Universal slots (Neck, Back, Ring, Trinket, Wrist, Cloak) and items with no armor type recorded are always shown regardless of class. Item Lookup col D = Armor Type; col E = Sort ID; col F = Boss.

---

## [2.18.0] - 2026-06-20

### Added

- **Raid Progression Tracker** on the public landing page. Displays all raids for the current season as side-by-side cards, each showing raid name, mythic kill count, progress bar, numbered boss list with first-kill dates, and an AOTC badge. Closes #80.
- **Raid Progression editor** in Season Settings. Officers can add multiple raids per season, each with a name, optional mini-raid flag (suppresses AOTC), AOTC date, and a list of bosses with individual mythic kill dates. Progression data is persisted in Script Properties and included in the core payload; archived seasons include their raid progression.
- **WCL auto-fill for boss kills.** Each raid card has a WCL Zone ID field and a "Fetch from WCL" button. Clicking it queries the WCL GraphQL API (using existing Script Property credentials) for all guild kills in that zone and populates boss names and first-kill dates automatically. Heroic kill of the last boss in range is used as the AOTC date.
- **Encounter ID range filter** per raid card (from/to fields). Allows multiple raids that share the same WCL zone ID (e.g. Midnight Season 1 zone 46) to be fetched independently by specifying which encounter IDs belong to each raid.
- **"List" button** per raid card that queries WCL for all encounters in a zone and displays their IDs and names inline, making it easy to look up the correct encounter range before fetching.

### Changed

- Landing page stat counters (Raiders, Items This Tier) moved above the character selector card.
- Landing page max-widths widened to accommodate the side-by-side progression layout (landing card 380px -> 500px, stats 380px -> 500px, loot 480px -> 760px, selector 360px -> 460px).

---

## [2.17.0] - 2026-06-20

### Added

- **Priority order management** from the officer dashboard. Dedicated Priority tab lists all items from the BiS sheet, split into Heroic and Mythic rows per item. Officers can drag-and-drop reorder, manually add players from the pool, or hit "Suggest Order" to auto-generate a ranked list. Closes #111.
- **Priority generator** scores eligible players by WCL performance × role multiplier (Tank ×0.50, Heal ×0.75, DPS ×1.00) with bench/trial penalties. Checks three loot sources (Pasted Loot, Loot Data, Self Received Requests) to exclude or penalize players who already have the item.
- **Heroic/Mythic prio split.** Each item has separate Heroic and Mythic priority rows in the Priority Order sheet (col A = difficulty). The generator handles them independently: heroic loot recipients are excluded from heroic prio and penalized ×0.85 on mythic; players with no version get a ×1.15 bonus on mythic prio; self-received/officer-marked items exclude the player from all prio.
- **"Mark Mythic received"** button on BiS list items. Players can submit a self-received request; officers can mark directly. Officers always see the button even when a receipt badge is already shown, so upgrading from heroic to mythic can be recorded. Any approved mark (officer or player) now counts as full exclusion from both prio tiers.
- Diacritic-insensitive name matching in the generator so players with accented names (e.g. Twañ) are correctly matched against loot records.

### Changed

- Priority generator no longer pads results to exactly 10 players -- the suggested list stops when there are no more eligible players.
- Priority tab count label no longer shows `/10`; shows the actual ranked count instead.
- **Unmanaged Items** badge and list now only clear an item once both Heroic and Mythic priorities have been saved. Previously, saving one difficulty removed the item from the unmanaged tab entirely. Partially-configured items now show individual "Set Heroic" / "Set Mythic" buttons for whichever difficulty is still missing.
- **Priority List** adds a "Hide empty" checkbox to the filter bar. When checked, individual Heroic/Mythic rows with no players assigned are hidden, reducing clutter without affecting rows that have rankings.
- **Suggest Order** results now display each player's weighted score and status label (e.g. `Score: 6.6 (Has Heroic)`) inline in the ranked list so officers can see the scoring rationale at a glance.
- A warning box now appears in the priority edit modal when a "Has Heroic" player is ranked above a "No Version" player in the suggested order. The warning updates live as players are reordered and disappears once the ordering is resolved.
- Fixed a crash (`SyntaxError: missing ) after argument list`) when clicking "Set Priority" or "Edit" on items whose names contain an apostrophe (e.g. "Vaelgor's Final Store"). `encodeURIComponent` does not encode `'`, so it is now explicitly percent-encoded to `%27` before being embedded in onclick handlers.

---

## [2.16.0] - 2026-06-19

### Added

- **Season selector** in the officer dashboard toolbar. A "Season:" dropdown filters loot counts, fairness, conflicts, and attendance to the selected season; "All Seasons" retains previous behavior. Defaults to the current season when one is configured. Hidden when no season data exists. Closes #115.
- **Season history store.** Officers can now archive the current season (Season Settings tab), pushing it to an immutable history list with start and end dates. Past seasons appear as options in the season selector. Season history is persisted in Script Properties and included in the core payload.
- **Season End Date** field in Season Settings. Officers can record when a season closes (independent of when the next one starts). Stored as `seasonEnd` in Script Properties.
- **Client-side attendance %** computed from raw per-raid records (`rawAttendanceData` in the heavy payload), replacing the server-computed value for any season other than "current". Replicates the join-date window logic from the backend. Bench fairness sub-tab also filters raid nights to the selected season's date window.

### Changed

- `getAttendanceDetails()` (heavy payload) now returns all-time penalty events without a season cutoff; the frontend filters them to the active season window when rendering the attendance scores list.
- Loot items in `getLootCounts()` now include a `season` field (from column A of the Pasted Loot sheet) to enable client-side season filtering.
- Season Settings tab redesigned into individual cards (Season Start Date, Season Name, Season End Date, Archive Season, Season History). Each card has its own `?` help button with a scoped inline tip, replacing the single cramped panel.

---

## [2.15.1] - 2026-06-19

### Added

- **Attendance trend sparkline on player profile.** The attendance section now shows a small SVG line chart, visible by default without clicking anything. When data spans more than one calendar month, each dot represents a month with the Y position reflecting average attendance that month (green >= 90%, blue >= 70%, yellow >= 50%, red below). When only one month of data exists, individual raid nights are shown instead. Hovering a dot shows an instant tooltip with the month, average percentage, and raid count (or exact date and status for per-night mode). Covers all season data with no cap. Closes #42.

---

## [2.15.0] - 2026-06-19

### Added

- **Bench Fairness sub-tab** on the Attendance tab. Shows how many times each raider has been benched, grouped by role (Tank / Heal / Melee / Ranged / Bench), sorted highest to lowest, with a bar chart and a raid-average reference line. Each row shows bench count and bench rate (benched / total raid nights appeared). Computed from the loaded attendance grid -- run "Refresh from WCL" first if no data appears. Closes #82.

### Changed

- Attendance tab: the Manage Raid Attendance panel (night grid, WCL refresh, Commit Scores) is now its own **Manage** sub-tab. The tab bar now reads **Manage | Attendance Scores | Bench Fairness**. Manage is the default. This prevents the night grid from consuming the full viewport when you just want to check scores or bench fairness.

---

## [2.14.2] - 2026-06-19

### Added

- Dedicated **Help tab** in the officer dashboard sidebar with a full workflow reference. Six step-by-step guides cover: importing RCLootCouncil loot history, refreshing attendance from WCL, manually editing attendance status, committing scores to the roster sheet, setting season start date and name, and the complete season reset workflow. Links within the guide jump directly to the relevant tab.

---

## [2.14.1] - 2026-06-19

### Added

- Contextual help tips on the officer dashboard: every major tab and sub-tab now has a `?` button that toggles an inline tip panel explaining the workflow. Covered sections: Roster, Priority, all four Loot sub-tabs (Import, Import History, Contested Items, Loot Fairness), Attendance, Signups, BiS Submissions, M+ Exclusions, Received Item Requests, and Season Settings (which also includes the full season reset checklist).
- Stat card hover tooltips: hovering any of the four summary cards at the top of the officer dashboard shows a short description of what the number counts.
- Items Distributed stat card now has a difficulty filter badge (All / Heroic / Mythic) in its top-right corner. Clicking it cycles through the three views without affecting card height or layout.

---

## [2.14.0] - 2026-06-19

### Added

- Officers can now edit a player's class, spec, and character name/realm directly from the player profile in the officer dashboard, without needing to delete and re-add the player. Class and spec save on dropdown change; name/realm changes require a Save button. Renaming a player migrates their officer notes to the new key automatically. All three changes are written to the audit log.

---

## [2.13.4] - 2026-06-19

### Added

- Loot Import is now its own dedicated sub-tab in the Loot tab, separate from Import History. Import History shows stored entry count, most recent date, and the Clear All action; Import shows only the paste form.

### Fixed

- "Clear All Loot History" button showed no feedback while the server request was in flight. It now disables and reads "Clearing..." until the response arrives.
- Unmanaged Items notification badge (sidebar and sub-tab) was always blank on page load because the badge was computed at core-payload-ready time, before the heavy payload (which contains priority and item slot data) had loaded. Badge is now also recomputed when the heavy payload arrives.

---

## [2.13.3] - 2026-06-19

### Fixed

- Loot dates still showed as raw strings after 2.13.2 because RCLC exports dates as `"2026/06/09"` and `String()` was passed through verbatim. The import frontend now parses `e.date` with `new Date()` and normalises it to `YYYY-MM-DD` before storing, so Google Sheets reliably converts it to a Date object and `Utilities.formatDate` formats both loot sources identically -- enabling cross-source deduplication to work. Existing imported data with bad dates should be cleared via Clear All and re-imported.

---

## [2.13.2] - 2026-06-19

### Fixed

- Attendance source column incorrectly labeled all players as "Officer" on any re-run of "Refresh from WCL". Root cause: the sheet-reader only preserved the status, not the source, so on rebuild every player with a prior entry was re-tagged Officer regardless of whether the entry originated from WCL or an officer edit. The reader now stores both status and source; sources are preserved faithfully across refreshes.
- "Refresh from WCL" success message auto-cleared after 6 seconds, leaving no indication the import completed if the officer wasn't watching. The message now stays visible until the next refresh.
- Loot import duplicated entries when the same RCLC JSON was re-imported (e.g. after clearing addon data and re-exporting, which resets local RCLC entry IDs). Deduplication now uses both the RCLC ID and a composite key (player + item + instance + date) so identical loot is skipped even if the ID changed between exports.
- Recent loot dates from the RCLC import displayed as raw JavaScript timestamp strings (e.g. "Tue Jun 09 2026 00:00:00 GMT-0400"). Google Sheets auto-converts date strings like `2026/06/09` to Date objects on write; the loot reader now formats them with `Utilities.formatDate` the same way the IMPORTRANGE loot path already did.
- Loot entries appeared doubled when both the `Loot Data` IMPORTRANGE sheet and the `Pasted Loot` sheet contained the same items. `getLootCounts` now deduplicates across both sources using a `player|item|date` key, reading Pasted Loot first so RCLC-imported entries take precedence.

---

## [2.13.1] - 2026-06-18

### Changed

- Self-mark received source options: replaced "World Drop" with "Bonus Roll"

---

## [2.13.0] - 2026-06-18

### Added

- Loot history import from the officer dashboard (#101). The Loot tab now has a third sub-tab, **Import History**, where officers can paste an RCLootCouncil JSON export directly into the web app.
  - Paste area accepts the standard RCLC JSON export (in-game: RCLootCouncil > Export > JSON). Works with any export size — one night, several nights, or the full season history.
  - Imports are **additive**: each paste appends new entries and automatically skips duplicates (deduped by the RCLC entry `id`). Re-pasting a night you already imported is safe.
  - Completion message reports how many entries were added and how many were skipped as duplicates.
  - The panel shows total entries stored and the date of the most recent entry.
  - **Clear All** button (with confirmation) wipes the imported history for use at a season reset.
  - Imported data is written to a new `Pasted Loot` sheet (created automatically) with columns: Season, RCLC ID, Player, Date, Item Name, Instance.
  - The season label applied to all imported entries is set once in the **Season Settings** tab (new Season Name field) rather than entered per import. The Import History tab shows the active season name and warns if none is configured.
  - `getLootCounts()` now reads from both the existing `Loot Data` sheet (IMPORTRANGE) and the new `Pasted Loot` sheet, merging results — no disruption to existing loot data.
  - Import and clear actions are logged to the Officer Audit Log and invalidate the heavy payload cache.

---

## [2.12.0] - 2026-06-18

### Added

- Attendance entry from the officer dashboard (#94). The Attendance tab now has a "Manage Raid Attendance" panel with three new capabilities:
  - **Refresh from WCL** button — triggers a full WCL fetch and rewrites the Attendance sheet without opening the spreadsheet. Shows a progress note ("This may take 30-60 seconds"), then displays a summary (X nights found, Y excluded) on completion.
  - **Night-by-night status grid** — after refresh (or on tab open if data exists), a dropdown lists every raid night. Selecting a night shows all roster players with their current status. Officers can change any status (Present / Bench / Medical Leave / Excused / No Show / Not on Roster) via a dropdown; each change auto-saves to the Attendance sheet and logs to the audit log.
  - **Commit Scores to Sheet** button — calculates attendance scores for all players and writes them to the Scoring sheet column D. Shows an inline confirmation banner before firing, then reports how many players were scored and over how many nights.
- `refreshAttendanceCore()` extracted from `refreshAttendance()` so the WCL fetch logic can be called from the web app without requiring spreadsheet UI.
- `commitAttendanceScoresCore()` extracted from `commitAttendanceScores()` for the same reason; the spreadsheet menu versions now delegate to these core functions.
- `getAttendanceSheetGrid()` backend function — reads the Attendance sheet and returns all raid nights with their full player/status list as JSON.
- `setAttendanceStatusInSheet()` backend function — finds a specific player/date row in the Attendance sheet and updates the status and source columns.
- Four new web app action handlers: `refreshAttendanceWCL`, `commitAttendanceScores`, `getAttendanceGrid`, `setAttendanceStatus`. All attendance mutations are logged to the Officer Audit Log.
- Attendance status editing from the player profile card. Expanding a player's attendance history now shows editable dropdowns on each row instead of static labels, allowing per-entry status changes without leaving the roster view. "Not on Roster" entries (pre-join-date raids) remain static labels. Changes save immediately with the same Saved/Error feedback as the grid.
- All attendance status dropdowns (night selector, grid rows, profile card rows) now show a gold `▾` chevron indicator so they are visually identifiable as interactive controls.
- Green `✓` checkmark on attendance grid rows where a status has been committed to the sheet (WCL-imported, auto-benched, or officer-entered). Rows with no status show no checkmark, making it easy to spot entries that still need to be filled in. The checkmark persists after saving a change in the current session.

---

## [2.11.1] - 2026-06-18

### Fixed

- Excused absences now carry a partial penalty (weight 0.8) in the webapp attendance percentage, matching the Scoring sheet formula. Previously Excused was treated as a full penalty (same as No Show), causing attendance % to be understated for players with excused absences.
- Players present in a WCL log but not in any ranked fight (e.g. joined mid-raid, sat out boss attempts) are now correctly detected as present. The combatants list (`masterData.actors`) is now always merged with rankings rather than used only as a last resort when rankings are completely empty.
- Players with "Not on Roster" entries no longer have those raids counted in their attendance denominator, fixing badly deflated percentages for mid-season additions (e.g. showing 26.9% instead of 100%).

### Changed

- Low-attendance threshold raised from 90% to 95% across the filter chip, attendance tab slider default, roster filter logic, and color bands.

---

## [2.11.0] - 2026-06-18

### Added

- Season start date setting in a new Season Settings tab on the officer dashboard. Officers can set (or clear) the date the current raid season began; the value persists in Script Properties and is included in the core payload for all clients.
- Mid-season join exclusion: raids between the season start date and a player's personal join date are excluded from their attendance penalty list and attendance percentage. The full attendance history view (expandable per-player) labels those excluded raids as "Not on Roster" in a greyed style so officers can still see the full timeline.
- Attendance percentage now computed directly from the Attendance sheet rather than the Scoring sheet formula, giving accurate per-player denominators that respect both the season start and each player's join date. Closes #107.
- Add Player modal now includes an editable Join Date field (defaults to today) so officers can backdate a player's join date at the time of adding them.
- Medical Leave attendance status with weight 1.0 (no penalty, same as Present). Appears in the Attendance sheet dropdown, displayed in light blue in both the sheet and the webapp attendance history view.
- "Sync % to Roster Sheet" button in the officer Attendance tab. Computes attendance % using the same logic as the player-facing display and writes the values directly to Roster sheet column C.
- WCL attendance import now fetches all reports for the Team Phoenix guild tag rather than filtering by report title. Fixes missing raid nights whose WCL log titles did not contain "Phoenix". Alt runs (title contains "Alt") are still excluded and appear in the Excluded section at the bottom of the Attendance sheet.
- WCL API credentials moved from Config.gs to Script Properties via a `setWCLCredentials()` helper, keeping them out of version control.

### Fixed

- Attendance % denominator now computed from player rows in the Attendance sheet rather than header rows. Header rows for some raids lacked a date in col A, causing those raids to be silently dropped from the denominator.

### Changed

- WCL queries scoped to Team Phoenix guild tag ID rather than the overall guild ID.
- Updated active tanks (added Adrestia, removed Hinda and Rothdar) and healers (added Kaya, removed Puddinpie) in Config.gs.

---

## [2.10.0] - 2026-06-18

### Performance

- Payload split into two separately cached JSONP chunks to eliminate load timeouts. A fast `?chunk=core` request (roster, toggle flags, bisAllowedPlayers, playerNotes) returns in under 1 second and lets both pages render immediately. A `?chunk=heavy` request (lootCounts, attendanceDetails, bisList, priorityOrder, itemSlots, selfReceived) fires right after and fills in loot counts, recent loot, BiS/priority content without blocking the visible render. Cache keys are invalidated precisely: roster mutations clear `rosterCore` only (300 s TTL); loot/BiS mutations clear `rosterHeavy` only (900 s TTL); the manual Clear Cache button clears both. Closes #104.

---

## [2.9.0] - 2026-06-18

### Added

- Join date per player tracked in Roster sheet column M. Automatically set to the current date when a player is added via the officer dashboard or approved from Pending Roster. Visible on the player profile (below the role/class badges) and in the officer roster table (below the class badge in the Player cell). Officers can manually set or correct a join date from the Player Settings panel on any profile. Changes are logged in the Officer Audit Log. Closes #77.
- Officer Audit Log now records an entry whenever an RCLootCouncil export string is generated from the Priority tab.

---

## [2.8.0] - 2026-06-18

### Added

- RCLootCouncil export string accessible directly from the Priority tab in the officer dashboard. A card at the top of the tab has a Generate button that rebuilds the export string on demand (same logic as the spreadsheet Export Priority Data function, minus the dialog) and displays it in a copyable text area. The freshly generated string is also written back to `Export!A11` to keep it in sync. No spreadsheet access needed. Closes #98.

---

## [2.7.3] - 2026-06-18

### Fixed

- Attendance history now sorts newest-to-oldest by date regardless of sheet row order.

---

## [2.7.2] - 2026-06-18

### Fixed

- Clicking anywhere inside the BiS List, Items Received, or Attendance sections no longer collapses them. The toggle is now scoped to the section header row only for all three sections.

---

## [2.7.0] - 2026-06-18

### Added

- Full attendance history per player in the officer profile panel. An "Attendance History" section appears below the attendance bar when viewing any player as an officer. On first click it fetches the complete date-by-date log (all statuses, not just penalties) via a new `getPlayerAttendanceFull` endpoint. Shows a summary line (e.g. "42 Present, 2 Late, 1 No Show") followed by a scrollable list newest-first, colour-coded by status. Result is cached for the session so subsequent toggles don't re-fetch. Closes #14.

---

## [2.6.1] - 2026-06-17

### Changed

- Class/spec badge on the player profile and officer roster now shows spec name only (e.g., "Demonology" instead of "Warlock - Demonology"); badge color remains the class color. Falls back to class name if no spec is set. Officer roster badge now uses the same pill styling as the profile header.

---

## [2.6.0] - 2026-06-17

### Added

- "Fully BiS" badge on the player profile header -- appears automatically when a player has received every item on their BiS list (from any source: raid loot, M+, crafted, etc.). Visible to both raiders and officers. Closes #40.

---

## [2.5.0] - 2026-06-17

### Added

- Officer action audit log -- every officer mutation is now recorded in an append-only "Officer Audit Log" sheet. Covers: player add/remove, role/spec/trial/bench changes, BiS approvals/rejections/direct updates/submission toggles, signup approvals/denials, self-received approvals/rejections, loot direct-marks, M+ exclusion toggles/approvals/rejections/bulk-clear, officer note changes, and open/close toggles for signups, BiS submissions, and M+ exclusions. Closes #83.
- Dedicated Audit Log tab in the officer dashboard with Time, Changed By, Action, Target, From, and To columns. URLs (e.g. BiS links) render as truncated clickable links. Live search filter across officer, action, and player name.
- "Changed By" column schema in place for when Discord OAuth ships -- blank for now, wired up and ready (#25).

---

## [2.4.3] - 2026-06-17

### Added

- Pending action count badges on officer tab nav buttons -- Signups, BiS Submissions, M+ Exclusions, and Received Item Requests each show a red count badge when items need attention; Signups badge combines open signups and pending roster entries, with a separate badge on the Pending Roster sub-tab. Badges load on dashboard open and refresh automatically after any approve/reject action. Closes #76.

---

## [2.4.2] - 2026-06-17

### Added

- Last received item highlight on the player profile -- shows the most recent loot upgrade(s) prominently with item name colored by difficulty, date, and a gold accent, always visible without expanding the full history. Groups multiple items received on the same night. Closes #41.
- Date now shown on every entry in the expanded Items Received list alongside slot and difficulty.

---

## [2.4.1] - 2026-06-17

### Added

- BiS completion percentage in the player profile header -- shows percentage complete and received/total count, calculated from raid loot history and self-reported items. Closes #39.

---

## [2.4.0] - 2026-06-17

### Added

- Unmanaged Items sub-tab on the Priority tab -- lists all items with no players ranked yet, grouped by slot type with collapsible armor sub-sections (Head, Shoulders, etc.). Closes #13.
- Red notification badge on the Priority sidebar nav button and on the Unmanaged Items sub-tab chip showing the count of unmanaged items; badge appears immediately on dashboard load.
- Armor slot sub-sections (Head, Shoulders, Chest, etc.) are now individually collapsible on both the Priority List and Unmanaged Items tabs.

---

## [2.3.1] - 2026-06-16

### Fixed

- Version number now appears in the footer on the profile and signup views (was only shown on the landing view).

### Changed

- Player card section labels renamed for clarity: "BiS Checklist" -> "BiS List", "BiS Link" -> "BiS Source".
- M+ Exclusion section moved below BiS List on the player card.

---

## [2.3.0] - 2026-06-16

### Added

- M+ Excl. column on the officer roster table with a green checkmark for excluded players, matching the BiS Link column style.
- Officer direct mark received: when an officer marks an item as received from the player profile, it is approved immediately without going through the approval queue. The source badge and green row highlight appear inline without a reload.
- Mark received button now shows on M+, Crafted, and Catalyst BiS rows (previously hidden). Source dropdown is pre-selected to match the known source.
- Player Settings section in the officer profile is now collapsible, starting collapsed. Clicking the section label expands or collapses it without affecting the controls inside.

### Changed

- Officer dashboard tab layout restructured: Contested Items and Loot Fairness merged under a single Loot tab with sub-tabs. Priority remains a standalone tab. Received Item Requests moved to the bottom of the sidebar.
- Signups and Pending Roster are now sub-tabs within the Signups tab rather than separate sidebar entries.
- Player profile in the officer roster now opens as an inline row directly below the clicked player instead of at the bottom of the page. Clicking the same player again closes it.
- Toggling M+ exclusion from the officer profile now immediately updates the M+ Excl. column in the roster table without requiring a reload.
- Expand/collapse hints changed from "tap to" to "click to" throughout the officer profile.

---

## [2.2.0] - 2026-06-16

### Added

- Signup approve/deny: officer approve writes applicant to Pending Roster sheet and marks status in Roster Responses; deny marks the row as Denied. Status badges shown on all signup cards.
- Pending Roster tab in the officer dashboard: lists approved applicants awaiting formal roster placement, with Add to Roster (pre-fills the Add Player modal) and Remove buttons.
- M+ Exclusion system: raiders submit a Raider.io profile link from their character profile to request exclusion from dungeon loot consideration. Officers open/close the form via a toggle in the M+ Exclusions tab.
- Discord bot notifications for M+ exclusion submissions via the `/mplus` endpoint.
- M+ exclusion status derived entirely from the M+ Exclusion Requests sheet (approved rows) merged with a ScriptProperties manual override list -- no Roster sheet column required.
- Officer can manually mark or unmark any player as M+ excluded from the Player Settings section of their profile (button toggle matching Trial/Bench pattern).
- Optional officer note on M+ exclusion approvals -- officer enters a note before confirming approval; note is stored in column 6 of the M+ Exclusion Requests sheet and shown in italic on the raider's profile below the Excluded badge.
- Clear All Exclusions button in the M+ Exclusions tab for season resets -- removes all manual exclusions and resets all Approved rows to Reset in the sheet. Requires a two-step confirm.
- M+ Excl. column on the officer roster table with a green checkmark for excluded players, matching the BiS Link column style.

### Fixed

- Add to Roster in the Pending Roster tab was silently failing because `prompt()` is blocked in GAS iframes -- replaced with an inline nickname form using `addEventListener`.
- Approve/Cancel buttons in the inline nick prompt were unresponsive -- root cause was two child divs inside a `display:flex` row parent; fixed by wrapping injected HTML in a single `width:100%` container.
- Player added from Pending Roster did not appear in the roster tab until a full reload -- `buildRosterTable()` and `buildStatsBar()` are now called immediately on success.
- Approved signups reappeared when switching back to the Signups tab because `buildSignupsTab()` re-fetches on every switch -- approved entries are now filtered client-side before rendering.
- Officer view showed two M+ exclusion sections (profile section and Player Settings button) simultaneously -- M+ exclusion profile section is now suppressed when `backTo === 'officer'`.

---

## [2.1.0] - 2026-06-15

### Added

- Discord notifications via the team-phoenix bot for all three raider submission actions: raid signup, self-received item request, and BiS list submission
- `sendToBot()` helper in `PhoenixRosterWebApp.gs` posts to `/signup`, `/selfreceived`, and `/bis` endpoints on the bot after each write

---

## [2.0.6] - 2026-06-15

### Reverted

- Removed mobile overflow hiding and roster table scroll wrapper -- the officer dashboard is desktop-first and the overflow-x:hidden approach was clipping UI elements. PR #67 toolbar/nav improvements are kept.

---

## [2.0.5] - 2026-06-15

### Fixed

- Mobile horizontal scroll: apply `overflow-x:hidden` to both `html` and `body` -- setting it on `body` alone allows browsers to transfer the scroll to the `html` element

---

## [2.0.4] - 2026-06-15

### Fixed

- Page-level horizontal scroll on mobile suppressed; only the roster table container scrolls horizontally

---

## [2.0.3] - 2026-06-15

### Changed

- Roster table on mobile: BiS Link column hidden to reduce width; table wrapped in a horizontal scroll container so only the table scrolls, not the whole page

---

## [2.0.2] - 2026-06-15

### Changed

- Officer dashboard switched back to centered layout at `max-width:1600px` so the header and content share the same centre column on wide screens
- Officer mobile layout: toolbar now stacks title above buttons (no more mid-word button wrapping); nav tabs replaced wrapping rows with a single horizontal scroll strip

---

## [2.0.1] - 2026-06-15

### Added

- Landing page stats row: Raiders count and Items This Tier, displayed below the selection card
- Landing page Recent Loot: last 10 items distributed across all players, sorted by date, showing player name, item, difficulty badge, and date
- Clicking the header on any page navigates back to the roster

### Changed

- Officer dashboard is now left-aligned so the sidebar sits near the left edge on wide screens; max-width raised to 1400px
- Landing content wrapped in a card panel (dark background, gold top accent border) for visual presence on wide screens
- Header subtitle changed from "Loot Priority" to "Raid Hub" on both pages
- Officer Access link moved to the bottom of the landing card
- Version number now appears in the `index.html` footer

---

## [2.0.0] - 2026-06-15

### Changed

- Split monolithic `app.js` (2130 lines) into 12 focused modules: `common.js`, `roster.js`, `signup.js`, `officer.js`, and 8 tab-specific files under `js/tabs/`
- Officer panel moved to a dedicated `officer.html` page; `index.html` now serves public views only (roster, profile, signup)
- Officer password gate now appears immediately on `officer.html` load -- no data is fetched until authentication succeeds
- Officer sessions expire after 2 hours; re-visiting the page after expiry prompts for the password again
- `css/officer.css` stub added for a future officer-styles split pass

---

## [1.8.0] - 2026-06-15

### Added

- Items Received on player profiles now shows the slot and difficulty for each item
- Slot label uses the same color coding as the BiS priority list
- Tier token names (e.g. "Voidcast Fanatical Nullcore") resolve correctly via prefix match against Item Lookup, handling the armor-type suffix added in the sheet

---

## [1.7.0] - 2026-06-15

### Added

- Officer profile view: "Player Settings" section to change a player's role, trial status, and bench status without editing the sheet directly
- Role change also updates the Priority column (Tank=3, Heal=4, DPS=5); Raid Leader and Officer priorities (1-2) are left untouched
- Bench toggle writes priority 6 when benching; derives the correct priority from the player's role when un-benching
- Officer notes per player -- free-text, stored server-side, visible only in the officer dashboard

### Changed

- "Requests" nav tab renamed to "Received Item Requests" for clarity

---

## [1.6.0] - 2026-06-15

### Added

- BiS list URL submission built into the webapp -- raiders submit from their character profile (replaces the Google Form)
- Officers can open/close BiS submissions globally from the new "BiS Submissions" officer dashboard tab
- Officers can grant per-player BiS submission access from the raider's profile card, independent of the global toggle
- Per-player access is automatically revoked after the player submits
- Officer profile view: "Update BiS Link" form to set a player's BiS URL directly without the approval queue
- BiS Submissions tab: pending submissions listed as cards with Approve and Reject buttons; approving writes the URL to the Roster sheet
- Apps Script: setBisSubmissionsOpen, submitBiS, getPendingBiS, approveBiS, rejectBiS, updateBisLink, allowBisForPlayer, revokeBisForPlayer actions; bisSubmissionsOpen and bisAllowedPlayers included in buildPayload

### Changed

- Muted and dim text colors lightened (--text-muted: #c4bdb2, --text-dim: #aea9a0) for better readability on dark backgrounds
- Base font size increased to 18px with a comprehensive rem-scale bump across all small text
- Stat card number size reduced to 1.8rem; stat label to 0.8rem to prevent oversizing at new base
- Officer sidebar tab text reduced to 0.82rem

---

## [1.5.0] - 2026-06-15

### Added

- Raiders can mark BiS items as received outside of raid (M+, Great Vault, Crafted, Catalyst, World Drop) directly from their character profile
- Inline source picker form expands per item -- source required, notes optional
- Submissions go to a new "Self Received Requests" sheet with status Pending/Approved/Rejected
- Officer dashboard: new "Requests" tab lists all pending requests with Approve and Reject buttons
- Approving a request busts the roster cache and shows a gold source badge on the player's profile
- Apps Script: requestSelfReceived, getPendingRequests, approveRequest, rejectRequest actions; getSelfReceived included in buildPayload
- TODO(auth) markers in both Apps Script and JS indicate where Discord OAuth will bypass officer approval

### Notes

- Self-reported items are excluded from Loot Fairness -- that tab reflects RCLootCouncil raid distributions only

---

## [1.4.0] - 2026-06-15

### Added

- Season signup form -- multi-step flow (character/realm, class grid, spec/off-specs/role, Discord/notes, confirmation) accessible from the landing page
- Custom realm combobox with live filtering across all NA and OCE realms
- Off-spec checkboxes exclude whichever main spec is selected and update live on change
- Role selector shown only for hybrid classes (Death Knight, Demon Hunter, Druid, Evoker, Monk, Paladin, Priest, Shaman, Warrior)
- Officers can open/close signups from the Signups tab -- state persists server-side via Apps Script ScriptProperties and is reflected in the landing page CTA
- Submissions are written to a "Roster Responses" sheet (auto-created if missing)
- Officer Signups tab fetches and displays all submissions as cards, newest first
- Delete button on each submission card -- removes the row from the sheet and the card from the DOM without a full reload
- Clear Cache button in the officer dashboard toolbar
- Color-coded class and spec display on player profiles and the roster table

### Changed

- Apps Script write pattern established: GET-based `?action=...` JSONP calls handle all writes (`submitSignup`, `deleteSignup`, `setSignupsOpen`) -- no POST endpoint required

---

## [1.3.0] - 2026-06-14

### Added

- Officer view sidebar navigation — vertical nav replaces flat tab bar, sticky on desktop and collapses to horizontal row on mobile
- Stats bar at the top of the officer dashboard showing Raiders count, Avg Attendance, Items Distributed, and BiS Submitted ratio
- "Data as of HH:MM" timestamp in the officer toolbar showing when the roster was last fetched
- Attendance tab threshold slider — filter players at or below any attendance %, defaulting to 90%
- Priority tab item search — live filter across all items by name
- Collapsible priority sections — click any section header (Trinkets, Armor, Weapons, etc.) to collapse or expand
- Loot Fairness difficulty filter — All / Heroic / Mythic chips filter the bar chart and average line
- Average line marker on the Loot Fairness chart with a legend showing the roster average item count
- "Received (Heroic)" / "Received (Mythic)" badge on contested items for players who already got that item, with strikethrough styling
- Difficulty shown per item in player profile Items Received section
- Backend: `lootCounts` now includes `heroicCount`, `mythicCount`, and per-item `difficulty` field

### Changed

- Loot Fairness bars are now grouped by role (Tanks / Healers / Melee / Ranged / Bench) with coloured section headers
- Loot Fairness bars increased from 6px to 10px height
- Roster attendance column now shows a mini progress bar below the percentage
- Roster player avatars now use a solid 2px role-coloured border
- Search bars moved above filter chips on the roster tab for better flow
- "BiS Conflicts" tab renamed to "Contested Items"

---

## [1.2.0] - 2026-06-14

### Added

- Priority tab in the officer dashboard — full ranked list for every item, grouped by type (Trinkets, Armor by slot, Weapons, Jewelry)
- Player names in priority lists are role-coloured with a role badge (TANK / HEAL / MELEE / RANGED) to the right
- By Raid sort placeholder (disabled until raid source data is available)

---

## [1.1.0] - 2026-06-14

### Added

- Sort chips on the officer roster (Name / Attendance / Items) — clicking twice reverses order
- Player name search filters the roster live as you type
- BiS item search filters roster to players who have a specific item in their BiS list, with a player count badge
- Role filter chips on the officer roster (Tank / Healers / Melee / Ranged) — clicking a second time deselects
- CHANGELOG, CONTRIBUTING, PR template, issue templates, ROADMAP, .gitignore, and VS Code workspace settings

---

## [1.0.0] - 2026-06-14

### Added

- Raider view: character select, attendance bar, items received, BiS link, loot priority table
- Officer dashboard with password login (session-scoped)
- Roster tab: full player table with attendance, items received, BiS link status, trial/bench tags
- Roster filters: Low Attendance, No BiS Link, Trials Only, Bench Only
- Expandable player profiles inline in the officer roster
- BiS Conflicts tab: raid items sorted by how many players want them, with priority ranks
- Loot Fairness tab: bar chart of items received per player, coloured by role
- Attendance tab: players below 90% sorted lowest first with penalty dates
- 5-minute server-side cache via Google Apps Script with manual clear option
