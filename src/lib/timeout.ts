// Waiting on the server, with a limit. Android's HTTP client has no time
// limit of its own (React Native sets none), so a request on a connection
// that died without saying so can wait many minutes for an answer that isn't
// coming: a Join button stuck on "Joining…". These give up sooner, so the
// player hears that it didn't work and can try again.

// How long the app waits on the server before it gives up: signing in
// (./supabase.ts), or getting into a room (./rooms.ts). Far longer than any
// of them takes on a slow connection that works.
export const REQUEST_TIMEOUT_MS = 15_000;

// `promise`, or `fallback` if it hasn't settled within `ms`. The promise
// carries on regardless; whatever it brings after that is dropped.
export function withTimeout<T, F>(promise: Promise<T>, ms: number, fallback: F): Promise<T | F> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<F>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// A signal that calls a request off after `ms`, and `clear` to stop the timer
// once the answer is in. (React Native's AbortSignal has no timeout() of its
// own.)
export function abortAfter(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}
