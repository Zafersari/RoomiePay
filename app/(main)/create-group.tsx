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

  const handleCreate = async () => {
    if (!groupName.trim()) {
      Alert.alert('Validation', 'Please enter a group name.');
      return;
    }

    setSubmitting(true);

    try {
      /* ---- 1. Create the group ---- */
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({ name: groupName.trim() })
        .select()
        .single();

      if (groupError || !group) {
        Alert.alert('Error', groupError?.message ?? 'Could not create group.');
        setSubmitting(false);
        return;
      }

      /* ---- 2. Add the creator as the first member ---- */
      const { error: memberError } = await supabase
        .from('group_members')
        .insert({ group_id: group.id, user_id: user?.id });

      if (memberError) {
        Alert.alert('Error', memberError.message);
        setSubmitting(false);
        return;
      }

      /* ---- 3. Show the invite code ---- */
      setInviteCode(group.invite_code);

      Alert.alert(
        'Group Created!',
        `Share this invite code with your roommates:\n\n${group.invite_code}`,
        [{ text: 'Go to Dashboard', onPress: () => router.back() }]
      );
    } catch (err) {
      Alert.alert('Unexpected Error', 'Something went wrong.');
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
        <Text style={styles.title}>Create a New Group</Text>
        <Text style={styles.subtitle}>
          Give your group a name — e.g. "Apartment 4B" or "Weekend Trip"
        </Text>

        <Text style={styles.label}>Group Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Ev Arkadaşları"
          placeholderTextColor="#9CA3AF"
          autoCapitalize="words"
          value={groupName}
          onChangeText={setGroupName}
        />

        {/* Show invite code after creation */}
        {inviteCode && (
          <View style={styles.codeBanner}>
            <Text style={styles.codeLabel}>Invite Code</Text>
            <Text style={styles.codeValue}>{inviteCode}</Text>
            <Text style={styles.codeHint}>
              Share this code so others can join your group.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleCreate}
          disabled={submitting || !!inviteCode}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {submitting ? 'Creating…' : inviteCode ? 'Created!' : 'Create Group'}
          </Text>
        </TouchableOpacity>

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
