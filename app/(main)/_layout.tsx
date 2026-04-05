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
        options={{ title: 'Harcama Ekle', headerBackTitle: 'Geri' }}
      />
      <Stack.Screen
        name="edit-expense"
        options={{ title: 'Harcamayı Düzenle', headerBackTitle: 'Geri' }}
      />
      <Stack.Screen
        name="create-group"
        options={{ title: 'Grup Oluştur', headerBackTitle: 'Geri' }}
      />
      <Stack.Screen
        name="join-group"
        options={{ title: 'Gruba Katıl', headerBackTitle: 'Geri' }}
      />
      <Stack.Screen
        name="group-members"
        options={{ title: 'Grup Üyeleri', headerBackTitle: 'Geri' }}
      />
      <Stack.Screen
        name="group-balances"
        options={{ title: 'Borç Durumu', headerBackTitle: 'Geri' }}
      />
    </Stack>
  );
}
