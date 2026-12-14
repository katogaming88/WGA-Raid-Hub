import { isoDateShort } from '../lib/dates';
import { current, type Leave } from './useLeave';
import './leave.css';

// Running or coming leave by membership, for the roster (#1860).
export function leaveByMember(rows: Leave[], today: string): Map<number, Leave> {
  return new Map(rows.flatMap((r) => (current(r, today) ? [[r.team_member_id, r] as const] : [])));
}

// Plain amber text beside the raider, not a pill: "Extended Leave until Dec 20".
export function LeaveTag({ leave }: { leave: Leave }) {
  return (
    <span className="leave-tag">
      Extended Leave {leave.ends_on ? `until ${isoDateShort(leave.ends_on)}` : `from ${isoDateShort(leave.starts_on)}`}
    </span>
  );
}
