/**
 * app/(auth)/guest-join.tsx
 * Screen for joining a group as a guest (without registering).
 * The guest enters an invite code and a display name.
 * On success, they are taken to a read-only dashboard view.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter, Link } from 'expo-router';
import { useGuest } from '../../contexts/GuestContext';

export default function GuestJoinScreen() {
  const { joinAsGuest, joiningAsGuest } = useGuest();
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleJoin = async () => {
    if (!inviteCode.trim()) {
      Alert.alert('Doğrulama', 'Lütfen bir davet kodu girin.');
      return;
    }
    if (!displayName.trim()) {
      Alert.alert('Doğrulama', 'Lütfen adınızı girin.');
      return;
    }

    const success = await joinAsGuest(inviteCode, displayName);
    if (success) {
      router.replace('/(main)');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>RoomiePay</Text>
        <Text style={styles.subtitle}>Misafir olarak gruba katıl</Text>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <Text style={styles.label}>Davet Kodu</Text>
        <TextInput
          style={styles.codeInput}
          placeholder="örn. a1b2c3d4"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="none"
          autoCorrect={false}
          value={inviteCode}
          onChangeText={setInviteCode}
        />

        <Text style={styles.label}>Adınız</Text>
        <TextInput
          style={styles.input}
          placeholder="örn. Ahmet"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="words"
          value={displayName}
          onChangeText={setDisplayName}
        />

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            Misafir olarak sadece grubun harcamalarını görüntüleyebilirsiniz.
            Harcama eklemek için hesap oluşturmanız gerekir.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, joiningAsGuest && styles.buttonDisabled]}
          onPress={handleJoin}
          disabled={joiningAsGuest}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {joiningAsGuest ? 'Katılınıyor…' : 'Gruba Katıl'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Hesabınız var mı? </Text>
        <Link href="/(auth)/login" asChild>
          <TouchableOpacity>
            <Text style={styles.link}>Giriş Yap</Text>
          </TouchableOpacity>
        </Link>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Hesap oluşturmak ister misiniz? </Text>
        <Link href="/(auth)/register" asChild>
          <TouchableOpacity>
            <Text style={styles.link}>Kayıt Ol</Text>
          </TouchableOpacity>
        </Link>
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
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    fontSize: 32,
    fontWeight: '700',
    color: '#4F46E5',
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 8,
  },
  form: {
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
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
  codeInput: {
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
  infoBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#92400E',
    lineHeight: 18,
    textAlign: 'center',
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
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  footerText: {
    color: '#6B7280',
    fontSize: 14,
  },
  link: {
    color: '#4F46E5',
    fontSize: 14,
    fontWeight: '600',
  },
});
