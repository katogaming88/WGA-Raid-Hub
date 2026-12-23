import { useState } from 'react';
import { fillPrompt } from '../apply/form';
import { timeRange } from '../calendar/calendar';
import { WEEKDAY_NAMES } from '../calendar/schedule';
import { classColor } from '../roster/roster';
import { specIcon } from '../roster/specIcons';
import {
  OWN_TYPES,
  PRIORITY_LABELS,
  ROLES,
  blankQuestion,
  specsByClass,
  withPriority,
  roleOfSpec,
  type OwnDraft,
  type Priority,
  type Role,
  type Settings,
  type SpecRow,
  type Spot,
  type Starter,
  type StarterAnswer
} from './recruiting';
import { SettingRow } from '../settings/SettingRows';
import type { Set } from './RecruitingSections';

// "Application questions" and "Who you're looking for" (#1548).

const TYPE_LABELS: Record<string, string> = {
  ...Object.fromEntries(OWN_TYPES.map((t) => [t.id, t.label])),
  recruiter: 'List of recruiters'
};

// ---------------------------------------------------------------------------
// 5. Application questions

export function QuestionsSection({
  starters,
  answers,
  onStarter,
  own,
  onOwn,
  joinsByForm,
  team,
  nights
}: {
  starters: Starter[];
  answers: Record<string, StarterAnswer>;
  onStarter: (key: string, value: StarterAnswer) => void;
  own: OwnDraft[];
  onOwn: (list: OwnDraft[]) => void;
  joinsByForm: boolean;
  team: string;
  nights: { weekday: number; start_time: string; duration_minutes: number }[];
}) {
  // As an applicant reads it, the nights in the team's own times.
  const nightText =
    nights
      .map(
        (n) => `${WEEKDAY_NAMES[n.weekday]} ${timeRange({ start: n.start_time, durationMinutes: n.duration_minutes })}`
      )
      .join(', ') || 'your raid nights';
  const groups = [...new Set(starters.map((s) => s.group))];
  const [editing, setEditing] = useState<string[]>([]);
  const change = (key: number, patch: Partial<OwnDraft>) =>
    onOwn(own.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...own];
    const to = index + by;
    if (to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to]!, next[index]!];
    onOwn(next);
  };
  return (
    <>
      {!joinsByForm && (
        <p className="apply-note">
          These are only used with "Application on Raid Hub". Your apply page says "Discord ticket only" now.
        </p>
      )}
      {groups.map((group) => (
        <fieldset key={group} className="rec-group">
          <legend className="rec-sub">{group}</legend>
          {starters
            .filter((s) => s.group === group)
            .map((s) => {
              const a = answers[s.key] ?? { on: s.on, required: s.required, prompt: s.prompt };
              const reworded = a.prompt.trim() !== s.starter_prompt;
              const open = editing.includes(s.key);
              return (
                <div key={s.key} className="rec-question" data-off={!a.on || undefined}>
                  <label className="rec-ask">
                    <input
                      type="checkbox"
                      checked={a.on}
                      onChange={(e) =>
                        onStarter(s.key, { ...a, on: e.target.checked, required: e.target.checked && a.required })
                      }
                    />
                    <b>{s.label}</b> <span className="text-muted">{TYPE_LABELS[s.answer_type] ?? s.answer_type}</span>
                    {reworded && <span className="rec-reworded"> Reworded</span>}
                  </label>
                  {a.on ? (
                    <label className="rec-required">
                      <input
                        type="checkbox"
                        checked={a.required}
                        onChange={(e) => onStarter(s.key, { ...a, required: e.target.checked })}
                      />{' '}
                      Required
                    </label>
                  ) : (
                    <span className="rec-required">Not asked</span>
                  )}
                  <div className="rec-question-actions">
                    <button
                      type="button"
                      className="link-button"
                      aria-expanded={open}
                      aria-label={open ? `Done editing ${s.label}` : `Edit wording: ${s.label}`}
                      onClick={() => setEditing(open ? editing.filter((k) => k !== s.key) : [...editing, s.key])}
                    >
                      {open ? 'Done' : 'Edit wording'}
                    </button>
                    {reworded && (
                      <button
                        type="button"
                        className="link-button"
                        aria-label={`Reset to the starter wording: ${s.label}`}
                        onClick={() => onStarter(s.key, { ...a, prompt: s.starter_prompt })}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {open ? (
                    <div className="field rec-reword">
                      <label className="field-label" htmlFor={`starter-prompt-${s.key}`}>
                        What applicants see
                      </label>
                      <textarea
                        id={`starter-prompt-${s.key}`}
                        className="textarea"
                        rows={2}
                        maxLength={300}
                        value={a.prompt}
                        onChange={(e) => onStarter(s.key, { ...a, prompt: e.target.value.replace(/[\r\n]+/g, ' ') })}
                      />
                      <span className="field-hint">
                        {'{team}'} and {'{raid nights}'} fill in themselves.
                        {reworded && ` Starter wording: "${s.starter_prompt}"`}
                      </span>
                    </div>
                  ) : (
                    <p className="text-muted rec-prompt">{fillPrompt(a.prompt, team, nightText)}</p>
                  )}
                </div>
              );
            })}
        </fieldset>
      ))}

      <h3 className="rec-sub">Your own questions</h3>
      {own.length === 0 && <p className="text-muted rec-note">None yet.</p>}
      {own.map((q, i) => (
        <fieldset key={q.key} className="rec-own">
          <legend className="visually-hidden">Question {i + 1}</legend>
          <div className="rec-own-row">
            <div className="field">
              <label className="field-label" htmlFor={`own-label-${q.key}`}>
                Short name
              </label>
              <input
                id={`own-label-${q.key}`}
                className="input"
                maxLength={40}
                value={q.label}
                onChange={(e) => change(q.key, { label: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`own-type-${q.key}`}>
                Type of answer
              </label>
              <select
                id={`own-type-${q.key}`}
                className="select"
                value={q.answer_type}
                onChange={(e) =>
                  change(q.key, { answer_type: e.target.value, max: e.target.value === 'paragraph' ? '1000' : '100' })
                }
              >
                {OWN_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor={`own-prompt-${q.key}`}>
              What applicants see
            </label>
            <textarea
              id={`own-prompt-${q.key}`}
              className="textarea"
              rows={2}
              maxLength={300}
              value={q.prompt}
              onChange={(e) => change(q.key, { prompt: e.target.value })}
            />
            <span className="field-hint">
              {'{team}'} and {'{raid nights}'} fill in themselves.
            </span>
          </div>
          {(q.answer_type === 'short_text' || q.answer_type === 'paragraph') && (
            <div className="field">
              <label className="field-label" htmlFor={`own-max-${q.key}`}>
                Character limit
              </label>
              <input
                id={`own-max-${q.key}`}
                className="input rec-narrow"
                type="number"
                min={1}
                max={q.answer_type === 'short_text' ? 200 : 4000}
                value={q.max}
                onChange={(e) => change(q.key, { max: e.target.value })}
              />
            </div>
          )}
          {q.answer_type === 'choice' && (
            <div className="field">
              <label className="field-label" htmlFor={`own-choices-${q.key}`}>
                Choices, one a line
              </label>
              <textarea
                id={`own-choices-${q.key}`}
                className="textarea"
                rows={3}
                value={q.choices}
                onChange={(e) => change(q.key, { choices: e.target.value })}
              />
            </div>
          )}
          <div className="rec-own-actions">
            <label>
              <input
                type="checkbox"
                checked={q.required}
                onChange={(e) => change(q.key, { required: e.target.checked })}
              />{' '}
              Required
            </label>
            <button
              type="button"
              className="button"
              aria-label={`Move question ${i + 1} up`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              Up
            </button>
            <button
              type="button"
              className="button"
              aria-label={`Move question ${i + 1} down`}
              disabled={i === own.length - 1}
              onClick={() => move(i, 1)}
            >
              Down
            </button>
            <button type="button" className="button" onClick={() => onOwn(own.filter((x) => x.key !== q.key))}>
              Remove question {i + 1}
            </button>
          </div>
        </fieldset>
      ))}
      <div className="rec-add">
        <button
          type="button"
          className="button"
          disabled={own.length >= 20}
          onClick={() => onOwn([...own, blankQuestion()])}
        >
          + Add a question
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// 6. Who you're looking for

export function SpotsSection({
  spots,
  onSpots,
  specs,
  s,
  set
}: {
  spots: Spot[];
  onSpots: (list: Spot[]) => void;
  specs: SpecRow[];
  s: Settings;
  set: Set;
}) {
  const of = (role: Role, id: number | null) =>
    spots.find((x) => x.role === role && x.class_spec_id === id)?.priority ?? 'none';
  const pick = (role: Role, id: number | null, v: string) =>
    onSpots(withPriority(spots, role, id, v === 'none' ? null : (v as Priority)));
  return (
    <>
      <fieldset className="rec-group">
        <legend className="rec-sub">Any spec of a role</legend>
        <p className="rec-help">
          One open-ended line on your team page, such as "Any Tank". It also covers specs Blizzard adds later.
        </p>
        <div className="rec-spec-grid">
          {ROLES.map((r) => (
            <PriorityRow
              key={r.id}
              id={`any-${r.id}`}
              name={`Any ${r.label}`}
              value={of(r.id, null)}
              onChange={(v) => pick(r.id, null, v)}
            />
          ))}
        </div>
      </fieldset>
      <div className="rec-sub rec-specs-head">
        <h3>Each spec</h3>
        <BulkUpdate spots={spots} onSpots={onSpots} specs={specs} />
      </div>
      <p className="rec-help">
        Pick a spec's priority one by one, or use Set all to fill in every spec of a role at once. Each spec is then
        listed on its own.
      </p>
      <div className="rec-classes">
        {specsByClass(specs).map(([cls, list]) => (
          <fieldset key={cls} className="rec-group rec-class">
            <legend className="rec-class-name" style={{ color: classColor(cls) }}>
              {cls}
            </legend>
            <div>
              {list.map((sp) => {
                const role = roleOfSpec(sp);
                if (!role) return null;
                return (
                  <PriorityRow
                    key={sp.id}
                    id={`spec-${sp.id}`}
                    name={`${sp.spec} ${cls}`}
                    label={sp.spec}
                    icon={specIcon(cls, sp.spec)}
                    color={classColor(cls)}
                    value={of(role, sp.id)}
                    onChange={(v) => pick(role, sp.id, v)}
                  />
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <SettingRow title="Exceptional players" hint="Adds a line under your list, in your own words.">
        <label className="set-choice">
          <input
            type="checkbox"
            checked={s.exceptional_line_on}
            onChange={(e) => set('exceptional_line_on', e.target.checked)}
          />
          Welcome exceptional players of any class or spec
        </label>
        {s.exceptional_line_on && (
          <label className="field set-full">
            <span className="field-label">What applicants read</span>
            <input
              className="input"
              maxLength={200}
              value={s.exceptional_line}
              onChange={(e) => set('exceptional_line', e.target.value)}
            />
          </label>
        )}
      </SettingRow>
    </>
  );
}

const CHOICES: [string, string][] = [
  ['none', 'None'],
  ['low', PRIORITY_LABELS.low],
  ['medium', PRIORITY_LABELS.medium],
  ['high', PRIORITY_LABELS.high]
];

// One spec (or Any role) and its priority, None meaning no spot.
function PriorityRow({
  id,
  name,
  label = name,
  icon = null,
  color,
  value,
  onChange
}: {
  id: string;
  name: string;
  label?: string;
  icon?: string | null;
  color?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const title = (
    <span className="rec-spec-name" style={color ? { color } : undefined}>
      {icon && <img src={icon} alt="" width={20} height={20} loading="lazy" />}
      {label}
    </span>
  );
  return (
    <div className="rec-spec">
      <label htmlFor={`prio-${id}`}>{title}</label>
      <select
        id={`prio-${id}`}
        className="select"
        data-priority={value}
        aria-label={`Priority for ${name}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {CHOICES.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

// Every spec of one role at once, like Warcraft Logs' bulk update (#2067).
function BulkUpdate({ spots, onSpots, specs }: { spots: Spot[]; onSpots: (list: Spot[]) => void; specs: SpecRow[] }) {
  const [role, setRole] = useState<Role>('tank');
  const [prio, setPrio] = useState('high');
  const apply = () =>
    onSpots(
      specs
        .filter((sp) => roleOfSpec(sp) === role)
        .reduce((list, sp) => withPriority(list, role, sp.id, prio === 'none' ? null : (prio as Priority)), spots)
    );
  return (
    <div className="rec-bulk">
      <span>Set all</span>
      <label className="visually-hidden" htmlFor="rec-bulk-role">
        Role
      </label>
      <select id="rec-bulk-role" className="select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
        {ROLES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.plural}
          </option>
        ))}
      </select>
      <span>to</span>
      <label className="visually-hidden" htmlFor="rec-bulk-prio">
        Priority
      </label>
      <select id="rec-bulk-prio" className="select" value={prio} onChange={(e) => setPrio(e.target.value)}>
        {CHOICES.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <button type="button" className="button" onClick={apply}>
        Update
      </button>
    </div>
  );
}
