/**
 * Persistent trip store (Zustand + AsyncStorage for guests, Supabase for logged-in users).
 *
 * Holds the editable trip: header details, budget categories, and per-day stops.
 * Every mutation is immutable so React re-renders and the persisted snapshot
 * stays consistent.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getMonument, Monument } from '@/data/monuments';
import { monumentKeys } from '@/data/monumentsApi';
import {
  BudgetCategoryId,
  createEmptyTrip,
  stopFromMonument,
  Trip,
  TripBudgetCategory,
  TripDay,
  TripStop,
} from '@/data/trips';
import { queryClient } from '@/lib/queryClient';
import { reportError } from '@/lib/errorReporting';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/store/uiStore';
import { useSettingsStore } from '@/store/settingsStore';

function clamp(value: number, min: number, max = Number.MAX_SAFE_INTEGER) {
  return Math.min(max, Math.max(min, value));
}

function toAmount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.round(value));
}

function nextDayDate(days: TripDay[]): string {
  const last = days[days.length - 1];
  if (!last) {
    return new Date().toISOString().slice(0, 10);
  }
  const date = new Date(`${last.date}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return last.date;
  }
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeCategory(category: unknown): TripBudgetCategory | null {
  if (!category || typeof category !== 'object') return null;
  const c = category as Record<string, unknown>;
  const id = c.id;
  if (id !== 'tickets' && id !== 'travel' && id !== 'guides' && id !== 'food') {
    return null;
  }
  const label =
    typeof c.label === 'string'
      ? c.label
      : id.charAt(0).toUpperCase() + id.slice(1);
  const color =
    c.color === 'primary' ||
    c.color === 'gold' ||
    c.color === 'emerald' ||
    c.color === 'secondary'
      ? c.color
      : id === 'tickets'
        ? 'primary'
        : id === 'travel'
          ? 'gold'
          : id === 'guides'
            ? 'emerald'
            : 'secondary';
  return {
    id,
    label,
    amount: toAmount(c.amount),
    prepaid: 0,
    color,
  };
}

function sanitizeTrip(raw: unknown): Trip | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;

  const daysRaw = Array.isArray(t.days) ? t.days : [];
  const days: TripDay[] = daysRaw
    .map((d) => {
      if (!d || typeof d !== 'object') return null;
      const day = d as Record<string, unknown>;
      const stopsRaw = Array.isArray(day.stops) ? day.stops : [];
      const stops: TripStop[] = stopsRaw
        .map((s) => {
          if (!s || typeof s !== 'object') return null;
          const stop = s as Record<string, unknown>;
          if (typeof stop.id !== 'string' || typeof stop.name !== 'string') return null;
          return {
            id: stop.id,
            monumentId: typeof stop.monumentId === 'string' ? stop.monumentId : undefined,
            name: stop.name,
            time: typeof stop.time === 'string' ? stop.time : '',
            duration: typeof stop.duration === 'string' ? stop.duration : '',
            rating: toAmount(stop.rating),
            reviewCount: typeof stop.reviewCount === 'string' ? stop.reviewCount : '',
            description: typeof stop.description === 'string' ? stop.description : '',
            image: typeof stop.image === 'string' ? stop.image : '',
            ticketPrice: toAmount(stop.ticketPrice),
            ticketLabel: typeof stop.ticketLabel === 'string' ? stop.ticketLabel : '₹0',
            lat: typeof stop.lat === 'number' && Number.isFinite(stop.lat) ? stop.lat : 0,
            lng: typeof stop.lng === 'number' && Number.isFinite(stop.lng) ? stop.lng : 0,
          } as TripStop;
        })
        .filter((s): s is TripStop => s !== null);
      return {
        id: typeof day.id === 'string' ? day.id : makeId('day'),
        title: typeof day.title === 'string' ? day.title : 'Day',
        date: typeof day.date === 'string' ? day.date : new Date().toISOString().slice(0, 10),
        stops,
      } as TripDay;
    })
    .filter((d): d is TripDay => d !== null);

  const empty = createEmptyTrip();
  const categoriesRaw = Array.isArray(t.categories) ? t.categories : empty.categories;
  const categories = categoriesRaw
    .map(sanitizeCategory)
    .filter((c): c is TripBudgetCategory => c !== null);
  const byId = new Map(categories.map((c) => [c.id, c]));
  for (const sc of empty.categories) {
    if (!byId.has(sc.id)) byId.set(sc.id, sc);
  }
  const normalizedCategories = (['tickets', 'travel', 'guides', 'food'] as BudgetCategoryId[]).map(
    (id) => {
      const c = byId.get(id)!;
      return { ...c, id, amount: id === 'tickets' ? 0 : toAmount(c.amount), prepaid: 0 };
    },
  );

  const oldCategoryPrepaid = Array.isArray(t.categories)
    ? t.categories.reduce((sum, c) => {
        if (!c || typeof c !== 'object') return sum;
        const cat = c as Record<string, unknown>;
        return sum + toAmount(cat.prepaid);
      }, 0)
    : 0;
  const prepaid = t.prepaid !== undefined ? toAmount(t.prepaid) : oldCategoryPrepaid;

  const title = typeof t.title === 'string' ? t.title : '';
  const destination = typeof t.destination === 'string' ? t.destination : '';
  const chip = typeof t.chip === 'string' && t.chip.trim() ? t.chip : undefined;
  const confirmed = typeof t.confirmed === 'string' && t.confirmed.trim() ? t.confirmed : undefined;

  return {
    title,
    destination,
    ...(chip ? { chip } : {}),
    ...(confirmed ? { confirmed } : {}),
    startDate: typeof t.startDate === 'string' ? t.startDate : empty.startDate,
    endDate: typeof t.endDate === 'string' ? t.endDate : empty.endDate,
    travelerCount: Math.max(1, toAmount(t.travelerCount) || 1),
    prepaid,
    categories: normalizedCategories,
    days,
  };
}

const STORAGE_KEY = 'bharat-darshan-trip-v1';

let currentUserId: string | null = null;
let currentTripRowId: string | null = null;
// Last trip known to be persisted to Supabase (or the last synced state).
// Used to roll back optimistic local changes when a save fails.
let lastSyncedTrip: Trip | null = null;

// Persist only for guests; logged-in user data lives in Supabase.
const guestOnlyStorage = createJSONStorage<{ trip: Trip | null }>(() => ({
  getItem: async (name) => {
    if (currentUserId) return null;
    return AsyncStorage.getItem(name);
  },
  setItem: async (name, value) => {
    if (currentUserId) return;
    await AsyncStorage.setItem(name, value);
  },
  removeItem: async (name) => {
    await AsyncStorage.removeItem(name);
  },
}));

async function upsertTripRow(userId: string, trip: Trip): Promise<boolean> {
  const payload = {
    user_id: userId,
    data: trip,
    updated_at: new Date().toISOString(),
  };

  if (currentTripRowId) {
    const { error } = await supabase
      .from('trips')
      .update(payload)
      .eq('id', currentTripRowId)
      .eq('user_id', userId);
    if (error) {
      if (__DEV__) {
        console.error('[Trips] Failed to update trip', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });
      }
      reportError(error, { operation: 'updateTrip', rowId: currentTripRowId });
      return false;
    }
    lastSyncedTrip = trip;
    return true;
  }

  const { data, error } = await supabase
    .from('trips')
    .insert(payload)
    .select('id')
    .single();
  if (error) {
    if (__DEV__) {
      console.error('[Trips] Failed to insert trip', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
    reportError(error, { operation: 'insertTrip' });
    return false;
  }
  if (data && typeof data.id === 'string') {
    currentTripRowId = data.id;
  }
  lastSyncedTrip = trip;
  return true;
}

async function deleteTripRows(userId: string): Promise<boolean> {
  const { error } = await supabase.from('trips').delete().eq('user_id', userId);
  if (error) {
    if (__DEV__) {
      console.error('[Trips] Failed to delete trips', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
    reportError(error, { operation: 'deleteTrips' });
    return false;
  }
  return true;
}

// Serialize Supabase writes so each mutation waits for the previous one to
// finish. Without this, several setters called before the first insert returns
// would each create their own row (currentTripRowId is still null until the
// insert resolves), leaving duplicate rows per trip.
let saveQueue: Promise<void> = Promise.resolve();

function enqueuePersist(userId: string, trip: Trip | null) {
  saveQueue = saveQueue.then(async () => {
    if (trip) {
      const ok = await upsertTripRow(userId, trip);
      if (!ok) {
        // Roll back the optimistic local change to the last synced state.
        useTripStore.setState({ trip: lastSyncedTrip });
        useUiStore.getState().showMessage(
          'Could not save trip changes. Changes reverted.',
        );
      }
    } else {
      currentTripRowId = null;
      const ok = await deleteTripRows(userId);
      if (!ok) {
        useTripStore.setState({ trip: lastSyncedTrip });
        useUiStore.getState().showMessage(
          'Could not delete trip. Changes reverted.',
        );
      }
    }
  });
}

function persistTripIfNeeded(trip: Trip | null) {
  const userId = currentUserId;
  if (!userId) return;
  enqueuePersist(userId, trip);
}

export type TripStore = {
  trip: Trip | null;
  createTrip: () => void;
  setCategoryAmount: (id: BudgetCategoryId, value: number) => void;
  setPrepaid: (value: number) => void;
  setTripTitle: (title: string) => void;
  setTripDestination: (destination: string) => void;
  setTripDates: (startDate: string, endDate: string) => void;
  setTravelerCount: (count: number) => void;
  addDay: (name?: string) => string;
  renameDay: (dayId: string, name: string) => void;
  removeDay: (dayId: string) => void;
  addStopToDay: (dayId: string, monumentId: string) => void;
  removeStop: (dayId: string, stopId: string) => void;
  moveStop: (dayId: string, stopId: string, direction: -1 | 1) => void;
  resetTrip: () => void;
};

export const useTripStore = create<TripStore>()(
  persist(
    (set, get) => ({
      trip: null,

      createTrip: () =>
        set((state) => {
          if (state.trip) return state;
          const defaultTravelers = useSettingsStore.getState().defaultTravelers;
          const trip = createEmptyTrip();
          const next = { trip: { ...trip, travelerCount: Math.max(1, defaultTravelers) } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      setCategoryAmount: (id, value) =>
        set((state) => {
          if (!state.trip) return state;
          const next = {
            trip: {
              ...state.trip,
              categories: state.trip.categories.map((category) => {
                if (category.id !== id || id === 'tickets') return category;
                return { ...category, amount: toAmount(value), prepaid: 0 };
              }),
            },
          };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      setPrepaid: (value) =>
        set((state) => {
          if (!state.trip) return state;
          const next = { trip: { ...state.trip, prepaid: toAmount(value) } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      setTripTitle: (title) =>
        set((state) => {
          if (!state.trip) return state;
          const next = { trip: { ...state.trip, title } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      setTripDestination: (destination) =>
        set((state) => {
          if (!state.trip) return state;
          const next = { trip: { ...state.trip, destination } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      setTripDates: (startDate, endDate) => {
        const safeEnd = endDate < startDate ? startDate : endDate;
        set((state) => {
          if (!state.trip) return state;
          const next = { trip: { ...state.trip, startDate, endDate: safeEnd } };
          persistTripIfNeeded(next.trip);
          return next;
        });
      },

      setTravelerCount: (count) =>
        set((state) => {
          if (!state.trip) return state;
          const next = {
            trip: {
              ...state.trip,
              travelerCount: Math.max(1, Math.round(toAmount(count) || 1)),
            },
          };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      addDay: (name) => {
        const dayId = makeId('day');
        set((state) => {
          if (!state.trip) return state;
          const nextNumber = state.trip.days.length + 1;
          const trimmed = name?.trim() ?? '';
          const day: TripDay = {
            id: dayId,
            title: trimmed.length > 0 ? trimmed : `Day ${nextNumber}`,
            date: nextDayDate(state.trip.days),
            stops: [],
          };
          const next = { trip: { ...state.trip, days: [...state.trip.days, day] } };
          persistTripIfNeeded(next.trip);
          return next;
        });
        return dayId;
      },

      renameDay: (dayId, name) =>
        set((state) => {
          if (!state.trip) return state;
          const index = state.trip.days.findIndex((day) => day.id === dayId);
          if (index < 0) return state;
          const trimmed = name.trim();
          const title = trimmed.length > 0 ? trimmed : `Day ${index + 1}`;
          const days = state.trip.days.map((day) =>
            day.id === dayId ? { ...day, title } : day,
          );
          const next = { trip: { ...state.trip, days } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      removeDay: (dayId) =>
        set((state) => {
          if (!state.trip) return state;
          if (state.trip.days.length <= 1) return state;
          const days = state.trip.days.filter((day) => day.id !== dayId);
          const next = { trip: { ...state.trip, days } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      addStopToDay: (dayId, monumentId) => {
        // Prefer the Supabase monuments from the React Query cache so places
        // that exist only in Supabase can be added. Fall back to the local
        // seed only when the cache is empty (e.g. the list was never opened).
        const cachedMonuments = queryClient.getQueryData<Monument[]>(
          monumentKeys.all,
        );
        const monument =
          cachedMonuments?.find((m) => m.id === monumentId) ??
          getMonument(monumentId);
        if (!monument) return;
        const stop: TripStop = stopFromMonument(monument);
        set((state) => {
          if (!state.trip) return state;
          const days = state.trip.days.map((day) =>
            day.id === dayId ? { ...day, stops: [...day.stops, stop] } : day,
          );
          const next = { trip: { ...state.trip, days } };
          persistTripIfNeeded(next.trip);
          return next;
        });
      },

      removeStop: (dayId, stopId) =>
        set((state) => {
          if (!state.trip) return state;
          const days = state.trip.days.map((day) => {
            if (day.id !== dayId) return day;
            return {
              ...day,
              stops: day.stops.filter((item) => item.id !== stopId),
            };
          });
          const next = { trip: { ...state.trip, days } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      moveStop: (dayId, stopId, direction) =>
        set((state) => {
          if (!state.trip) return state;
          const days = state.trip.days.map((day) => {
            if (day.id !== dayId) return day;
            const index = day.stops.findIndex((stop) => stop.id === stopId);
            if (index < 0) return day;
            const target = index + direction;
            if (target < 0 || target >= day.stops.length) return day;
            const stops = [...day.stops];
            const [moved] = stops.splice(index, 1);
            stops.splice(target, 0, moved);
            return { ...day, stops };
          });
          const next = { trip: { ...state.trip, days } };
          persistTripIfNeeded(next.trip);
          return next;
        }),

      resetTrip: () => {
        set({ trip: null });
        persistTripIfNeeded(null);
      },
    }),
    {
      name: STORAGE_KEY,
      storage: guestOnlyStorage,
      version: 3,
      migrate: (persisted, version) => {
        const state = (persisted as { trip?: unknown }) ?? {};
        if (version < 3) {
          const trip = sanitizeTrip(state.trip);
          return { trip };
        }
        return { trip: sanitizeTrip(state.trip) };
      },
      partialize: (state) => ({ trip: state.trip }),
      merge: (persisted, current) => {
        if (currentUserId) return current;
        const p = persisted as { trip?: unknown } | undefined;
        return { ...current, trip: sanitizeTrip(p?.trip) };
      },
    },
  ),
);

export const selectTrip = (state: TripStore) => state.trip;

// Called when a user signs in. Clears guest local trip and loads the user's trip.
export async function syncTripStoreForUser(userId: string) {
  currentUserId = userId;
  currentTripRowId = null;
  lastSyncedTrip = null;
  useTripStore.setState({ trip: null });
  await AsyncStorage.removeItem(STORAGE_KEY);

  const { data, error } = await supabase
    .from('trips')
    .select('id, data')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(1);

  if (error) {
    if (__DEV__) {
      console.error('[Trips] Failed to load trip', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
    return;
  }

  if (currentUserId !== userId) return;

  const row = (data ?? [])[0] as { id?: string; data?: unknown } | undefined;
  if (!row) {
    useTripStore.setState({ trip: null });
    currentTripRowId = null;
    return;
  }

  currentTripRowId = typeof row.id === 'string' ? row.id : null;
  const trip = sanitizeTrip(row.data);
  lastSyncedTrip = trip;
  useTripStore.setState({ trip });
}

// Called when the user signs out. Clears local trip so no account data leaks.
export async function clearTripStoreOnLogout() {
  currentUserId = null;
  currentTripRowId = null;
  lastSyncedTrip = null;
  useTripStore.setState({ trip: null });
  await AsyncStorage.removeItem(STORAGE_KEY);
}
