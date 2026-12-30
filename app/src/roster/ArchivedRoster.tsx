import { Fragment, useId, useRef, useState, type ReactNode } from 'react';
import { useAccess } from '../auth/access';
import { useTeamAlts } from '../characters/useCharacters';
import { Dialog } from '../components/Dialog';
import { useStatus } from '../components/Status';
import { awardDate } from '../lib/dates';
import { ArchiveMemberDialog } from './NameRowActions';
import { useCanArchive } from './NoCharacterMembers';
import { classColor } from './roster';
import { specIcon } from './specIcons';
import { ARCHIVE_REASONS, useNames } from './useNames';
import {
  useClearOfficerRecord,
  useGuildWelcomeBack,
  useMarkNotWelcomeBack,
  useRestorePlayer,
  useSetWelcomeBack,
  useWelcomeBack,
  type ArchivedRow,
  type WelcomeBackMark
} from './useRoster';

const reasonLabel = (value: string | null) => ARCHIVE_REASONS.find((r) => r.value === value)?.label ?? null;

const names = (row: ArchivedRow) => {
  const character = row.name_realm.split('-')[0]!;
  return { character, name: row.nickname || character };
};

// One row per member (#2197), their characters newest archived first, so the
// one they left on leads. Rows from before memberships stay one each. The rows
// come newest first, so the members do too.
export function byMember(rows: ArchivedRow[]) {
  const members = new Map<string, ArchivedRow[]>();
  for (const row of rows) {
    const key = row.team_member_id === null ? `p${row.id}` : `m${row.team_member_id}`;
    members.set(key, [...(members.get(key) ?? []), row]);
  }
  return [...members.values()];
}

