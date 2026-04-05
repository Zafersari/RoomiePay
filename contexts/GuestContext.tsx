/**
 * contexts/GuestContext.tsx
 * Manages guest (unregistered) user sessions.
 *
 * A guest joins a specific group by entering an invite code + display name.
 * Guest data is stored in Supabase's `guest_members` table, and the local
 * session is kept in React state (cleared on app restart).
 *
 * Guests can only VIEW expenses — they cannot add, edit, or delete anything.
 */

import React, {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from 'react';
import { Alert } from 'react-native';
import { supabase } from '../services/supabase';
import type { GuestMember } from '../types/database';

/* ------------------------------------------------------------------ */
/*  Context shape                                                      */
/* ------------------------------------------------------------------ */
interface GuestContextType {
  /** The current guest session, or null if not a guest. */
  guest: GuestMember | null;
  /** True while a guest-join request is in-flight. */
  joiningAsGuest: boolean;
  /** Join a group as a guest with a display name and invite code. */
  joinAsGuest: (inviteCode: string, displayName: string) => Promise<boolean>;
  /** Clear the guest session (sign out as guest). */
  clearGuest: () => void;
}

const GuestContext = createContext<GuestContextType | undefined>(undefined);

/* ------------------------------------------------------------------ */
/*  Provider                                                           */
/* ------------------------------------------------------------------ */
export function GuestProvider({ children }: PropsWithChildren) {
  const [guest, setGuest] = useState<GuestMember | null>(null);
  const [joiningAsGuest, setJoiningAsGuest] = useState(false);

  const joinAsGuest = async (
    inviteCode: string,
    displayName: string
  ): Promise<boolean> => {
    setJoiningAsGuest(true);

    try {
      /* ---- 1. Find the group by invite code ---- */
      const { data: group, error: lookupError } = await supabase
        .from('groups')
        .select('id, name')
        .eq('invite_code', inviteCode.trim().toLowerCase())
        .single();

      if (lookupError || !group) {
        Alert.alert(
          'Bulunamadı',
          'Bu davet koduyla eşleşen bir grup bulunamadı. Lütfen kontrol edip tekrar deneyin.'
        );
        setJoiningAsGuest(false);
        return false;
      }

      /* ---- 2. Insert into guest_members ---- */
      const { data: guestRecord, error: insertError } = await supabase
        .from('guest_members')
        .insert({
          group_id: group.id,
          display_name: displayName.trim(),
        })
        .select()
        .single();

      if (insertError || !guestRecord) {
        Alert.alert(
          'Hata',
          insertError?.message ?? 'Misafir olarak katılınamadı.'
        );
        setJoiningAsGuest(false);
        return false;
      }

      /* ---- 3. Set local guest session ---- */
      setGuest(guestRecord as GuestMember);
      return true;
    } catch (err) {
      Alert.alert('Beklenmeyen Hata', 'Bir şeyler yanlış gitti.');
      return false;
    } finally {
      setJoiningAsGuest(false);
    }
  };

  const clearGuest = () => {
    setGuest(null);
  };

  return (
    <GuestContext.Provider
      value={{ guest, joiningAsGuest, joinAsGuest, clearGuest }}
    >
      {children}
    </GuestContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */
export function useGuest(): GuestContextType {
  const context = useContext(GuestContext);
  if (context === undefined) {
    throw new Error('useGuest must be used within a <GuestProvider>');
  }
  return context;
}
