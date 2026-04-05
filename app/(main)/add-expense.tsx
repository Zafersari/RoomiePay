/**
 * app/(main)/add-expense.tsx
 * Form screen for adding a new shared expense with currency selection.
 * Receives `groupId` as a route param from the dashboard.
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../services/supabase';
import { sendExpenseNotification } from '../../services/notifications';
import { CURRENCIES, type CurrencyCode } from '../../services/currency';

export default function AddExpenseScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [currency, setCurrency] = useState<CurrencyCode>('TRY');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleSave = async () => {
    /* ---- Grup kontrolü ---- */
    if (!groupId) {
      Alert.alert('Hata', 'Grup seçilmedi. Lütfen geri dönüp bir grup seçin.');
      return;
    }

    /* ---- Temel doğrulama ---- */
    const parsedAmount = parseFloat(amount.replace(',', '.'));
    if (!description.trim()) {
      Alert.alert('Doğrulama', 'Lütfen bir açıklama girin.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Doğrulama', "Lütfen 0'dan büyük geçerli bir tutar girin.");
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase.from('expenses').insert({
        amount: parsedAmount,
        currency,
        description: description.trim(),
        paid_by: user?.id,
        group_id: groupId,
      });

      if (error) {
        Alert.alert('Hata', error.message);
      } else {
        // Diğer grup üyelerine push bildirimi gönder (fire-and-forget)
        if (user?.id) {
          sendExpenseNotification(
            groupId,
            user.id,
            parsedAmount,
            description.trim()
          );
        }

        Alert.alert('Başarılı', 'Harcama eklendi!');
        router.back();
      }
    } catch (err) {
      Alert.alert('Beklenmeyen Hata', 'Harcama kaydedilemedi.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCurrency = CURRENCIES.find((c) => c.code === currency);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.form}>
        {/* Para birimi seçici */}
        <Text style={styles.label}>Para Birimi</Text>
        <View style={styles.currencyRow}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity
              key={c.code}
              style={[
                styles.currencyChip,
                currency === c.code && styles.currencyChipActive,
              ]}
              onPress={() => setCurrency(c.code)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.currencyChipText,
                  currency === c.code && styles.currencyChipTextActive,
                ]}
              >
                {c.symbol} {c.code}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tutar */}
        <Text style={styles.label}>
          Tutar ({selectedCurrency?.symbol ?? '₺'})
        </Text>
        <TextInput
          style={styles.input}
          placeholder="0,00"
          placeholderTextColor="#9CA3AF"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
        />

        {/* Açıklama */}
        <Text style={styles.label}>Açıklama</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="örn. Market, Fatura, Yemek…"
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={3}
          value={description}
          onChangeText={setDescription}
        />

        {/* Kaydet */}
        <TouchableOpacity
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleSave}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Kaydediliyor…' : 'Harcamayı Kaydet'}
          </Text>
        </TouchableOpacity>

        {/* İptal */}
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
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },

  /* ---- Currency picker ---- */
  currencyRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  currencyChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
  },
  currencyChipActive: {
    backgroundColor: '#4F46E5',
  },
  currencyChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  currencyChipTextActive: {
    color: '#FFFFFF',
  },

  button: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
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
