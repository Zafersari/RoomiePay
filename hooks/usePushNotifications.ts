/**
 * hooks/usePushNotifications.ts
 * Registers the device for push notifications and saves
 * the Expo Push Token to the `push_tokens` table in Supabase.
 *
 * Call this hook once (e.g. in the Dashboard) after the user is authenticated.
 */

import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { supabase } from '../services/supabase';

/* ------------------------------------------------------------------ */
/*  Configure how notifications appear when the app is in foreground   */
/* ------------------------------------------------------------------ */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */
export function usePushNotifications(userId: string | undefined) {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  // `Subscription` is the return type of `addNotification*Listener` in
  // expo-notifications v55+. Use a loose type to stay forward-compatible.
  const notificationListener = useRef<{ remove: () => void } | null>(null);
  const responseListener = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    if (!userId) return;

    let isMounted = true;

    registerForPushNotifications().then(async (token) => {
      if (!isMounted) return;
      if (token) {
        setExpoPushToken(token);
        await saveTokenToDatabase(userId, token);
      }
    });

    // Listen for incoming notifications (while app is open)
    notificationListener.current =
      Notifications.addNotificationReceivedListener(() => {
        // Notification received in foreground — already handled by setNotificationHandler
      });

    // Listen for when user taps on a notification
    responseListener.current =
      Notifications.addNotificationResponseReceivedListener(() => {
        // Could navigate to a specific screen based on notification data
      });

    return () => {
      isMounted = false;
      // In expo-notifications v55+, subscriptions have a `.remove()` method
      notificationListener.current?.remove();
      responseListener.current?.remove();
      notificationListener.current = null;
      responseListener.current = null;
    };
  }, [userId]);

  return expoPushToken;
}

/* ------------------------------------------------------------------ */
/*  Register for push notifications                                    */
/* ------------------------------------------------------------------ */
async function registerForPushNotifications(): Promise<string | null> {
  // Push notifications only work on physical devices
  if (!Device.isDevice) return null;

  // Remote push notifications are not supported in Expo Go since SDK 53.
  // Silently skip so the app works normally in Expo Go; in a development or
  // production build this check is false and registration proceeds.
  const isExpoGo = (Constants as any)?.appOwnership === 'expo';
  if (isExpoGo) return null;

  // Android requires a notification channel (set this BEFORE requesting permissions)
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F46E5',
    });
  }

  // Check / request permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  // Get the Expo Push Token
  try {
    // In Expo SDK 49+, a projectId is required. Pull it from expo-constants.
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as any)?.easConfig?.projectId;

    if (!projectId) return null;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenData.data;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Save the token to Supabase                                         */
/* ------------------------------------------------------------------ */
async function saveTokenToDatabase(
  userId: string,
  token: string
): Promise<void> {
  try {
    // Check if this token already exists for this user
    const { data: existing } = await supabase
      .from('push_tokens')
      .select('id')
      .eq('user_id', userId)
      .eq('token', token)
      .maybeSingle();

    if (existing) return; // Already saved

    // Insert the new token
    const { error } = await supabase
      .from('push_tokens')
      .insert({ user_id: userId, token });

    if (error) {
      console.error('Error saving push token:', error.message);
    }
  } catch (err) {
    console.error('Unexpected error saving push token:', err);
  }
}
