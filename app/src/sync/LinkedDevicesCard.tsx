// Linked devices on your own profile (#1452): each Sync app linked to your
// account, with when it was linked and last used, and Unlink. Shown only when
// there is at least one, so a raider who never linked one sees nothing new.
import { useStatus } from '../components/Status';
import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { formatInstantDate, localTimeZoneNote } from '../lib/dates';

type Device = { id: number; name: string; system: string; linked_at: string; last_used_at: string | null };

export function LinkedDevicesCard() {
  const devices = useSupabaseQuery<Device[]>(['my_sync_devices'], (client) => client.rpc('my_sync_devices'));
  const { announce } = useStatus();
  const unlink = useSupabaseMutation<unknown, Device>(
    (client, device) => client.rpc('unlink_sync_device', { p_device_id: device.id }),
    {
      key: ['unlink_sync_device'],
      refreshes: [['my_sync_devices']],
      onSuccess: (_, device) => announce('success', `${device.name} is unlinked. Its Sync app can't act for you now.`)
    }
  );
  if (!devices.data?.length) return null;
  return (
    <section className="card profile-card" aria-labelledby="devices-title">
      <h2 id="devices-title" className="card-title">
        Linked devices
      </h2>
      <p className="text-dim">{localTimeZoneNote()}</p>
      <ul className="linked-devices">
        {devices.data.map((d) => (
          <li key={d.id}>
            <div>
              <strong>{d.name}</strong> <span className="text-muted">({d.system})</span>
              <div className="text-muted">
                Linked {formatInstantDate(d.linked_at)}
                {d.last_used_at ? `, last used ${formatInstantDate(d.last_used_at)}` : ', not used yet'}
              </div>
            </div>
            <button
              type="button"
              className="button"
              onClick={() => unlink.mutate(d)}
              disabled={unlink.isPending}
              aria-label={`Unlink ${d.name}`}
            >
              Unlink
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
