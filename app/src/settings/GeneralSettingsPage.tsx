import { isViserioUrl } from '../guild/guild';
import { useId, useState } from 'react';
import { HelpLink } from '../help/HelpPanel';
import { Link, useLocation } from 'react-router';
import { usePageCan } from '../auth/access';
import { useAddress, useTeam } from '../data/address';
import { GENERAL_SETTINGS_TABS, canAny } from '../layout/nav';
import { DataState } from '../components/DataState';
import { useStatus } from '../components/Status';
import { answerLabel, TURN_OFF_ANSWERS } from '../calendar/calendar';
import { errorMessage } from '../lib/errors';
import { InviteLinkRow } from '../invite/InviteLinkPage';
import { RankPermissionsSection, RanksSection } from './RanksSettingsPage';
import { clampInt, ENCHANT_CHECKS, VAULT_ROWS, type EnchantCheck, type VaultRule } from './settings';
import {
  useGeneralSettings,
  useSaveAttendanceShares,
  useSaveAttendanceTentative,
  useSaveRsvpOff,
  useSaveAuditRules,
  useSaveTrialThresholds,
  useSaveViserioUrl,
  useSaveWclUrl,
  type GeneralSettings
} from './useSettings';
import { useAttendanceShares } from '../profile/useProfile';
import type { AttendanceShares, ShareMode } from '../profile/profile';
import { useHashTarget } from '../lib/useHashTarget';
import { TEAM_FEATURES, useSaveFeatures, useTeamFeatures, type Features } from './features';
import { SaveButton, SettingRow, SettingsGroup, SettingsGroups } from './SettingRows';
import './settings.css';

// Settings > General (#1357, #1735, #1824): the team's setup, one tab per area,
// each with its own address like Guild settings. General holds the basics
// (trials, raid nights, gear checks, links, features) for whoever can manage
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
          {' · '}
          <Link to="/help#raid-hub-sync">Get the Raid Hub Sync app</Link>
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
      {ranks ? <RanksSection /> : grid ? <RankPermissionsSection /> : <TeamBasics />}
    </section>
  );
}

function TeamBasics() {
  const team = useTeam();
  const { can } = usePageCan();
  // An open-roster or Forever team is joined from its Home, and the database
  // refuses its invite links (#2001).
  const invites = can('editRoster') && !team.openRoster && team.game === 'retail';
  if (can('manageTeam')) return <TeamSettings teamId={team.id} invites={invites} />;
  return (
    invites && (
      <SettingsGroups>
        <SettingsGroup title="Links and access">
          <InviteLinkRow />
        </SettingsGroup>
      </SettingsGroups>
    )
  );
}

function TeamSettings({ teamId, invites }: { teamId: number; invites: boolean }) {
  const team = useTeam();
  const query = useGeneralSettings(teamId);
  const features = useTeamFeatures(teamId);
  const attendanceOn = features.data?.attendance ?? true;
  const saveWcl = useSaveWclUrl(teamId);
  const saveViserio = useSaveViserioUrl(teamId);
  return (
    <DataState query={query} label="settings">
      {(settings) => (
        <SettingsGroups columns>
          {/* An open roster has no trials (#2001). */}
          {!team.openRoster && (
            <SettingsGroup title="Roster">
              <TrialThresholdsRow teamId={teamId} settings={settings} />
            </SettingsGroup>
          )}
          <SettingsGroup title="Raid nights">
            <RsvpAnswersRow teamId={teamId} settings={settings} />
            {attendanceOn && (
              <>
                {/* A team that turned Tentative off has none to place (#1932). */}
                {!settings.rsvpOff.includes('Tentative') && <TentativeRow teamId={teamId} settings={settings} />}
                <AttendanceSharesRow teamId={teamId} />
              </>
            )}
          </SettingsGroup>
          <GearChecksGroup teamId={teamId} settings={settings} />
          <SettingsGroup title="Links and access">
            <TeamLinkRow
              title="Warcraft Logs page"
              placeholder="https://www.warcraftlogs.com/guild/id/..."
              saved={settings.warcraftLogsUrl}
              save={saveWcl}
            />
            <TeamLinkRow
              title="Viserio link"
              placeholder="https://wowutils.com/..."
              saved={settings.viserioUrl}
              save={saveViserio}
              problem={(url) => (isViserioUrl(url) ? null : 'Use a link that starts with https://wowutils.com/')}
            />
            {invites && <InviteLinkRow />}
          </SettingsGroup>
          {features.isSuccess && (
            <SettingsGroup title="Parts of the site you use">
              <FeaturesRow teamId={teamId} saved={features.data} />
            </SettingsGroup>
          )}
        </SettingsGroups>
      )}
    </DataState>
  );
}

