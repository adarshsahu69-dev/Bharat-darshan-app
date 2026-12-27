# Project notes

## Sandbox / tooling
- This sandbox has no symlink support, so `node_modules/.bin` is empty. Run
  typecheck/tests via node directly:
  - `node node_modules/typescript/bin/tsc --noEmit`
  - `CI=1 node node_modules/jest/bin/jest.js`
- If `react-native` types are missing (`node_modules/react-native/types_generated/index.d.ts`
  absent) and tsc reports "Could not find a declaration file for module 'react-native'"
  / "Cannot find name '__DEV__'", repair with `npm install --no-audit --no-fund`.

## App
- Sentry is already initialised in `app/_layout.tsx` with a GlitchTip DSN
  (Phase 3 relates to this).

## Phase 1 (Fast) notes
- Search boxes are debounced via `src/hooks/useSearchDebounce.ts` (300 ms,
  `use-debounce`); the input stays live, only the filtered list waits.
- Long lists (Explore, Saved, Home filtered results, popular row, PhotoCarousel)
  use FlatList with `removeClippedSubviews` + small `windowSize` so off-screen
  cards/images are not mounted.
- `src/data/profileApi.ts` fetches each stats table once with
  `{ count: 'exact' }` instead of separate count + row queries.
- `scripts/upload-images.mjs` converts to real WebP via `sharp`
  (max width 1600, aspect preserved, no upscale). Not run; see its header for
  the command. `sharp` is a devDependency.
- `SafeImage` resets its error state when the URI changes (expo-image recycles
  views between list items).

## Phase 3 (Reliable) notes
- `src/components/ErrorBoundary.tsx`: React error boundary (with Sentry
  `captureException` + a themed fallback/retry) wraps the app in `app/_layout.tsx`
  so a render crash never blanks the app.
- `src/lib/errorReporting.ts`: single place that reports errors to Sentry with
  de-duplication (`reportQueryError` for React Query, `reportError` for stores).
- `src/lib/queryClient.ts`: reports query/mutation failures to Sentry (deduped by
  key), retries transient failures up to 2× with backoff, and does NOT retry
  401/403/422/auth/validation errors.
- `app/_layout.tsx`: Sentry init sets `release` (dev/release) and scrubs
  Authorization/Cookie/API-key headers in `beforeSend`. (Note: this Sentry version
  does not accept `enableNetworkTracking`/`enableBreadcrumbs` options.)
- `src/components/OfflineBanner.tsx`: shown on the tabs when monument data is the
  offline fallback (`useIsOfflineFallback`), so users know data may be stale.
- `src/store/tripStore.ts`: Supabase write failures also go to Sentry via
  `reportError` (kept the `__DEV__` console logs).

## Phase 4 (Polish) notes (partial)
- `src/theme/index.ts` now exports token-mapping helpers:
  `spacingFor(value)`, `radiiFor(value)`, `minTouchTargetSize()`,
  `circleRadius(size)`.
- Touch targets (icon buttons) now use `theme.minTouchTarget` (44) and
  `theme.radii.card` instead of hard-coded 40/28/36 sizes and `borderRadius: 20/14/18`.
- Remaining hard-coded style literals (gaps, paddings, circle radii for dots,
  avatars, badges, sheet handles) are still present; mapping them to tokens
  requires design decisions (see plan). Not yet done.

## Phase 5 (Optimistic UI + fixed sizes) notes
- `src/store/uiStore.ts` + `src/components/Toast.tsx`: global toast (auto-clears
  after 3 s) shown when a save fails and the optimistic change is rolled back.
  Rendered in `app/_layout.tsx`.
- `src/store/tripStore.ts`: tracks `lastSyncedTrip`; on a failed Supabase
  trip write the trip is rolled back to the last synced state and the toast
  shows "Could not save trip changes. Changes reverted."
- `src/store/bookmarkStore.ts`: `toggleSaved`/`removeSaved`/`clearSaved`
  capture the base savedIds, apply the optimistic change, then roll back to
  base and show a toast if the Supabase save/delete fails.
- `src/components/PhotoCarousel.tsx`: item height defaults to a fixed
  `DEFAULT_ITEM_HEIGHT` (200) instead of `'100%'`, so image slots don't shift.

## Phase 2 (Secure) verification
- App ships only the ANON key (`Constants.expoConfig.extra`). `service_role` is
  used only server-side in `supabase/functions/delete-user/index.ts` — never in
  the app. No hardcoded secrets in source.
- All DB access uses supabase-js query methods (`.from/.select/.insert/.update/.delete/.upsert`); no raw SQL/RPC from the app.
- RLS enabled on all three tables: `monuments`, `saved_places`, `trips`.
  Storage: `monument-images` (public read) and `avatars` (per-user policies).
- Rate limits + password hashing handled by Supabase Auth; no cookies used.
  No changes needed in Phase 2.
