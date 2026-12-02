import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { supabase } from '@/lib/supabase';

type BookmarkState = {
  savedIds: string[];
  toggleSaved: (id: string) => void;
  removeSaved: (id: string) => void;
  clearSaved: () => void;
};

const STORAGE_KEY = 'bharat-darshan-saved-v1';

// Track the signed-in user for Supabase sync. Guests use local storage only.
let currentUserId: string | null = null;

// Persist only for guests; logged-in user data lives in Supabase.
const guestOnlyStorage = createJSONStorage<Pick<BookmarkState, 'savedIds'>>(() => ({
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

async function fetchSavedIdsFromSupabase(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('saved_places')
    .select('monument_id')
    .eq('user_id', userId);

  if (error) {
    if (__DEV__) {
      console.error('[Bookmarks] Failed to load saved places', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
    throw error;
  }

  return (data ?? [])
    .map((row) => (typeof row.monument_id === 'string' ? row.monument_id : null))
    .filter((id): id is string => Boolean(id));
}

async function upsertSavedId(userId: string, monumentId: string) {
  const { error } = await supabase.from('saved_places').upsert(
    { user_id: userId, monument_id: monumentId },
    { onConflict: 'user_id,monument_id' },
  );
  if (error) {
    if (__DEV__) {
      console.error('[Bookmarks] Failed to save place', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
  }
}

async function deleteSavedId(userId: string, monumentId: string) {
  const { error } = await supabase
    .from('saved_places')
    .delete()
    .eq('user_id', userId)
    .eq('monument_id', monumentId);
  if (error) {
    if (__DEV__) {
      console.error('[Bookmarks] Failed to remove saved place', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
  }
}

async function clearSavedIds(userId: string) {
  const { error } = await supabase.from('saved_places').delete().eq('user_id', userId);
  if (error) {
    if (__DEV__) {
      console.error('[Bookmarks] Failed to clear saved places', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
    }
  }
}

export const useBookmarkStore = create<BookmarkState>()(
  persist(
    (set, get) => ({
      savedIds: [],
      toggleSaved: (id) => {
        const userId = currentUserId;
        const exists = get().savedIds.includes(id);
        set((state) => ({
          savedIds: exists
            ? state.savedIds.filter((savedId) => savedId !== id)
            : [...state.savedIds, id],
        }));
        if (userId) {
          if (exists) void deleteSavedId(userId, id);
          else void upsertSavedId(userId, id);
        }
      },
      removeSaved: (id) => {
        const userId = currentUserId;
        set((state) => ({
          savedIds: state.savedIds.filter((savedId) => savedId !== id),
        }));
        if (userId) void deleteSavedId(userId, id);
      },
      clearSaved: () => {
        const userId = currentUserId;
        set({ savedIds: [] });
        if (userId) void clearSavedIds(userId);
      },
    }),
    {
      name: STORAGE_KEY,
      storage: guestOnlyStorage,
      version: 1,
      partialize: (state) => ({ savedIds: state.savedIds }),
      merge: (persisted, current) => {
        if (currentUserId) return current;
        const p = persisted as Partial<BookmarkState> | undefined;
        return { ...current, savedIds: Array.isArray(p?.savedIds) ? p!.savedIds : current.savedIds };
      },
    },
  ),
);

export const selectIsSaved = (id: string) => (state: BookmarkState) =>
  state.savedIds.includes(id);

// Called when a user signs in. Clears guest local data and loads the user's data.
export async function syncBookmarkStoreForUser(userId: string) {
  currentUserId = userId;
  useBookmarkStore.setState({ savedIds: [] });
  await AsyncStorage.removeItem(STORAGE_KEY);
  try {
    const savedIds = await fetchSavedIdsFromSupabase(userId);
    // Only apply if this user is still the active one.
    if (currentUserId === userId) {
      useBookmarkStore.setState({ savedIds });
    }
  } catch {
    // Keep empty state; UI can remain functional and next sync can retry.
  }
}

// Called when the user signs out. Clears local store so no account data leaks.
export async function clearBookmarkStoreOnLogout() {
  currentUserId = null;
  useBookmarkStore.setState({ savedIds: [] });
  await AsyncStorage.removeItem(STORAGE_KEY);
}
