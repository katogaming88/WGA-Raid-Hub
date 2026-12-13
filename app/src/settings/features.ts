// Team feature switches (#2021): a team turns whole parts of the site off in
// team_settings.config.features, the same keys the current site's Admin ->
// Features saves, so a team's choices there carry over. A missing key is on.
// The current site's priority, bis, scoring and fairness keys are left as
// they are: here the Loot switch and Settings > Loot's loot system cover them.
import { useSupabaseMutation, useSupabaseQuery } from '../data/query';
import { setTeamSetting } from './useSettings';

export const TEAM_FEATURES = [
  { key: 'loot', label: 'Loot', hint: 'Loot history, the officer Loot pages, loot reports and settings, wishlists.' },
  { key: 'attendance', label: 'Attendance', hint: 'The attendance pages and a raider’s attendance.' },
  { key: 'bench', label: 'Bench and lineups', hint: 'The Bench and lineups reports.' },
  { key: 'requests', label: 'Received item requests', hint: 'Mark Received on profiles, and the Reviews page.' },
  { key: 'mplus', label: 'M+', hint: 'M+ groups and M+ exclusion requests.' }
] as const;

export type FeatureKey = (typeof TEAM_FEATURES)[number]['key'];
export type Features = Record<FeatureKey, boolean>;
export const ALL_ON: Features = { loot: true, attendance: true, bench: true, requests: true, mplus: true };

export function asFeatures(raw: unknown): Features {
  const saved = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = { ...ALL_ON };
  for (const key of Object.keys(out) as FeatureKey[]) if (key in saved) out[key] = saved[key] !== false;
  return out;
}

// The pages each switch takes away, by their path below the team.
const FEATURE_PAGES: Record<FeatureKey, readonly string[]> = {
  loot: [
    'loot',
    'officer/priority',
    'officer/import',
    'officer/reviews',
    'officer/reassign',
    'officer/reports/loot-fairness',
    'officer/reports/raid-nights',
    'officer/reports/bis-demand',
    'officer/reports/loot-pace',
    'officer/reports/priority-health',
    'officer/reports/wishlist-completeness',
    'officer/reports/tier-sets',
    'officer/settings/loot',
    'officer/settings/loot/sims'
  ],
  attendance: ['officer/attendance', 'officer/attendance/scores'],
  bench: ['officer/reports/bench-fairness', 'officer/reports/boss-lineups'],
  requests: ['officer/reviews'],
  mplus: ['calendar/mplus']
};

// The switch that is off for a page, by its path below the team; null when
// the page is in use.
export function featureOffFor(path: string, features: Features): FeatureKey | null {
  const page = path.replace(/^\/+|\/+$/g, '');
  return (
    (Object.keys(FEATURE_PAGES) as FeatureKey[]).find((k) => !features[k] && FEATURE_PAGES[k].includes(page)) ?? null
  );
}

export const featuresKey = (teamId: number) => ['team-features', teamId] as const;

export function useTeamFeatures(teamId: number | undefined) {
  return useSupabaseQuery<Features>(
    featuresKey(teamId ?? 0),
    async (client) => {
      const { data, error } = await client
        .from('team_settings')
        .select('features:config->features')
        .eq('team_id', teamId!)
        .maybeSingle();
      if (error) return { data: null, error };
      return { data: asFeatures((data as { features?: unknown } | null)?.features), error: null };
    },
    { enabled: !!teamId }
  );
}

// Saves every switch at once. set_team_setting() replaces the whole features
// object, so the current site's own keys (priority, bis, ...) are read and
// kept. Its audit entry reads "Bench: Off" for each change. Team leader only.
export function useSaveFeatures(teamId: number) {
  return useSupabaseMutation<null, Features>(
    async (client, features) => {
      const now = await client
        .from('team_settings')
        .select('features:config->features')
        .eq('team_id', teamId)
        .maybeSingle();
      if (now.error) return { data: null, error: now.error };
      const kept = (now.data as { features?: Record<string, unknown> | null } | null)?.features ?? {};
      const result = await setTeamSetting(client, teamId, { features: { ...kept, ...features } });
      if (result.error) return { data: null, error: result.error };
      return { data: null, error: null };
    },
    { key: ['save-features', teamId], refreshes: [featuresKey(teamId), ['request-settings', teamId]] }
  );
}
