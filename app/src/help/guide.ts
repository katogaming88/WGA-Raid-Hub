// The Help page's content (#1526, laid out by #1666): one page for everyone,
// with officer jobs under their own label. Steps name what the screen shows today.
// Pictures for each guide come from the screenshot script (#1526 part 2).

// Where a guide's "Take me there" goes, below the team or guild the sidebar
// points at. The Help page's own links only ever open guides (Kat,
// 2026-10-15); this button, inside a guide, is the one way off to the page.
export type Bases = { team: string; guild: string };
type Place = { label: string; to: (b: Bases) => string };

export type Guide = {
  id: string;
  topic: TopicId;
  title: string;
  officers?: boolean;
  // The one-line answer at the top of the guide.
  quick: string;
  place?: Place;
  // What the guide's picture shows, for anyone who can't see it; the picture
  // itself is app/public/help-shots/<id>.png, from `npm run help:shots`.
  picture?: string;
  // The steps with an orange marker on the picture; the step list uses the
  // same orange number for them. Kept in step with the picture's markers by a
  // browser test.
  marked?: number[];
  // Step 1 opens a page from the sidebar: a small picture of that part of
  // the sidebar with an orange 1 on the item. Guides that start from the
  // same item share one picture, help-shots/menu-<id>.png (Kat, 2026-10-15).
  menu?: MenuId;
  // A step happens in a pop-up: a picture of it open, help-shots/<id>-popup.png.
  popup?: string;
  // Pictures from Discord (#2295), each under the step it shows; the file is
  // app/public/help-shots/<file>.png, taken by hand (help:shots only takes the site).
  shots?: { step: number; file: string; alt: string }[];
  steps: string[];
};

export type MenuId = keyof typeof MENUS;

// The sidebar pictures, one per item, and what each shows.
export const MENUS = {
  'sign-in': 'Sign in with Battle.net, at the bottom of the sidebar',
  'my-profile': 'My profile in the sidebar',
  calendar: 'Calendar in the sidebar',
  'default-lineup': 'Default lineup under Calendar in the sidebar',
  roster: 'Roster in the sidebar',
  'officer-settings': 'Settings in the sidebar’s Officer menu',
  'officer-manage': 'Manage under Attendance in the sidebar’s Officer menu',
  'officer-import': 'Import under Loot in the sidebar’s Officer menu',
  'officer-reviews': 'Reviews under Loot in the sidebar’s Officer menu',
  'officer-reassign': 'Reassign under Loot in the sidebar’s Officer menu',
  'new-team': 'New team at the bottom of the team picker, open at the top of the sidebar'
};

export type TopicId = 'start' | 'loot' | 'raid' | 'gear' | 'discord';

export const TOPICS: { id: TopicId; title: string }[] = [
  { id: 'start', title: 'Getting started' },
  { id: 'loot', title: 'Wishlist and loot priority' },
  { id: 'raid', title: 'Raid nights and attendance' },
  { id: 'gear', title: 'Gear from outside the raid' },
  { id: 'discord', title: 'Discord commands' }
];

const PROFILE: Place = { label: 'My profile', to: (b) => `${b.team}/me` };

