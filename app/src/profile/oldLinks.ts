// The bot's reminder DMs link to the current site's '#profile/<name>/<tab>'
// (#1656). Signing in drops a hash from the return address, so the old link
// becomes an address of its own before anything loads. The name arrives
// percent-encoded and stays so.
export function oldProfilePath(hash: string): string | null {
  const match = /^#profile\/([^/&?]*)(?:\/([a-z]*))?/i.exec(hash);
  if (!match) return null;
  return `/old-profile?name=${match[1]}&tab=${match[2] ?? ''}`;
}
