import { useState } from 'react';
import { Icon } from '../components/Icon';
import { useStatus } from '../components/Status';
import { errorMessage } from '../lib/errors';
import { DataState } from '../components/DataState';
import {
  calcProblem,
  DEFAULT_CALC,
  shareTotal,
  TIER_LABELS,
  type Factor,
  type PriorityCalc,
  type SimMissing
} from './priorityCalc';
import { SaveButton, SettingRow, SettingsGroup } from './SettingRows';
import { usePriorityCalc, useSavePriorityCalc } from './useSettings';

// How priority is worked out (#1566). Every team sees the numbers; a team on
// the team plan can change them. Off the plan the controls are greyed and show
// the defaults (a lapsed plan keeps the team's saved numbers for later).
export function PriorityCalcCard({ teamId, canEdit }: { teamId: number; canEdit: boolean }) {
  const query = usePriorityCalc(teamId);
  return (
    <DataState query={query} label="the priority numbers">
      {(data) => (
        <Form key={JSON.stringify(data.calc)} teamId={teamId} plan={data.plan} saved={data.calc} canEdit={canEdit} />
      )}
    </DataState>
  );
}

const MULTS: { key: 'tank' | 'heal' | 'mythicNone' | 'mythicChamp' | 'mythicHero' | 'heroChamp'; label: string }[] = [
  { key: 'heal', label: 'Healers count at' },
  { key: 'tank', label: 'Tanks count at' },
  { key: 'mythicNone', label: 'Mythic list, no copy yet' },
  { key: 'mythicChamp', label: 'Mythic list, has the Champion copy' },
  { key: 'mythicHero', label: 'Mythic list, has the Heroic copy' },
  { key: 'heroChamp', label: 'Heroic list, has the Champion copy' }
];

