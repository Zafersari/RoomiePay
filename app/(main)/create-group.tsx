/**
 * app/(main)/create-group.tsx
 * Screen to create a new group.
 * Inserts into `groups` table, then adds the creator as the first member
 * in `group_members`. Shows the generated invite code so the user can
 * share it with friends / roommates.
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
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../services/supabase';

export default function CreateGroupScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [groupName, setGroupName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [createdGroupName, setCreatedGroupName] = useState<string>('');

  const handleCreate = async () => {
    if (!groupName.trim()) {
      Alert.alert('Doğrulama', 'Lütfen bir grup adı girin.');
      return;
    }

    setSubmitting(true);

    try {
      /* ---- 1. Grup oluştur ---- */
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({ name: groupName.trim() })
        .select()
        .single();

      if (groupError || !group) {
        Alert.alert('Hata', groupError?.message ?? 'Grup oluşturulamadı.');
        setSubmitting(false);
        return;
      }

      /* ---- 2. Kurucuyu ilk üye olarak ekle ---- */
      const { error: memberError } = await supabase
        .from('group_members')
        .insert({ group_id: group.id, user_id: user?.id });

      if (memberError) {
        Alert.alert('Hata', memberError.message);
        setSubmitting(false);
        return;
      }

      /* ---- 3. Davet kodunu göster ---- */
      setInviteCode(group.invite_code);
      setCreatedGroupName(group.name);

      Alert.alert(
        'Grup Oluşturuldu!',
        `Bu davet kodunu ev arkadaşlarınla paylaş:\n\n${group.invite_code}`,
        [{ text: 'Ana Sayfaya Dön', onPress: () => router.back() }]
      );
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
        <Text style={styles.title}>Yeni Grup Oluştur</Text>
        <Text style={styles.subtitle}>
          Grubuna bir isim ver — örn. "Ev Arkadaşları" veya "Hafta Sonu Kaçamağı"
        </Text>

        <Text style={styles.label}>Grup Adı</Text>
        <TextInput
          style={styles.input}
          placeholder="örn. Ev Arkadaşları"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="words"
          value={groupName}
          onChangeText={setGroupName}
        />

        {/* Oluşturulduktan sonra davet kodunu göster */}
        {inviteCode && (
          <View style={styles.codeBanner}>
            <Text style={styles.codeLabel}>Davet Kodu</Text>
            <Text style={styles.codeValue}>{inviteCode}</Text>
            <Text style={styles.codeHint}>
              Bu kodu paylaşarak başkalarının gruba katılmasını sağlayabilirsin.
            </Text>
            <TouchableOpacity
              style={styles.shareButton}
              onPress={async () => {
                try {
                  await Share.share({
                    message: `RoomiePay'de "${createdGroupName}" grubuna katıl!\n\nDavet kodu: ${inviteCode}\n\nUygulamayı aç ve bu kodu gir.`,
                  });
                } catch (err) {
                  // Kullanıcı iptal etti
                }
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.shareButtonText}>Kodu Paylaş</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleCreate}
          disabled={submitting || !!inviteCode}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Oluşturuluyor…' : inviteCode ? 'Oluşturuldu!' : 'Grup Oluştur'}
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
    fontSize: 16,
    color: '#111827',
  },
  codeBanner: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginTop: 8,
  },
  codeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  codeValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#059669',
    marginTop: 8,
    letterSpacing: 4,
  },
  codeHint: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
  shareButton: {
    backgroundColor: '#059669',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginTop: 12,
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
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
