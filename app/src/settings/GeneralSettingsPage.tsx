import { isViserioUrl } from '../guild/guild';
import { useState } from 'react';
import { HelpLink } from '../help/HelpPanel';
import { Link, useLocation } from 'react-router';
import { usePageCan } from '../auth/access';
import { useAddress, useTeam } from '../data/address';
import { GENERAL_SETTINGS_TABS, canAny } from '../layout/nav';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { answerLabel, TURN_OFF_ANSWERS } from '../calendar/calendar';
import { errorMessage } from '../lib/errors';
import { InviteLinkSection } from '../invite/InviteLinkPage';
import { RankPermissionsSection, RanksSection } from './RanksSettingsPage';
import { clampInt, ENCHANT_CHECKS, VAULT_ROWS, type EnchantCheck, type VaultRule } from './settings';
import {
  useGeneralSettings,
  useSaveAttendanceShares,
  useSaveAttendanceTentative,
  useSaveRsvpOff,
  useSaveAuditRules,
  useSaveRosterTargets,
  useSaveSeasonView,
  useSaveTrialThresholds,
  useSaveViserioUrl,
  useSaveWclUrl,
  type GeneralSettings
} from './useSettings';
import { useAttendanceShares } from '../profile/useProfile';
import type { AttendanceShares, ShareMode } from '../profile/profile';
import { useHashTarget } from '../lib/useHashTarget';
import { TEAM_FEATURES, useSaveFeatures, useTeamFeatures, type Features } from './features';
import './settings.css';

