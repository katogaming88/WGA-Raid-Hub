import { TipArea } from './Tooltip';
import './site-link.css';

// The sites a raider or guild is linked to elsewhere, shown by their own icons
// (Kat, 2026-12-15), with the name on hover and for screen readers. The icons
// are our copies in public/sites, so no page asks those sites for one.
const SITES = {
  warcraftLogs: { name: 'Warcraft Logs', icon: 'warcraftlogs' },
  raiderIo: { name: 'Raider.IO', icon: 'raiderio' },
  armory: { name: 'Armory', icon: 'armory' },
  viserio: { name: 'Viserio', icon: 'viserio' }
} as const;

export function SiteLink({ site, href }: { site: keyof typeof SITES; href: string }) {
  const { name, icon } = SITES[site];
  return (
    <TipArea className="site-link-area">
      <a className="site-link" href={href} target="_blank" rel="noopener noreferrer" data-site={site} data-tip={name}>
        <img src={`/sites/${icon}.png`} alt="" width={26} height={26} />
        <span className="visually-hidden">{name} (opens in a new tab)</span>
      </a>
    </TipArea>
  );
}
