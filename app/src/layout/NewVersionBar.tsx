import { useEffect, useState } from 'react';

// A tab left open across a deploy keeps the old build, which can ask the
// database for a column a later migration renamed (#1632). This checks the
// live build.json (#1312) and, when it names another build, asks the reader to
// reload. Never a reload by itself, so a half-filled form is not lost.
const CHECK_MS = 5 * 60_000;

// A failed read asks for a check too (DataProvider).
const checks = new Set<() => void>();
export const checkForNewVersion = () => checks.forEach((check) => check());

// The live build's commit, or null when the check failed: offline or a blip
// never shows the bar.
export async function liveBuild(): Promise<string | null> {
  try {
    const res = await fetch('/build.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const sha: unknown = ((await res.json()) as { sha?: unknown }).sha;
    return typeof sha === 'string' && sha !== 'local' ? sha : null;
  } catch {
    return null;
  }
}

// ponytail: any other commit counts as newer; a deploy is never rolled back to
// an older build without another deploy after it.
export function NewVersionBar({ build = __BUILD_SHA__ }: { build?: string }) {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    // A local build has no commit to compare.
    if (stale || build === 'local') return;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      const live = await liveBuild();
      busy = false;
      if (live && live !== build) setStale(true);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => void check(), CHECK_MS);
    checks.add(check);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
      checks.delete(check);
    };
  }, [build, stale]);
  if (!stale) return null;
  return (
    <div className="new-version-bar" role="status">
      <span>A new version of WGA Raid Hub is out. Reload to get it.</span>
      <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
        Reload
      </button>
    </div>
  );
}
