// Whether to show the "new version available" notice (src/components/UpdateBanner.tsx),
// from what the store says (./storeUpdate.ts) and what the player last
// dismissed (./updateDismissed.ts). No React and no network, so it's tested on
// its own (tests/app-version.test.ts).

// The newest build the store has for this install. `version` names it: the
// App Store's version ("2.16.0"), or Play's version code ("57"). Dismissing the
// notice remembers it, so the notice stays away until a newer one comes.
export type StoreLatest = { version: string; newer: boolean };

// Whether dotted version `latest` is later than `current` ("2.16.0" > "2.15.3").
// A missing part counts as 0 ("2.16" is "2.16.0"); a part that isn't a number
// makes the answer no, so a version the app can't read never nags.
export function isNewer(latest: string, current: string): boolean {
  const a = latest.split('.').map(Number);
  const b = current.split('.').map(Number);
  if ([...a, ...b].some((n) => !Number.isInteger(n) || n < 0)) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

// What Apple's lookup (itunes.apple.com/lookup) says, against this build's
// `current` version: null if it lists no version (not on the App Store in
// that country, or an answer it can't read).
export function fromLookup(body: unknown, current: string): StoreLatest | null {
  const results = (body as { results?: { version?: unknown }[] } | null)?.results;
  const version = Array.isArray(results) ? results[0]?.version : undefined;
  return typeof version === 'string' && current ? { version, newer: isNewer(version, current) } : null;
}

// Whether the notice shows: the store has a newer build, and it isn't the one
// the player dismissed.
export function showsNotice(latest: StoreLatest | null, dismissed: string | null): boolean {
  return !!latest && latest.newer && latest.version !== dismissed;
}
