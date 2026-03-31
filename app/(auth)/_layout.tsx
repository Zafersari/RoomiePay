/**
 * app/(auth)/_layout.tsx
 * Layout for the authentication group.
 * Uses a simple stack navigator with no header.
 */

import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}
