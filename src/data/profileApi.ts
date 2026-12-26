import { supabase } from '@/lib/supabase';

export type ProfileStats = {
  savedCount: number;
  tripsPlanned: number;
  savedMonumentIds: string[];
  tripMonumentIds: string[];
};

function logSupabaseError(label: string, error: { message: string; code?: string; details?: string; hint?: string }) {
  if (__DEV__) {
    console.error(`[ProfileStats] ${label}`, {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
  }
}

// Load profile stats for the currently signed-in user.
// RLS on saved_places and trips limits rows to the current user.
export async function fetchProfileStats(userId: string): Promise<ProfileStats> {
  // Fetch each table once: a single select returns both the exact count and
  // the rows we need, so we avoid issuing duplicate count + row queries.
  const [savedRes, tripsRes] = await Promise.all([
    supabase
      .from('saved_places')
      .select('monument_id', { count: 'exact' })
      .eq('user_id', userId),
    supabase
      .from('trips')
      .select('id, data', { count: 'exact' })
      .eq('user_id', userId),
  ]);

  if (savedRes.error) {
    logSupabaseError('saved_places query error', savedRes.error);
    throw savedRes.error;
  }
  if (tripsRes.error) {
    logSupabaseError('trips query error', tripsRes.error);
    throw tripsRes.error;
  }

  // No rows is a count of 0, not an error.
  const savedCount = savedRes.count ?? 0;
  const tripsPlanned = tripsRes.count ?? 0;

  const savedMonumentIds = (savedRes.data ?? [])
    .map((row) => (typeof row.monument_id === 'string' ? row.monument_id : null))
    .filter((id): id is string => Boolean(id));

  const tripMonumentIds: string[] = [];
  for (const row of tripsRes.data ?? []) {
    const data = row.data as { days?: Array<{ stops?: Array<{ monumentId?: string }> }> } | null;
    const days = Array.isArray(data?.days) ? data.days : [];
    for (const day of days) {
      const stops = Array.isArray(day?.stops) ? day.stops : [];
      for (const stop of stops) {
        if (typeof stop?.monumentId === 'string' && stop.monumentId) {
          tripMonumentIds.push(stop.monumentId);
        }
      }
    }
  }

  return {
    savedCount,
    tripsPlanned,
    savedMonumentIds,
    tripMonumentIds,
  };
}
