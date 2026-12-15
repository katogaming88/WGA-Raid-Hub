import { createContext, useContext } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Dialog } from '../components/Dialog';
import { GuideBody } from './HelpPage';
import type { Bases, Guide } from './guide';

// The current page's guides (#1972), set by the app shell. `to` is where the
// link opens them: the same page with ?help=<guide> (one guide) or
// ?help=pick (a list), so the guide has an address and Back closes it.
export type PageHelp = { guides: Guide[]; to: string; base: Bases };
export const PageHelpContext = createContext<PageHelp | null>(null);

export function helpTo(pathname: string, search: string, guides: Guide[]) {
  if (guides.length === 0) return '/help';
  const params = new URLSearchParams(search);
  params.set('help', guides.length === 1 ? guides[0]!.id : 'pick');
  return `${pathname}?${params}`;
}

// "Help guide" at the end of a page's subtitle; nothing on a page with none.
export function HelpLink() {
  const help = useContext(PageHelpContext);
  if (!help || help.guides.length === 0) return null;
  return <Link to={help.to}>Help guide</Link>;
}

// The side panel over the page, open while the address has ?help=.
export function HelpPanel() {
  const help = useContext(PageHelpContext);
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const open = params.get('help');
  if (!open || !help || pathname.startsWith('/help')) return null;
  const guide = help.guides.find((g) => g.id === open);
  const close = () =>
    setParams(
      (p) => {
        p.delete('help');
        return p;
      },
      { replace: true }
    );
  if (!guide && open !== 'pick') return null;
  return (
    <Dialog title={guide ? guide.title : 'Help for this page'} onClose={close} side>
      {guide ? (
        <GuideBody guide={guide} base={help.base} full={false} onToggle={() => void navigate(`/help/${guide.id}`)} />
      ) : (
        <ul className="help-links help-pick">
          {help.guides.map((g) => (
            <li key={g.id}>
              <Link to={helpTo(pathname, params.toString(), [g])}>{g.title}</Link>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
