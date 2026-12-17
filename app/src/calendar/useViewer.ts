import { charactersOn, useAccess, usePageCan } from '../auth/access';
import { useSession } from '../auth/session';
import { useTeam } from '../data/address';
import type { PlayerRow } from '../roster/roster';
import { rosterOf } from './calendar';
import type { AnswerAccess } from './useCalendar';

// Who is reading, and what they may see and do.
export type Viewer = {
  signedIn: boolean;
  access: AnswerAccess;
  // The reader's character on this team's roster, if any.
  me: PlayerRow | null;
  officer: boolean;
  // May change the schedule: Edit schedule, which the database checks on
  // every schedule write, not the RSVP permission above.
  schedules: boolean;
  // Their membership on this team, recorded on a schedule change they make.
  teamMemberId: number | null;
  // Still finding out who a signed-in reader is.
  ready: boolean;
};

export function useViewer(roster: PlayerRow[] | undefined): Viewer {
  const team = useTeam();
  const { user } = useSession();
  const access = useAccess();
  const mine = charactersOn(access.data, team.id).map((c) => c.playerId);
  const permissions = usePageCan();
  const officer = permissions.can('seeRsvps');
  const me = rosterOf(roster ?? []).find((p) => mine.includes(p.id)) ?? null;
  const ready = !user || ((access.isSuccess || access.isError) && !permissions.loading);
  return {
    signedIn: !!user,
    access: officer ? { kind: 'officer' } : mine.length ? { kind: 'raider', playerIds: mine } : { kind: 'none' },
    me,
    officer,
    schedules: permissions.can('editSchedule'),
    teamMemberId: access.data?.teams.find((t) => t.teamId === team.id)?.teamMemberId ?? null,
    ready: ready && roster !== undefined
  };
}
