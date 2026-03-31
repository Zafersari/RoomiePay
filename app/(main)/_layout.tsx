/**
 * app/(main)/_layout.tsx
 * Layout for the authenticated group.
 * Uses a stack navigator with a themed header.
 */

import { Stack } from 'expo-router';

export default function MainLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#4F46E5' },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '600' },
      }}
    >
      {/* Dashboard has its own custom top bar, so hide the Stack header */}
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Dashboard' }} />
      <Stack.Screen name="add-expense" options={{ title: 'Add Expense', headerBackTitle: 'Dashboard' }} />
    </Stack>
  );
}
