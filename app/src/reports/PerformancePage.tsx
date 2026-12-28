import { ReportPage } from './ReportPage';
import { SortableTable, type Column } from './SortableTable';
import './performance.css';

// Performance trends before it's built (#2259): when it's coming, and what it
// will look like (#1503's two tabs). Every number here is made up, so nothing
// is read; #1503 replaces this page.

type Row = { name: string; spec: string; nights: number[] };

// Damage or healing per second, in thousands, night by night.
const EXAMPLE: Row[] = [
  { name: 'Katorrí', spec: 'Demonology Warlock', nights: [812, 830, 845, 861, 884, 902, 915, 931] },
  { name: 'Emberwick', spec: 'Fire Mage', nights: [790, 801, 786, 822, 840, 838, 866, 871] },
  { name: 'Dawnmend', spec: 'Holy Priest', nights: [402, 395, 418, 421, 433, 429, 447, 452] },
  { name: 'Ironvow', spec: 'Protection Warrior', nights: [455, 462, 449, 458, 461, 452, 459, 463] },
  { name: 'Quietstep', spec: 'Outlaw Rogue', nights: [868, 879, 852, 861, 849, 845, 838, 832] }
];

const average = (n: number[]) => Math.round(n.reduce((a, b) => a + b, 0) / n.length);
const first = (r: Row) => average(r.nights.slice(0, 3));
const last = (r: Row) => average(r.nights.slice(-3));
const change = (r: Row) => Math.round(((last(r) - first(r)) / first(r)) * 1000) / 10;
// Within 2% either way is "about the same".
const direction = (r: Row) => (change(r) > 2 ? 'good' : change(r) < -2 ? 'bad' : 'flat');

function Trend({ row }: { row: Row }) {
  const low = Math.min(...row.nights);
  const span = Math.max(...row.nights) - low || 1;
  const points = row.nights
    .map((v, i) => `${2 + (i * 116) / (row.nights.length - 1)},${26 - ((v - low) / span) * 22}`)
    .join(' ');
  return (
    <svg
      className={`trend-line tone-${direction(row)}`}
      viewBox="0 0 120 30"
      width="120"
      height="30"
      role="img"
      aria-label={`Night by night: ${row.nights.map((v) => `${v}k`).join(', ')}`}
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

const COLUMNS: Column<Row>[] = [
  {
    key: 'name',
    label: 'Raider',
    sortValue: (r) => r.name,
    render: (r) => (
      <>
        {r.name} <span className="text-muted">{r.spec}</span>
      </>
    )
  },
  { key: 'first', label: 'First 3 nights', numeric: true, sortValue: first, render: (r) => `${first(r)}k` },
  { key: 'last', label: 'Last 3 nights', numeric: true, sortValue: last, render: (r) => `${last(r)}k` },
  {
    key: 'change',
    label: 'Change',
    numeric: true,
    firstDir: -1,
    sortValue: change,
    render: (r) => <span className={`tone-${direction(r)}`}>{`${change(r) > 0 ? '+' : ''}${change(r)}%`}</span>
  },
  { key: 'trend', label: 'Night by night', sortValue: change, render: (r) => <Trend row={r} /> },
  { key: 'nights', label: 'Nights', numeric: true, sortValue: (r) => r.nights.length, render: (r) => r.nights.length }
];

type Deaths = { name: string; pulls: number; deaths: number; first: number; alive: string };

const DEATHS: Deaths[] = [
  { name: 'Quietstep', pulls: 42, deaths: 17, first: 6, alive: '3:05' },
  { name: 'Emberwick', pulls: 40, deaths: 11, first: 3, alive: '3:31' },
  { name: 'Katorrí', pulls: 42, deaths: 6, first: 1, alive: '3:52' },
  { name: 'Ironvow', pulls: 42, deaths: 4, first: 0, alive: '4:02' }
];

const perPull = (r: Deaths) => r.deaths / r.pulls;

const DEATH_COLUMNS: Column<Deaths>[] = [
  { key: 'name', label: 'Raider', sortValue: (r) => r.name, render: (r) => r.name },
  { key: 'pulls', label: 'Pulls', numeric: true, sortValue: (r) => r.pulls, render: (r) => r.pulls },
  { key: 'deaths', label: 'Deaths', numeric: true, firstDir: -1, sortValue: (r) => r.deaths, render: (r) => r.deaths },
  {
    key: 'per',
    label: 'Deaths per pull',
    numeric: true,
    firstDir: -1,
    sortValue: perPull,
    render: (r) => <span className={perPull(r) > 0.33 ? 'tone-warn' : undefined}>{perPull(r).toFixed(2)}</span>
  },
  { key: 'first', label: 'Died first', numeric: true, firstDir: -1, sortValue: (r) => r.first, render: (r) => r.first },
  { key: 'alive', label: 'Time alive per pull', numeric: true, sortValue: (r) => r.alive, render: (r) => r.alive }
];

export function PerformancePage() {
  const count = (d: string) => EXAMPLE.filter((r) => direction(r) === d).length;
  return (
    <ReportPage
      title="Performance trends"
      intro="Whether each raider is doing more or less than earlier in the season."
    >
      <p className="trend-soon">Coming soon! Tentative date: February 16</p>
      <section className="report-section" aria-labelledby="trend-example">
        <h2 id="trend-example" className="section-title">
          Example of the report
        </h2>
        <p className="text-muted">
          Made-up numbers. Damage per second for damage dealers and tanks, healing per second for healers. Each raider
          is compared only with their own earlier nights.
        </p>
        <p>
          <b>{count('good')}</b> getting better · <b>{count('flat')}</b> about the same · <b>{count('bad')}</b> getting
          worse
        </p>
        <SortableTable
          caption="Example season trend"
          columns={COLUMNS}
          rows={EXAMPLE}
          rowKey={(r) => r.name}
          initial={{ key: 'change', dir: -1 }}
        />
      </section>
      <section className="report-section" aria-labelledby="deaths-example">
        <h2 id="deaths-example" className="section-title">
          Example: progression deaths
        </h2>
        <p className="text-muted">Made-up numbers. Who is dying on the bosses you are working on.</p>
        <p>
          <b>42</b> pulls · <b>4</b> nights · not killed yet · <b>188</b> deaths · <b>4.5</b> deaths per pull
        </p>
        <SortableTable
          caption="Example progression deaths"
          columns={DEATH_COLUMNS}
          rows={DEATHS}
          rowKey={(r) => r.name}
          initial={{ key: 'per', dir: -1 }}
        />
      </section>
    </ReportPage>
  );
}
