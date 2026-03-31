/**
 * app/(main)/add-expense.tsx
 * Form screen for adding a new shared expense.
 * Inserts a row into the Supabase `expenses` table.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../services/supabase';

export default function AddExpenseScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [loadingGroup, setLoadingGroup] = useState<boolean>(true);

  /* ---- Fetch the user's group on mount ---- */
  useEffect(() => {
    fetchUserGroup();
  }, []);

  const fetchUserGroup = async () => {
    try {
      const { data, error } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user?.id)
        .limit(1)
        .single();

      if (error) {
        console.warn('No group found for user:', error.message);
      } else {
        setGroupId(data.group_id);
      }
    } catch (err) {
      console.error('Error fetching user group:', err);
    } finally {
      setLoadingGroup(false);
    }
  };

  const handleSave = async () => {
    /* ---- Validate group membership ---- */
    if (!groupId) {
      Alert.alert(
        'No Group',
        'You need to join or create a group before adding expenses.'
      );
      return;
    }

    /* ---- Basic validation ---- */
    const parsedAmount = parseFloat(amount);
    if (!description.trim()) {
      Alert.alert('Validation', 'Please enter a description.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Validation', 'Please enter a valid amount greater than 0.');
      return;
    }

    setSubmitting(true);

    try {
      const { error } = await supabase.from('expenses').insert({
        amount: parsedAmount,
        description: description.trim(),
        paid_by: user?.id,
        group_id: groupId,
      });

      if (error) {
        Alert.alert('Error', error.message);
      } else {
        Alert.alert('Success', 'Expense added!');
        router.back();
      }
    } catch (err) {
      Alert.alert('Unexpected Error', 'Could not save the expense.');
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
        {/* Show loading while fetching group */}
        {loadingGroup ? (
          <ActivityIndicator size="large" color="#4F46E5" />
        ) : !groupId ? (
          <View style={styles.noGroupBanner}>
            <Text style={styles.noGroupText}>
              You haven't joined a group yet. Create or join a group first.
            </Text>
          </View>
        ) : null}

        {/* Amount */}
        <Text style={styles.label}>Amount ($)</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor="#9CA3AF"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
        />

        {/* Description */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="e.g. Groceries, Utilities, Dinner…"
          placeholderTextColor="#9CA3AF"
          multiline
          numberOfLines={3}
          value={description}
          onChangeText={setDescription}
        />

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleSave}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Saving…' : 'Save Expense'}
          </Text>
        </TouchableOpacity>

        {/* Cancel */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelText}>Cancel</Text>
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
  noGroupBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  noGroupText: {
    color: '#92400E',
    fontSize: 14,
    textAlign: 'center',
  },
});