export const GUIDES: Guide[] = [
  {
    id: 'sign-in',
    topic: 'start',
    title: 'Sign in',
    quick: 'Sign in with Battle.net, then connect the Discord account you use in the guild.',
    menu: 'sign-in',
    marked: [1],
    steps: [
      'Choose Sign in with Battle.net at the bottom of the sidebar. On a phone, open the menu first.',
      'A card then asks you to connect your Discord. Your team roles and raid notifications come from Discord, so connect the account you use in the guild. It uses the Discord account you’re signed in to in this browser, so on Discord’s screen, check the name after “Signed in as” and press “Not you?” if it’s the wrong one.',
      'If you already used WGA Raid Hub with Discord, choose Already use WGA Raid Hub with Discord? so Battle.net joins that account instead of starting a new one.'
    ]
  },
  {
    id: 'apply',
    topic: 'start',
    title: 'Apply to a raid team',
    quick:
      'Open the guild’s apply link, pick a team, and send its short application. Your ticket with the officers opens in Discord.',
    place: { label: 'Join us', to: (b) => `${b.guild}/apply` },
    steps: [
      'Open the apply link a guild or one of its teams posted. If you’re already in the guild, it’s Join us in the sidebar. Each team shows when it raids in your own time zone, its progress and who it’s looking for. Pick what you play under I play to see which teams need you.',
      'Choose Apply on a team that uses the form. A team that says Open a Discord ticket instead takes people in its Discord: open the ticket and chat with its officers there.',
      'Sign in with Battle.net and pick the character you’d raid on. Its item level, Mythic+ score and logs fill in on their own; you don’t type them.',
      'Answer the questions. Anything marked optional can be skipped. If a recruiter sent you a link, Who sent you? is already filled in.',
      'Choose Send application. Discord then asks to “join servers for you”: that’s how you’re added to the team’s Discord, where your private ticket with the officers opens.',
      'Choose Open my ticket in Discord and say hi. Your application is already posted there. You can check where it stands, or withdraw it, under My applications.'
    ]
  },
  {
    id: 'recruiting-settings',
    topic: 'start',
    title: 'Set up recruiting',
    officers: true,
    quick:
      'Recruiting settings in the Officer menu say whether your team takes applications, what your apply page shows and what the bot does in Discord.',
    place: { label: 'Recruiting settings', to: (b) => `${b.team}/officer/recruiting/settings` },
    steps: [
      'Open Recruiting under the Officer menu, then Settings. Seven sections open one at a time; a tick on a heading means it is done.',
      'Recruiting: turn on Taking applications, and pick whether people fill in the form on Raid Hub or open a ticket in your Discord. Add the ticket link if it is a ticket.',
      'About the team, How you raid and What you ask for fill in your public apply page. Raid nights come from your schedule, so they never go out of date.',
      'Application questions: turn starter questions on or off, mark them Required, or choose Edit wording to say it your way (Reset to the starter wording puts it back), and add your own. Grey text is exactly what applicants see.',
      'Who you are looking for: add the specs you need and how much. High shows first and gets a Needs you tag when an applicant picks that role.',
      'Discord: pick what the bot does when someone applies. For a private ticket, pick the category tickets are made in, and give the WGA Raid Hub role Manage Channels, Send Messages, Embed Links, Attach Files and Read Message History on that category, plus Manage Roles on the role itself. Pick who can see tickets, and the timings.',
      'Choose Save settings. The bar stays at the bottom, greyed until something changes. See your apply page shows what applicants see.'
    ]
  },
  {
    id: 'recruits',
    topic: 'start',
    title: 'Work with recruits',
    officers: true,
    quick:
      'Recruits in the Officer menu lists everyone who applied or is trying out, where each one stands, and the buttons to move them along.',
    place: { label: 'Recruits', to: (b) => `${b.team}/officer/recruiting` },
    steps: [
      'Open Recruiting under the Officer menu, then Recruits. The tabs are Open, On trial, Joined, Declined and No reply, each with a count. The Recruits item shows how many are waiting on officers.',
      'Each row shows the character in its class colour, spec, item level (orange when under your minimum), best logs average and where it is at: Waiting on officers means they wrote last, Waiting on them means you did. A class your Who you are looking for list does not ask for is marked Not on your needs list.',
      'Choose a name to open their record beside the list: their numbers, links to their ticket, Warcraft Logs, Raider.IO and the Armory, their answers, what has happened so far, and any earlier applications to the guild.',
      'Officer notes are never shown to the applicant. Write one and choose Add note.',
      'Start a trial puts them on your roster as a Trial. On trial, the row says which day it is and when it ends, with Joined, Extend trial (it asks why) and Not joining. Decline closes the record, with a reason if you like. The same buttons are on the card in their ticket.'
    ]
  },
  {
    id: 'my-recruits',
    topic: 'start',
    title: 'Recruit for the guild',
    quick:
      'If the guild made you a recruiter, My recruits under You gives you your own links to send, shows who applied through them and lets you leave a note for the officers.',
    place: { label: 'My recruits', to: (b) => `${b.guild}/me/recruits` },
    steps: [
      'Open My recruits under You in the sidebar. It only shows for people the guild has made recruiters; an Owner or Admin switches that on with the settings icon beside their name on the Members tab.',
      'Your links has one link for each team taking applications, and Any team (guild page), for someone who hasn’t picked a team: it opens the guild page with every team. Choose Copy beside one and send it. Whoever applies through it is credited to you, whichever team they pick.',
      'People you sent lists each person who applied through your link: their spec, team, when they applied and where it is at. Waiting on officers means the officers owe them a reply. The line above says how many applied this month and how many joined.',
      'Choose Add a note under someone to tell their team’s officers what you learned, then Save note. It shows on their application and in their ticket card. The officers see your notes; the applicant never does.'
    ]
  },
  {
    id: 'create-guild',
    topic: 'start',
    title: 'Create your guild',
    officers: true,
    quick: 'Give your guild’s name, region and realm. Its first team is made at the same time, and you run both.',
    place: { label: 'Create your guild', to: () => '/new-guild' },
    picture: 'The Create your guild form, with its fields and the Create guild button marked.',
    menu: 'sign-in',
    marked: [1, 2, 3],
    steps: [
      'Sign in with Battle.net and connect your Discord.',
      'Fill in your guild’s name, region and realm. The first team’s name is optional: leave it empty and the team takes the guild’s name.',
      'Choose Create guild. New guilds can’t sign up yet; until they can, ask in the support Discord.'
    ]
  },
  {
    id: 'add-team',
    topic: 'start',
    title: 'Add a team to your guild',
    officers: true,
    quick: 'Guild officers choose New team at the bottom of the team picker and give it a name. You lead the new team.',
    place: { label: 'Guild settings', to: (b) => `${b.guild}/settings` },
    picture:
      'The Teams tab of Guild settings, with a team’s Rename button, an unlisted team and the arrows that move a team marked.',
    popup: 'The New team pop-up, with the team name box marked.',
    menu: 'new-team',
    marked: [1, 2, 3, 4, 5],
    steps: [
      'Open the team picker at the top of the sidebar and choose New team. Guild settings, under Guild in the sidebar, has the same button.',
      'Type the team’s name and choose Add team. You land on its home page as its team leader. Its address starts as a short code, like /t/q6v6gljx.',
      'To rename a team, archive it or bring it back, open Guild settings. Renaming leaves the address alone. Change address is there if you want a readable one, like /t/sandbox; the old address keeps working.',
      'Tick Unlisted to keep a team, like a test team, off the team picker and the guild’s pages for anyone not on it. People on it still see it, and it still opens by its address.',
      'Use the up and down arrows beside a team to change the order. The team picker and Join us list teams in the same order, and a new team goes last.'
    ]
  },
  {
    id: 'guild-members',
    topic: 'start',
    title: 'Manage your guild’s ranks',
    officers: true,
    quick:
      'The Members tab of Guild settings lists everyone in the guild, with a search box and a rank filter. The Owner changes ranks and hands the guild over.',
    place: { label: 'Members', to: (b) => `${b.guild}/settings/members` },
    picture:
      'The Members tab of Guild settings, with the settings icon beside a Member’s name and Hand over ownership marked.',
    popup: 'The settings icon’s list for a member, with a rank change marked.',
    marked: [1, 2, 3, 4],
    steps: [
      'Open Guild settings, under Guild in the sidebar, then the Members tab. The Owner and Admins can open it.',
      'Everyone in the guild is listed under their rank (Owner, Admin, Team Lead or Member) with their teams. Anyone on a team is a Member until the Owner promotes them. To find someone, type part of their name or a character name into Search, or pick a rank under Guild rank. Point at a name to see their Discord name and main and when they last signed in.',
      'The Owner changes someone’s rank with the settings icon beside their name: choose Make Admin, Make Team Lead or Make Member. It saves at once. Admins help run the guild; Team Leads can start teams of their own. Admins cannot change ranks. Owners and Admins also find Make recruiter there, which gives someone My recruits and their own links.',
      'To give the guild to someone else, the Owner chooses Hand over ownership at the bottom of the list, picks the new Owner and types their name to confirm. They become the Owner and you become an Admin; only the new Owner can undo it.'
    ]
  },
  {
    id: 'team-setup',
    topic: 'start',
    title: 'Set up your team',
    officers: true,
    quick:
      'Officer Settings › General holds your team’s Warcraft Logs page, raid night rules and invite link. Ranks and Rank Permissions are tabs beside it.',
    place: { label: 'Settings', to: (b) => `${b.team}/officer/settings` },
    picture: 'The General settings page, with the Warcraft Logs guild address marked.',
    marked: [1, 2],
    menu: 'officer-settings',
    steps: [
      'In the Officer menu, open Settings.',
      'On General, add your team’s Warcraft Logs page, then choose Save beside it. The invite link your raiders join with is further down the same page.'
    ]
  },
  {
    id: 'discord-setup',
    topic: 'start',
    title: 'Set up Discord for your team',
    officers: true,
    quick:
      'Add the WGA Raid Hub bot to your Discord server, then pick where it posts and who it pings on Settings › Discord.',
    place: { label: 'Discord settings', to: (b) => `${b.team}/officer/settings/discord` },
    steps: [
      'In the Officer menu, open Settings, then Discord.',
      'If another team in your guild already set up its server, it’s listed: choose Use this.',
      'For the guild’s first team, or a different server, add the bot: Discord opens, you pick the server and authorize it, and you come back here with it saved. You need Manage Server in that server. It’s fine if the bot is already there. Discord lists the bot as offline in the member list; that’s normal, it posts without staying connected.',
      'Choose each kind of post to pick its channel and, if you like, a role to ping. Send test message checks that the bot can post there. BoE finds and sales are the whole guild’s: a guild officer picks their channels in Guild settings, under BoE sales. The sims reminder, which tags raiders who need a sim, is set under Settings, Loot, on the Sims tab.',
      'Private channels: the bot only sees public channels on its own. For each private channel it posts in (or the category holding them), in Discord choose Edit Channel, then Permissions, add the WGA Raid Hub role, and turn on View Channel, Send Messages, Embed Links and Read Message History. The page marks any channel still missing one.',
      'Add a raid night post for each set of raid days that should post in its own channel, and set quiet hours if the bot should stay silent overnight.',
      'Under Once a raid has passed, choose whether the bot marks each raid’s post as finished, keeping it as a record, or deletes it. The weekly lineup post does the same once the week’s last raid has passed.'
    ]
  },
  {
    id: 'invite',
    topic: 'start',
    title: 'Invite your raiders',
    officers: true,
    quick: 'Make one invite link and post it in your Discord. Anyone who opens it joins the team.',
    place: { label: 'General settings', to: (b) => `${b.team}/officer/settings#invite-link` },
    menu: 'officer-settings',
    marked: [1],
    steps: [
      'In the Officer menu, open Settings. Invite link is on General, below your team’s basics.',
      'Choose how long the link lasts (or No expiry), then Generate link, and copy it into your Discord.',
      'Raiders who open it join the team, then claim their name on the Roster.',
      'If the link gets out, choose Reset link (the old one stops working) or Remove link.'
    ]
  },
  {
    id: 'claim',
    topic: 'start',
    title: 'Claim your spot on the roster',
    quick: 'Find your name on the Roster and choose Claim under it. Not there? Add yourself.',
    place: { label: 'Roster', to: (b) => `${b.team}/roster` },
    menu: 'roster',
    marked: [1],
    steps: [
      'Open the Roster and find your name.',
      'Choose Claim under it, then say yes if that’s you. If you are signed out, this signs you in with Battle.net first.',
      'If your name isn’t on the Roster, add yourself at the top of the page. Don’t claim someone else’s name: it takes their spot and their character.'
    ]
  },
  {
    id: 'wishlist',
    topic: 'loot',
    title: 'Set your wishlist',
    quick: 'Mark one item BiS for each gear slot. On a Loot priority team, only BiS picks get a priority number.',
    place: { label: 'My profile, Wishlist', to: (b) => `${b.team}/me/wishlist` },
    picture: 'The Wishlist tab: a gear slot chosen on the left, and BiS and Pass marks beside its items.',
    marked: [1, 2, 3],
    menu: 'my-profile',
    steps: [
      'Open My profile, then the Wishlist tab. If it says editing is closed, ask your team leader to turn on Wishlist editing in Settings, Season.',
      'Pick a gear slot, then mark one item BiS for it. Mark Pass on anything you would not take. Under each item is the boss or dungeon that drops it, BoE for a raid item no boss drops, or the profession that makes it and whether you need that profession to wear it.',
      'Click a mark again to clear it. On a team using Loot priority, only your BiS picks get a priority number. On a Wishlist team nobody gets a number: officers decide from your BiS and Sidegrade marks and your notes.'
    ]
  },
  {
    id: 'sims',
    topic: 'loot',
    title: 'Add your sim',
    quick: 'Paste a Raidbots droptimizer or QE Live upgrade report link on My profile’s Wishlist tab.',
    place: { label: 'My profile, Wishlist', to: (b) => `${b.team}/me/wishlist` },
    marked: [1],
    menu: 'my-profile',
    steps: [
      'Run a droptimizer on Raidbots for the raid, or the Upgrade Finder on QE Live if you heal. Copy the report’s address when it finishes.',
      'Open My profile, then the Wishlist tab (the Sims tab on a Loot council team). On a smaller window, choose Manage sims first. Paste the link and choose Add sim. A new sim replaces your one at the same difficulty and spec, so you can keep one for each spec you play. If your team uses more than one setup (for example Single target and Several targets), add a Raidbots sim for each; a sim that doesn’t follow your team’s sim settings is turned away with the reason.',
      'Each item shows its gain beside your marks, M for Mythic and H for Heroic. When your team’s rules say so (after a number of days, on a set day each week, or once your gear has gone up), the sim is out of date: greyed or hidden, as your team chose. Add a new one. Officers go by your sim for the spec you’re on the roster as; another spec’s gain shows greyed with its name.'
    ]
  },
  {
    id: 'priority',
    topic: 'loot',
    title: 'Check your priority and attendance',
    quick: 'My profile shows your place for every item you want, and your attendance below it.',
    place: PROFILE,
    picture: "My profile's Overview tab: the loot priority card, and the attendance card beside it.",
    marked: [1, 2, 3],
    menu: 'my-profile',
    steps: [
      'Open My profile.',
      'The Overview tab shows your loot priority, one row per item you want. On a Wishlist team it shows your BiS and Sidegrade marks instead, with no place in line.',
      'Below it are your attendance and any flagged nights, the raid nights that counted less than in full.'
    ]
  },
  {
    id: 'what-you-got',
    topic: 'loot',
    title: 'Find what you got',
    quick: 'My profile’s Loot tab lists every item you received this season, newest first.',
    place: { label: 'My profile, Loot', to: (b) => `${b.team}/me/loot` },
    picture: 'My profile’s Loot tab, with the tab and the list of items marked.',
    marked: [1, 2, 3],
    menu: 'my-profile',
    steps: [
      'Open My profile.',
      'Choose the Loot tab.',
      'Each row is an item you received this season, newest first. Raid drops show up once an officer imports the night’s loot.'
    ]
  },
  {
    id: 'received',
    topic: 'gear',
    title: 'Mark an item you got outside the raid',
    quick: 'Mark crafted, M+ or vault gear received from your loot priority list, so it stops counting.',
    place: PROFILE,
    picture: "The loot priority list on My profile, with an item's Mark received button marked.",
    popup: 'The Mark received pop-up, with its difficulty choice marked.',
    marked: [1, 2],
    steps: [
      'On the loot priority list in My profile, choose Mark received next to the item.',
      'Pick the difficulty and how you got it, then choose Mark received. This is only for gear from outside a guild raid: raid drops show up on their own after the loot import.',
      'Some are marked received right away and others go to an officer to review. The app tells you which.'
    ]
  },
  {
    id: 'rsvp',
    topic: 'raid',
    title: 'Say if you’re coming',
    quick: 'On the Calendar, pick the night and give your answer. Anything but Present needs a note.',
    place: { label: 'Calendar', to: (b) => `${b.team}/calendar` },
    menu: 'calendar',
    picture: 'A raid night’s Your answer box: the answers to choose from, the note, and Save.',
    marked: [1, 2, 3],
    steps: [
      'Open the Calendar and pick the raid night.',
      'Under Your answer, choose Present, Late, Leaving early, Tentative or Absent. On an optional night, choose Attending to say you’re in.',
      'Anything but Present needs a note for officers, so they know why. Then choose Save.'
    ]
  },
  {
    id: 'bench',
    topic: 'raid',
    title: 'See if you’re in or benched',
    quick: 'On a raid night in the Calendar, Your bosses tonight shows which bosses you’re in for.',
    place: { label: 'Calendar', to: (b) => `${b.team}/calendar` },
    picture: 'A raid night with the Your bosses tonight list marked: the bosses you sit out are crossed out.',
    marked: [1, 2],
    menu: 'calendar',
    steps: [
      'Open the Calendar and pick the raid night.',
      'Your bosses tonight lists every boss, with the ones you sit out crossed out. The line under it says whether it comes from the default lineup or your officers set it.',
      'If there’s no list, your team doesn’t plan that night boss by boss.'
    ]
  },
  {
    id: 'boss-groups',
    topic: 'raid',
    title: 'Plan who’s in for each boss',
    officers: true,
    quick: 'The Default lineup page holds the default group for each boss. Every raid night starts as a copy of it.',
    place: { label: 'Default lineup', to: (b) => `${b.team}/officer/groups` },
    picture: 'The Default lineup grid: a cell and the Save groups button marked.',
    marked: [1, 2, 3],
    menu: 'default-lineup',
    steps: [
      'In the sidebar, choose Default lineup, under Calendar. It needs a computer.',
      'Pick the plan at the top: Heroic (Normal nights use it too) or Mythic. Click a cell to put someone in a boss’s group or take them out, or click a name to do it for every boss at once. Needs a look lists anything short, such as a missing tank. Drag a boss’s heading, or use its ‹ › arrows, to set the order you pull them in; it is the same for Heroic and Mythic.',
      'Choose Save groups. Coming nights nobody has saved follow the new groups and order.'
    ]
  },
  {
    id: 'lineup',
    topic: 'raid',
    title: 'Swap people in and out for one night',
    officers: true,
    quick: 'The Tonight’s lineup tab on a raid night changes who’s in for each boss on that night only.',
    place: { label: 'Calendar', to: (b) => `${b.team}/calendar` },
    picture: 'The Tonight’s lineup tab on a raid night: the tab, a cell in the grid and Save marked.',
    marked: [1, 2, 3, 4],
    menu: 'calendar',
    steps: [
      'Open the Calendar and pick the raid night.',
      'Choose the Tonight’s lineup tab. It works on a phone too. Every night starts from the default lineup, however far out it is. On a Heroic into Mythic night, the Lineup switch shows the Heroic or the Mythic half.',
      'Click a cell to put someone in or sit them out for that boss. Click a name to do it for every boss. The ⇄ on a cell picks another of their characters or another spec for that boss, and the ⇄ beside a name does it for every boss they’re in for. On a computer, drag a boss’s heading, or use its ‹ › arrows, to change the order you pull them in. Drag a raider’s name, or use its ▲ ▼ arrows, to move them up or down within their role; it saves at once for the whole team, and Sort A–Z in the role’s heading puts it back. The sliders button under a boss sets what it needs (tanks, healers, melee, ranged), saved at once for every night.',
      'Choose Save. It changes that night only; the default lineup is changed on the Default lineup tab.'
    ]
  },
  {
    id: 'attendance',
    topic: 'raid',
    title: 'Mark attendance',
    officers: true,
    quick:
      'Attendance comes in from Warcraft Logs every hour. Set anything under Needs a look, and the scores go into loot priority on their own.',
    place: { label: 'Manage attendance', to: (b) => `${b.team}/officer/attendance` },
    picture:
      'The Manage attendance page: Refresh now, the raid night picker, and Commit Attendance Scores, marked in order.',
    marked: [1, 2, 3, 4],
    menu: 'officer-manage',
    steps: [
      'In the Officer menu, open Attendance.',
      'The site reads Warcraft Logs every hour. To bring a raid in sooner, choose Refresh now.',
      'Set a status for anyone listed under Needs a look, or pick a night and change it there. Use Exclude Report for a log that wasn’t a real raid night.',
      'Once nothing needs a look, the scores go into loot priority on their own. To send them sooner, choose Commit Attendance Scores (Commit anyway while something still needs a look), then Yes, Commit.'
    ]
  },
  {
    id: 'set-priority',
    topic: 'loot',
    title: 'Set the loot priority order',
    officers: true,
    quick:
      'Build every item’s order in one go, check each one, and save it. Raiders and the in-game loot window follow the saved order.',
    place: { label: 'Loot priority', to: (b) => `${b.team}/officer/priority` },
    steps: [
      'In the Officer menu, open Loot, then Priority. On a Wishlist team this page lists who wants each item, with their marks and notes, and there is no order to set: only the last step applies.',
      'Pick Heroic or Mythic at the top. Each has its own orders.',
      'Open the Unmanaged tab. It lists the items with no order yet. Choose Build every Heroic order (or Mythic). It builds a suggested order for each one: rare items first, then weapons, trinkets and tier, with the first spots spread between raiders. Nothing is saved yet.',
      'Choose Review on an item. Drag raiders to change the order, or lock one to a spot so a new suggestion keeps them there. Suggest order runs the suggestion again for that item.',
      'Choose Save priority. Items you haven’t saved yet are marked Not saved, and the page counts the orders still waiting.',
      'To bring the orders into the game, choose Generate Heroic string (or Mythic), copy it, and paste it into the addon’s Import box in game.'
    ]
  },
  {
    id: 'import-loot',
    topic: 'loot',
    title: 'Import the night’s loot',
    officers: true,
    quick:
      'Export the night’s loot from RCLootCouncil in game, paste it into Import, and the awards go on each raider.',
    place: { label: 'Import loot', to: (b) => `${b.team}/officer/import` },
    picture: 'The Import loot page: the paste box and the Import button, marked in order.',
    marked: [1, 3, 4],
    menu: 'officer-import',
    steps: [
      'In the Officer menu, open Loot, then Import.',
      'In game, open RCLootCouncil, choose Export, then JSON, and copy what it shows.',
      'Paste it into the RCLootCouncil JSON box. You can paste several nights at once: awards already on file are skipped.',
      'Choose Import. Anything left out, such as toys, recipes and dungeon drops, is listed under Left out of the last import with the reason. Past imports lists each import, season by season.'
    ]
  },
  {
    id: 'reviews',
    topic: 'loot',
    title: 'Clear waiting reviews',
    officers: true,
    quick:
      'Items raiders say they got outside the raids wait here. Approve one and it counts as received; the raider is told either way.',
    place: { label: 'Reviews', to: (b) => `${b.team}/officer/reviews` },
    picture: 'The Reviews page: a waiting item, with its Approve and Reject buttons marked.',
    marked: [1, 2, 3, 4],
    menu: 'officer-reviews',
    steps: [
      'In the Officer menu, open Loot, then Reviews.',
      'Under Waiting for review, each line is an item a raider says they got outside the team’s raids, such as the Great Vault. Use Season at the top to look at another season.',
      'Choose Approve and the item counts as received.',
      'Or choose Reject, write a reason if you want to (the raider sees it), and choose Reject again. Decided, below, lists what has been decided, and a decision can be deleted from there.'
    ]
  },
  {
    id: 'reassign-loot',
    topic: 'loot',
    title: 'Fix a drop given to the wrong person',
    officers: true,
    quick:
      'Find the item or the raider who has it on file and move it to the right raider. Everywhere received items show follows.',
    place: { label: 'Reassign loot', to: (b) => `${b.team}/officer/reassign` },
    picture: 'The Reassign loot page: the search box and the raiders by role, marked in order.',
    marked: [1, 2, 3],
    menu: 'officer-reassign',
    steps: [
      'In the Officer menu, open Loot, then Reassign.',
      'Type the item or the raider in Find a raider or an item.',
      'Choose the raider who has it on file. Their loot for each season appears; or search for the item and its matches are listed.',
      'Choose Reassign beside the item, pick who it goes to under Give it to, and choose Reassign again.',
      'The change shows everywhere received items show, and the move is listed under Past reassignments.'
    ]
  },
  {
    id: 'discord-basics',
    topic: 'discord',
    title: 'Use the bot’s commands',
    quick:
      'Type / in your guild’s Discord and pick a WGA Raid Hub command. Only you see the answer, unless the command posts something for the channel.',
    shots: [
      { step: 1, file: 'discord-help', alt: 'The /help answer: your team’s channels and the commands you can use.' }
    ],
    steps: [
      'Type / in any channel the bot can see, then the command, such as /raider me. /help lists the commands you can use and where your team’s posts go.',
      'Fill in the boxes Discord shows, then press Enter. +1 more or +3 more holds the optional ones.',
      'The team box only matters when you are on more than one team in this Discord. Leave it empty otherwise.',
      'If a command is missing, reload Discord: Ctrl+R on a computer, or close and reopen the app on a phone. Discord keeps the old list until then.',
      'The /officer commands show only to people with Manage Server in Discord, unless a server admin opens them to more roles. Raid Hub still checks your rank on each one.'
    ]
  },
  {
    id: 'cmd-raider-me',
    topic: 'discord',
    title: '/raider me: your setup at a glance',
    quick: 'Shows your wishlist, sims, season signup and items received, with buttons to fix them.',
    shots: [
      {
        step: 2,
        file: 'discord-me-1',
        alt: 'The answer: wishlist, sims, season signup and items received, with two buttons.'
      }
    ],
    steps: [
      'Type /raider me and press Enter.',
      'Wishlist says whether any slot still lacks a BiS pick. Sims, Season signup and Items received follow.',
      'Choose Fix my wishlist or Open my profile to go to the site.'
    ]
  },
  {
    id: 'cmd-raider-schedule',
    topic: 'discord',
    title: '/raider schedule: your next raid nights',
    quick: 'Lists your team’s raid nights for the next two weeks and what you have answered for each.',
    shots: [{ step: 2, file: 'discord-schedule-1', alt: 'The answer: the next raid nights and your answer for each.' }],
    steps: [
      'Type /raider schedule and press Enter.',
      'Each night shows its time in your own time zone and your answer. You count as Present unless you said otherwise; an optional night has no answer until you give one.',
      'To change an answer, use the raid night’s signup post in Discord or the Calendar on the site.'
    ]
  },
  {
    id: 'cmd-raider-leave',
    topic: 'discord',
    title: '/raider leave: set or end your leave',
    quick: 'Away for a while? Set your leave and those raid nights fill in as Extended Leave. Officers are told.',
    shots: [
      { step: 1, file: 'discord-leave-1', alt: 'The answer when you have no leave set, with Set leave.' },
      { step: 2, file: 'discord-leave-2', alt: 'The Set leave box: from, until and why.' },
      { step: 3, file: 'discord-leave-3', alt: 'The saved leave, with Change dates and Cancel leave.' }
    ],
    steps: [
      'Type /raider leave and press Enter. It shows your leave, if you have one.',
      'Choose Set leave. Give the date you leave, the date you are back if you know it, and why.',
      'To change it, run the command again and choose Change dates.',
      'Back early? Choose End leave now, or Cancel leave if it has not started. The next night counts as normal.'
    ]
  },
  {
    id: 'cmd-raider-received',
    topic: 'discord',
    title: '/raider received: mark an item you got',
    quick: 'Got an item outside the guild’s raids? Mark it received so it stops counting as something you need.',
    shots: [
      { step: 1, file: 'discord-received-1', alt: 'The item box, listing wishlist items.' },
      { step: 2, file: 'discord-received-2', alt: 'The from box: Great Vault, M+, Crafted and more.' },
      { step: 3, file: 'discord-received-3', alt: 'The track box: Mythic 9/6, Mythic, Heroic, Champion.' },
      { step: 4, file: 'discord-received-4', alt: 'The answer: marked received, and it is on your profile.' },
      { step: 5, file: 'discord-received-5', alt: 'The answer for an item already marked.' }
    ],
    steps: [
      'Type /raider received and pick the item. Your wishlist shows first; type to search every item this season.',
      'Pick how you got it.',
      'Pick the track, then press Enter.',
      'Only you see the answer. Some items count at once; others wait for an officer to check them.',
      'An item you already marked at that track is not added twice.'
    ]
  },
  {
    id: 'cmd-raider-sim',
    topic: 'discord',
    title: '/raider sim: add a sim',
    quick: 'Paste a Raidbots droptimizer or QE Live report so officers can see your upgrades.',
    shots: [
      { step: 2, file: 'discord-sim-1', alt: 'The link box with a Raidbots address pasted in.' },
      { step: 3, file: 'discord-sim-2', alt: 'The answer: sim saved, with the biggest upgrades.' },
      { step: 4, file: 'discord-sim-3', alt: 'The answer for a report run on another character.' }
    ],
    steps: [
      'Run your droptimizer on the character you raid with, and copy the finished report’s address.',
      'Type /raider sim, paste the address in link, and press Enter.',
      'The answer lists your biggest upgrades and how long the sim counts. A sim for a spec other than your roster spec is saved for information only.',
      'A report run on another character is turned down.'
    ]
  },
  {
    id: 'cmd-boe-found',
    topic: 'discord',
    title: '/boe found: report a BoE',
    quick: 'Found a BoE? Report it before you put it in the guild bank, so the sale and your cut are tracked.',
    shots: [
      { step: 1, file: 'discord-boe-1', alt: 'The item box, listing this season’s BoEs.' },
      { step: 2, file: 'discord-boe-2', alt: 'The track box: Champion, Hero, Myth.' },
      { step: 3, file: 'discord-boe-3', alt: 'The rank box, 1/6 to 6/6.' },
      { step: 4, file: 'discord-boe-4', alt: 'The optional boxes: character, donate, note, team.' },
      { step: 5, file: 'discord-boe-5', alt: 'The answer: reported, and you get your cut when it sells.' },
      { step: 5, file: 'discord-boe-6', alt: 'The post the BoE managers see.' }
    ],
    steps: [
      'Type /boe found and pick the item from this season’s BoEs.',
      'Pick its track.',
      'Pick its upgrade rank.',
      'Optional: character, when it wasn’t the one on your team; donate, to give your cut to the guild; and a note for the BoE managers.',
      'Press Enter. It goes on the BoE page, and the BoE managers see a post. Then put the item in the guild bank.'
    ]
  },
  {
    id: 'cmd-mplus-start',
    topic: 'discord',
    title: '/mplus start: start an M+ group',
    quick: 'Start a group your team can ask to join, without leaving Discord.',
    shots: [
      { step: 1, file: 'discord-mplus-1', alt: 'The day box: Today, Tomorrow and the coming dates.' },
      { step: 2, file: 'discord-mplus-2', alt: 'The time box, in half hours.' },
      { step: 3, file: 'discord-mplus-3', alt: 'The dungeon box, listing this season’s dungeons.' },
      { step: 4, file: 'discord-mplus-4', alt: 'A note typed in the note box.' },
      { step: 4, file: 'discord-mplus-character', alt: 'The character box, listing your characters on the team.' },
      { step: 5, file: 'discord-mplus-5', alt: 'The answer: your group is up, with the reminder menu.' },
      { step: 6, file: 'discord-mplus-6', alt: 'The bot’s first direct message.' }
    ],
    steps: [
      'Type /mplus start. In day, pick from the list or type one, such as Sat or Dec 30.',
      'In time, pick one or type one, such as 8pm.',
      'Give the key level, and pick a dungeon if you have one in mind.',
      'Optional: a range up to a second key level, who you still need, your role, an armor type, a note and which character.',
      'Press Enter. The answer has a menu for when the bot reminds you, and a link to accept or decline people.',
      'The reminder comes as a direct message. If it can’t reach you, turn on Direct Messages in the server’s Privacy Settings.'
    ]
  },
  {
    id: 'cmd-mplus-find',
    topic: 'discord',
    title: '/mplus find: join an M+ group',
    quick: 'Lists your team’s coming M+ groups, with a button to ask to join each one with room.',
    shots: [
      { step: 1, file: 'discord-mplus-find', alt: 'The answer: one open group, its time, key and who is in it.' }
    ],
    steps: [
      'Type /mplus find and press Enter. Each group shows its time, dungeon and key, who it needs, who is in it and the leader’s note.',
      'Choose Ask to join on the group you want.',
      'Pick which character and role you would bring.',
      'The leader accepts or declines on the site. The menu under the answer sets when the bot reminds you.'
    ]
  },
  {
    id: 'cmd-officer-nudge',
    topic: 'discord',
    title: '/officer nudge-missing: chase missing wishlists',
    officers: true,
    quick: 'Sends a direct message to every raider missing a wishlist or a BiS pick on it.',
    shots: [
      { step: 2, file: 'discord-nudge-2', alt: 'The reminder a raider gets, listing the missing slots.' },
      { step: 3, file: 'discord-nudge-1', alt: 'The answer: who was messaged and who was skipped.' }
    ],
    steps: [
      'Type /officer nudge-missing and press Enter. You need the Manage loot and View loot permissions on the team.',
      'Each of those raiders gets a message saying what is missing, with a link to fix it.',
      'The answer lists who was messaged, who was skipped because they were messaged in the last 24 hours, and who could not be reached.'
    ]
  },
  {
    id: 'cmd-officer-signups',
    topic: 'discord',
    title: '/officer missing-signups: who hasn’t signed up',
    officers: true,
    quick: 'Lists who on the roster hasn’t signed up for the coming season, by role.',
    shots: [
      {
        step: 2,
        file: 'discord-signups-1',
        alt: 'The answer: who has not signed up, by role, with DM them a reminder.'
      }
    ],
    steps: [
      'Type /officer missing-signups and press Enter. You need permission to manage the team’s signups, and signups have to be open.',
      'Read the list: Tanks, Healers and DPS.',
      'Choose DM them a reminder to message them. Anyone reminded in the last 24 hours is skipped.'
    ]
  },
  {
    id: 'cmd-officer-invite',
    topic: 'discord',
    title: '/officer invite: post your invite link',
    officers: true,
    quick: 'Posts your team’s invite link in the channel you are in.',
    shots: [{ step: 2, file: 'discord-invite-1', alt: 'The invite link posted in a channel.' }],
    steps: [
      'Go to the channel where the link should appear.',
      'Type /officer invite and press Enter. You need permission to edit the team’s roster.',
      'If the team has no link, make one on Settings, then Invite link, and run it again.'
    ]
  },
  {
    id: 'cmd-officer-lineup',
    topic: 'discord',
    title: '/officer post lineup: post the boss lineup',
    officers: true,
    quick: 'Posts a raid night’s boss lineup to your lineup channel right away.',
    shots: [
      { step: 3, file: 'discord-lineup-1', alt: 'The answer: the lineup was posted.' },
      { step: 3, file: 'discord-lineup-2', alt: 'The lineup post in the channel, with Open the lineup.' }
    ],
    steps: [
      'Type /officer post lineup. You need permission to edit the team’s raid schedule.',
      'Leave date empty for the next raid night, or type one as YYYY-MM-DD.',
      'Press Enter. The lineup goes to the channel picked on Settings, then Discord, under Weekly lineup.'
    ]
  }
];