// What every row says once it saves, or why it didn't.
function useSaveMessages() {
  const { announce } = useStatus();
  return {
    onSuccess: () => announce('success', 'Saved!'),
    onError: (error: Error) => announce('error', errorMessage(error))
  };
}

function TrialThresholdsRow({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const messages = useSaveMessages();
  const [weeks, setWeeks] = useState(String(settings.trialWeeks));
  const [attend, setAttend] = useState(String(settings.trialAttend));
  const save = useSaveTrialThresholds(teamId);

  const onSave = () => {
    const w = clampInt(Number(weeks) || 4, 1, 52);
    const a = clampInt(Number(attend) || 75, 0, 100);
    setWeeks(String(w));
    setAttend(String(a));
    save.mutate({ weeks: w, attend: a }, messages);
  };

  return (
    <SettingRow
      title="Trial promotion"
      hint="A trial shows in the promotion alert once they meet both."
      save={{
        changed: weeks !== String(settings.trialWeeks) || attend !== String(settings.trialAttend),
        pending: save.isPending,
        onSave
      }}
    >
      <span className="set-pair">
        <span className="text-muted">At least</span>
        <input
          aria-label="Weeks on roster"
          type="number"
          className="input settings-number"
          min={1}
          max={52}
          value={weeks}
          onChange={(e) => setWeeks(e.target.value)}
        />
        <span className="text-muted">weeks and</span>
      </span>
      <span className="set-pair">
        <input
          aria-label="Percent attendance"
          type="number"
          className="input settings-number"
          min={0}
          max={100}
          value={attend}
          onChange={(e) => setAttend(e.target.value)}
        />
        <span className="text-muted">% attendance</span>
      </span>
    </SettingRow>
  );
}

// One link a team shows on Guild home.
function TeamLinkRow({
  title,
  placeholder,
  saved,
  save,
  problem
}: {
  title: string;
  placeholder: string;
  saved: string;
  save: ReturnType<typeof useSaveWclUrl>;
  // Why a link can't be saved, or null when it can.
  problem?: (url: string) => string | null;
}) {
  const { announce } = useStatus();
  const id = useId();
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
    <SettingRow
      title={title}
      hint="Shows as an icon on the team’s card on Guild home. Leave blank to hide it."
      save={{ changed: trimmed !== saved, pending: save.isPending, disabled: !!wrong, onSave }}
    >
      <input
        aria-label={title}
        type="text"
        className="input set-wide"
        placeholder={placeholder}
        value={url}
        aria-invalid={!!wrong}
        aria-describedby={wrong ? id : undefined}
        onChange={(e) => setUrl(e.target.value)}
      />
      {wrong && (
        <p className="form-error set-full" id={id}>
          {wrong}
        </p>
      )}
    </SettingRow>
  );
}

