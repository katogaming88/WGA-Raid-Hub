import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { timeRange } from '../calendar/calendar';
import { WEEKDAY_NAMES } from '../calendar/schedule';
import { SettingRow } from '../settings/SettingRows';
import {
  LANGUAGES,
  SECTIONS,
  draftAbout,
  type Heading,
  type SectionId,
  type Settings,
  type Spot,
  type SpecRow
} from './recruiting';

// The first four sections of Recruiting settings (#1548), the list that opens
// them and the wrapper every section uses.

export type Set = <K extends keyof Settings>(key: K, value: Settings[K]) => void;

const TITLES: Record<SectionId, string> = {
  recruiting: 'Recruiting',
  about: 'About the team',
  raid: 'How you raid',
  ask: 'What you ask for',
  questions: 'Application questions',
  looking: "Who you're looking for",
  discord: 'Discord'
};

// The seven sections down the left, each with where it stands under its name,
// orange while there is something left to do (#1769).
export function SectionList({
  heads,
  open,
  onOpen
}: {
  heads: Record<SectionId, Heading>;
  open: SectionId;
  onOpen: (id: SectionId) => void;
}) {
  const pick = (id: SectionId) => {
    onOpen(id);
    // Where the list is above the section (a phone), or the page is scrolled
    // past the section's top, bring that top into view.
    requestAnimationFrame(() => {
      const panel = document.getElementById(`rec-${id}`);
      const top = panel?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight / 2) panel?.scrollIntoView({ block: 'start' });
    });
  };
  return (
    <ul className="rec-list" aria-label="Sections">
      {SECTIONS.map((id) => (
        <li key={id}>
          <button type="button" aria-expanded={open === id} aria-controls={`rec-${id}`} onClick={() => pick(id)}>
            <span>{TITLES[id]}</span>{' '}
            <span className={heads[id].done ? 'rec-status' : 'rec-status rec-status-todo'}>{heads[id].status}</span>
            {heads[id].done ? (
              <span className="rec-done" aria-hidden="true">
                ✓
              </span>
            ) : (
              <span className="rec-todo">
                <span className="visually-hidden">, not done yet</span>
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

// A closed section stays mounted, hidden, so nothing typed in it is lost.
export function Section({
  id,
  open,
  help,
  children
}: {
  id: SectionId;
  open: boolean;
  help: string;
  children: ReactNode;
}) {
  return (
    <section id={`rec-${id}`} className="rec-panel" aria-labelledby={`rec-${id}-title`} hidden={!open}>
      <h2 id={`rec-${id}-title`}>{TITLES[id]}</h2>
      <p className="text-muted rec-help">{help}</p>
      {children}
    </section>
  );
}

const asNumber = (text: string): number | null => (text.trim() === '' ? null : Number(text));

// ---------------------------------------------------------------------------
// 1. Recruiting

export function RecruitingSection({ s, set, team }: { s: Settings; set: Set; team: string }) {
  return (
    <>
      <SettingRow
        title="Open or closed"
        hint={
          s.taking_applications
            ? `${team} shows Recruiting on its apply page, with the button below.`
            : `${team} shows Not recruiting and still shows how it raids. Open applications and trials carry on.`
        }
      >
        <label className="set-choice">
          <input
            type="checkbox"
            checked={s.taking_applications}
            onChange={(e) => set('taking_applications', e.target.checked)}
          />
          Taking applications
        </label>
      </SettingRow>
      <SettingRow title="How people join">
        <div className="set-choices">
          <label className="set-choice">
            <input
              type="radio"
              name="join"
              checked={s.join_method === 'application'}
              onChange={() => set('join_method', 'application')}
            />
            <span>
              <b>Application on Raid Hub</b>{' '}
              <span className="text-muted">
                They fill in your form; sending it adds them to the Discord and opens their ticket.
              </span>
            </span>
          </label>
          <label className="set-choice">
            <input
              type="radio"
              name="join"
              checked={s.join_method === 'discord_ticket'}
              onChange={() => set('join_method', 'discord_ticket')}
            />
            <span>
              <b>Discord ticket only</b>{' '}
              <span className="text-muted">
                Your apply page shows everything below, with a button to your ticket instead of a form.
              </span>
            </span>
          </label>
        </div>
        {s.join_method === 'discord_ticket' && (
          <label className="field set-full">
            <span className="field-label">Link to your Discord ticket</span>
            <input
              className="input"
              type="url"
              placeholder="https://discord.com/channels/..."
              value={s.ticket_link ?? ''}
              onChange={(e) => set('ticket_link', e.target.value.trim() === '' ? null : e.target.value)}
            />
          </label>
        )}
      </SettingRow>
      <SettingRow
        title="The guild's apply page"
        hint={`Turn off to recruit quietly: your own link still works, but ${team} isn't shown with the other teams.`}
      >
        <label className="set-choice">
          <input
            type="checkbox"
            checked={s.listed_on_guild_page}
            onChange={(e) => set('listed_on_guild_page', e.target.checked)}
          />
          List on the guild's apply page
        </label>
      </SettingRow>
    </>
  );
}

// ---------------------------------------------------------------------------
// 2. About the team

const MAX_ABOUT = 2000;

// Wraps the selected text, or puts the marks where the cursor is. Markdown: the
// public page renders bold, italic, a heading, a list and a link.
function wrap(text: string, start: number, end: number, before: string, after: string, fallback: string) {
  const picked = text.slice(start, end) || fallback;
  const next = text.slice(0, start) + before + picked + after + text.slice(end);
  return { next, from: start + before.length, to: start + before.length + picked.length };
}

export function AboutSection({
  s,
  set,
  team,
  nights,
  spots,
  specs
}: {
  s: Settings;
  set: Set;
  team: string;
  nights: { weekday: number; is_optional: boolean }[];
  spots: Spot[];
  specs: SpecRow[];
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const text = s.about ?? '';
  const edit = (before: string, after: string, fallback: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const { next, from, to } = wrap(text, start, end, before, after, fallback);
    set('about', next);
    // After React puts the new text in, select what was wrapped.
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from, to);
    });
  };
  const line = (mark: string, fallback: string) => {
    if (text === '') return set('about', mark + fallback);
    const start = ref.current?.selectionStart ?? text.length;
    const at = text.lastIndexOf('\n', start - 1) + 1;
    set('about', text.slice(0, at) + mark + text.slice(at));
  };
  return (
    <>
      <div className="rec-toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" className="button" aria-label="Bold" onClick={() => edit('**', '**', 'bold text')}>
          <b>B</b>
        </button>
        <button type="button" className="button" aria-label="Italic" onClick={() => edit('*', '*', 'italic text')}>
          <i>I</i>
        </button>
        <button type="button" className="button" aria-label="Heading" onClick={() => line('# ', 'Heading')}>
          H
        </button>
        <button type="button" className="button" aria-label="Bulleted list" onClick={() => line('- ', 'Item')}>
          List
        </button>
        <button
          type="button"
          className="button"
          aria-label="Link"
          onClick={() => edit('[', '](https://)', 'link text')}
        >
          Link
        </button>
      </div>
      <textarea
        ref={ref}
        className="textarea"
        rows={8}
        aria-label="About the team"
        value={text}
        onChange={(e) => set('about', e.target.value === '' ? null : e.target.value)}
        aria-invalid={text.length > MAX_ABOUT ? true : undefined}
      />
      <div className="rec-aboutfoot">
        {text.trim() === '' && (
          <span className="text-dim">
            Stuck?{' '}
            <button
              type="button"
              className="rec-link"
              onClick={() => set('about', draftAbout(team, nights, spots, specs))}
            >
              Start from a draft
            </button>{' '}
            built from your raid nights and who you're looking for.
          </span>
        )}
        <span className={text.length > MAX_ABOUT ? 'form-error' : 'text-dim'}>
          {text.length.toLocaleString('en-US')} / {MAX_ABOUT.toLocaleString('en-US')}
        </span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// 3. How you raid

const radio = (name: string, current: string, options: [string, string][], pick: (v: string) => void) =>
  options.map(([value, label]) => (
    <label key={value} className="set-choice">
      <input type="radio" name={name} checked={current === value} onChange={() => pick(value)} />
      {label}
    </label>
  ));

// A yes/no with the two ways of "yes" beside it (#2104). Off saves "none", which is a real
// answer; on shows the choices with the last one picked, or the first.
function RaidToggle<T extends string>({
  title,
  label,
  value,
  options,
  onChange
}: {
  title: string;
  label: string;
  value: 'none' | T;
  options: [T, string][];
  onChange: (v: 'none' | T) => void;
}) {
  const [last, setLast] = useState<T | null>(null);
  const first = options[0]?.[0];
  const turnOn = (v: T) => {
    setLast(v);
    onChange(v);
  };
  return (
    <SettingRow title={title}>
      <label className="set-choice">
        <input
          type="checkbox"
          checked={value !== 'none'}
          onChange={(e) => {
            if (!e.target.checked) onChange('none');
            else if (last ?? first) turnOn((last ?? first) as T);
          }}
        />
        {label}
      </label>
      {value !== 'none' && <div className="rec-segments">{radio(title, value, options, (v) => turnOn(v as T))}</div>}
    </SettingRow>
  );
}

export function RaidSection({
  s,
  set,
  nights,
  scheduleTo
}: {
  s: Settings;
  set: Set;
  nights: { weekday: number; start_time: string; duration_minutes: number; is_optional: boolean }[];
  scheduleTo: string;
}) {
  const [other, setOther] = useState('');
  const toggle = (lang: string, on: boolean) =>
    set('raid_languages', on ? [...s.raid_languages, lang] : s.raid_languages.filter((l) => l !== lang));
  const extras = s.raid_languages.filter((l) => !LANGUAGES.includes(l));
  const addOther = () => {
    const name = other.trim();
    if (name && !s.raid_languages.includes(name) && s.raid_languages.length < 5)
      set('raid_languages', [...s.raid_languages, name]);
    setOther('');
  };
  return (
    <>
      <h3 className="rec-sub">Schedule</h3>
      <SettingRow
        title="Raid nights"
        hint={
          <>
            From your raid schedule, so they never go out of date. Applicants see them in their own time zone.{' '}
            <Link to={scheduleTo}>Change the schedule</Link>
          </>
        }
      >
        {nights.length === 0 ? (
          <p className="text-muted">No raid nights yet.</p>
        ) : (
          <ul className="rec-nights">
            {[...nights]
              .sort((a, b) => a.weekday - b.weekday)
              .map((n, i) => (
                <li key={i}>
                  <b>{WEEKDAY_NAMES[n.weekday]}</b>
                  <span>
                    {timeRange({ start: n.start_time, durationMinutes: n.duration_minutes })}
                    {n.is_optional && <span className="text-muted"> (optional)</span>}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </SettingRow>
      <SettingRow title="Schedule note" hint="Optional. One line for anything unusual.">
        <input
          aria-label="Schedule note"
          className="input set-wide"
          maxLength={100}
          placeholder="A break, a moved night, an extra week"
          value={s.schedule_note ?? ''}
          onChange={(e) => set('schedule_note', e.target.value === '' ? null : e.target.value)}
        />
      </SettingRow>
      <RaidToggle
        title="Extra night"
        label="Show an extra night early in a season"
        value={s.extra_night}
        options={[
          ['first_two_weeks', 'Yes, first 2 weeks'],
          ['sometimes', 'Sometimes']
        ]}
        onChange={(v) => set('extra_night', v)}
      />

      <h3 className="rec-sub">What raiding with you is like</h3>
      <SettingRow title="Raid languages" hint="What you speak on voice. The first you pick is your main one.">
        <div className="rec-segments">
          {LANGUAGES.map((l) => (
            <label key={l} className="set-choice">
              <input
                type="checkbox"
                checked={s.raid_languages.includes(l)}
                onChange={(e) => toggle(l, e.target.checked)}
              />
              {l}
            </label>
          ))}
          {extras.map((l) => (
            <label key={l} className="set-choice">
              <input type="checkbox" checked onChange={() => toggle(l, false)} />
              {l}
            </label>
          ))}
        </div>
        <span className="set-pair">
          <input
            aria-label="Another language"
            className="input"
            maxLength={30}
            placeholder="Another language"
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
          <button
            type="button"
            className="button"
            onClick={addOther}
            disabled={!other.trim() || s.raid_languages.length >= 5}
          >
            Add
          </button>
        </span>
      </SettingRow>
      <RaidToggle
        title="Split runs"
        label="We run splits"
        value={s.split_runs}
        options={[
          ['early_season', 'Early in a season'],
          ['weekly', 'Every week']
        ]}
        onChange={(v) => set('split_runs', v)}
      />
      <SettingRow
        title="Alts expected"
        hint="Optional. How many geared alts you want raiders to keep. Leave empty to hide."
      >
        <input
          aria-label="Alts expected"
          className="input rec-narrow"
          type="number"
          min={0}
          max={10}
          value={s.alts_expected ?? ''}
          onChange={(e) => set('alts_expected', asNumber(e.target.value))}
        />
      </SettingRow>
      <RaidToggle
        title="PTR testing"
        label="Raiders help test on the PTR"
        value={s.ptr_testing}
        options={[
          ['optional', 'Optional'],
          ['expected', 'Expected']
        ]}
        onChange={(v) => set('ptr_testing', v)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// 4. What you ask for

export function AskSection({ s, set }: { s: Settings; set: Set }) {
  return (
    <>
      <SettingRow title="Lowest item level">
        <input
          aria-label="Lowest item level"
          className="input rec-narrow"
          type="number"
          min={1}
          max={1000}
          value={s.min_item_level ?? ''}
          onChange={(e) => set('min_item_level', asNumber(e.target.value))}
        />
      </SettingRow>
      <SettingRow title="Attendance you expect">
        <span className="set-pair">
          <input
            aria-label="Attendance you expect (%)"
            className="input rec-narrow"
            type="number"
            min={1}
            max={100}
            value={s.attendance_percent ?? ''}
            onChange={(e) => set('attendance_percent', asNumber(e.target.value))}
          />
          %
        </span>
      </SettingRow>
      <SettingRow
        title="Trial length"
        hint={[7, 14, 28].includes(s.trial_days) ? undefined : `Now ${s.trial_days} days.`}
      >
        {radio(
          'trial',
          String(s.trial_days),
          [
            ['7', '1 week'],
            ['14', '2 weeks'],
            ['28', '4 weeks']
          ],
          (v) => set('trial_days', Number(v))
        )}
      </SettingRow>
      <SettingRow title="Logs">
        <label className="set-choice">
          <input type="checkbox" checked={s.logs_required} onChange={(e) => set('logs_required', e.target.checked)} />
          This season's logs needed
        </label>
      </SettingRow>
      <SettingRow title="Anything else" hint="One line, shown under what you ask for.">
        <input
          aria-label="Anything else"
          className="input set-wide"
          maxLength={200}
          value={s.other_requirements ?? ''}
          onChange={(e) => set('other_requirements', e.target.value === '' ? null : e.target.value)}
        />
      </SettingRow>
    </>
  );
}