export const guideById = (id: string) => GUIDES.find((g) => g.id === id)!;

// The raid week (#1526, Kat's pick from the mockups; #1666): what to do, in the
// order it comes up. A job is a guide's id, shown under the guide's own title
// and for officers if the guide is.
export type WeekJob = string;

export const WEEK: { title: string; jobs: WeekJob[] }[] = [
  { title: 'First time here', jobs: ['sign-in', 'claim'] },
  {
    title: 'Before raid',
    jobs: ['rsvp', 'wishlist', 'priority', 'set-priority', 'boss-groups', 'reviews']
  },
  { title: 'Raid night', jobs: ['bench', 'lineup'] },
  {
    title: 'After raid',
    jobs: ['what-you-got', 'received', 'import-loot', 'reassign-loot', 'attendance']
  }
];

export const isOfficerJob = (job: WeekJob) => guideById(job).officers === true;

// How Loot priority works: one line with four stops.
export const LOOT_FLOW: { who: string; title: string; text: string }[] = [
  { who: 'Raider', title: 'Marks BiS on their wishlist', text: 'One item per slot. Pass on what they would not take.' },
  {
    who: 'The Hub',
    title: 'Works out the priority order',
    text: 'From attendance and performance, plus tier pieces worn when the drop is tier.'
  },
  {
    who: 'Officers, raid night',
    title: 'Award the drop',
    text: 'The priority order shows in the in-game loot window.'
  },
  {
    who: 'Officers, after raid',
    title: 'Import, and it’s received',
    text: 'The night’s loot is imported and that slot comes off the raider’s list.'
  }
];

