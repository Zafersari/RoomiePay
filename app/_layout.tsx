/**
 * app/_layout.tsx
 * Root layout – wraps the entire app with AuthProvider + GuestProvider
 * and handles conditional routing based on authentication state.
 *
 * If the user has an active session  → show (main) group
 * If the user is a guest            → show (main) group (read-only)
 * If the user is not authenticated   → show (auth) group
 */

import React, { useEffect } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { GuestProvider, useGuest } from '../contexts/GuestContext';

/* ------------------------------------------------------------------ */
/*  Auth gate – redirects based on session state                      */
/* ------------------------------------------------------------------ */
function AuthGate() {
  const { session, loading } = useAuth();
  const { guest } = useGuest();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return; // wait until session is resolved

    const inAuthGroup = segments[0] === '(auth)';
    const isAuthenticated = !!session || !!guest;

    if (!isAuthenticated && !inAuthGroup) {
      // Not signed in (neither regular user nor guest) → send to login
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      // Signed in (or guest) but still on auth screen → send to dashboard
      router.replace('/(main)');
    }
  }, [session, guest, loading, segments]);

  // Show a loading spinner while restoring the session
  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return <Slot />;
}

/* ------------------------------------------------------------------ */
/*  Root layout                                                       */
/* ------------------------------------------------------------------ */
export default function RootLayout() {
  return (
    <AuthProvider>
      <GuestProvider>
        <AuthGate />
      </GuestProvider>
    </AuthProvider>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                            */
/* ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
});