// Settings > General (#1357, #1735, #1824): the team's setup, one tab per area,
// each with its own address like Guild settings. General holds the basics
// (Warcraft Logs page, roster sizes, trial thresholds, roster audit rules) for whoever can manage
// the team and the invite link for whoever can edit the roster; Ranks and Rank
// Permissions are for whoever can promote assistants (who can also manage the team). A tab shows only to those
// who can use it. Season View moved to Settings > Season (#1735), the Discord
// signup sheet to Discord (#994).
export function GeneralSettingsPage() {
  const team = useTeam();
  const { guild } = useAddress();
  const { pathname } = useLocation();
  const { can } = usePageCan();
  const base = `/g/${guild.key}/t/${team.key}`;
  const tabs = GENERAL_SETTINGS_TABS.filter((t) => canAny(can, t.abilities));
  const ranks = pathname.endsWith('/settings/ranks');
  const grid = pathname.endsWith('/settings/rank-permissions');

  return (
    <section className="page settings-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">General settings</h1>
        <p className="text-muted page-subtitle">
          <HelpLink />
        </p>
      </div>
      <nav className="report-tabs" aria-label="General settings">
        {tabs.map((tab) => {
          const to = `${base}/${tab.to}`;
          return (
            <Link key={tab.to} to={to} aria-current={pathname === to ? 'page' : undefined}>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {ranks ? (
        <RanksSection />
      ) : grid ? (
        <RankPermissionsSection />
      ) : (
        <>
          {can('manageTeam') && <TeamBasics teamId={team.id} />}
          {/* An open-roster or Forever team is joined from its Home, and the
              database refuses its invite links (#2001). */}
          {can('editRoster') && !team.openRoster && team.game === 'retail' && <InviteLinkSection />}
        </>
      )}
    </section>
  );
}

function TeamBasics({ teamId }: { teamId: number }) {
  const team = useTeam();
  const query = useGeneralSettings(teamId);
  const features = useTeamFeatures(teamId);
  const attendanceOn = features.data?.attendance ?? true;
  return (
    <DataState query={query} label="settings">
      {(settings) => (
        <div className="settings-cards">
          {features.isSuccess && <FeaturesCard teamId={teamId} saved={features.data} />}
          <WclUrlCard teamId={teamId} settings={settings} />
          <ViserioUrlCard teamId={teamId} settings={settings} />
          <RosterTargetsCard teamId={teamId} settings={settings} />
          {/* An open roster has no trials (#2001). */}
          {!team.openRoster && <TrialThresholdsCard teamId={teamId} settings={settings} />}
          <AuditRulesCard teamId={teamId} settings={settings} />
          <RsvpAnswersCard teamId={teamId} settings={settings} />
          {attendanceOn && (
            <>
              <AttendanceCard teamId={teamId} settings={settings} />
              <AttendanceSharesCard teamId={teamId} />
            </>
          )}
        </div>
      )}
    </DataState>
  );
}

export function SeasonViewCard({
  teamId,
  settings,
  options
}: {
  teamId: number;
  settings: GeneralSettings;
  options: string[];
}) {
  const { announce } = useStatus();
  const [value, setValue] = useState(settings.seasonView ?? '');
  const save = useSaveSeasonView(teamId);

  const onSave = () =>
    save.mutate(value || null, {
      onSuccess: () => announce('success', value ? 'Saved!' : 'Cleared.'),
      onError: (error) => announce('error', errorMessage(error))
    });

  return (
    <div className="card settings-card">
      <h2>Season View</h2>
      <p className="text-muted">
        The season your team is planning items and Wishlist for. Leave on Live season and the Priority tab and Wishlist
        reflect the current raiding season automatically. This does not affect signups.
      </p>
      <div className="settings-row">
        <label className="visually-hidden" htmlFor="season-view-select">
          Season view
        </label>
        <select id="season-view-select" className="select" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Live season (current)</option>
          {options.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function TrialThresholdsCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const { announce } = useStatus();
  const [weeks, setWeeks] = useState(String(settings.trialWeeks));
  const [attend, setAttend] = useState(String(settings.trialAttend));
  const save = useSaveTrialThresholds(teamId);

  const onSave = () => {
    const w = clampInt(Number(weeks) || 4, 1, 52);
    const a = clampInt(Number(attend) || 75, 0, 100);
    setWeeks(String(w));
    setAttend(String(a));
    save.mutate(
      { weeks: w, attend: a },
      { onSuccess: () => announce('success', 'Saved!'), onError: (error) => announce('error', errorMessage(error)) }
    );
  };

  return (
    <div className="card settings-card">
      <h2>Trial Promotion Thresholds</h2>
      <p className="text-muted">A trial player appears in the promotion alert once they meet both thresholds.</p>
      <div className="settings-row">
        <span className="text-muted">At least</span>
        <label className="visually-hidden" htmlFor="trial-weeks-input">
          Weeks on roster
        </label>
        <input
          id="trial-weeks-input"
          type="number"
          className="input settings-number"
          min={1}
          max={52}
          value={weeks}
          onChange={(e) => setWeeks(e.target.value)}
        />
        <span className="text-muted">weeks on roster and</span>
        <label className="visually-hidden" htmlFor="trial-attend-input">
          Percent attendance
        </label>
        <input
          id="trial-attend-input"
          type="number"
          className="input settings-number"
          min={0}
          max={100}
          value={attend}
          onChange={(e) => setAttend(e.target.value)}
        />
        <span className="text-muted">% attendance</span>
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function RosterTargetsCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const { announce } = useStatus();
  const [tank, setTank] = useState(settings.targetTankCount == null ? '' : String(settings.targetTankCount));
  const [heal, setHeal] = useState(settings.targetHealCount == null ? '' : String(settings.targetHealCount));
  const save = useSaveRosterTargets(teamId);

  const onSave = () => {
    const tankParsed = tank.trim() === '' ? null : clampInt(Number(tank), 0, 20);
    const healParsed = heal.trim() === '' ? null : clampInt(Number(heal), 0, 20);
    save.mutate(
      { tank: tankParsed, heal: healParsed },
      { onSuccess: () => announce('success', 'Saved!'), onError: (error) => announce('error', errorMessage(error)) }
    );
  };

  return (
    <div className="card settings-card">
      <h2>Target Roster Sizes</h2>
      <p className="text-muted">
        Shown to raiders signing up as Tank or Healer: once the roster meets or exceeds a target, they see a nudge to
        consider DPS/backup instead. Leave a field blank to skip the nudge for that role.
      </p>
      <div className="settings-row">
        <label className="text-muted" htmlFor="target-tank-input">
          Tanks
        </label>
        <input
          id="target-tank-input"
          type="number"
          className="input settings-number"
          min={0}
          max={20}
          value={tank}
          onChange={(e) => setTank(e.target.value)}
        />
        <label className="text-muted" htmlFor="target-heal-input">
          Healers
        </label>
        <input
          id="target-heal-input"
          type="number"
          className="input settings-number"
          min={0}
          max={20}
          value={heal}
          onChange={(e) => setHeal(e.target.value)}
        />
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function WclUrlCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  return (
    <TeamLinkCard
      id="wcl-url-input"
      title="WarcraftLogs Guild URL"
      help="This team's own WarcraftLogs guild page, shown as an icon on the team's card on Guild home. Leave blank to hide it."
      placeholder="https://www.warcraftlogs.com/guild/id/..."
      saved={settings.warcraftLogsUrl}
      save={useSaveWclUrl(teamId)}
    />
  );
}

function ViserioUrlCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  return (
    <TeamLinkCard
      id="viserio-url-input"
      title="Viserio link"
      help="This team's page on Viserio (wowutils.com), shown as an icon on the team's card on Guild home. Leave blank to hide it."
      placeholder="https://wowutils.com/..."
      saved={settings.viserioUrl}
      save={useSaveViserioUrl(teamId)}
      problem={(url) => (isViserioUrl(url) ? null : 'Use a link that starts with https://wowutils.com/')}
    />
  );
}

// One link a team shows on Guild home.
function TeamLinkCard({
  id,
  title,
  help,
  placeholder,
  saved,
  save,
  problem
}: {
  id: string;
  title: string;
  help: string;
  placeholder: string;
  saved: string;
  save: ReturnType<typeof useSaveWclUrl>;
  // Why a link can't be saved, or null when it can.
  problem?: (url: string) => string | null;
}) {
  const { announce } = useStatus();
  const [url, setUrl] = useState(saved);
  const trimmed = url.trim();
  const wrong = trimmed && problem ? problem(trimmed) : null;

  const onSave = () => {
    setUrl(trimmed);
    save.mutate(trimmed, {
      onSuccess: () => announce('success', trimmed ? 'Saved!' : 'Cleared.'),
      onError: (error) => announce('error', errorMessage(error))
    });
  };

  return (
    <div className="card settings-card">
      <h2>{title}</h2>
      <p className="text-muted">{help}</p>
      <div className="settings-row">
        <label className="visually-hidden" htmlFor={id}>
          {title}
        </label>
        <input
          id={id}
          type="text"
          className="input settings-url"
          placeholder={placeholder}
          value={url}
          aria-invalid={!!wrong}
          aria-describedby={wrong ? `${id}-problem` : undefined}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending || !!wrong}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
      {wrong && (
        <p className="form-error" id={`${id}-problem`}>
          {wrong}
        </p>
      )}
    </div>
  );
}

// #2021: the parts of the site the team uses. One switched off leaves the
// menu, Home and profiles, and its pages say the team doesn't use them.
function FeaturesCard({ teamId, saved }: { teamId: number; saved: Features }) {
  const { announce } = useStatus();
  const { can } = usePageCan();
  const leader = can('leadTeam');
  const [on, setOn] = useState(saved);
  const save = useSaveFeatures(teamId);
  const unchanged = TEAM_FEATURES.every((f) => on[f.key] === saved[f.key]);
  const onSave = () =>
    save.mutate(on, {
      onSuccess: () => announce('success', 'Saved!'),
      onError: (error) => announce('error', errorMessage(error))
    });

  return (
    <div className="card settings-card">
      <h2>Features</h2>
      <p className="text-muted">
        {leader
          ? 'Untick a part of the site your team doesn’t use. It leaves the menu, Home and profiles. Nothing is deleted, so turning it back on brings it all back.'
          : 'The parts of the site your team uses. Only the team leader can change these.'}
      </p>
      <fieldset className="settings-checks" disabled={!leader}>
        <legend className="visually-hidden">Parts of the site the team uses</legend>
        {TEAM_FEATURES.map((f) => (
          <label key={f.key} className="settings-check">
            <input
              type="checkbox"
              checked={on[f.key]}
              onChange={(e) => setOn((now) => ({ ...now, [f.key]: e.target.checked }))}
            />
            <span>
              {f.label} <span className="text-muted">{f.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {leader && (
        <div className="settings-row">
          <button
            type="button"
            className="button button-primary"
            onClick={onSave}
            disabled={save.isPending || unchanged}
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}
    </div>
  );
}

// #1932: which RSVP answers raiders can pick on the Calendar, in the Discord
// signup sheet and from the bot. Present (Attending on an optional night) and
// Absent are always offered, so a raider can always say whether they are coming.
function RsvpAnswersCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const { announce } = useStatus();
  const team = useTeam();
  const [off, setOff] = useState<string[]>(settings.rsvpOff);
  const save = useSaveRsvpOff(teamId);
  const unchanged = TURN_OFF_ANSWERS.every((a) => off.includes(a) === settings.rsvpOff.includes(a));

  const toggle = (answer: string, offered: boolean) =>
    setOff((now) => (offered ? now.filter((a) => a !== answer) : [...now, answer]));
  const onSave = () =>
    save.mutate(
      { off, teamKey: team.key },
      {
        onSuccess: () => announce('success', 'Saved!'),
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <div className="card settings-card">
      <h2>RSVP answers</h2>
      <p className="text-muted">
        Tick the answers your raiders can pick. Present and Absent are always offered. An answer you turn off leaves the
        Calendar, the Discord raid night post and the bot. A raider who already picked it keeps it, and is asked to
        answer again.
      </p>
      <fieldset className="settings-checks">
        <legend className="visually-hidden">Answers raiders can pick</legend>
        {TURN_OFF_ANSWERS.map((answer) => (
          <label key={answer} className="settings-check">
            <input type="checkbox" checked={!off.includes(answer)} onChange={(e) => toggle(answer, e.target.checked)} />
            {answerLabel(answer)}
          </label>
        ))}
      </fieldset>
      <div className="settings-row">
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending || unchanged}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

// #1846: what a Calendar RSVP of Tentative becomes when the raider isn't in
// the log. The other RSVPs fill in on their own; this one is the team's call
// (Kat, 2026-11-16). The leave statuses are left out (#1860).
// Each labelled with the share it counts for today on this team (#1525).
const TENTATIVE_STATUSES = ['Present', 'Bench', 'Late (with notice)', 'Excused', 'Late (no notice)', 'No Show'];

// The marks in the order the shares card lists them (#1525).
const SHARE_MARKS = [
  'Present',
  'Bench',
  'Extended Leave',
  'Late (with notice)',
  'Excused',
  'Late (no notice)',
  'No Show'
];

const asPct = (share: number) => Math.round(share * 100);

function AttendanceCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const { announce } = useStatus();
  const [value, setValue] = useState(settings.attendanceTentative ?? '');
  const save = useSaveAttendanceTentative(teamId);
  const shares = useAttendanceShares(teamId);
  const newest = shares.data?.sets[0]?.shares;
  // A team that turned Tentative off has no Tentative RSVPs to place (#1932).
  const tentativeOn = !settings.rsvpOff.includes('Tentative');

  const onSave = () =>
    save.mutate(value || null, {
      onSuccess: () => announce('success', 'Saved!'),
      onError: (error) => announce('error', errorMessage(error))
    });

  return (
    <div className="card settings-card">
      <h2>Attendance</h2>
      <p className="text-muted">
        When a raider says Absent or Late in the Calendar before the raid starts, attendance marks them Excused or Late
        (with notice) on its own.{tentativeOn && ' Tentative is your call:'}
      </p>
      {tentativeOn && (
        <>
          <label className="field-label" htmlFor="attendance-tentative">
            Said Tentative, then wasn't in the log
          </label>
          <div className="settings-row">
            <select
              id="attendance-tentative"
              className="input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            >
              <option value="">Needs a look (an officer picks)</option>
              {TENTATIVE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {newest?.[status] !== undefined ? `${status} (${asPct(newest[status])}%)` : status}
                </option>
              ))}
            </select>
            <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// #1525: how much each mark counts toward a raider's attendance, the team's
// own, and what a change does to nights already raided.
function AttendanceSharesCard({ teamId }: { teamId: number }) {
  const shares = useAttendanceShares(teamId);
  const ref = useHashTarget<HTMLDivElement>('attendance-shares');
  return (
    <div className="card settings-card" id="attendance-shares" ref={ref}>
      <h2>How much each attendance mark counts</h2>
      <p className="text-muted">
        Each raid night counts toward a raider’s attendance as the percentage you set for its mark. The attendance
        percentage and the priority score both use them.
      </p>
      <DataState query={shares} label="how much each mark counts">
        {(data) => <AttendanceSharesForm teamId={teamId} shares={data} />}
      </DataState>
    </div>
  );
}

function AttendanceSharesForm({ teamId, shares }: { teamId: number; shares: AttendanceShares }) {
  const { announce } = useStatus();
  const save = useSaveAttendanceShares(teamId);
  const newest = shares.sets[0]?.shares ?? {};
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(SHARE_MARKS.map((m) => [m, String(asPct(newest[m] ?? 0))]))
  );
  const [mode, setMode] = useState<ShareMode>(shares.mode);
  const valid = SHARE_MARKS.every((m) => /^\d{1,3}$/.test(values[m] ?? '') && Number(values[m]) <= 100);

  const onSave = () =>
    save.mutate(
      {
        shares: Object.fromEntries(SHARE_MARKS.map((m) => [m, Number(values[m]) / 100])),
        mode
      },
      {
        onSuccess: () => announce('success', 'Saved!'),
        onError: (error) => announce('error', errorMessage(error))
      }
    );

  return (
    <>
      <div className="shares-grid">
        {SHARE_MARKS.map((mark) => {
          const id = `share-${mark.replace(/\W+/g, '-').toLowerCase()}`;
          return (
            <div key={mark} className="shares-row">
              <label htmlFor={id}>{mark}</label>
              <span className="settings-row">
                <input
                  id={id}
                  className="input settings-number"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  inputMode="numeric"
                  value={values[mark]}
                  onChange={(e) => setValues({ ...values, [mark]: e.target.value })}
                />
                %
              </span>
            </div>
          );
        })}
      </div>
      <fieldset className="shares-mode">
        <legend className="field-label">When you change a percentage</legend>
        <label>
          <input type="radio" name="shares-mode" checked={mode === 'recount'} onChange={() => setMode('recount')} />{' '}
          Recount the season: every night counts by the new percentages
        </label>
        <label>
          <input
            type="radio"
            name="shares-mode"
            checked={mode === 'from_change'}
            onChange={() => setMode('from_change')}
          />{' '}
          From the change on: nights already raided keep the percentages they had
        </label>
        <p className="text-dim">A change counts from today, today’s raid included.</p>
      </fieldset>
      {!valid && <p className="form-error">Each percentage is a whole number from 0 to 100.</p>}
      <div className="settings-row">
        <button type="button" className="button button-primary" onClick={onSave} disabled={!valid || save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </>
  );
}

const NO_RULE: VaultRule = { raid: 0, dungeon: 0, world: 0 };

// The roster audit's rules (#1638): how strict the enchant and gem check is,
// and an optional weekly vault minimum. Everyone on the team sees the rule in
// force on the audit's Enchants & gems tab.
function AuditRulesCard({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const { announce } = useStatus();
  const [check, setCheck] = useState<EnchantCheck>(settings.enchantCheck);
  const [vault, setVault] = useState<VaultRule>(settings.vaultRule ?? NO_RULE);
  const save = useSaveAuditRules(teamId);
  const none = !vault.raid && !vault.dungeon && !vault.world;

  const onSave = () =>
    save.mutate(
      { enchantCheck: check, vaultRule: none ? null : vault },
      { onSuccess: () => announce('success', 'Saved!'), onError: (error) => announce('error', errorMessage(error)) }
    );

  return (
    <div className="card settings-card">
      <h2>Roster audit</h2>
      <fieldset className="audit-rules-fieldset">
        <legend className="field-label">Enchant and gem check</legend>
        <p className="text-muted">In all three, enchants and gems must be from the current expansion.</p>
        <div className="audit-checks">
          {ENCHANT_CHECKS.map((option) => (
            <label key={option.id} className="audit-check">
              <input
                type="radio"
                name="enchant-check"
                value={option.id}
                checked={check === option.id}
                onChange={() => setCheck(option.id)}
              />
              <strong>{option.name}</strong>
              <span className="text-muted">{option.description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="audit-rules-fieldset">
        <legend className="field-label">Vault rule</legend>
        <p className="text-muted">
          The fewest Great Vault slots each raider should fill every week. The audit shows and counts it only once one
          is set.
        </p>
        <div className="settings-row">
          {VAULT_ROWS.map((row) => (
            <label key={row.id} className="settings-row">
              <span className="text-muted">{row.name}</span>
              <select
                className="select"
                value={vault[row.id]}
                onChange={(e) => setVault({ ...vault, [row.id]: Number(e.target.value) })}
              >
                <option value={0}>No minimum</option>
                <option value={1}>1 slot</option>
                <option value={2}>2 slots</option>
                <option value={3}>3 slots</option>
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="settings-row">
        <button type="button" className="button button-primary" onClick={onSave} disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
