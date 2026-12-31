# The new app's preview

The rebuilt WGA Raid Hub (`app/`, #1109) is the site at wgaraidhub.com since the January cutover (#1105). The same build also goes to a private preview address:

**https://wga-raid-hub-app.pages.dev**

It is not linked from anywhere, and only people on an allow list can open it.

## Who can open it, and what a tester needs

Cloudflare Access sits in front of the preview. A tester does **not** need a Cloudflare account. They need:

1. **An email address on the allow list** (see below).
2. **Battle.net or Discord**, to sign in to the app itself once they are past Cloudflare, the same logins as the live site.

What a tester sees:

1. They open the preview and Cloudflare asks for their email.
2. Cloudflare emails them a 6-digit code. It only sends one to an address on the list; anyone else never gets a code.
3. After the code, they are in for **one week** before Cloudflare asks again.
4. Inside the app, they sign in with Battle.net (or Discord) at the bottom of the sidebar.

> **The preview uses the live database.** It reads and writes the same data as wgaraidhub.com. Today its RSVP, wishlist, main-swap and calendar buttons are real actions, and the officer tools that follow will be too (#1185).

**Test anything that writes to the database on the Sandbox team, not a real one.** The guild test before cutover runs entirely there (#1347, #1657).

## The Sandbox team

A team in We Go Again made for testing. Testers can press every button on it without touching Phoenix, Hellfire Rollers, Immolation or Wrathless. It is made and filled through the site, the way an officer would, so each step is also a test of that page.

### Making it

1. Sign in as a guild officer of We Go Again. Open the team picker and choose **New team**, named `Sandbox`. You become its team leader.
2. **Guild → Guild settings → Teams**: tick **Unlisted** on Sandbox. It drops off the team picker and the guild's pages for anyone not on it, and out of "Also on" on real teams. Its address still opens it. The live site never shows it at all: its team list is fixed in code.
3. Fill it as an officer would: paste a real RCLootCouncil export into **Import loot**, add people on the **Roster**, and set the season and calendar under **Settings**.
4. If it gets wrecked, archive it on the Teams list and make a new one the same way. There is no reset script.

### Adding a tester

1. Add their email to the Cloudflare allow list (next section).
2. Send them the Sandbox's invite link (**Settings → Invite link** on the Sandbox). They join with their real characters, as raiders.
3. **Officer testers only:** make them an officer of the Sandbox, never a guild officer, site admin or officer of a real team. The app cannot do this yet; team ranks on the Roster arrive with #1651. Until then a site admin does it in the Supabase dashboard: **Table Editor → team_members**, find the tester's row for the Sandbox's team id, and set `role` to `officer`.
4. Tell them to stay on the Sandbox. The preview shows every team since the switch (below).

### What keeps the real teams safe

- **Every team shows (#1105):** until the switch, the preview's build set `VITE_PREVIEW_TEAMS: sandbox` (#1676) and testers saw only the Sandbox. The site and the preview are the same build now, so nothing hides a real team, and what someone can change is decided by their own ranks, as on the site.
- **Discord:** the Sandbox has no `team_discord_config` row, so the bot posts nothing for it. To see its posts, add a row by hand that points at a test channel (until Settings → Discord, #994). Never copy a real team's channels into it.
- **Cross-team reads:** "Also on" and earlier-character loot counts leave unlisted teams out (#1643). Loot counts already stay inside one team.
- **BoE:** sales are guild-wide, not per team, so testers don't see the BoE page on the preview. A site admin testing it should read only, or report one made-up find and delete it afterwards.
- **Not covered:** a bug in a shared database function, a table no single team owns, or a real officer testing on their own account can still reach real data (#1185). The Sandbox makes the common mistakes harmless; it is not a guarantee.

## Adding or removing a tester

In the Cloudflare dashboard, open **Cloudflare One** (Zero Trust):

1. **Access controls → Policies → Kat and Testers**.
2. Under **Include → Emails**, add or remove the address. Save.

Removing someone from the list stops new sign-ins right away. A session they already have lasts until its week is up; to end it sooner, revoke it under **Team & Resources → Users**.

**Seats:** the Zero Trust Free plan allows 50 seats. Everyone who signs in through Access counts as one, Kat included. Remove testers who are done, and free their seat under **Team & Resources → Users** if the count gets close.

## How it is set up

| Piece | Where | What it is |
| --- | --- | --- |
| The deploy | `.github/workflows/deploy.yml`, job `cloudflare` | Every merge to `main` builds `app/` once, after the migrations and functions, and uploads it to the Cloudflare Pages project `wga-raid-hub` (wgaraidhub.com) and then to `wga-raid-hub-app` (the preview). Uses the existing `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. |
| The lock | Cloudflare One → Access controls → Applications → **WGA Raid Hub preview** | A self-hosted application covering two addresses: `wga-raid-hub-app.pages.dev` and `*.wga-raid-hub-app.pages.dev`. The wildcard matters: every deploy also gets its own address (`<hash>.wga-raid-hub-app.pages.dev`), and without it those would be open. Login method: One-time PIN. Plan: Zero Trust Free. |
| Sign-in return | Supabase dashboard → Authentication → URL Configuration → Redirect URLs | `https://wga-raid-hub-app.pages.dev/**`, so Battle.net and Discord sign-in come back to the preview. |
| Battle.net sign-in | Supabase (hosted), custom provider `custom:battlenet` | Added through the auth admin API, type `oauth2` (not `oidc`: Blizzard's signing key format breaks Supabase's OIDC check). Manual identity linking is switched on. See the 2026-09-14 entry in `docs/database-decisions.md`. |
| Error reporting | The app's Sentry project (Kat's account); `VITE_SENTRY_DSN` in `app/.env.production`; code in `app/src/lib/sentry.ts` | Every failed read or write, and any error the page throws, is sent to Sentry with where it happened. It runs on the preview and production builds, never on a local dev server (no DSN there). A report carries the signed-in account id and nothing else about the person: addresses lose their query and fragment, and no cookies or request headers go. The DSN is public by design. Free plan: 5,000 errors a month. The deploy build uploads source maps (org `katorri`, project `javascript-react`, the `SENTRY_AUTH_TOKEN` repository secret, an organization token from Sentry's Developer Settings) and deletes them afterwards; without the secret, traces are minified. A failed upload warns and does not stop the deploy. |
| Tests | `tests/browser-app/`, run by the App workflow on every PR and every merge to `main` | Accessibility, reflow, focus and reduced motion on the built app. `npm run test:app-browser` after `cd app && npm run build`. |

Signing in needs no Battle.net or Discord app setting for the preview: both send people back to Supabase, and Supabase sends them on to the preview. Two pages go to Discord without Supabase, through the bot's own app, so each address they come back to is listed there (Discord Developer Portal → the bot's app → OAuth2 → Redirects), exactly as written: `<site>/apply/discord` (an applicant joining the server, #1540) and `<site>/discord/server` (adding the bot from Settings › Discord, #1728). A new site address needs both added.

## Security headers

`app/public/_headers` gives every page its security headers (#1412), and Cloudflare Pages reads it at deploy. A content policy lists the sites the app may load scripts, styles and frames from, and connect to. A load from anywhere else is refused.

The policy is **enforced** (#2164): the browser refuses a load from anywhere not on the list, and still reports it to Sentry (the issue list's filter `event.type:csp`). It ran report-only first, and a week of reports showed nothing from the app's own pages. If the policy ever breaks a page, rename the header back to `Content-Security-Policy-Report-Only` while the list is fixed.

A new outside site the app fetches or frames has to be added to the policy in the same change: `tests/ci/app-headers.test.js` fails until it is. Changing either inline script in `app/index.html` also changes its hash, and that test names the hash it expects. The browser suite serves the built app with the policy enforced, so a page that breaks it fails there.

## Going back to the old site

The old site's files stay at the root of the repo for at least one raid week after the switch (#1105).

1. **Right away:** Cloudflare dashboard -> Workers & Pages -> `wga-raid-hub` -> Deployments, find the last deployment from before the switch, and choose **Rollback to this deployment**. The old site is back at wgaraidhub.com in seconds. The next merge to `main` would put the new app back, so hold merges. Signed-out visitors see nothing on the old site until the guild's tables are open again: Kat runs the SQL in PR #2377 for that.
2. **To keep it there:** merge a PR that undoes PR #2377, **but keep its migration file**. Production has already applied it, and the deploy stops if a file it applied is missing. Ship the SQL that opens the tables as a new migration in the same PR. The next deploy publishes the old site again, on wgaraidhub.com and on the github.io address.

The old site is partly wrong after the data conversions, and signed-out visitors see nothing on it until the tables are open again (#1699; accepted, Kat 2026-12-05).

## When something goes wrong

**Sign-in with Battle.net lands on the old GitHub Pages site instead of the preview.**
The preview address is missing from Supabase's Redirect URLs, so Supabase fell back to its Site URL. Add `https://wga-raid-hub-app.pages.dev/**` (see the table). If the person got past the Battle.net login first, check for a stray account (next item).

**A stray, empty account.**
Pressing Battle.net before that login is attached to someone's real account makes a new, empty account. In the app, the "Already use WGA Raid Hub with Discord?" button removes it and connects Battle.net to their real account. To clear one by hand: Supabase dashboard → Authentication → Users, sort by newest, and delete a user whose only provider is Battle.net and that has no email. Nothing else points at such an account, so deleting it loses nothing.

**"That Battle.net account is already connected to a different login."**
That Battle.net login is attached to another account on the site, often a second account the same person made. Find both under Authentication → Users and delete the one that has nothing on it (Battle.net only, no email), then connect again.

**The preview opens without asking for an email.**
Access is not covering that address. Check the application's destinations include both the plain address and the `*.` wildcard.

**Nothing shows up in Sentry.**
Check that `VITE_SENTRY_DSN` is still in `app/.env.production` (a build without it reports nothing, silently), that the deploy ran, and that the reader is not running an ad blocker, which blocks Sentry's address. A local dev server never reports.

**The preview still shows old code.**
The `Upload to the preview` step of the `Deploy the site` job in the latest Deploy run shows whether the upload happened. A failed preview upload does not turn the run red. A merge only reaches the preview after its migrations and functions deploy.
