import { useState } from 'react';
import { BATTLENET, useSession } from '../auth/session';
import { BrandLogo } from '../components/Icon';
import { ClaimDialog } from './ClaimDialog';
import type { AccountLinks } from './useRoster';

// Officers: the Battle.net and Discord logos under a member's name (#1360
// part 4), lit with the account's name when connected (#1484) and grey with
// "Not linked" when not, so the state never rests on color alone.
export function AccountsLine({ links }: { links: AccountLinks }) {
  return (
    <span className="accounts-line">
      <Account brand="battlenet" label="Battle.net" linked={links.battlenet} name={links.battletag} />
      <Account brand="discord" label="Discord" linked={links.discord} name={links.discordName} />
    </span>
  );
}

function Account({
  brand,
  label,
  linked,
  name
}: {
  brand: 'battlenet' | 'discord';
  label: string;
  linked: boolean;
  name: string | null;
}) {
  return (
    <span className={`account account-${brand}${linked ? ' linked' : ''}`}>
      <BrandLogo brand={brand} />
      {linked && name ? (
        <>
          <span className="visually-hidden">{label}:</span> {name}
        </>
      ) : linked ? (
        <span className="visually-hidden">{label} connected</span>
      ) : (
        <>
          <span className="visually-hidden">{label}:</span> Not linked
        </>
      )}
    </span>
  );
}

// A blue Claim under an unclaimed Member (#1360 part 4). The
// "..." menu keeps its Claim too. Signed out, it starts Battle.net sign-in;
// back on the Roster, the same link asks, then claims.
export function QuickClaim({ teamId, nameId, label }: { teamId: number; nameId: number; label: string }) {
  const { user, signIn } = useSession();
  const [asking, setAsking] = useState(false);
  return (
    <span className="accounts-line">
      <button
        type="button"
        className="quick-claim"
        onClick={() => (user ? setAsking(true) : void signIn(BATTLENET))}
        aria-label={`Claim ${label}`}
      >
        <BrandLogo brand="battlenet" />
        Claim
      </button>
      {asking && <ClaimDialog teamId={teamId} nameId={nameId} label={label} onClose={() => setAsking(false)} />}
    </span>
  );
}