// Bringing a guild here: step 1 is for everyone, the rest for whoever runs
// the guild. Each step names the guide it opens.
export const SETUP: { title: string; text: string; guide: string }[] = [
  { title: 'Sign in with Battle.net', text: 'Then connect your Discord.', guide: 'sign-in' },
  { title: 'Create your guild', text: 'Name, realm, and your first team.', guide: 'create-guild' },
  {
    title: 'Add your other teams',
    text: 'More than one raid team? New team, at the bottom of the team picker.',
    guide: 'add-team'
  },
  {
    title: 'Set up your team',
    text: 'Warcraft Logs guild and raid night rules, in officer Settings.',
    guide: 'team-setup'
  },
  { title: 'Bring in your people', text: 'Send one invite link; raiders claim their name.', guide: 'invite' },
  { title: 'Set up loot', text: 'Wishlists and the priority rules.', guide: 'wishlist' }
];

// Guild setup guides that aren't a step of their own.
export const SETUP_ALSO = ['guild-members', 'discord-setup'];

export const QUESTIONS: { q: string; a: string }[] = [
  {
    q: 'Why do I need to connect both Battle.net and Discord?',
    a: 'Battle.net is how you sign in, and it brings your characters with it, so nobody types them in by hand. Discord is how your team knows you, and the bot needs it to reach you: your team roles and raid notifications come through Discord, and the bot only sends you a direct message when something needs you. Once both are connected, either one signs you in to the same account.'
  },
  {
    q: 'Why am I not first for an item I marked BiS?',
    a: 'On a team using Loot priority, your place comes from attendance, performance (damage dealers only) and the tier pieces you still need (only for actual tier pieces). Someone above you is ahead on one of those. Some teams rank tanks, healers and damage dealers each against their own role, then share the spots by how many of each want the item. Officers can also give a drop out of order, for example to spread loot around.'
  },
  {
    q: 'I got an item last night. Why is it still on my list?',
    a: 'It comes off once an officer imports the night’s loot. Officers: check Loot, Import, and if it went to the wrong character, fix it in Loot, Reassign.'
  },
  {
    q: 'Why isn’t my attendance 100%?',
    a: 'Each raid night since you joined counts by how you were marked, as the percentage your team’s officers set for each mark. Depending on how your team has set them up, being absent, or late with or without notice, can bring it down. Every night that counted less than in full is listed under Flagged nights on My profile. If one looks wrong, ask an officer.'
  },
  {
    q: 'Why is the item I marked received showing as waiting?',
    a: 'Some items go to an officer to check before they count. Officers find them in Loot, Reviews.'
  },
  {
    q: 'Can my guild use this if we’re not We Go Again?',
    a: 'Not yet. If you’d like to use it for your guild, ask in the support Discord.'
  }
];

// The guides for the page at `pathname` (#1972): those whose "Take me there"
// is that page, or the nearest page above it (a profile tab, a settings
// section). The longest match wins, so no page keeps its own list.
export function guidesFor(pathname: string, base: Bases): Guide[] {
  const path = pathname.replace(/\/+$/, '');
  let best = 0;
  const found: Guide[] = [];
  for (const g of GUIDES) {
    if (!g.place) continue;
    const to = g.place.to(base).split('#')[0] ?? '';
    if (path !== to && !path.startsWith(to + '/')) continue;
    if (to.length > best) {
      best = to.length;
      found.length = 0;
    }
    if (to.length === best) found.push(g);
  }
  return found;
}
