import { supabase } from '@/lib/supabase';

export type ProfileStats = {
  savedCount: number;
  tripsPlanned: number;
  savedMonumentIds: string[];
  tripMonumentIds: string[];
};

// Load profile stats for the currently signed-in user.
// RLS on saved_places and trips limits rows to the current user.
export async function fetchProfileStats(userId: string): Promise<ProfileStats> {
  const [savedRes, tripsRes] = await Promise.all([
    supabase
      .from('saved_places')
      .select('monument_id')
      .eq('user_id', userId),
    supabase
      .from('trips')
      .select('id, data')
      .eq('user_id', userId),
  ]);

  if (savedRes.error) throw savedRes.error;
  if (tripsRes.error) throw tripsRes.error;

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
    savedCount: savedMonumentIds.length,
    tripsPlanned: (tripsRes.data ?? []).length,
    savedMonumentIds,
    tripMonumentIds,
  };
}
