import { useMemo, useState } from 'react';
import { useTeam } from '../data/address';
import { DataState } from '../components/DataState';
import { formatInstantTime, localTimeZoneNote } from '../lib/dates';
import {
  auditDayLabel,
  auditDays,
  auditKind,
  auditLines,
  auditWords,
  burstWords,
  filterAuditEntries,
  paginateAuditEntries,
  type AuditEntry,
  type AuditLine
} from './audit';
import { useAuditLog } from './useAudit';
import './settings.css';

// The officer dashboard's Audit log (#1358, #1103 row 1), ported from
// js/tabs/tab-audit.js: every action any officer feature has logged for this
// team by day, newest first, in plain words, with search and two filters.
export function AuditLogPage() {
  const team = useTeam();
  const query = useAuditLog(team.id);

  return (
    <section className="page settings-page" aria-labelledby="page-title">
      <div className="page-header">
        <h1 id="page-title">Audit log</h1>
      </div>
      <DataState query={query} label="audit log">
        {(entries) => <AuditLog entries={entries} />}
      </DataState>
    </section>
  );
}

function AuditLog({ entries }: { entries: AuditEntry[] }) {
  const [search, setSearch] = useState('');
  const [officer, setOfficer] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(0);
  const officers = useMemo(() => [...new Set(entries.map((e) => e.changedBy).filter(Boolean))].sort(), [entries]);
  const kinds = useMemo(() => [...new Set(entries.map((e) => auditKind(e.action)))].sort(), [entries]);
  const filtered = filterAuditEntries(entries, search).filter(
    (e) => (!officer || e.changedBy === officer) && (!kind || auditKind(e.action) === kind)
  );
  const { rows, page: currentPage, totalPages } = paginateAuditEntries(auditLines(filtered), page);

  // Back to the newest page whenever the list changes under it.
  const narrow = (set: (value: string) => void, value: string) => {
    set(value);
    setPage(0);
  };

  if (!entries.length) return <p className="text-muted">Nothing has been changed yet.</p>;

  return (
    <>
      <div className="audit-filters">
        <input
          type="search"
          aria-label="Search by officer, change or raider"
          className="input"
          placeholder="Search by officer, change or raider"
          value={search}
          onChange={(e) => narrow(setSearch, e.target.value)}
        />
        <select
          aria-label="Officer"
          className="select"
          value={officer}
          onChange={(e) => narrow(setOfficer, e.target.value)}
        >
          <option value="">Every officer</option>
          {officers.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select
          aria-label="Kind of change"
          className="select"
          value={kind}
          onChange={(e) => narrow(setKind, e.target.value)}
        >
          <option value="">Every kind of change</option>
          {kinds.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <p className="text-muted" role="status">
          {filtered.length
            ? `${filtered.length.toLocaleString()} ${filtered.length === 1 ? 'change' : 'changes'}.`
            : 'No changes match.'}
        </p>
        <p className="text-muted">{localTimeZoneNote()}</p>
      </div>
      {auditDays(rows).map((day) => (
        <section key={day.day} className="audit-day" aria-label={auditDayLabel(day.ts)}>
          <div className="set-group-head">
            <h2>{auditDayLabel(day.ts)}</h2>
          </div>
          <ul className="audit-rows">
            {day.lines.map((line) => (
              <AuditRow key={line[0]!.id} line={line} />
            ))}
          </ul>
        </section>
      ))}
      {totalPages > 1 && (
        <div className="audit-pager">
          <button
            type="button"
            className="button"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 0}
          >
            Previous
          </button>
          <span className="text-muted">
            Page {currentPage + 1} of {totalPages}
          </span>
          <button
            type="button"
            className="button"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage >= totalPages - 1}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}

function AuditRow({ line }: { line: AuditLine }) {
  const [open, setOpen] = useState(false);
  const first = line[0]!;
  const many = line.length > 1;
  return (
    <li>
      <div className="audit-row">
        <time dateTime={first.ts} className="text-muted">
          {formatInstantTime(first.ts)}
        </time>
        <span className="text-muted">{first.changedBy}</span>
        <span className="audit-words">
          <strong>{many ? burstWords(line) : auditWords(first.action, first.target)}</strong>{' '}
          {many ? (
            <button type="button" className="link-button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? 'Show less' : `Show all ${line.length}`}
            </button>
          ) : (
            first.detail && first.detail !== first.target && <span className="text-muted">{first.detail}</span>
          )}
        </span>
      </div>
      {many && open && (
        <ul className="audit-run">
          {line.map((e) => (
            <li key={e.id}>
              {[e.target, e.detail].filter(Boolean).join(': ') || auditWords(e.action)}{' '}
              <span className="text-muted">{formatInstantTime(e.ts)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
