/**
 * app/(main)/_layout.tsx
 * Layout for the authenticated group.
 * Registers all screens in the (main) stack.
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
      <Stack.Screen
        name="index"
        options={{ headerShown: false, title: 'Dashboard' }}
      />
      <Stack.Screen
        name="add-expense"
        options={{ title: 'Add Expense', headerBackTitle: 'Back' }}
      />
      <Stack.Screen
        name="create-group"
        options={{ title: 'Create Group', headerBackTitle: 'Back' }}
      />
      <Stack.Screen
        name="join-group"
        options={{ title: 'Join Group', headerBackTitle: 'Back' }}
      />
    </Stack>
  );
}