// Officers: everyone archived off the team (#1360 part 3), with when and why,
// and Re-add to roster to put them back as they were. Someone marked not
// welcome back (#1500) gets a red tag and Welcome back in place of Re-add.
export function ArchivedRoster({ teamId, rows }: { teamId: number; rows: ArchivedRow[] }) {
  const restore = useRestorePlayer(teamId);
  const { announce } = useStatus();
  // On the person, so a mark set on another team shows here too.
  const marks = useWelcomeBack(teamId, true);
  // The Member name a person goes by on this team, shown ahead of any character.
  const memberNames = useNames(teamId);
  const clearRecord = useClearOfficerRecord(teamId);
  const access = useAccess();
  const guildOfficer = !!(access.data?.guildOfficer || access.data?.siteAdmin);
  const [welcoming, setWelcoming] = useState<{ teamMemberId: number; name: string } | null>(null);
  const [marking, setMarking] = useState<{ teamMemberId: number; name: string } | null>(null);
  // A character can be archived while its member is still on the team (#2367).
  const members = useTeamAlts(teamId, true);
  const canArchive = useCanArchive();
  const [archiving, setArchiving] = useState<{ teamMemberId: number; name: string; hasName: boolean } | null>(null);
  const regionRef = useRef<HTMLDivElement>(null);

  if (rows.length === 0) {
    return (
      <div className="roster-main">
        <div className="placeholder">
          <p>No one has been archived from this team.</p>
        </div>
        <GuildNotWelcomeList teamId={teamId} />
      </div>
    );
  }

  return (
    <div className="roster-main">
      <h3 className="strip-title">Archived raiders</h3>
      <p className="text-muted">
        Re-add puts a character back on the roster with the same spec and join date. Why they left stays on record.
      </p>
      {restore.isError && (
        <p className="form-error" role="alert">
          That did not go through: {restore.error.message}
        </p>
      )}
      {clearRecord.isError && (
        <p className="form-error" role="alert">
          That did not go through: {clearRecord.error.message}
        </p>
      )}
      {marks.isError && (
        <p className="form-error" role="alert">
          Couldn’t load who is not welcome back: {marks.error.message}
        </p>
      )}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable on a phone, as the roster table */}
      <div ref={regionRef} className="roster-table-wrap" tabIndex={0} role="region" aria-label="Archived">
        <table className="roster-table archived-table">
          <caption className="visually-hidden">Archived</caption>
          <thead>
            <tr>
              <th scope="col">Raider</th>
              <th scope="col">Archived</th>
              <th scope="col">Why</th>
              <th scope="col" className="col-num">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {byMember(rows).map((chars) => {
              const row = chars[0]!;
              const multi = chars.length > 1;
              const { character } = names(row);
              const memberLabel =
                row.team_member_id !== null
                  ? memberNames.data?.find((n) => n.team_member_id === row.team_member_id)?.label
                  : undefined;
              const name = memberLabel || names(row).name;
              const cls = row.classes_specs?.class ?? '';
              const spec = row.classes_specs?.spec ?? '';
              const icon = specIcon(cls, spec);
              const mark = row.team_member_id !== null ? marks.data?.get(row.team_member_id) : undefined;
              const notWelcome = !!mark && !mark.welcome_back;
              const stillOnTeam = row.team_member_id !== null && !!members.data?.currentMembers.has(row.team_member_id);
              // Why each character left is its own (the reason is saved per character).
              const reasonOf = (char: ArchivedRow) => {
                const charNotes = char.player_officer_notes;
                const charReason = reasonLabel(charNotes?.archived_reason ?? null);
                return charReason || charNotes?.archived_reason_detail ? (
                  <>
                    {charReason && <span className="status-tag">{charReason}</span>}
                    {charNotes?.archived_reason_detail && (
                      <span className="archived-detail">{charNotes.archived_reason_detail}</span>
                    )}
                  </>
                ) : (
                  <span className="text-dim">No reason recorded</span>
                );
              };
              // The member's mark, which is on the person and not on a character.
              const memberMark = (
                <>
                  {stillOnTeam && <span className="archived-detail">Still on the team.</span>}
                  {mark && !mark.welcome_back && (
                    <span className="not-welcome">
                      <span className="status-tag not-welcome-tag">Not welcome back</span> {mark.why_not}
                      {mark.marked_by && <span className="text-dim"> (marked by {mark.marked_by})</span>}
                    </span>
                  )}
                  {mark?.welcome_back && mark.watch_note && (
                    <span className="archived-detail">Watch closely: {mark.watch_note}</span>
                  )}
                  {mark?.officer_record && (
                    <span className="archived-detail">
                      Was an officer when marked not welcome back, so making them an officer again warns first.
                      {guildOfficer && (
                        <>
                          {' '}
                          <button
                            type="button"
                            className="link-button"
                            disabled={clearRecord.isPending}
                            onClick={() =>
                              clearRecord.mutate(
                                { teamMemberId: mark.team_member_id },
                                { onSuccess: () => announce('success', `${name}’s officer record is cleared.`) }
                              )
                            }
                          >
                            Clear<span className="visually-hidden"> {name}’s officer record</span>
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </>
              );
              // Someone marked No gets Welcome back, not Re-add. Only a guild Owner or Admin lifts a No (Kat, 2026-11-30).
              const noActions =
                mark && !mark.welcome_back ? (
                  guildOfficer ? (
                    <button
                      type="button"
                      className="button"
                      onClick={() => setWelcoming({ teamMemberId: mark.team_member_id, name })}
                    >
                      Welcome back<span className="visually-hidden">: {name}</span>
                    </button>
                  ) : (
                    <span className="text-dim archived-locked">A guild Owner or Admin can welcome them back.</span>
                  )
                ) : null;
              // Still on the team: archiving them asks Welcome back? itself, and the
              // database refuses the mark until they are archived (#2367).
              const archiveMember =
                stillOnTeam && canArchive(members.data?.rankByMember.get(row.team_member_id!)) ? (
                  <button
                    type="button"
                    className="button"
                    onClick={() => setArchiving({ teamMemberId: row.team_member_id!, name, hasName: !!memberLabel })}
                  >
                    Archive Member<span className="visually-hidden">: {name}</span>
                  </button>
                ) : null;
              // For anyone removed before the question existed (#1500).
              const markLink =
                row.team_member_id !== null && marks.isSuccess && !members.isPending && !stillOnTeam ? (
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => setMarking({ teamMemberId: row.team_member_id!, name })}
                  >
                    Mark not welcome back<span className="visually-hidden">: {name}</span>
                  </button>
                ) : null;
              // Per character, so officers choose which one comes back (#2197).
              const reAdd = (char: ArchivedRow, label: ReactNode, accessibleName?: string) => (
                <button
                  key={char.id}
                  type="button"
                  className="button"
                  aria-label={accessibleName}
                  // Held until the marks load, so a No never shows Re-add.
                  disabled={restore.isPending || marks.isPending}
                  onClick={() => {
                    const charName = multi ? names(char).character : name;
                    restore.mutate(
                      { playerId: char.id, name: charName },
                      { onSuccess: () => announce('success', `${charName} is back on the roster.`) }
                    );
                  }}
                >
                  {label}
                </button>
              );

              if (!multi) {
                return (
                  <tr key={row.id}>
                    <th scope="row" className="raider-cell">
                      {icon && <img className="spec-icon" src={icon} alt="" width={20} height={20} loading="lazy" />}
                      <span className="raider-name" style={{ color: classColor(cls) }}>
                        {name}
                      </span>
                      {name !== character && <span className="raider-character">{character}</span>}
                      {(spec || cls) && (
                        <span className="raider-spec">
                          {spec} {cls}
                        </span>
                      )}
                    </th>
                    <td className="num">{awardDate(row.archived_at)}</td>
                    <td className="archived-why">
                      {reasonOf(row)}
                      {memberMark}
                    </td>
                    <td className="status-cell">
                      {/* One right-aligned column, whichever buttons the row has. */}
                      <div className="archived-actions">
                        {notWelcome ? (
                          <>
                            {noActions}
                            {archiveMember}
                          </>
                        ) : (
                          <>
                            {reAdd(
                              row,
                              <>
                                Re-add to roster<span className="visually-hidden">: {name}</span>
                              </>
                            )}
                            {markLink}
                            {archiveMember}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }

              // Several characters: the person's band carries what they share, each
              // character has its own row and its own Re-add.
              return (
                <Fragment key={row.id}>
                  <tr className="archived-person">
                    <th scope="rowgroup">
                      {name} <span className="role-count">{chars.length} characters</span>
                    </th>
                    <td />
                    <td className="archived-why">{memberMark}</td>
                    <td className="status-cell">
                      <div className="archived-actions">
                        {notWelcome ? noActions : markLink}
                        {archiveMember}
                      </div>
                    </td>
                  </tr>
                  {chars.map((char) => {
                    const charCls = char.classes_specs?.class ?? '';
                    const charSpec = char.classes_specs?.spec ?? '';
                    const charIcon = specIcon(charCls, charSpec);
                    const charName = names(char).character;
                    return (
                      <tr key={char.id} className="archived-char">
                        <th scope="row" className="raider-cell">
                          {charIcon && (
                            <img className="spec-icon" src={charIcon} alt="" width={20} height={20} loading="lazy" />
                          )}
                          <span className="raider-name" style={{ color: classColor(charCls) }}>
                            {charName}
                          </span>
                          {(charSpec || charCls) && (
                            <span className="raider-spec">
                              {charSpec} {charCls}
                            </span>
                          )}
                        </th>
                        <td className="num">{awardDate(char.archived_at)}</td>
                        <td className="archived-why">{reasonOf(char)}</td>
                        <td className="status-cell">
                          <div className="archived-actions">
                            {notWelcome ? null : reAdd(char, 'Re-add', `Re-add ${charName}`)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <GuildNotWelcomeList teamId={teamId} />
      {welcoming && (
        <WelcomeBackDialog
          teamId={teamId}
          teamMemberId={welcoming.teamMemberId}
          name={welcoming.name}
          onClose={() => setWelcoming(null)}
        />
      )}
      {marking && (
        <MarkNotWelcomeDialog
          teamId={teamId}
          teamMemberId={marking.teamMemberId}
          name={marking.name}
          onClose={() => setMarking(null)}
        />
      )}
      {archiving && (
        <ArchiveMemberDialog
          teamId={teamId}
          teamMemberId={archiving.teamMemberId}
          label={archiving.name}
          hasName={archiving.hasName}
          onClose={() => setArchiving(null)}
          onArchived={() => window.setTimeout(() => regionRef.current?.focus(), 0)}
        />
      )}
    </div>
  );
}

// Marks someone removed earlier not welcome back (#1500): Re-add turns off
// on every team in the guild until a guild Owner or Admin lifts it.
function MarkNotWelcomeDialog({
  teamId,
  teamMemberId,
  name,
  onClose
}: {
  teamId: number;
  teamMemberId: number;
  name: string;
  onClose: () => void;
}) {
  const id = useId();
  const [whyNot, setWhyNot] = useState('');
  const mark = useMarkNotWelcomeBack(teamId);
  const { announce } = useStatus();
  return (
    <Dialog title={`Mark ${name} not welcome back?`} onClose={onClose} busy={mark.isPending}>
      <form
        className="archive-reason-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!whyNot.trim()) return;
          mark.mutate(
            { teamMemberId, whyNot: whyNot.trim() },
            {
              onSuccess: () => {
                announce('success', `${name} is marked not welcome back.`);
                onClose();
              }
            }
          );
        }}
      >
        <div className="field">
          <label className="field-label" htmlFor={`${id}-why-not`}>
            Why not?
          </label>
          <textarea
            id={`${id}-why-not`}
            className="input"
            rows={2}
            maxLength={1000}
            required
            value={whyNot}
            onChange={(e) => setWhyNot(e.target.value)}
          />
          <p className="text-dim">
            Officers on every team see this. Re-add stays off until a guild Owner or Admin changes it.
          </p>
        </div>
        {mark.isError && (
          <p className="form-error" role="alert">
            That did not save: {mark.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={mark.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={mark.isPending || !whyNot.trim()}>
            {mark.isPending ? 'Saving…' : 'Mark not welcome back'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// Lifts a No (#1500): Re-add comes back on every team, and an optional note
// shows beside them on the Roster for officers.
function WelcomeBackDialog({
  teamId,
  teamMemberId,
  name,
  onClose
}: {
  teamId: number;
  teamMemberId: number;
  name: string;
  onClose: () => void;
}) {
  const id = useId();
  const [note, setNote] = useState('');
  const setWelcomeBack = useSetWelcomeBack(teamId);
  const { announce } = useStatus();
  return (
    <Dialog title={`Welcome ${name} back?`} onClose={onClose} busy={setWelcomeBack.isPending}>
      <form
        className="archive-reason-form"
        onSubmit={(e) => {
          e.preventDefault();
          setWelcomeBack.mutate(
            { teamMemberId, watchNote: note.trim() },
            {
              onSuccess: () => {
                announce('success', `${name} is welcome back. Re-add is on again.`);
                onClose();
              }
            }
          );
        }}
      >
        <p className="text-muted">Re-add to roster turns back on for {name}, on every team.</p>
        <div className="field">
          <label className="field-label" htmlFor={`${id}-note`}>
            Watch closely (optional)
          </label>
          <textarea
            id={`${id}-note`}
            className="input"
            rows={2}
            maxLength={1000}
            placeholder="Back on probation, watch attendance"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-dim">Officers see this beside them on the Roster.</p>
        </div>
        {setWelcomeBack.isError && (
          <p className="form-error" role="alert">
            That did not save: {setWelcomeBack.error.message}
          </p>
        )}
        <div className="dialog-actions">
          <span className="grow" />
          <button type="button" className="button" onClick={onClose} disabled={setWelcomeBack.isPending}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={setWelcomeBack.isPending}>
            {setWelcomeBack.isPending ? 'Saving…' : 'Welcome back'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// Making someone an officer who was one when the guild marked them not
// welcome back (#1500): a warning, never a block.
export function OfficerRecordWarning({ name, mark }: { name: string; mark: WelcomeBackMark | undefined }) {
  if (!mark?.officer_record) return null;
  return (
    <p className="form-error">
      <strong>
        {name} was an officer when {mark.marked_by ?? 'an officer'} marked them not welcome back:
      </strong>{' '}
      “{mark.why_not}”{mark.welcome_back && ' They have since been welcomed back.'} You can still go ahead.
    </p>
  );
}

// Everyone the guild marked, whatever team they were on (#1500; a guild-wide
// list, Kat 2026-11-30). Read-only here: Welcome back and Clear are on the
// Archived tab of a team they were on.
function GuildNotWelcomeList({ teamId }: { teamId: number }) {
  const list = useGuildWelcomeBack(teamId, true);
  const headingId = useId();
  if (list.isError) {
    return (
      <p className="form-error" role="alert">
        Couldn’t load the guild’s not-welcome-back list: {list.error.message}
      </p>
    );
  }
  if (!list.isSuccess || list.data.length === 0) return null;
  return (
    <section className="guild-not-welcome" aria-labelledby={headingId}>
      <h3 id={headingId} className="strip-title">
        Across the guild
      </h3>
      <p className="text-muted">
        Everyone marked not welcome back on any team. Welcome back is on the Archived tab of a team they were on.
      </p>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable on a phone, as the roster table */}
      <div className="roster-table-wrap" tabIndex={0} role="region" aria-label="Across the guild">
        <table className="roster-table archived-table">
          <caption className="visually-hidden">Not welcome back across the guild</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Marked</th>
              <th scope="col">Why not</th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((row, i) => (
              <tr key={`${row.name}-${row.marked_at}-${i}`}>
                <th scope="row" className="raider-cell">
                  <span className="raider-name">{row.name ?? 'Unnamed'}</span>
                  {row.teams && <span className="raider-spec">{row.teams}</span>}
                </th>
                <td className="num">{awardDate(row.marked_at)}</td>
                <td className="archived-why">
                  {row.welcome_back ? (
                    <span className="status-tag">Welcomed back</span>
                  ) : (
                    <span className="status-tag not-welcome-tag">Not welcome back</span>
                  )}{' '}
                  {row.why_not}
                  {row.marked_by && <span className="text-dim"> (marked by {row.marked_by})</span>}
                  {row.welcome_back && row.watch_note && (
                    <span className="archived-detail">Watch closely: {row.watch_note}</span>
                  )}
                  {row.officer_record && (
                    <span className="archived-detail">
                      Was an officer when marked: making them one again warns first.
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
