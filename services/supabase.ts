/**
 * services/supabase.ts
 * Initialises the Supabase client for React Native / Expo.
 *
 * Uses expo-secure-store so that auth tokens are persisted in the
 * device's encrypted keychain instead of plain AsyncStorage.
 */

import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import 'react-native-url-polyfill/auto';

/* ------------------------------------------------------------------ */
/*  Chunked SecureStore adapter                                       */
/*                                                                    */
/*  expo-secure-store has a 2048-byte limit per value on iOS.         */
/*  Supabase JWT tokens regularly exceed this, which causes a silent  */
/*  crash. This adapter splits large values into chunks and           */
/*  reassembles them on read.                                         */
/* ------------------------------------------------------------------ */
const CHUNK_SIZE = 1800; // leave some headroom below 2048

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    // Try reading a single (non-chunked) value first
    const value = await SecureStore.getItemAsync(key);
    if (value) return value;

    // If no single value, try reassembling chunks
    const chunks: string[] = [];
    let index = 0;
    while (true) {
      const chunk = await SecureStore.getItemAsync(`${key}_chunk_${index}`);
      if (!chunk) break;
      chunks.push(chunk);
      index++;
    }
    return chunks.length > 0 ? chunks.join('') : null;
  },

  setItem: async (key: string, value: string): Promise<void> => {
    // Clean up any previous chunks first
    await ExpoSecureStoreAdapter.removeItem(key);

    if (value.length <= CHUNK_SIZE) {
      // Fits in a single entry
      await SecureStore.setItemAsync(key, value);
    } else {
      // Split into chunks
      const numChunks = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < numChunks; i++) {
        const chunk = value.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await SecureStore.setItemAsync(`${key}_chunk_${i}`, chunk);
      }
    }
  },

  removeItem: async (key: string): Promise<void> => {
    // Remove single-value key
    await SecureStore.deleteItemAsync(key);

    // Remove any chunks
    let index = 0;
    while (true) {
      const chunkKey = `${key}_chunk_${index}`;
      const chunk = await SecureStore.getItemAsync(chunkKey);
      if (!chunk) break;
      await SecureStore.deleteItemAsync(chunkKey);
      index++;
    }
  },
};

/* ------------------------------------------------------------------ */
/*  Supabase credentials – replace with your own project values       */
/* ------------------------------------------------------------------ */
const SUPABASE_URL = 'https://vkmscnlovfmzbxapfulv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZrbXNjbmxvdmZtemJ4YXBmdWx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5MDYyMzksImV4cCI6MjA5MDQ4MjIzOX0.hvNx5CT80IClCap5QWiDQ7ijUJanVZwXW_8_8Imw9Rw';

/* ------------------------------------------------------------------ */
/*  Client singleton                                                  */
/* ------------------------------------------------------------------ */
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // important for React Native
  },
});
