import * as Sentry from '@sentry/react-native';

// Sentry reports are de-duplicated by a key so a single flaky endpoint (or a
// repeated auth error) doesn't flood the dashboard. Kept in-memory: it only
// needs to be stable for the lifetime of the app process.
const seen = new Set<string>();

const MAX_REPORTED = 200;

/**
 * Report a React Query / mutation error to Sentry, de-duplicated by `key`.
 *
 * `key` should identify the failure (query key, mutation key, or a synthetic
 * string). Pass a stable key per logical operation; omit it to always report.
 */
export function reportQueryError(
  error: unknown,
  context: { source: 'query' | 'mutation'; queryKey?: unknown; mutationKey?: unknown },
  key?: string,
) {
  const dedupKey =
    key ??
    [
      context.source,
      context.queryKey ? JSON.stringify(context.queryKey) : '',
      context.mutationKey ? JSON.stringify(context.mutationKey) : '',
    ].join('|');

  if (seen.has(dedupKey)) return;
  if (seen.size >= MAX_REPORTED) return;
  seen.add(dedupKey);

  Sentry.captureException(error, {
    tags: { source: context.source },
    extra: {
      queryKey: context.queryKey,
      mutationKey: context.mutationKey,
    },
  });
}

/**
 * Report a non-Query error (e.g. a thrown value in a handler).
 */
export function reportError(error: unknown, extra?: Record<string, unknown>) {
  Sentry.captureException(error, { extra });
}

/**
 * Reset the de-duplication set (e.g. after a successful re-auth or in tests).
 */
export function resetErrorReporting() {
  seen.clear();
}