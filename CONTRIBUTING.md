# Contributing to WGA Raid Hub

## Workflow

1. Pick an issue from the [issue tracker](https://github.com/katogaming88/WGA-Raid-Hub/issues) or create one first
2. Branch off `main`: `git checkout -b <type>/<short-description>`
   - Types: `feat`, `fix`, `refactor`, `style`, `chore`, `docs`
   - Example: `feat/filter-by-role`
3. Make your changes, then open a pull request against `main`
4. Reference the issue in your PR description (e.g. `Closes #12`)

## Branch naming

| Type | When to use |
|------|-------------|
| `feat/` | New feature or roadmap item |
| `fix/` | Bug fix |
| `refactor/` | Code restructure with no behaviour change |
| `style/` | Visual or layout changes only |
| `chore/` | Config, tooling, project setup |
| `docs/` | Documentation only |

## Versioning

This project follows [Semantic Versioning](https://semver.org/)
(`MAJOR.MINOR.PATCH`), with one version line covering the whole project.

### What the version is a promise about

Semantic Versioning only means something against a declared public API: without
one, the three numbers have no referent. This project has four contracts, and a
break in any one of them breaks the product, so a MAJOR in any row is a MAJOR
for the whole release.

| Contract | Who consumes it | MAJOR | MINOR | PATCH |
|----------|-----------------|-------|-------|-------|
| URLs, bookmarks, sessions | visitors | an old link 404s, points at different data, or requires re-authenticating | a new page, tab or workflow reachable from existing URLs; a bare URL's default target changes but old links still resolve | fixes, copy, layout, performance |
| Schema and RPC surface | the frontend, the bot, the Edge Functions | a table, column, RPC or policy removed or repurposed; a signature changed | a new table, column, RPC, or a new optional parameter | data fixes, indexes, performance |
| Edge Function HTTP contracts | the frontend, `pg_cron`, the bot relay | request or response shape changed incompatibly; a caller class newly refused | a new action or a new optional field | internal changes |
| Site-to-bot relay contract | the bot | an action removed, or its payload changed incompatibly | a new action | internal changes |

The MAJOR bar is about **breaking an existing contract**, not about how much
surface area changed. A large, multi-PR feature (a new page, a new admin tab, a
new tracker) is still MINOR as long as everything that worked before the change
still works the same way after it. Ask "does an old bookmark, saved link, or
existing session still do what it used to?" -- if yes, it's MINOR regardless of
how big the diff is.

### Every PR stamps the product

There are four shipped pieces, and one version line covers all of them. A
release is named by that number, and a change to any piece moves it:

| Piece | Paths | CHANGELOG section |
|-------|-------|-------------------|
| Frontend | `js/`, `css/`, the root HTML pages | `### Frontend` |
| Database | `supabase/migrations/`, `scripts/import/` | `### Backend` |
| Edge Functions | `supabase/functions/`, except a dot-prefixed entry at its top level (`.env.example` is read by `supabase functions serve` and never deployed; a dot-directory there counts the same way) | `### Functions` |
| Bot | `bot/` | `### Bot` |
| Project | everything else | `### Project` |

A PR touching more than one piece writes a section for each and takes one bump.
A PR touching none of them still takes a bump and still writes a line, under
`### Project`: docs, tests, CI, workflows, `supabase/config.toml`, `seed.sql`,
`roles.sql`, `news.json`, this file. That is a patch by default, because none
of the four product contracts moved. `### Project` is required only when no
shipped piece changed, and allowed at any time; a feature PR that also edits
this file owes its `### Frontend` entry and nothing more.

**This replaced the `skip-changelog` exemption** (decided 2026-09-08, #1019).
That label turned all three checks off and was applied automatically to any
diff touching no shipped path, so every test, CI, docs and `news.json` change
reached `main` with no version and no entry, and the release history read as
though those days had no releases. It also made the gate something a label
could switch off on a PR that genuinely shipped. The label is retired rather
than repurposed.

Dependabot is the one exemption left. A bot-opened dependency bump takes no
stamp and no entry, because the bumped dependency is not a product change the
version should track. `changelog.yml` keys that on the PR's author rather than
on `github.actor`, since the workflow also runs on `synchronize`, where the
actor is whoever pushed: a human pushing a conformance fix onto a bot branch
would otherwise fail the bot's own PR.

**This replaced the old rule that a backend-only PR took no bump** (decided
2026-09-06, #965). Under that rule the number tracked the frontend rather than
the release, so 162 migrations, ten Edge Functions and the entire bot moved
without the version ever saying so, and a `### Backend` entry had to ride
whichever version block it happened to land beside. That is also how three
version numbers ended up used twice.

Each piece carries the version of the last release that touched it, recorded in
`version.json` beside its own platform identity: the migration ledger head for
the database, the deploy counter and bundle hash for each function, the commit
for anything built.

Two files at the root carry that, and they are separate on purpose:

| File | Written by | Holds |
|------|-----------|-------|
| `version.json` | `npm run stamp` | The product version and a `pieces` map, computed from the paths the branch changed. Pure JSON, because the stamp and the CI invariant both parse it |
| `build.json` | Jekyll, at deploy | The deployed commit and the build time. It carries Jekyll front matter, which is what makes Jekyll render the Liquid tags inside it, and front matter is exactly what would make `version.json` unparseable |

The new app (`app/`) writes its own pair at build (#1312, `app/build-identity.ts`): `version.json` copied byte for byte from the root, and `build.json` with the commit (`GITHUB_SHA`, else `local`) and the build time. The build fails if the root `version.json` is missing or `app/public/` holds either file.

An absent entry in `pieces` means that piece has never been stamped, never that
it has drifted. A chore PR moves no piece, so it leaves the manifest alone. The version says which release something belongs to; the
platform identity says which artifact is actually live. Both are needed, because
only the second one can show that a piece was merged and never deployed. Since
#1050 the database is the one piece that cannot drift that way: its migrations
apply from the Deploy workflow before the site ships, so the ledger head and
`REQUIRED_SCHEMA` agree after every successful deploy. Since #1083 the same
workflow deploys the Edge Functions a merge changed, and since #971 it reads
the stamped version back out of each one it deployed, so a function that
answers the wrong `X-WGA-Version` fails the deploy rather than drifting.

Bumping the version means more than one file: every local `css/`/`js/` tag on
every page carries a `?v=<VERSION>` cache-bust query string (#431), 56 of them
across the six pages. `npm run stamp -- 3.92.0` rewrites the `VERSION` constant
and every one of those tags in a single pass, and prints a per-page count so a
page that matched nothing is visible rather than reported as a silent success.
It refuses a version that is not `x.y.z`, and it writes nothing at all if any
page would fail.

A released version number is never reissued and a released block is never
rewritten. A wrong number is corrected by the next release, not by editing the
last one. Three numbers in this changelog are used twice (3.77.23, 3.60.32 and
3.60.6); each carries a note saying so, and they stay as they are.

CI enforces this (#353, extended by #966 and #1019): a path in any shipped
piece requires that piece's CHANGELOG section, a PR that ships none of them
requires a `### Project` section, every PR requires the bump, a bump with no
new version heading fails, and a new heading must be unique and above every
heading already in the file. Nothing the stamp itself writes counts as a
frontend change, so stamping
never satisfies the checks it has to pass (#978): not the `VERSION` line, not
`REQUIRED_SCHEMA`, and not the `?v=` tags and footer span it rewrites in all six
pages. Without that, a release shipping only a migration would arrive looking
like a frontend change and be asked for a `### Frontend` entry it has nothing to
put in. A page is judged on what is left after the stamp is taken back out, so
any real edit riding along with one still counts.

A mechanical change to a shipped path (formatting, lint, comment-only edits)
is still that piece's change and logs under that piece's section. Say in the
entry that nothing behaves differently; that is more use to whoever reads the
release than an exemption nobody can see afterwards. `chore/*` as a branch name
is fine for the PR's own classification and exempts nothing on its own (#979),
the same as every other branch prefix now.

No check here is exempt for anyone but Dependabot, and two would not be exempt
even for it, because they are wrong whoever wrote them: the heading rule, and
the manifest re-derivation that recomputes `pieces` from the paths the PR
changed.

### Every release is tagged and published

Merging a stamped PR tags the merge commit `v<VERSION>` and publishes a GitHub
Release whose body is that version's CHANGELOG block (#968). Nothing to do by
hand: `.github/workflows/release.yml` runs on `main` whenever `version.json` or
`CHANGELOG.md` moves.

It skips quietly when the tag already exists, because a push can touch
`CHANGELOG.md` without stamping. It fails when the version's heading appears
twice, because a tag names one commit and a release cannot pick between two
blocks. `npm run stamp` cannot see that case: nothing requires a branch to be up
to date before merge, so two PRs can stamp the same number and both land. The
fix is a follow-up stamp PR to the next free number, never a retag.

The Releases page is the public changelog, and the Discord deploy notification
names the version it deployed.

## Writing issues and pull requests

These rules apply to every issue and pull request, whoever or whatever writes
it.

Every issue starts from one of three templates in `.github/ISSUE_TEMPLATE/`,
picked on GitHub's New issue page or with `gh issue create --template`:

| Template | Use it for |
|----------|-----------|
| Bug | Something works wrong, or not at all |
| Change | A new feature, an improvement, or cleanup work |
| Decision | A question that has to be settled before work starts |

Pull requests fill in `.github/pull_request_template.md`.

### Plain language

Say what is changing and why, in words anyone on the team can follow without
already knowing the code.

- Lead with the effect on people: what a raider or officer sees or can do
  differently, or what problem goes away.
- Name things by what they do, not by an internal label. "The loot priority
  list ignored receipts saved with a slot" beats "`bis_received` join misses
  non-null `slot`".
- Use a technical term only when there is no plainer word. When one is needed,
  explain it with a short analogy the first time it appears. For example: "a
  foreign key is like a library card number: the loan record points at a card,
  so a card with loans can't be thrown away."
- Give a real example with real names and numbers when a change is easier to
  see than describe.
- File names, function names and exact commands still belong in the body where
  a reviewer needs them. Put them after the plain explanation, not in place of
  it.

### Small and focused

- One issue covers one problem or one feature. If it grows a second, split it
  into its own issue and link the two.
- One pull request covers one issue. Unrelated fixes go in their own pull
  request, even small ones.
- The exception is Kat: Kat can choose to add an unrelated fix to a pull
  request. When that happens, list it under its own heading in the pull
  request body so it isn't missed in review.

### Screenshots and design review

A pull request that changes how something looks or adds something new to a
page (the current site or the new app in `app/`) needs:

- Screenshots in the pull request body of each changed view. Include the phone
  width and light mode when those change too.
- A design review before it merges. Kat reviews these and checks the design,
  not just the code.

A change nobody can see (logic, data, tests) needs no screenshots.

### Who reviews

| The pull request mainly changes | Reviewer |
|--------------------------------|----------|
| The database (migrations, policies, data fixes) | A fresh agent session that did not write it ([Reviewing a migration](#reviewing-a-migration)), then Kat |
| Deploys, CI, hosting | Rex if he is around, else Kat |
| How the site or the new app looks or works (frontend, design) | Kat |

A pull request with both halves gets both reviews. No pull request waits on
Rex (2026-10-22): tag him so he sees it, and a comment that arrives after the
merge becomes a follow-up.

## Pull requests

- Use the pull request template (`.github/pull_request_template.md`) and
  follow "Writing issues and pull requests" above
- Update `CHANGELOG.md` under the section for each piece the PR touches
  (`### Frontend`, `### Backend`, `### Functions`, `### Bot`, or `### Project`
  for everything else) per the versioning section above
- A PR that rebuilds a page in `app/` leaves the current site's files alone,
  and its description lists every behaviour it changes on purpose, so a
  reviewer can tell an intended change from a slip (#1109)
- `js/common.js` is type-checked (`// @ts-check` plus JSDoc annotations, no
  build step). If you touch a checked file, run `npm run typecheck`; CI runs
  the same check on every `js/` change. Add `// @ts-check` to more `js/`
  files as they get touched
- Edge Functions under `supabase/functions/` are type-checked and linted in
  CI on every PR that touches them (`.github/workflows/edge-functions.yml`:
  `deno check` over each `index.ts`, `deno lint` over the directory, config
  in `deno.jsonc` at the repo root), and formatted by the same Prettier run
  as everything else. Locally: `scoop install deno` on Windows, then
  `deno check supabase/functions/*/index.ts`, `deno lint` and
  `npm run format:check`. The workflow pins the exact Deno release the local
  install uses; bump both in one commit, because CI would otherwise float on
  its own while local stays put. That is the checker's Deno, not the
  runtime's: `supabase/config.toml` pins only the runtime's major, and
  `supabase functions deploy` still bundles without checking anything, so
  the gate is the only place a type error in a function is caught before
  production. Their tests run in the same workflow: see "Testing Edge
  Functions" below. A merged function deploys from `deploy.yml` (#1083):
  the push's changed functions, a `_shared/` change's importers, or all of
  them on a `config.toml` change, between the migrations and the site. A
  function `main` cannot deploy yet is held by name in
  `scripts/ci/functions-to-deploy.js` with its reason and the PR that lifts
  it. Because the merge is the deploy, a PR that introduces a new secret
  name has that secret set in the dashboard before it merges, or the
  function answers `skipped` without it, the way the posters do
- Every deployed function answers `X-WGA-Version` on every response, the
  CORS preflight included, read from its own
  `supabase/functions/<name>/version.ts` (#971). The stamp writes that file
  at every release that touches the function, so it matches the function's
  entry in `version.json`, and the deploy checks that it does: after
  deploying, the `functions` job calls each function it deployed and fails
  if the answer is not the version main just stamped. That is what says a
  function actually reached production, which nothing could ask before:
  Supabase's own per-deploy counter is a metadata revision that moves when
  identical code is redeployed. `discord-bot-webhook` carries no version
  file while its hold stands, so it is skipped by name rather than reported
  as drift. To read one by hand, see section 11 of
  [the local dev doc](docs/supabase-local-dev-setup.md)
- Frontend logic has unit tests under `tests/frontend/` (they load the plain
  `js/` scripts into a vm sandbox, no browser needed). Run
  `npm run test:frontend`; CI runs the suite on every `js/` change. That job
  pins `TZ=America/New_York`, the project's canonical zone: date logic reads
  the viewer's local calendar date, so a UTC runner cannot catch a
  local-vs-UTC regression (#703). Two rules follow from that zone (#905):
  date logic and calendar facts (raid nights, award dates, join dates)
  reason in Eastern, and an instant shown to a person (a `timestamptz`) is
  rendered in the viewer's own zone with its clock through
  `formatDateTime()` in `js/common.js`, beside a `localTimeZoneNote()` line
  saying so; `tests/ci/date-format-check.test.js` enforces both
- Structural checks over the HTML and the CI tooling live in `tests/ci/`
  (`npm run test:ci`): landmarks, heading order, resolvable anchors, the
  `?v=` asset tags, the changelog classifier, the RLS autocommit guard, the
  security advisor allowlist and the majors Dependabot holds back for `app/`
  (read against the peer ranges in its lockfile, so a hold whose reason has
  gone fails the bump that removed it, #1241). These read the pages and the
  source as text, so they judge markup and never behaviour. They run on every
  pull request, whatever it changes, because between them they read files
  all over the repo (#1128)
- Accessibility runs in a real browser under `tests/browser/`
  (`npm run test:a11y`), which needs a one-time
  `npx playwright install chromium`. It serves the site locally and answers
  every third-party and Supabase request from `tests/browser/fixtures/`, so
  it is offline and does not touch production. Eleven public page states are
  loaded, checked against axe at WCAG 2.1 AA, and measured for reflow at
  480px. Each state waits on a sentinel selector that only exists once its
  async reads have rendered, so a page that silently truncated fails rather
  than passing empty
- Two files in that suite measure what axe has no automated rule for, and both
  assert a pair rather than a single reading. `reduced-motion.test.js` reads
  animation and transition durations under `prefers-reduced-motion` and under
  the default, because "the spinner does not animate" is equally true of a
  working media query and of a stylesheet with no animation at all.
  `keyboard.test.js` focuses every focusable element on every state in
  `states.js` and reads its outline back, then checks the modality contract:
  Tab shows a ring, a click on a button or a link does not, and a click into
  a text box or a select does
- The new app in `app/` has its own browser suite under `tests/browser-app/`
  (`npm run test:app-browser`, after `cd app && npm run build`). It serves
  `app/dist` and answers every Supabase request from its harness, including
  signed-in states. There is no baseline: the app started clean, so any
  WCAG 2.1 AA violation, sideways scroll at 480px, missing focus ring, or
  motion under `prefers-reduced-motion` fails. The App workflow runs it.
  Every new page state is added to `tests/browser-app/app.test.js`, and the
  parts the app adds as its pages need them meet these rules when they
  arrive (carried from #1101 and #1103):
  - Help guide pictures (#1526) come from the same states: `npm run
    help:shots` builds the app and retakes every picture into
    `app/public/help-shots/`, with a numbered marker on what each step points
    at (`HELP_SHOT_STATES` in `app.test.js`), as PNG at twice the pixels so
    they stay sharp shrunk into the guide panel. A change to a page a guide
    shows retakes its picture in the same PR. Pictures use the made-up test
    data, never a database snapshot, and the one raider a picture shows is
    Katorrí-Stormrage.
  - Tabs and sub-tabs use `role="tablist"`, `tab` and `tabpanel` with
    `aria-selected`, and the arrow keys move between them. Filter chips are
    `aria-pressed` toggles, not tabs (#439)
  - A clickable row is a button, or `role="button"` with keyboard handling;
    a sortable header sets `aria-sort`; a disabled item carries
    `aria-disabled` rather than looking faded alone (#440)
  - Nothing is signalled by colour alone: a bar shows its number, a BiS state
    has a glyph and text, and Heroic and Mythic tags carry text (#442, #1039)
  - Anything with a tooltip can take focus, item tooltips and the officer
    stat cards included. The tip shows on focus as well as hover, stays
    while hovered, and can be dismissed (WCAG 1.4.13, #827)
  - A loading placeholder is shaped like the content it stands in for, and
    is announced through the shared status region rather than left silent
    (#1042)
- `tests/browser/a11y-baseline.json` records every violation the site has
  today, compared for exact equality. A PR that fixes one has to delete its
  entries, and a PR that adds one fails. Refresh it with
  `UPDATE_A11Y_BASELINE=1 npm run test:a11y` and read the diff before
  committing it: the file is the accessibility milestone's scoreboard, so a
  refresh that grows a count needs a reason. An axe-core or playwright bump
  can shift the numbers on its own; that is the harness working, and the fix
  is to refresh the baseline on the bump's own branch

## Testing Edge Functions

The functions under `supabase/functions/` have tests under `tests/edge/`,
run by Deno rather than vitest (#1006): `deno task test`, which CI runs in
`.github/workflows/edge-functions.yml` beside `deno check` and `deno lint`.
Install Deno with `scoop install deno` on Windows; the workflow pins the
release, so keep the two level. The task passes no `--allow-*` flag and sets
`--no-prompt`, so a test that reaches the network or reads an environment
variable fails on permissions rather than asking or quietly touching
something real. Hermeticity is checked, the way `tests/browser/harness.js`
records and fails on every request its fixtures do not answer.

**The shape of a testable function.** `index.ts` is one line,
`Deno.serve((req) => handle(req, productionDeps()))`. `handler.ts` holds
`handle(request, deps)`: the gate, the reads and the response codes, over a
named `db` interface with one method per read or write the function performs
(`readSale(id)`, `managerDiscordIds()`), plus `fetch` and `env`. `deps.ts`
implements that interface over supabase-js and is the only module that
imports it. Pure decisions (message text, arithmetic, classification) sit in
sibling modules such as `format.ts`. A test hands `handle` a plain object; no
test mocks supabase-js's fluent builder, because a fake that omits one link
of a chain turns a throw into a silent empty result. `boe-sold-webhook` is
the worked example; a function takes this shape when the PR that next
touches it does, with tests for what it touches. A function too large to
split in one PR takes the entry half first: `wcl-sync` has the serve line,
`handler.ts` exporting `handle(req, deps)` with the caller's client as its
one injected dependency, and `request.ts` for the body (#1013); its WCL
fetch and environment reads still come from the platform and join `deps`
with the PR that first puts an action under test, which is what arms the
action tests it defers. Anything two functions share lives in
`supabase/functions/_shared/` (`gql.ts`, the GraphQL literal builders, since
#1013; `discord-destination.ts`, where every Discord post's destination is
decided, since #1081; `alt-run.ts`, the title rule for an alt run, and
`tier-start.ts`, the tier's start as an instant, which both Warcraft Logs
syncs read since #1469). The CLI neither serves nor deploys a directory whose
name starts with an underscore, and `tests/ci/functions-config.test.js`
applies the same rule when it reads the function list.

**Where a Discord post goes is decided by the function from where it runs**
(#1081). `_shared/discord-destination.ts` reads the platform's
`SUPABASE_URL`: the one production host posts to the poster's live name, and
anything else is a local stack that posts to `DISCORD_TEST_WEBHOOK_URL`
marked `[local]` with nobody pinged, or skips naming the variable. The three
webhook posters resolve through it; `discord-bot-webhook` forwards to a bot
process over its own protocol and is outside the rule until #959. A poster
names a key in `DESTINATIONS` (`boe-found`, `boe-sold`, `contact`) and
never names a webhook variable itself; `tests/ci/functions-webhook-destination.test.js`
fails on any registry name outside the module and pins the production host
against `js/common.js`, and `edge-functions.yml` runs it on a functions
change. Adding a channel is a key in the registry with its env chain, named
at the call site. The Live layer's production proof is the first real post
after the deploy, which logs `discord destination <key>: production via
<name>` once Discord has taken it.

**Five layers, one runner each, every behaviour in exactly one.**

| Layer | Runner | Home | What it holds |
|-------|--------|------|---------------|
| Pure | `deno task test` | `tests/edge/<function>/`, `tests/edge/_shared/` | Message and response builders and their `allowed_mentions`, request parsing, query literals, gate classification, arithmetic, formatting |
| Handler | `deno task test` | same | `handle(request, deps)` against injected dependencies, with a recording fetch |
| Database | `npm run test:rls` | `tests/rls/` | RPC semantics, constraints, RLS, cron rows, races |
| Contract | `deno task test` plus `tests/ci/` | `tests/edge/contract/` | Both ends of the relay, captured payloads, response-type enums (none yet) |
| Live | by hand | the PR body | What only Discord answers, listed before the merge that deploys and recorded after |

**The harness**, `tests/edge/_support/`: `corpus.ts` holds the named ids,
row presets and `envOf()` (one role, one value, so a copy-paste between
roles fails); `fetch.ts` is a recording fetch that stores every call and
answers from a scripted queue, with `discordNoContent()` and
`discordError(status)`; `deps.ts` is `fakeDb(state)` with a call log and
`testDeps()`, whose default env is production with the sold webhook set, so
every case written before #1081 keeps its meaning; `production(values)` and
`local(values)` are the two env presets, each a complete env for its stack,
so a case about the stack names only what it changes.

**Conventions.**

- Assert the contract, not the prose: keys, ids, status codes and the exact
  refusal message, decided before the code exists. A post's structure is
  pinned field by field; a phrasing-only gap is recorded, not pinned.
- Red first, and the passes in a red run are read one at a time. A stub
  throws a word no assertion uses (`unbuilt`), because a not-implemented
  error that names its own subject satisfies any assertion built from that
  subject's vocabulary.
- A refactor pins the current output first: run the pre-split code over the
  corpus rows and make those strings the expectations, so the split is
  measured against what was deployed rather than a reading of it.
- At least one test per chain asserts that a later step ran (the fake db's
  call log), not only the step under test.
- On green, a mutation pass over the cycle's modules, with the table in the
  PR body.
- The injected side is exactly what the fakes replace, so before the PR opens
  the function runs once for real against the local stack: `supabase
  functions serve <name> --env-file <file>` with the webhook URL at
  `npm run dev:sink` (section 11 of the local dev doc), and the responses go
  in the PR body.
- Tests deferred on purpose are listed with the change that arms them.

## Project structure

| Path | Purpose |
|------|---------|
| `index.html` | Public page -- landing, raider profiles, season signup |
| `officer.html` | Officer dashboard -- all management tabs |
| `admin.html` | Site admin dashboard -- team management, site admin grant/revoke, feature flags, cross-team audit log, maintenance mode |
| `guild.html` | Guild-wide page -- team selection, streams, news, a BoE Sales link, About the Guild. Not scoped to a team |
| `boe.html` | BoE -- the report form (#891) above the found-BoE auction lifecycle, open to anyone signed in and scoped by the read policies (#890). Reporting needs no login at all. Guild-wide like `guild.html`, reached from the BoE Sales link in every page's nav, and carrying that nav itself since #930 |
| `js/common.js` | Shared globals, `TEAMS`, `TEAM_SLUG`/`IS_COLD_LANDING` resolution, `VERSION`, data helpers, `renderProfile` |
| `js/discord.js` | Discord OAuth login/session mapping, character claim flow |
| `js/roster.js` | Public page boot, cold-landing team picker/auto-redirect, dropdown, stats row, recent loot |
| `js/signup.js` | Multi-step signup form logic |
| `js/officer.js` | Officer boot, session expiry, tab dispatch |
| `js/officer-quick-actions.js` | Officer quick-actions bar (priority export, attendance refresh, loot paste) shown on the public page |
| `js/streamers.js` | Live Twitch streamer widget |
| `js/tabs/tab-*.js` | One file per officer tab (19 files) |
| `js/admin.js` | Standalone boot/logic for `admin.html` -- not team-scoped, so it doesn't reuse common.js/discord.js |
| `js/guild.js` | Boot/logic for `guild.html`. Also not team-scoped, but it does load common.js for `TEAMS` and the guild-wide helpers, then nulls the team globals so a team-dependent call throws rather than rendering Phoenix's data. Skips discord.js, whose session read is hard-scoped to one team |
| `js/boe-page.js` | Boot for `boe.html`: session, the access answer (`fetchBoeAccess()` in common.js: the manage grant plus the teams the caller may settle), then `js/boe-manage.js` renders for anyone signed in. Same team-free shape as `js/guild.js` |
| `js/boe-manage.js` | The BoE lifecycle renderer and its RPC calls; takes the access answer as a parameter and resolves no identity itself |
| `js/boe.js` | The raider-facing report form on `boe.html` (#891): the reporting-team picker with its placeholder, the item picker from its own `items`/`raid_zones` reads, the `submit_boe_found` call and the webhook ping. Loaded before `js/boe-page.js`, which nulls the team globals it reads at parse time |
| `css/styles.css` | Shared styles across all pages |
| `css/officer.css` | Officer-specific styles (partial split out of `styles.css`, still in progress) |
| `css/admin.css` | Admin-page-specific styles |
| `css/guild.css` | Guild-page-specific styles, plus the keyboard/motion baselines scoped to that page until #435 generalises them |
| `supabase/` | Supabase CLI project: local dev stack config and schema migrations. `config.toml` also carries the per-function `verify_jwt` flags the CLI reads at deploy (#958), so a deploy that names no function no longer resets them |
| `supabase/functions/` | Edge Functions (Deno). Webhook relays (`boe-webhook`, `boe-sold-webhook`, `discord-bot-webhook`, `contact-webhook`), scheduled jobs (`wcl-progression-sync`, `twitch-live-check`, `blizzard-gear-sync`, `optional-rsvp-reminders`, `recruit-reminders`), `discord-interactions`, which Discord calls with each slash command and which checks Discord's signature first (#998; the Deploy workflow runs `npm run discord:register` after `discord-interactions` deploys and its version check passes, using the `DISCORD_BOT_TOKEN` and `DISCORD_APPLICATION_ID` repo secrets; run it by hand only for a fix), and two that act on a caller's behalf and check their role first: `wcl-sync`, which an officer triggers, and `upload-bio-photo`, the only writer to Storage -- see "Storage" below. Run them against the local stack with `supabase functions serve` and catch every post in `npm run dev:sink` rather than a real webhook: section 11 of [the local dev doc](docs/supabase-local-dev-setup.md). Tests live under `tests/edge/` and run with `deno task test`; `boe-sold-webhook` is split into `index.ts`, `handler.ts`, `format.ts` and `deps.ts` for them, `wcl-sync` into `index.ts`, `handler.ts`, `request.ts` and `deps.ts`, and `_shared/` holds what more than one function uses: the GraphQL literal builders, the alt-run title rule and the tier-start window the two Warcraft Logs syncs share, the Discord destination resolver, which sends every post from a local stack to the test webhook (see "Testing Edge Functions"), and the signup sheet (`signup-sheet.ts`) with its roster drawn as a picture (`sheet-picture.ts` lays it out as SVG, `sheet-picture-draw.ts` turns it into a PNG with resvg's WebAssembly build and the Onest fonts in `assets/fonts/`, #983) |
| `bot/` | The Discord bot (#954): a discord.js gateway process running on kat's VM under pm2. Ten slash commands, an express endpoint the `discord-bot-webhook` relay posts to, and a 15-minute sweep for the signup sheet. Keeps its own `package.json`, `tsconfig.json` and lockfile, and its own workflow (`.github/workflows/bot.yml`), which runs the format check, its tests and the build on Node 20 to match the VM. It formats with the root prettier config rather than one of its own, and is outside every root script: lint, typecheck, format and the test suites all read `js/`, `scripts/` and `tests/` only |
| `scripts/import/` | One-off/recurring data import tooling (loot, attendance, etc.) |
| `scripts/ci/` | CI checks that need more than a workflow step (changelog classification, the team-wide read guard, the RLS autocommit guard, the security advisor allowlist), plus the version stamper (`npm run stamp`), which owns the page registry the asset-version check reads |
| `app/` | The new app being built alongside this site for the January cutover ([#1109](https://github.com/katogaming88/WGA-Raid-Hub/issues/1109), [#1101](https://github.com/katogaming88/WGA-Raid-Hub/issues/1101)): Vite, React and TypeScript with its own `package.json`. Run `npm install` then `npm run dev` inside `app/`. Checked by the App workflow on every pull request and every merge to `main`; takes weekly Dependabot bumps like the root and `bot/` (#1180), with the majors a peer range excludes held back and a test in `tests/ci/` saying when to lift them (#1241); nothing in it ships to the current site. Every date and time goes through `app/src/lib/dates.ts`, which holds the calendar-date versus instant rule; `tests/ci/app-date-format-check.test.js` fails a bare formatter (#1184). A team-wide read goes through `readAll` in `app/src/data/query.ts`, and `app/src/data/teamReadGuard.test.ts` fails one that does not, including one spread across every team with `.in('team_id', ids)`; a `readAll` callback must sort on a column that never repeats and pass both of its own parameters to `.range()`, or the test fails it too (#1183) |
| `dbdoc/` | Generated schema docs (tbls). Never edit by hand; regenerate with `npm run db:docs` |
| `js/database.types.ts` | Generated Supabase types for the public schema, read by the current site's `@ts-check` files and imported by `app/` (#1181). Never edit by hand; regenerate with `npm run db:types` |
| `supabase/definitions/` | Generated current definition of every database function and view, one file each (#1107). Never edit by hand; regenerate with `npm run db:definitions` |
| `docs/RLS.md` | Hand-maintained RLS policy reference (tbls cannot generate this) |

## Reading team-wide data

PostgREST caps any response at 1000 rows and returns the truncated page as an
ordinary `200` with `error: null`. Nothing in supabase-js surfaces the
partial-content signal, so a short read is indistinguishable from a complete
one at the call site: the app renders confidently wrong data rather than an
error. This has produced real defects more than once, including attendance
scores computed from part of a season and written to the database as fact.

**Any read filtered by `team_id` goes through `fetchAllPaged()`** (`js/common.js`).
It pages on `id`, takes an exact count on the first page, gives each page its
own timeout rather than sharing one budget across the read, and returns `null`
rather than partial rows if anything fails. Callers must treat `null` as "the
read failed" and `[]` as "there is nothing there", and must never render the
two the same way.

```js
fetchAllPaged(
  function (afterId, limit) {
    var q = supabaseClient
      .from('attendance')
      .select('id, player_id, status', afterId === null ? { count: 'exact' } : undefined)
      .eq('team_id', _teamCfg.supabaseTeamId)
      .order('id', { ascending: true })
      .limit(limit);
    return afterId === null ? q : q.gt('id', afterId);
  },
  { label: 'attendance grid' }
);
```

`scripts/ci/team-wide-read-check.js` enforces this on every PR touching `js/`.
It parses each file rather than grepping it, so the same call shape inside a
comment or a string does not trip it. A read is exempt when it cannot reach the
cap and the code says so: `.single()`/`.maybeSingle()`, a `head: true` count, a
narrowing `.eq('player_id', ...)`, or a literal `.limit(50)`.

Anything else that genuinely cannot grow past 1000 rows declares why, on or
just above the read:

```js
// team-read-guard: one row per roster member, 80 on the largest team.
```

Write the actual bound, not "this is fine". The annotation is also the escape
hatch for a `makeQuery` callback declared as a named function somewhere else,
which the check cannot follow. Run it locally with
`node scripts/ci/team-wide-read-check.js`.

## Database functions

The rules below are what `tests/rls/function-invariants.test.js` enforces, added
for #1010 after the spike in #1009 found the conventions held by review alone.

- **Static SQL only.** No function body builds a statement at runtime: no
  `execute`, no `format(`, no `quote_ident`/`quote_literal`/`quote_nullable`.
  This is the whole defence against SQL injection in this project, since
  everything above the database reaches it through PostgREST, which binds
  filter values and RPC arguments rather than pasting them into SQL. The one
  exception is `rls_auto_enable`, whose `format()` argument is the object
  identity Postgres supplies on DDL. Adding a name to `KNOWN_DYNAMIC` needs the
  same reasoning written into the migration that introduces it.
- **Every function pins its search path**, `set search_path = public`. Trigger
  and other SECURITY INVOKER functions included, not just definers: three of
  them resolve relations unqualified, so the pin is what stops the resolution
  depending on the caller.
- **SECURITY DEFINER functions take identity from `auth.uid()`**, never from a
  parameter, and revoke `public` and `anon` explicitly. Both revokes matter and
  for different reasons. Postgres grants EXECUTE to PUBLIC by default, which is
  live on production, so a migration that forgets `revoke ... from public`
  leaves the function callable by anyone. The local Postgres image additionally
  grants the three API roles, which `supabase/roles.sql` undoes so a developer's
  stack matches production rather than being quietly more permissive.
- **No table or column names as parameters.** The five `danger_clear_*`
  functions exist as five functions rather than one taking a table name for
  exactly this reason; see the 2026-07-11 entry in `docs/database-decisions.md`.
- **Clients never build filter strings**, and the offline SQL generators under
  `scripts/` route every value through `scripts/import/lib/sql.js`.

A new definer function that is meant to be anon-callable is added to
`ANON_DEFINER_ALLOWLIST` in that test file, in the same PR as its migration. The
test asserts set equality, so an accidental grant and an accidental revoke both
fail. `npm run test:rls` runs it.

One function's output has a reader outside this repo. What
`build_rclc_export()` returns is decoded by the addon in
katogaming88/RCLootCouncil_PriorityLoot, so a change to it lands with a
matching check in the addon repo (#1450).

The desktop app that carries data between the game and the site, WGA Raid Hub
Sync, lives in its own repo,
[katogaming88/WGA-Raid-Hub-Sync](https://github.com/katogaming88/WGA-Raid-Hub-Sync),
with its own build, CI and release rules (#1654). Its issues are linked from
#1487 as `sync #N`. The site-side pieces it calls (the link page and device
keys, the export, the uploads) are filed and built here.

### Security advisors

Supabase's own security linter runs on every migration PR (#1011), in the schema
docs workflow, against the stack that job has just built from the migration
files. `scripts/ci/advisor-check.js` reads the report and fails anything at WARN
or above that is not in its allowlist, printing the lint, the object and the
remediation URL. Run it locally the way CI does:

```bash
supabase db advisors --local --type security --level warn --fail-on none --output-format json > advisors.json
node scripts/ci/advisor-check.js advisors.json
```

Each allowlist entry carries its reason in the file, and the issue that retires
it where one exists. An entry keyed on a `cacheKey` accepts one object and
**fails the run once it matches nothing**, so a finding that gets fixed takes its
entry out with it, and a report that came back empty cannot pass as a clean
schema. An entry keyed on a lint `name` accepts that whole lint and passes when
it matches nothing.

The local run and `--linked` do not read the same linter, which decides what a
green run means. `--local` and `--db-url` run the CLI's embedded SQL query, 23
lints, inside a transaction it rolls back. `--linked` reads the Management API,
and the definer-function-executable findings and the leaked-password toggle come
only from there, so no CI run can produce them. `.github/workflows/security-advisors.yml`
sweeps production weekly through `--db-url` and inherits the same limit.

## Storage

`bio-photos` (added for #625) is the first Supabase Storage bucket in this
project, and the convention it set is meant to hold for the next one too:

- **No client ever writes to a bucket directly.** An Edge Function does the
  auth check and the write, using the service-role key. Storage RLS on
  `storage.objects` is left with no per-client rule at all -- the default
  deny already blocks a direct client write, so there is nothing to grant.
  A bucket created `public = true` still serves reads through its public URL
  without needing a read rule.
- **Path convention**: `{auth_user_id}/{filename}`, so a bucket that scopes
  content per-uploader gets that enforced for free -- an Edge Function using
  the caller's own `auth.uid()` to build the path can never be asked to
  write under someone else's.
- File-size/mime-type limits set on the bucket row itself
  (`file_size_limit`, `allowed_mime_types`) are defense-in-depth only; the
  real enforcement (resize, compression, a hard cap on the stored size)
  belongs in the Edge Function, not the client.
- See `supabase/functions/upload-bio-photo/index.ts` for the reference
  shape: authenticate by forwarding the caller's JWT to a second client and
  calling `auth.getUser()`, authorize with the same RPCs an equivalent save
  path already uses, then do the actual bucket read/write with a
  service-role client kept separate from the caller-scoped one.

## Local development database (Supabase)

The Supabase migration develops all schema changes against a local stack running in
Docker before anything touches the cloud project. Setup from scratch (Docker,
Supabase CLI, starting the stack, linking to the cloud project) is documented
step by step in [docs/supabase-local-dev-setup.md](docs/supabase-local-dev-setup.md).

PRs that change `supabase/migrations/` must also:

- See it running under the site before the merge, since the merge is what
  applies it: [section 10 of the local dev doc](docs/supabase-local-dev-setup.md)
  is four commands from a new migration file to `localhost:3000` signed in as a
  seeded persona, then the bullets below in the order a PR needs them.
- Rehearse it against real data when the shape of the data matters:
  `npm run db:snapshot` loads the nightly production dump under the schema it
  was taken from and runs this branch's migrations on top (section 12 of the
  local dev doc). It needs a read-only bucket token, and it puts production
  data on your machine.
- Create the file with `npm run migration:new -- <slug>`, which stamps it with
  the **real current Eastern wall clock** (`YYYYMMDDHHMMSS`). Supabase orders
  and applies migrations by that prefix, so it is a sort key shared between
  everyone's machines and has to come from one clock. Do **not** use
  `supabase migration new`: it stamps UTC, four hours ahead of Eastern in
  summer and five in winter, and has twice sorted a later migration ahead of
  an earlier one (2026-08-26 and 2026-09-03, both push refusals). Do not type
  the number by hand either. The vendored Supabase skill at
  `.agents/skills/supabase/SKILL.md` says to use the CLI command; it is pinned
  upstream and cannot be edited here, so this rule overrides it and CI enforces
  the override.
- A migration reaches production when its pull request merges: the Deploy
  workflow pushes it and only then deploys the site (#1050). Running
  `supabase db push` by hand is a repair route now, not the delivery route.
- The new file must still sort **after** every migration already applied on
  prod, because the push refuses the whole run when one does not, and at merge
  that refusal blocks the deploy. If someone else's file landed first and yours
  now sorts below it, re-stamp yours with
  `npm run migration:new -- --rename supabase/migrations/<file>`. The pull
  request ledger check fails that case before it can reach a merge. Never reach
  for `--include-all` to get around it.
- Record the decision in [docs/database-decisions.md](docs/database-decisions.md)
  with a line beginning `Shipped:` that names the migration file. An entry
  with no migration opens that line with `not yet` (naming the issue that
  will ship it), `no migration`, or `by hand` (naming the issue that records
  the apply). `scripts/ci/decision-log-check.js` fails a pull request whose
  line names a file that is not under `supabase/migrations/`, so a
  `--rename` needs the log edit in the same PR (#943).
- Open the file with a header: `-- #NNN: <what it does>.`, then a bare `--`,
  then why it is needed. Cite a prior migration by filename when this one
  patches it.
- Name the slug after the object changed, `<table>_<column>` or
  `<function>_<what changed>`, lowercase with underscores. No dates in the
  slug; the prefix already carries one.
- Regenerate the schema docs: `supabase db reset`, then `npm run db:docs`, and
  commit the `dbdoc/` changes (CI fails stale docs)
- Regenerate the function and view definitions: `npm run db:definitions`, and
  commit the `supabase/definitions/` changes (CI fails stale files). Each
  function and view has one file there holding its current definition, so a
  migration that rewrites a function shows only the lines that changed. Never
  edit those files by hand; the migration is still what changes the database
- Regenerate the Supabase types: `npm run db:types`, and commit
  `js/database.types.ts` (CI fails it stale). Both sites typecheck against this
  file, so a table the app reads that changed without it is a type error
  nothing catches. Never edit it by hand; the generator is pinned in
  `scripts/ci/gen-types.js` so it writes the same file on every machine (a
  migration that drops a table regenerates with `--allow-fewer-tables`)
- Update [docs/RLS.md](docs/RLS.md) if the migration adds, alters, or drops an
  RLS policy (CI checks this too)
- Regenerate the policy export if policies changed: `npm run db:rls`, and
  commit `docs/rls_policies.csv` (CI fails a stale CSV)
- Pass the RLS policy tests: `supabase db reset` (applies migrations and the
  test seed), then `npm run test:rls`. CI runs the same suite on every
  supabase/ or tests/ change. If a policy legitimately changed, update the
  matching assertions in `tests/rls/` and the matrix in docs/RLS.md together
- A new table grants its own access in the migration that creates it:
  `revoke all on table public.<name> from public, anon, authenticated, service_role;`
  then a `grant` for each role that needs it.
  `20261007145043_team_raid_reports.sql` is the shape. From 2026-10-30 Supabase
  no longer grants the API roles on a new table in `public`, and this repo's
  own default grants (`20260706190427`, `20260724100000`) still re-run on a
  local `supabase db reset`, so without it a table can work locally and answer
  "permission denied" on production.
  `scripts/ci/new-table-grants-check.js` fails a migration that leaves either
  half out
- Get the review in [Reviewing a migration](#reviewing-a-migration) before
  it merges

### Reviewing a migration

Every pull request that adds a migration gets this review before it merges.
**The reviewer is never the one who wrote it**: a fresh agent session that
gets only the diff, the issue and this section, or a person. Then Kat's OK
merges it. Rex can be tagged so he sees it, but no pull request waits on him
(2026-10-22): a comment that arrives after the merge becomes a follow-up.

Everything below is something CI cannot catch. Each item is a real miss,
most of them found in Rex's reviews.

**Run it, don't just read it.**

1. `supabase db reset` applies the whole chain clean.
2. Call the new or changed functions, and read the new tables, as each kind of
   person, inside `withTxn` or a transaction that rolls back: a raider, an
   officer, the team leader, someone from another team, a guild officer, a site
   admin, and signed out. Every allow has a refusal beside it, so a quiet no-op
   cannot pass for a result.
3. When the migration rewrites data or rebuilds a table from another, rehearse
   it on `npm run db:snapshot` and compare the numbers a page shows before and
   after.
4. Anything the migration assumes about production data (no duplicates before
   a unique rule, no rows in the state a check forbids) is counted read-only on
   production first. A new unique rule or check on existing rows fails the
   deploy otherwise.

**What to look for.**

- **Who it acts on, not only who calls.** A function that checks the caller
  is an officer has to ask whose row it changes too. An officer could archive
  the team leader (#1382).
- **Identity comes from the account, never from what the caller types.** A
  character named by text has to be checked against the caller's own saved
  characters, the way `request_main_swap()` does. A stranger with an invite
  code could take over a departed raider's history (#1318).
- **A revived row resets what it should.** Bringing an archived row back
  keeps its history, not its officer-granted flags (#1318).
- **A trigger guard runs on every insert and update**, not only when the
  column it was written for changes. Changing `team_id` alone skipped the
  team check (#1437).
- **An officer write records who did it**, with `write_audit_log()` inside
  the function (#1316, #770).
- **Tests pin behaviour**, not only the catalog. A new table or function gets
  a file under `tests/rls/` with its refusals; a line on the anon allowlist
  says nothing about what the function does (#1316).
- **An unknown id gets a plain answer**, not a raw foreign key error (#1256,
  #1437).
- **No one-guild or one-team assumption.** `only_guild_id()` stopped grants
  for every guild the day a second one existed (#1323).
- **Archived rows.** Every reader that answers "what is this person on this
  team" skips archived memberships and characters, and every revive path is
  one the archive rules allow (#1382, #1434).
- **A read of a whole table pages.** `fetchAllPaged()` covers reads by
  `team_id`; a catalog read with no filter stops at 1000 rows just as quietly
  (#1330).
- **Rewriting a structured value keeps every key.** List every key actually in
  production's rows, not only the ones the issue names. The audit log lost its
  TARGET for good (#377).
- **A function's label matches what it calls.** A function calling a `stable`
  one cannot be `immutable` (#1306).
- **The docs say what the code now does.** `docs/RLS.md`, the table count and
  coverage map in `docs/backup-restore.md` (missed at least six times),
  `README.md`, and comments in `js/` and `app/src` that name the old rule
  (#1197, #1199, #1202). A claim in the decisions log is checked, not repeated
  (#1306).
- **The app's gate names the same people as the database's.** An officer-only
  page and the function behind it check the same roles (#1340).

The review is posted on the pull request: what was run, what was measured,
what was found, and what holds.

**The `test:rls` script runs the files in parallel, and that holds only while
no two files write the same row
([#1123](https://github.com/katogaming88/WGA-Raid-Hub/issues/1123)).** Vitest
runs up to one file per core (minus one) at a time against a single Postgres,
so a test that writes a seeded row holds a lock another file may be waiting on
in the opposite order; Postgres breaks that by killing one transaction, which
surfaces as `deadlock detected` in whichever file lost, on a different case each
run, and it scales with core count: a 16-core machine failed on every cold run
while CI's 4-core runner stayed green. Since #2201 the script pins
`--maxWorkers=3`, what CI's runner picks anyway, so every machine runs it the
same way; it takes no longer than 16 did. From #1115 to #1123 the script carried
`--no-file-parallelism` to make the result the same everywhere, at about 23
seconds against 7. What replaced the flag is the rule in "Writing RLS tests"
below (a test writes rows it minted, never a seeded `players` or
`team_members` row), a season day allocated per transaction, and one exception
the script keeps: `snapshot-personas.test.js` empties `auth.users`, which takes
every seeded account and grant row, so it runs as a second invocation after
the others. That split lives only on the npm script: `npx vitest run tests/rls`
invoked directly runs that file beside the rest and can still deadlock. A few
seeded rows are still written today (team 1's `team_settings` row by five files,
two seeded `boe_items` rows by `boe.test.js`, a seeded `bis_requests` row by
`submit-bis-link.test.js`), each a wait behind whichever file holds the row and
never part of a measured cycle; nothing in CI enforces the rule. CI runs the
suite cold after a `supabase db reset`, which is exactly the run that shows a
contended row, so a green check there is the check, and a new write to a seeded
row is how the flake comes back.

### Writing RLS tests

Every file in `tests/rls/` runs as its own worker against one database, so a
fixture that commits is visible to every other file until something deletes it.
That is not a small window to accept: two files writing the same row made a
third fail on a different case each run, and because the cleanup closed the
window, the table was clean by the time anyone queried it and the failure read
as a bug in the file that failed (#1021).

**Fixtures go inside `withTxn` from `tests/rls/helpers.js`**, which opens one
connection, runs everything in one transaction and always rolls back. It hands
the test a postgres-role `q` for fixtures and assertions, and `asRole`,
`asUser` and `asAnon` for calls made as a PostgREST role on that same
connection. Same connection is the point: a role-scoped read can then see the
rows the test just wrote without any of them being committed. An impersonated
call leaves nothing behind when it returns, whether it succeeded or raised: the
role, the caller's claims and the savepoint it rode on are all gone, so a `q`
after it runs as postgres with no caller, and a fixture written or a row read
back there is never done as the person the previous call played (#1131).

```js
await withTxn(async ({ q, asRole }) => {
  await q("insert into public.raid_schedule (team_id, weekday, start_time) values (1, 4, '20:00')");
  const res = await asRole('authenticated', RAIDER_T1)('select count(*)::int as n from public.raid_schedule');
  expect(res.rows[0].n).toBe(0);
});
```

`countAs` and `queryAs` open a connection of their own, so they cannot see an
uncommitted fixture. Use them against seeded data, never against a row the test
wrote. Reaching for `pool.query` to work around that is what created the
problem above.

`scripts/ci/rls-no-autocommit-check.js` enforces this and runs in the Lint
workflow. It parses each file rather than grepping it. A call that writes
nothing declares so on or just above itself, and one annotation covers exactly
one call, the nearest one within three lines below it, so a second call needs
its own (#1132). This is how the pg_proc catalog read in
`function-invariants.test.js` passes:

```js
// rls-pool-read-only: reads the pg_proc catalog, writes nothing.
```

Run it locally with `node scripts/ci/rls-no-autocommit-check.js`. It cannot see
a hand-rolled `pool.connect()` that commits instead of rolling back, so a new
harness of your own is on you rather than on the check.

**Rows a test writes are rows it minted.** A write to a seeded row (`players`
id 1, `team_members` id 3, the approved signup) is a lock another file may be
waiting on in the opposite order, which is where `deadlock detected` comes from
(#1123). `tests/rls/helpers.js` has four factories for rows of the test's own,
each taking the transaction's `q` and returning what the test needs to name the
row: `seedPlayer(q, { memberId })` (a character on a team, linked to a member
when the case needs a raider to own one), `seedMember(q, { teamId, role })` (a
member with an account, so `asUser(uid, ...)` acts as them), `seedTeam(q)` (a
team with its settings row and its own officer, leader and raider, for a case
that changes team-wide state such as `close_season()`) and
`seedSignup(q, { teamId })` (an approved signup for `add_signup_to_roster()`).
Think of a shared workshop: the seed is the demonstration bench everyone can
look at, and a test that wants to drill something brings its own board. Seeded
rows are read, never written. A season code is a primary key, so two files
seeding the same code wait on each other too: name it after the file.
`seedSeason(q, code)` returns the single day it gave the season, taken from the
transaction id so no two workers hold the same one.

```js
await withTxn(async ({ q, asUser }) => {
  const mine = await seedPlayer(q, { memberId: RAIDER_T1_MEMBER });
  const res = await asUser(RAIDER_T1, 'select public.is_own_player($1) as own', [mine]);
  expect(res.rows[0].own).toBe(true);
});
```
