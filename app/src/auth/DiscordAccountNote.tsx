import './auth.css';

// Beside every Connect Discord button (#2357). The bold part names what
// Discord's own screen says, since the account there is small and easy to miss.
export function DiscordAccountNote() {
  return (
    <>
      This uses the Discord account you’re signed in to in this browser, which may not be the one in your Discord app.{' '}
      <strong className="discord-account-check">
        On Discord’s screen, check the name after “Signed in as”. If it’s the wrong account, press “Not you?” to switch.
      </strong>
    </>
  );
}
