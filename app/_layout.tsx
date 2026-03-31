/**
 * app/_layout.tsx
 * Root layout – wraps the entire app with AuthProvider and
 * handles conditional routing based on authentication state.
 *
 * If the user has an active session  → show (main) group
 * If the user is not authenticated   → show (auth) group
 */

import React, { useEffect } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../contexts/AuthContext';

/* ------------------------------------------------------------------ */
/*  Auth gate – redirects based on session state                      */
/* ------------------------------------------------------------------ */
function AuthGate() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return; // wait until session is resolved

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      // Not signed in → send to login
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      // Signed in but still on auth screen → send to dashboard
      router.replace('/(main)');
    }
  }, [session, loading, segments]);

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
      <AuthGate />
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
