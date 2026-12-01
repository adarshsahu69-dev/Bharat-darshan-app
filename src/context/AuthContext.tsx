import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';

import { supabase } from '@/lib/supabase';
import { clearBookmarkStoreOnLogout, syncBookmarkStoreForUser } from '@/store/bookmarkStore';
import { clearTripStoreOnLogout, syncTripStoreForUser } from '@/store/tripStore';

// What the auth context gives to the rest of the app.
type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    name: string,
    email: string,
    password: string,
  ) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Turn raw Supabase/network errors into short, friendly messages.
function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'This email is already registered. Try signing in instead.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'No internet connection. Please check your network and try again.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  return message || 'Something went wrong. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let lastSyncedUserId: string | null = null;

    const syncForUser = async (userId: string) => {
      if (lastSyncedUserId === userId) return;
      lastSyncedUserId = userId;
      await Promise.all([syncBookmarkStoreForUser(userId), syncTripStoreForUser(userId)]);
    };

    const clearForLogout = async () => {
      if (lastSyncedUserId === null) return;
      lastSyncedUserId = null;
      await Promise.all([clearBookmarkStoreOnLogout(), clearTripStoreOnLogout()]);
    };

    // Load the current session when the app starts.
    supabase.auth.getSession().then(({ data }) => {
      const nextSession = data.session ?? null;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
      if (nextSession?.user?.id) {
        void syncForUser(nextSession.user.id);
      } else {
        // Guest mode: keep local guest data; only explicit sign-out clears it.
        lastSyncedUserId = null;
      }
    });

    // Listen for login, logout, and token refresh events.
    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (event, nextSession) => {
        setSession(nextSession ?? null);
        setUser(nextSession?.user ?? null);
        setLoading(false);
        if (event === 'SIGNED_OUT' || !nextSession?.user?.id) {
          await clearForLogout();
          return;
        }
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'PASSWORD_RECOVERY' || event === 'INITIAL_SESSION') {
          await syncForUser(nextSession.user.id);
        }
      },
    );

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,

      // Sign in with email and password.
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) return { error: friendlyAuthError(error.message) };
        return {};
      },

      // Create a new account and save the name in user metadata.
      signUp: async (name, email, password) => {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
          },
        });
        if (error) return { error: friendlyAuthError(error.message) };

        // When email confirmation is on, Supabase returns a user but no session.
        const needsEmailConfirmation = !data.session;
        return { needsEmailConfirmation };
      },

      // Sign out the current user.
      signOut: async () => {
        await supabase.auth.signOut();
      },

      // Send a password reset email.
      resetPassword: async (email) => {
        const redirectTo = Linking.createURL('reset-password');
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo },
        );
        if (error) return { error: friendlyAuthError(error.message) };
        return {};
      },
    }),
    [user, session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook for reading auth state and actions.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
