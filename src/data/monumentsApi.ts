import { supabase } from '@/lib/supabase';

/**
 * Supabase API for monuments.
 *
 * Only the snake_case column names and the app-facing `Monument` mapper live
 * here. React Query hooks in `useMonuments.ts` wrap these functions, so no
 * other file has to know about the database shape.
 */

/** Supabase row shape — mirrors the `public.monuments` table columns. */
export type MonumentRow = {
  id: string;
  name: string;
  state: string;
  city: string | null;
  category: string;
  categories: string[] | null;
  description: string | null;
  lat: number | null;
  lng: number | null;
  image_url: string | null;
  /** Optional multi-photo columns (real data when present). */
  photos?: string[] | null;
  images?: string[] | null;
  image_urls?: string[] | null;
  ticket_inr: number | null;
  timings: string | null;
  rating: number | null;
  review_count: string | null;
  is_unesco: boolean | null;
  /** Optional detail columns (see supabase/monument-details.sql). */
  dynasty?: string | null;
  address?: string | null;
  entry_fee?: string | null;
  best_time?: string | null;
  duration?: string | null;
  highlights?: unknown;
  history?: string | null;
  how_to_reach?: string | null;
  nearby?: string | null;
};

/** Query keys — keep them namespaced so cache invalidation is predictable. */
export const monumentKeys = {
  all: ['monuments'] as const,
  list: (filters?: { search?: string }) =>
    filters?.search
      ? [...monumentKeys.all, 'search', filters.search]
      : monumentKeys.all,
  detail: (id: string) => [...monumentKeys.all, 'detail', id] as const,
};

function toHighlights(value: unknown) {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const list = value.filter(
    (h): h is { icon?: string; title: string; description: string } =>
      typeof h === 'object' &&
      h !== null &&
      typeof (h as { title?: unknown }).title === 'string' &&
      typeof (h as { description?: unknown }).description === 'string',
  );
  return list.length > 0 ? list : undefined;
}

const clean = (v: string | null | undefined) => {
  const t = v?.trim();
  return t ? t : undefined;
};

function toPhotoArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0,
  );
}

/**
 * ONE mapper. Converts a Supabase row into the app's `Monument` type. Column
 * names live only here; everything else reads the Monument shape.
 */
export function toMonument(row: MonumentRow) {
  const image = row.image_url ?? '';
  // Read the full photos array when the backend provides it; fall back to the
  // single image_url so existing single-photo records keep working.
  const photos = [
    ...toPhotoArray(row.photos),
    ...toPhotoArray(row.images),
    ...toPhotoArray(row.image_urls),
  ];
  const uniquePhotos = Array.from(
    new Set((photos.length > 0 ? photos : image ? [image] : []).filter(Boolean)),
  );

  return {
    id: row.id,
    name: row.name,
    state: row.state,
    city: row.city ?? '',
    category: row.category as 'Fort' | 'Temple' | 'Palace' | 'Museum' | 'Nature',
    categories: (row.categories ?? []) as (
      | 'forts'
      | 'temples'
      | 'palaces'
      | 'unesco'
      | 'museums'
      | 'nature'
    )[],
    image: uniquePhotos[0] ?? image,
    photos: uniquePhotos,
    rating: row.rating ?? 0,
    reviewCount: row.review_count ?? undefined,
    isUnesco: row.is_unesco ?? false,
    description: row.description ?? undefined,
    ticketPrice: row.ticket_inr ?? 0,
    timings: row.timings ?? undefined,
    lat: row.lat ?? 0,
    lng: row.lng ?? 0,
    dynasty: clean(row.dynasty),
    address: clean(row.address),
    entryFee: clean(row.entry_fee),
    bestTime: clean(row.best_time),
    duration: clean(row.duration),
    highlights: toHighlights(row.highlights),
    history: clean(row.history),
    howToReach: clean(row.how_to_reach),
    nearby: clean(row.nearby),
  };
}

/** Fetch every monument, ordered by name. */
export async function fetchMonuments() {
  const { data, error } = await supabase
    .from('monuments')
    .select('*')
    .order('name', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as MonumentRow[];
}

/**
 * Route params can arrive URL-encoded (e.g. "agra%20fort") or with stray
 * spaces, which then never matches the row id. Decode and trim before use.
 */
export function normalizeMonumentId(raw: string): string {
  let id = raw ?? '';
  for (let i = 0; i < 2; i += 1) {
    try {
      const decoded = decodeURIComponent(id);
      if (decoded === id) {
        break;
      }
      id = decoded;
    } catch {
      break;
    }
  }
  return id.trim();
}

/** Fetch a single monument by id. */
export async function fetchMonument(id: string) {
  const { data, error } = await supabase
    .from('monuments')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as MonumentRow | null;
}