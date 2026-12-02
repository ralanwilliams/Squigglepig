import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { REQUEST_TIMEOUT_MS, abortAfter } from './timeout';

// Configure these in a .env file at the project root (see .env.example):
//   EXPO_PUBLIC_SUPABASE_URL=...   (Settings -> Data API -> Project URL)
//   EXPO_PUBLIC_SUPABASE_KEY=...   (Settings -> API Keys -> Publishable key, sb_publishable_...)
// The legacy "anon" key also works, but the publishable key is the current standard.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key =
  process.env.EXPO_PUBLIC_SUPABASE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? // backwards compatible
  '';

// True once the developer has supplied real Supabase credentials.
export const supabaseReady = url.length > 0 && key.length > 0;

if (!supabaseReady) {
  // eslint-disable-next-line no-console
  console.warn(
    '[Squigglepig] Supabase env vars are missing. Add EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_KEY to a .env file, then restart with `npx expo start -c`.'
  );
}

// Signing in (a new guest, or renewing the saved one's sign-in) gives up after
// REQUEST_TIMEOUT_MS without an answer, which supabase-js treats like a lost
// connection. Without a limit, a request on a connection that died without
// saying so could wait for many minutes (./timeout.ts), and every sign-in
// after it would wait on it too (signIn: one at a time). Every other request
// goes through as it is: ./rooms.ts sets its own limits.
const fetchWithLimit: typeof fetch = (input, init) => {
  const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!address.includes('/auth/v1/') || init?.signal) return fetch(input, init);
  const limit = abortAfter(REQUEST_TIMEOUT_MS);
  return fetch(input, { ...init, signal: limit.signal }).finally(limit.clear);
};

// Placeholder values keep the app from crashing on boot before credentials are set;
// realtime simply will not connect until real values are provided.
//
// The session is the player's guest id (see signIn below), kept on the phone
// (in the browser, for the web version) so it's the same player every launch.
export const supabase = createClient(
  supabaseReady ? url : 'https://placeholder.supabase.co',
  supabaseReady ? key : 'placeholder-key',
  {
    auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: fetchWithLimit },
    realtime: { params: { eventsPerSecond: 20 } },
  }
);

// The session's token is refreshed on a timer, which a backgrounded app can't
// run, so it's only kept ticking while the app is on screen.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// Every player is a Supabase user: on first use the app signs in anonymously
// (no sign-up screen, nothing asked), which gives the phone a stable id that
// room membership and the push token hang off (supabase/rooms.sql). Resolves
// to the user's id, or null when it can't sign in (offline, no keys, or
// anonymous sign-ins switched off in the dashboard). The saved session is
// read every time (getSession refreshes an expired token), so this is always
// the session the next request goes out with. `fresh` throws it away first,
// for when the server no longer knows that guest.
let signingIn: Promise<string | null> | null = null;
export async function signIn(fresh = false): Promise<string | null> {
  if (!supabaseReady) return null;
  if (!fresh) {
    const saved = await savedGuest();
    if (saved.id) return saved.id;
    // A guest is saved on this phone, but renewing its sign-in couldn't get
    // through to the server: that's offline, not a reason for a new guest. A
    // new one would replace it for good, and the room it's in would go with
    // it (the new guest isn't in it).
    if (saved.unreachable) return null;
  }
  // One new guest at a time: calls that arrive meanwhile wait for it.
  if (!signingIn) {
    signingIn = (async () => {
      if (fresh) await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.warn('[auth] guest sign-in failed:', error.message);
        return null;
      }
      return data.user?.id ?? null;
    })()
      .catch(() => null)
      .finally(() => {
        signingIn = null;
      });
  }
  return signingIn;
}

// The guest already signed in on this phone, without signing anyone in.
export async function currentUserId(): Promise<string | null> {
  if (!supabaseReady) return null;
  return (await savedGuest()).id;
}

// The guest saved on this phone, if its sign-in is good (getSession renews
// one that has run out). `unreachable` when renewing it couldn't get through
// to the server (no signal, the time limit, the server too busy to answer):
// the guest is still saved, and good again once the phone can reach the
// server. (A renewal the server turned down drops the guest: then there's
// none, and signIn makes a new one.)
async function savedGuest(): Promise<{ id: string | null; unreachable: boolean }> {
  try {
    const { data, error } = await supabase.auth.getSession();
    return { id: data.session?.user.id ?? null, unreachable: isAuthRetryableFetchError(error) };
  } catch {
    return { id: null, unreachable: false };
  }
}
