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
  // Use head+count for counts, and select for IDs needed by States Explored.
  const [savedCountRes, savedRowsRes, tripsCountRes, tripRowsRes] = await Promise.all([
    supabase
      .from('saved_places')
      .select('*', { head: true, count: 'exact' })
      .eq('user_id', userId),
    supabase
      .from('saved_places')
      .select('monument_id')
      .eq('user_id', userId),
    supabase
      .from('trips')
      .select('*', { head: true, count: 'exact' })
      .eq('user_id', userId),
    supabase
      .from('trips')
      .select('id, data')
      .eq('user_id', userId),
  ]);

  if (savedCountRes.error) {
    logSupabaseError('saved_places count query error', savedCountRes.error);
    throw savedCountRes.error;
  }
  if (savedRowsRes.error) {
    logSupabaseError('saved_places rows query error', savedRowsRes.error);
    throw savedRowsRes.error;
  }
  if (tripsCountRes.error) {
    logSupabaseError('trips count query error', tripsCountRes.error);
    throw tripsCountRes.error;
  }
  if (tripRowsRes.error) {
    logSupabaseError('trips rows query error', tripRowsRes.error);
    throw tripRowsRes.error;
  }

  // No rows is a count of 0, not an error.
  const savedCount = savedCountRes.count ?? 0;
  const tripsPlanned = tripsCountRes.count ?? 0;

  const savedMonumentIds = (savedRowsRes.data ?? [])
    .map((row) => (typeof row.monument_id === 'string' ? row.monument_id : null))
    .filter((id): id is string => Boolean(id));

  const tripMonumentIds: string[] = [];
  for (const row of tripRowsRes.data ?? []) {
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
