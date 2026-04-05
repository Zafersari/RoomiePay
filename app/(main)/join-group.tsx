/**
 * app/(main)/join-group.tsx
 * Screen to join an existing group via invite code.
 * Looks up the group by invite_code, then inserts the user into
 * group_members.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../services/supabase';

export default function JoinGroupScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleJoin = async () => {
    const trimmed = code.trim().toLowerCase();
    if (!trimmed) {
      Alert.alert('Doğrulama', 'Lütfen bir davet kodu girin.');
      return;
    }

    setSubmitting(true);

    try {
      /* ---- 1. Davet koduyla grubu bul ---- */
      const { data: group, error: lookupError } = await supabase
        .from('groups')
        .select('id, name')
        .eq('invite_code', trimmed)
        .single();

      if (lookupError || !group) {
        Alert.alert(
          'Bulunamadı',
          'Bu davet koduyla eşleşen bir grup bulunamadı. Lütfen kontrol edip tekrar deneyin.'
        );
        setSubmitting(false);
        return;
      }

      /* ---- 2. Zaten üye mi kontrol et ---- */
      const { data: existing } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('group_id', group.id)
        .eq('user_id', user?.id)
        .maybeSingle();

      if (existing) {
        Alert.alert('Zaten Üyesiniz', `"${group.name}" grubuna zaten üyesiniz.`);
        setSubmitting(false);
        return;
      }

      /* ---- 3. Gruba katıl ---- */
      const { error: joinError } = await supabase
        .from('group_members')
        .insert({ group_id: group.id, user_id: user?.id });

      if (joinError) {
        Alert.alert('Hata', joinError.message);
        setSubmitting(false);
        return;
      }

      Alert.alert('Katıldınız!', `Artık "${group.name}" grubunun bir üyesisiniz.`, [
        { text: 'Ana Sayfaya Dön', onPress: () => router.back() },
      ]);
    } catch (err) {
      Alert.alert('Beklenmeyen Hata', 'Bir şeyler yanlış gitti.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.form}>
        <Text style={styles.title}>Gruba Katıl</Text>
        <Text style={styles.subtitle}>
          Ev arkadaşının seninle paylaştığı davet kodunu gir.
        </Text>

        <Text style={styles.label}>Davet Kodu</Text>
        <TextInput
          style={styles.input}
          placeholder="örn. a1b2c3d4"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          autoCorrect={false}
          value={code}
          onChangeText={setCode}
        />

        <TouchableOpacity
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleJoin}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Katılınıyor…' : 'Gruba Katıl'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelText}>İptal</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                            */
/* ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  form: {
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    color: '#111827',
    textAlign: 'center',
    letterSpacing: 4,
  },
  button: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelText: {
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '500',
  },
});
