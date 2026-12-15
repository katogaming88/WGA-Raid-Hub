import './item-link.css';

// An item's stats, one pill each (Kat, 2026-12-15), read out as a plain list.
export function StatPills({ stats }: { stats: string }) {
  const names = stats.split(', ').filter(Boolean);
  if (!names.length) return null;
  return (
    <span className="item-stats">
      {names.map((name, i) => (
        <span key={name} className="stat-pill">
          {name}
          {i < names.length - 1 && <span className="visually-hidden">, </span>}
        </span>
      ))}
    </span>
  );
}