function Form({
  teamId,
  plan,
  saved,
  canEdit
}: {
  teamId: number;
  plan: boolean;
  saved: PriorityCalc;
  canEdit: boolean;
}) {
  const { announce } = useStatus();
  const save = useSavePriorityCalc(teamId);
  // Off the plan: the defaults, greyed. On it: what the team saved.
  const [calc, setCalc] = useState(plan ? saved : DEFAULT_CALC);
  const open = plan && canEdit;
  const problem = calcProblem(calc);
  const changed = JSON.stringify(calc) !== JSON.stringify(saved);

  const setFactor = (key: 'perf' | 'attend' | 'sim', patch: Partial<Factor>) =>
    setCalc({ ...calc, [key]: { ...calc[key], ...patch } });
  const moveTier = (i: number, by: -1 | 1) => {
    const tier = [...calc.tier];
    [tier[i], tier[i + by]] = [tier[i + by]!, tier[i]!];
    setCalc({ ...calc, tier });
  };
  const onSave = () =>
    save.mutate(calc, {
      onSuccess: () => announce('success', 'Saved! The next Suggest order uses these numbers.'),
      onError: (error) => announce('error', errorMessage(error))
    });

  const factors: { key: 'perf' | 'attend' | 'sim'; label: string; hint?: string }[] = [
    { key: 'perf', label: 'Performance', hint: 'Healers and tanks skip it; their other shares scale back up to 100%.' },
    { key: 'attend', label: 'Attendance' },
    { key: 'sim', label: 'Sim gain', hint: 'The raider with the biggest gain for the item scores 100.' }
  ];

  return (
    <SettingsGroup
      title="How priority is worked out"
      note={plan ? (canEdit ? 'Team plan' : 'Only the team leader can change this.') : undefined}
    >
      <p className="text-muted set-note">
        What Suggest order uses. Only raiders who marked the item BiS are ranked. New numbers apply at the next Suggest
        order; orders already saved don&apos;t move.
      </p>
      {!plan && (
        <p className="loot-note">
          Changing these numbers needs the Team plan. Until then, Suggest order uses the defaults shown here.
        </p>
      )}
      <SettingRow title="Score mix" hint={`Shares add up to ${shareTotal(calc)}%. They need to add up to 100%.`}>
        <div className="set-choices">
          {factors.map((f) => (
            <label key={f.key} className="set-choice calc-mix-row">
              <input
                type="checkbox"
                checked={calc[f.key].on}
                disabled={!open}
                onChange={(e) => setFactor(f.key, { on: e.target.checked })}
              />
              <span>{f.label}</span>
              <input
                aria-label={`${f.label} share`}
                type="number"
                className="input settings-number"
                min={0}
                max={100}
                value={calc[f.key].share}
                disabled={!open || !calc[f.key].on}
                onChange={(e) => setFactor(f.key, { share: Number(e.target.value) })}
              />
              <span>%</span>
              <span className="text-muted calc-mix-hint">{f.hint}</span>
            </label>
          ))}
        </div>
      </SettingRow>
      {calc.sim.on && (
        <SettingRow title="A raider with no up-to-date sim">
          <div className="set-choices">
            {(
              [
                ['zero', 'Score 0'],
                ['fifty', 'Score 50'],
                ['skip', 'Leave them out']
              ] as [SimMissing, string][]
            ).map(([value, label]) => (
              <label key={value} className="set-choice">
                <input
                  type="radio"
                  name="sim-missing"
                  checked={calc.simMissing === value}
                  disabled={!open}
                  onChange={() => setCalc({ ...calc, simMissing: value })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </SettingRow>
      )}
      <SettingRow
        title="Tanks and healers"
        hint="Each role is ranked against its own role. The lines then share the spots by headcount: if 3 of 10 raiders who marked an item BiS are tanks or healers, they get about 3 of every 10 spots, spread out."
      >
        <label className="set-choice">
          <input
            type="checkbox"
            checked={calc.roleLines}
            disabled={!open}
            onChange={(e) => setCalc({ ...calc, roleLines: e.target.checked })}
          />
          <span>Rank each role on its own, then share spots by headcount</span>
        </label>
      </SettingRow>
      {MULTS.map(({ key, label }) => (
        <SettingRow
          key={key}
          title={label}
          hint={
            calc.roleLines && (key === 'heal' || key === 'tank')
              ? 'With roles ranked on their own this changes the score shown, not the order.'
              : undefined
          }
        >
          <input
            aria-label={label}
            type="number"
            className="input settings-number"
            min={0}
            max={2}
            step={0.01}
            value={calc[key]}
            disabled={!open}
            onChange={(e) => setCalc({ ...calc, [key]: Number(e.target.value) })}
          />{' '}
          ×
        </SettingRow>
      ))}
      <SettingRow title="Tier tokens go first to raiders" hint="Top of the list gets the token first.">
        <ol className="set-choices calc-tier-list">
          {calc.tier.map((pieces, i) => (
            <li key={pieces} className="set-choice calc-tier-row">
              <span>
                {TIER_LABELS[pieces]!.label}{' '}
                {TIER_LABELS[pieces]!.hint && <span className="text-muted">{TIER_LABELS[pieces]!.hint}</span>}
              </span>
              <button
                type="button"
                className="icon-button calc-tier-move"
                aria-label={`Move ${TIER_LABELS[pieces]!.label} up`}
                disabled={!open || i === 0}
                onClick={() => moveTier(i, -1)}
              >
                <Icon name="chevronUp" />
              </button>
              <button
                type="button"
                className="icon-button calc-tier-move"
                aria-label={`Move ${TIER_LABELS[pieces]!.label} down`}
                disabled={!open || i === calc.tier.length - 1}
                onClick={() => moveTier(i, 1)}
              >
                <Icon name="chevronDown" />
              </button>
            </li>
          ))}
        </ol>
      </SettingRow>
      <div className="set-foot">
        {problem && open && <span className="text-muted">{problem}</span>}
        <button
          type="button"
          className="button"
          disabled={!open || JSON.stringify(calc) === JSON.stringify(DEFAULT_CALC)}
          onClick={() => setCalc(DEFAULT_CALC)}
        >
          Reset to defaults
        </button>
        <SaveButton changed={open && changed} pending={save.isPending} disabled={problem !== null} onSave={onSave} />
      </div>
    </SettingsGroup>
  );
}
