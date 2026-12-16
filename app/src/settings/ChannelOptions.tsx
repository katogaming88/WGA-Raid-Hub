import type { ServerChannel } from './discord';

// A Discord server's channels as a dropdown's options, under their categories.
// `server` names the server in each heading, for a list holding more than one.
export function ChannelOptions({ channels, server }: { channels: ServerChannel[]; server?: string | undefined }) {
  const categories = [...new Set(channels.map((c) => c.category))];
  return categories.map((category) => {
    const options = channels
      .filter((c) => c.category === category)
      .map((c) => (
        <option key={c.id} value={c.id}>
          #{c.name}
        </option>
      ));
    const heading = [server, category].filter(Boolean).join(': ');
    return heading ? (
      <optgroup key={category} label={heading}>
        {options}
      </optgroup>
    ) : (
      options
    );
  });
}
