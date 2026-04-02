/**
 * app/(main)/index.tsx
 * Dashboard screen – group-aware.
 *
 * Flow:
 *  1. Fetch the user's groups from group_members → groups.
 *  2. If no groups → show Create / Join buttons.
 *  3. If groups exist → show horizontally scrollable group chips.
 *  4. When a group is selected → fetch and display that group's expenses.
 *  5. Data refreshes every time the screen comes into focus (useFocusEffect).
 */

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../services/supabase';
import type { Expense, Group } from '../../types/database';
import { formatCurrency, formatDate } from '../../utils/helpers';

export default function DashboardScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  /* ---------------------------------------------------------------- */
  /*  Refresh data every time the screen is focused                    */
  /* ---------------------------------------------------------------- */
  useFocusEffect(
    useCallback(() => {
      fetchGroups();
    }, [])
  );

  /* ---- Fetch the user's groups ---- */
  const fetchGroups = async () => {
    setLoading(true);
    try {
      // Get group IDs the user belongs to
      const { data: memberships, error: memErr } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user?.id);

      if (memErr) {
        console.error('Error fetching memberships:', memErr.message);
        setLoading(false);
        return;
      }

      if (!memberships || memberships.length === 0) {
        setGroups([]);
        setSelectedGroupId(null);
        setExpenses([]);
        setTotalSpent(0);
        setLoading(false);
        return;
      }

      const groupIds = memberships.map((m) => m.group_id);

      // Fetch group details
      const { data: groupData, error: grpErr } = await supabase
        .from('groups')
        .select('*')
        .in('id', groupIds)
        .order('created_at', { ascending: false });

      if (grpErr) {
        console.error('Error fetching groups:', grpErr.message);
        setLoading(false);
        return;
      }

      const fetchedGroups = (groupData as Group[]) ?? [];
      setGroups(fetchedGroups);

      // Auto-select first group if none selected yet, or if previous selection is gone
      const stillExists = fetchedGroups.some((g) => g.id === selectedGroupId);
      const activeId = stillExists
        ? selectedGroupId
        : fetchedGroups.length > 0
        ? fetchedGroups[0].id
        : null;

      setSelectedGroupId(activeId);

      if (activeId) {
        await fetchExpenses(activeId);
      } else {
        setExpenses([]);
        setTotalSpent(0);
      }
    } catch (err) {
      console.error('Unexpected error:', err);
    } finally {
      setLoading(false);
    }
  };

  /* ---- Fetch expenses for a specific group ---- */
  const fetchExpenses = async (groupId: string) => {
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('Error fetching expenses:', error.message);
        return;
      }

      const fetched = (data as Expense[]) ?? [];
      setExpenses(fetched);
      setTotalSpent(fetched.reduce((sum, e) => sum + Number(e.amount), 0));
    } catch (err) {
      console.error('Unexpected error fetching expenses:', err);
    }
  };

  /* ---- Select a different group ---- */
  const selectGroup = async (groupId: string) => {
    setSelectedGroupId(groupId);
    await fetchExpenses(groupId);
  };

  /* ---- Find the currently selected group's name ---- */
  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  /* ---- Render a single expense row ---- */
  const renderExpenseItem = ({ item }: { item: Expense }) => (
    <View style={styles.expenseCard}>
      <View style={styles.expenseInfo}>
        <Text style={styles.expenseDescription}>{item.description}</Text>
        <Text style={styles.expenseDate}>{formatDate(item.created_at)}</Text>
      </View>
      <Text style={styles.expenseAmount}>{formatCurrency(Number(item.amount))}</Text>
    </View>
  );

  /* ================================================================ */
  /*  RENDER                                                          */
  /* ================================================================ */
  return (
    <SafeAreaView style={styles.container}>
      {/* ---- Top bar ---- */}
      <View style={styles.topBar}>
        <Text style={styles.greeting}>
          Hi, {user?.email?.split('@')[0] ?? 'Roomie'}!
        </Text>
        <TouchableOpacity onPress={signOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : groups.length === 0 ? (
        /* ---- No groups: show create / join ---- */
        <View style={styles.noGroupContainer}>
          <Text style={styles.noGroupTitle}>Welcome to RoomiePay!</Text>
          <Text style={styles.noGroupSubtitle}>
            Create a group for your household or join one with an invite code.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push('./create-group' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>Create a Group</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.push('./join-group' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryButtonText}>Join with Invite Code</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* ---- Groups exist ---- */
        <>
          {/* ---- Group selector chips ---- */}
          <View style={styles.groupSection}>
            <View style={styles.groupHeader}>
              <Text style={styles.sectionTitle}>Your Groups</Text>
              <View style={styles.groupActions}>
                <TouchableOpacity
                  style={styles.smallButton}
                  onPress={() => router.push('./create-group' as any)}
                >
                  <Text style={styles.smallButtonText}>+ New</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.smallButton}
                  onPress={() => router.push('./join-group' as any)}
                >
                  <Text style={styles.smallButtonText}>Join</Text>
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {groups.map((group) => (
                <TouchableOpacity
                  key={group.id}
                  style={[
                    styles.chip,
                    group.id === selectedGroupId && styles.chipActive,
                  ]}
                  onPress={() => selectGroup(group.id)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.chipText,
                      group.id === selectedGroupId && styles.chipTextActive,
                    ]}
                  >
                    {group.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* ---- Balance card ---- */}
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>
              {selectedGroup?.name ?? 'Group'} Spending
            </Text>
            <Text style={styles.balanceAmount}>{formatCurrency(totalSpent)}</Text>
          </View>

          {/* ---- Invite code hint ---- */}
          {selectedGroup && (
            <View style={styles.inviteRow}>
              <Text style={styles.inviteLabel}>Invite code: </Text>
              <Text style={styles.inviteCode}>{selectedGroup.invite_code}</Text>
            </View>
          )}

          {/* ---- Expenses list ---- */}
          <Text style={styles.sectionTitle}>Recent Expenses</Text>

          {expenses.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                No expenses yet. Tap + to add one!
              </Text>
            </View>
          ) : (
            <FlatList
              data={expenses}
              keyExtractor={(item) => item.id}
              renderItem={renderExpenseItem}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            />
          )}
        </>
      )}

      {/* ---- FAB: only show when a group is selected ---- */}
      {selectedGroupId && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() =>
            router.push({
              pathname: './add-expense' as any,
              params: { groupId: selectedGroupId },
            })
          }
          activeOpacity={0.85}
        >
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                            */
/* ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loaderWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* ---- Top bar ---- */
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  signOutButton: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  signOutText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '600',
  },

  /* ---- No groups state ---- */
  noGroupContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  noGroupTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  noGroupSubtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  primaryButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#4F46E5',
    fontSize: 16,
    fontWeight: '600',
  },

  /* ---- Group selector ---- */
  groupSection: {
    paddingTop: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  groupActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallButton: {
    backgroundColor: '#EEF2FF',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  smallButtonText: {
    color: '#4F46E5',
    fontSize: 13,
    fontWeight: '600',
  },
  chipRow: {
    paddingHorizontal: 20,
    gap: 10,
    paddingBottom: 4,
  },
  chip: {
    backgroundColor: '#E5E7EB',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
  },
  chipActive: {
    backgroundColor: '#4F46E5',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },

  /* ---- Balance card ---- */
  balanceCard: {
    margin: 20,
    padding: 24,
    backgroundColor: '#4F46E5',
    borderRadius: 16,
    alignItems: 'center',
  },
  balanceLabel: {
    color: '#C7D2FE',
    fontSize: 14,
    fontWeight: '500',
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '700',
    marginTop: 8,
  },

  /* ---- Invite code ---- */
  inviteRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  inviteLabel: {
    fontSize: 13,
    color: '#6B7280',
  },
  inviteCode: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
    letterSpacing: 2,
  },

  /* ---- Section title ---- */
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    paddingHorizontal: 20,
    marginBottom: 12,
  },

  /* ---- Expenses list ---- */
  list: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  expenseCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  expenseInfo: {
    flex: 1,
    marginRight: 12,
  },
  expenseDescription: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  expenseDate: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4F46E5',
  },
  emptyState: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
  },

  /* ---- FAB ---- */
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '600',
    marginTop: -2,
  },
});