// #2021: the parts of the site the team uses. One switched off leaves the
// menu, Home and profiles, and its pages say the team doesn't use them.
function FeaturesRow({ teamId, saved }: { teamId: number; saved: Features }) {
  const messages = useSaveMessages();
  const { can } = usePageCan();
  const leader = can('leadTeam');
  const [on, setOn] = useState(saved);
  const save = useSaveFeatures(teamId);

  return (
    <SettingRow
      title="Features"
      hint={
        leader
          ? 'Untick what your team doesn’t use. It leaves the menu, Home and profiles. Nothing is deleted.'
          : 'The parts of the site your team uses. Only the team leader can change these.'
      }
      save={
        leader
          ? {
              changed: TEAM_FEATURES.some((f) => on[f.key] !== saved[f.key]),
              pending: save.isPending,
              onSave: () => save.mutate(on, messages)
            }
          : undefined
      }
    >
      <div className="set-choices">
        {TEAM_FEATURES.map((f) => (
          // eslint-disable-next-line jsx-a11y/label-has-associated-control -- the text is f.label below; the rule can't see through a prop
          <label key={f.key} className="set-choice">
            <input
              type="checkbox"
              checked={on[f.key]}
              disabled={!leader}
              onChange={(e) => setOn((now) => ({ ...now, [f.key]: e.target.checked }))}
            />
            <span>
              <strong>{f.label}</strong> <span className="text-muted">{f.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </SettingRow>
  );
}

// #1932: which RSVP answers raiders can pick on the Calendar, in the Discord
// signup sheet and from the bot. Present (Attending on an optional night) and
// Absent are always offered, so a raider can always say whether they are coming.
function RsvpAnswersRow({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const messages = useSaveMessages();
  const team = useTeam();
  const [off, setOff] = useState<string[]>(settings.rsvpOff);
  const save = useSaveRsvpOff(teamId);

  const toggle = (answer: string, offered: boolean) =>
    setOff((now) => (offered ? now.filter((a) => a !== answer) : [...now, answer]));

  return (
    <SettingRow
      title="RSVP answers"
      hint="The answers raiders can pick, here and in Discord. Present and Absent are always offered. A raider who already picked one you turn off is asked to answer again."
      save={{
        changed: TURN_OFF_ANSWERS.some((a) => off.includes(a) !== settings.rsvpOff.includes(a)),
        pending: save.isPending,
        onSave: () => save.mutate({ off, teamKey: team.key }, messages)
      }}
    >
      {TURN_OFF_ANSWERS.map((answer) => (
        <label key={answer} className="set-choice">
          <input type="checkbox" checked={!off.includes(answer)} onChange={(e) => toggle(answer, e.target.checked)} />
          {answerLabel(answer)}
        </label>
      ))}
    </SettingRow>
  );
}

// #1846: what a Calendar RSVP of Tentative becomes when the raider isn't in
// the log. The other RSVPs fill in on their own; this one is the team's call
// (Kat, 2026-11-16). The leave statuses are left out (#1860).
// Each labelled with the share it counts for today on this team (#1525).
const TENTATIVE_STATUSES = ['Present', 'Bench', 'Late (with notice)', 'Excused', 'Late (no notice)', 'No Show'];

// The marks in the order the shares row lists them (#1525).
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

function TentativeRow({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const messages = useSaveMessages();
  const saved = settings.attendanceTentative ?? '';
  const [value, setValue] = useState(saved);
  const save = useSaveAttendanceTentative(teamId);
  const shares = useAttendanceShares(teamId);
  const newest = shares.data?.sets[0]?.shares;
  const title = "Said Tentative, then wasn't in the log";

  return (
    <SettingRow
      title={title}
      hint="Absent and Late, said before the raid starts, are marked Excused and Late (with notice) on their own. Tentative is your call."
      save={{
        changed: value !== saved,
        pending: save.isPending,
        onSave: () => save.mutate(value || null, messages)
      }}
    >
      <select aria-label={title} className="select" value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Needs a look (an officer picks)</option>
        {TENTATIVE_STATUSES.map((status) => (
          <option key={status} value={status}>
            {newest?.[status] !== undefined ? `${status} (${asPct(newest[status])}%)` : status}
          </option>
        ))}
      </select>
    </SettingRow>
  );
}

// #1525: how much each mark counts toward a raider's attendance, the team's
// own, and what a change does to nights already raided.
function AttendanceSharesRow({ teamId }: { teamId: number }) {
  const shares = useAttendanceShares(teamId);
  const ref = useHashTarget<HTMLDivElement>('attendance-shares');
  return (
    <SettingRow
      id="attendance-shares"
      rowRef={ref}
      title="What each mark counts"
      hint="Used in the attendance percentage and the priority score."
    >
      <DataState query={shares} label="how much each mark counts">
        {(data) => <AttendanceSharesForm teamId={teamId} shares={data} />}
      </DataState>
    </SettingRow>
  );
}

function AttendanceSharesForm({ teamId, shares }: { teamId: number; shares: AttendanceShares }) {
  const messages = useSaveMessages();
  const save = useSaveAttendanceShares(teamId);
  const newest = shares.sets[0]?.shares ?? {};
  const saved = (mark: string) => String(asPct(newest[mark] ?? 0));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(SHARE_MARKS.map((m) => [m, saved(m)]))
  );
  const [mode, setMode] = useState<ShareMode>(shares.mode);
  const valid = SHARE_MARKS.every((m) => /^\d{1,3}$/.test(values[m] ?? '') && Number(values[m]) <= 100);

  const onSave = () =>
    save.mutate({ shares: Object.fromEntries(SHARE_MARKS.map((m) => [m, Number(values[m]) / 100])), mode }, messages);

  return (
    <div className="set-choices">
      <div className="shares-grid">
        {SHARE_MARKS.map((mark) => {
          const id = `share-${mark.replace(/\W+/g, '-').toLowerCase()}`;
          return (
            <div key={mark} className="shares-row">
              <label htmlFor={id}>{mark}</label>
              <span className="set-pair">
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
                <span className="text-muted">%</span>
              </span>
            </div>
          );
        })}
      </div>
      <fieldset className="shares-mode">
        <legend className="field-label">When you change a percentage</legend>
        <label className="set-choice">
          <input type="radio" name="shares-mode" checked={mode === 'recount'} onChange={() => setMode('recount')} />
          <span>
            <strong>Recount the season</strong>{' '}
            <span className="text-muted">every night counts by the new percentages</span>
          </span>
        </label>
        <label className="set-choice">
          <input
            type="radio"
            name="shares-mode"
            checked={mode === 'from_change'}
            onChange={() => setMode('from_change')}
          />
          <span>
            <strong>From the change on</strong>{' '}
            <span className="text-muted">nights before today keep the percentages they had</span>
          </span>
        </label>
      </fieldset>
      {!valid && <p className="form-error">Each percentage is a whole number from 0 to 100.</p>}
      <SaveButton
        changed={mode !== shares.mode || SHARE_MARKS.some((m) => values[m] !== saved(m))}
        pending={save.isPending}
        disabled={!valid}
        onSave={onSave}
      />
    </div>
  );
}

const NO_RULE: VaultRule = { raid: 0, dungeon: 0, world: 0 };

// The roster audit's rules (#1638): how strict the enchant and gem check is,
// and an optional weekly vault minimum. Everyone on the team sees the rule in
// force on the audit's Enchants & gems tab. One write saves both, so each
// row's Save sends the other's saved value.
function GearChecksGroup({ teamId, settings }: { teamId: number; settings: GeneralSettings }) {
  const messages = useSaveMessages();
  const savedVault = settings.vaultRule ?? NO_RULE;
  const [check, setCheck] = useState<EnchantCheck>(settings.enchantCheck);
  const [vault, setVault] = useState<VaultRule>(savedVault);
  const save = useSaveAuditRules(teamId);
  const none = !vault.raid && !vault.dungeon && !vault.world;

  return (
    <SettingsGroup title="Gear checks">
      <SettingRow
        title="Enchant and gem check"
        hint="Enchants and gems must be from the current expansion in all three."
        save={{
          changed: check !== settings.enchantCheck,
          pending: save.isPending,
          onSave: () => save.mutate({ enchantCheck: check, vaultRule: settings.vaultRule }, messages)
        }}
      >
        <div className="set-choices">
          {ENCHANT_CHECKS.map((option) => (
            // eslint-disable-next-line jsx-a11y/label-has-associated-control -- the text is option.name below; the rule can't see through a prop
            <label key={option.id} className="set-choice">
              <input
                type="radio"
                name="enchant-check"
                value={option.id}
                checked={check === option.id}
                onChange={() => setCheck(option.id)}
              />
              <span>
                <strong>{option.name}</strong> <span className="text-muted">{option.description}</span>
              </span>
            </label>
          ))}
        </div>
      </SettingRow>
      <SettingRow
        title="Vault rule"
        hint="The fewest Great Vault slots each raider should fill a week. Counted only once one is set."
        save={{
          changed: VAULT_ROWS.some((row) => vault[row.id] !== savedVault[row.id]),
          pending: save.isPending,
          onSave: () => save.mutate({ enchantCheck: settings.enchantCheck, vaultRule: none ? null : vault }, messages)
        }}
      >
        {VAULT_ROWS.map((row) => (
          <label key={row.id} className="set-pair">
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
      </SettingRow>
    </SettingsGroup>
  );
}
