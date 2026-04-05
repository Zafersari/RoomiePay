/**
 * app/(main)/index.tsx
 * Dashboard screen – group-aware, with guest support.
 *
 * Flow:
 *  1. If guest → fetch only the guest's group and show read-only view.
 *  2. If authenticated user → original flow (fetch groups, switch, add expenses).
 *  3. Guests see a banner and cannot add expenses or create/join new groups.
 */

import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useGuest } from '../../contexts/GuestContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import { getRatesToTRY, CURRENCIES, getCurrencySymbol, type CurrencyCode } from '../../services/currency';
import { supabase } from '../../services/supabase';
import type { Expense, Group } from '../../types/database';
import { formatCurrency, formatDate, formatTRYApprox } from '../../utils/helpers';

export default function DashboardScreen() {
  const { user, signOut } = useAuth();
  const { guest, clearGuest } = useGuest();
  const router = useRouter();

  const isGuest = !!guest && !user;

  // Register for push notifications and save the token to Supabase.
  // Only for authenticated users — guests don't need push tokens.
  usePushNotifications(isGuest ? undefined : user?.id);

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [memberCount, setMemberCount] = useState<number>(0);
  const [guestCount, setGuestCount] = useState<number>(0);
  const [exchangeRates, setExchangeRates] = useState<Record<CurrencyCode, number>>(
    { TRY: 1, USD: 38, EUR: 42 }
  );
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('TRY');

  /* ---- Cycle display currency on balance card tap ---- */
  const cycleDisplayCurrency = () => {
    const codes: CurrencyCode[] = CURRENCIES.map((c) => c.code);
    const idx = codes.indexOf(displayCurrency);
    setDisplayCurrency(codes[(idx + 1) % codes.length]);
  };

  /** Convert totalSpent (which is in TRY) to the display currency */
  const displayTotal =
    displayCurrency === 'TRY'
      ? totalSpent
      : totalSpent / (exchangeRates[displayCurrency] ?? 1);

  /* ---------------------------------------------------------------- */
  /*  Refresh data every time the screen is focused                    */
  /* ---------------------------------------------------------------- */
  useFocusEffect(
    useCallback(() => {
      if (isGuest) {
        fetchGuestGroup();
      } else if (user?.id) {
        fetchGroups();
      } else {
        // No user and no guest (e.g. just after sign-out) — clear local state
        // so the dashboard doesn't run queries with undefined IDs.
        setGroups([]);
        setSelectedGroupId(null);
        setExpenses([]);
        setTotalSpent(0);
        setLoading(false);
      }
    }, [guest, user])
  );

  /* ---- Fetch the guest's single group ---- */
  const fetchGuestGroup = async () => {
    if (!guest) return;
    setLoading(true);

    try {
      const { data: group, error } = await supabase
        .from('groups')
        .select('*')
        .eq('id', guest.group_id)
        .single();

      if (error || !group) {
        console.error('Error fetching guest group:', error?.message);
        setLoading(false);
        return;
      }

      const fetchedGroup = group as Group;
      setGroups([fetchedGroup]);
      setSelectedGroupId(fetchedGroup.id);
      await fetchExpenses(fetchedGroup.id);
    } catch (err) {
      console.error('Unexpected error:', err);
    } finally {
      setLoading(false);
    }
  };

  /* ---- Fetch the user's groups ---- */
  const fetchGroups = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // Get group IDs the user belongs to
      const { data: memberships, error: memErr } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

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

      // Calculate total in TRY using exchange rates
      const rates = await getRatesToTRY();
      setExchangeRates(rates);
      const total = fetched.reduce((sum, e) => {
        const cur = (e.currency || 'TRY') as CurrencyCode;
        const rate = rates[cur] ?? 1;
        return sum + Number(e.amount) * rate;
      }, 0);
      setTotalSpent(total);
    } catch (err) {
      console.error('Unexpected error fetching expenses:', err);
    }

    // Fetch member & guest counts
    await fetchGroupCounts(groupId);
  };

  /* ---- Fetch member and guest counts for a group ---- */
  const fetchGroupCounts = async (groupId: string) => {
    try {
      const [membersRes, guestsRes] = await Promise.all([
        supabase
          .from('group_members')
          .select('user_id', { count: 'exact', head: true })
          .eq('group_id', groupId),
        supabase
          .from('guest_members')
          .select('id', { count: 'exact', head: true })
          .eq('group_id', groupId),
      ]);

      setMemberCount(membersRes.count ?? 0);
      setGuestCount(guestsRes.count ?? 0);
    } catch (err) {
      console.error('Error fetching group counts:', err);
    }
  };

  /* ---- Select a different group ---- */
  const selectGroup = async (groupId: string) => {
    setSelectedGroupId(groupId);
    await fetchExpenses(groupId);
  };

  /* ---- Share invite code ---- */
  const handleShareInviteCode = async () => {
    if (!selectedGroup) return;
    try {
      await Share.share({
        message: `RoomiePay'de "${selectedGroup.name}" grubuna katıl!\n\nDavet kodu: ${selectedGroup.invite_code}\n\nUygulamayı aç ve bu kodu gir.`,
      });
    } catch (err) {
      // User cancelled share
    }
  };

  /* ---- Handle sign out (guest or user) ---- */
  const handleSignOut = () => {
    if (isGuest) {
      clearGuest();
      router.replace('/(auth)/login');
    } else {
      signOut();
    }
  };

  /* ---- Find the currently selected group's name ---- */
  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  /* ---- Delete an expense ---- */
  const handleDeleteExpense = (expenseId: string) => {
    Alert.alert(
      'Harcamayı Sil',
      'Bu harcamayı silmek istediğinize emin misiniz?',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('expenses')
                .delete()
                .eq('id', expenseId);

              if (error) {
                Alert.alert('Hata', error.message);
              } else {
                // Refresh the list
                if (selectedGroupId) {
                  await fetchExpenses(selectedGroupId);
                }
              }
            } catch (err) {
              Alert.alert('Hata', 'Harcama silinemedi.');
            }
          },
        },
      ]
    );
  };

  /* ---- Navigate to edit expense ---- */
  const handleEditExpense = (expense: Expense) => {
    router.push({
      pathname: './edit-expense' as any,
      params: {
        expenseId: expense.id,
        groupId: expense.group_id,
        currentAmount: String(expense.amount),
        currentDescription: expense.description,
        currentCurrency: expense.currency || 'TRY',
      },
    });
  };

  /* ---- Render a single expense row ---- */
  const renderExpenseItem = ({ item }: { item: Expense }) => {
    const isOwner = !isGuest && user?.id === item.paid_by;
    const cur = (item.currency || 'TRY') as CurrencyCode;
    const isForeign = cur !== 'TRY';
    const tryAmount = isForeign
      ? Number(item.amount) * (exchangeRates[cur] ?? 1)
      : 0;

    return (
      <View style={styles.expenseCard}>
        <View style={styles.expenseInfo}>
          <Text style={styles.expenseDescription}>{item.description}</Text>
          <Text style={styles.expenseDate}>{formatDate(item.created_at)}</Text>
        </View>
        <View style={styles.amountColumn}>
          <Text style={styles.expenseAmount}>
            {formatCurrency(Number(item.amount), cur)}
          </Text>
          {isForeign && (
            <Text style={styles.tryEquivalent}>
              {formatTRYApprox(tryAmount)}
            </Text>
          )}
        </View>
        {isOwner && (
          <View style={styles.expenseActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleEditExpense(item)}
              activeOpacity={0.7}
            >
              <Text style={styles.editIcon}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteExpense(item.id)}
              activeOpacity={0.7}
            >
              <Text style={styles.deleteIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  /* ================================================================ */
  /*  RENDER                                                          */
  /* ================================================================ */
  return (
    <SafeAreaView style={styles.container}>
      {/* ---- Üst bar ---- */}
      <View style={styles.topBar}>
        <Text style={styles.greeting}>
          {isGuest
            ? `Merhaba, ${guest?.display_name ?? 'Misafir'}!`
            : `Merhaba, ${user?.email?.split('@')[0] ?? 'Arkadaş'}!`}
        </Text>
        <TouchableOpacity onPress={handleSignOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Çıkış</Text>
        </TouchableOpacity>
      </View>

      {/* ---- Guest banner ---- */}
      {isGuest && (
        <View style={styles.guestBanner}>
          <Text style={styles.guestBannerText}>
            Misafir olarak görüntülüyorsunuz. Harcama eklemek için hesap oluşturun.
          </Text>
          <TouchableOpacity
            onPress={() => {
              clearGuest();
              router.replace('/(auth)/register');
            }}
          >
            <Text style={styles.guestBannerLink}>Hesap Oluştur</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : groups.length === 0 ? (
        /* ---- Grup yok: oluştur / katıl ---- */
        <View style={styles.noGroupContainer}>
          <Text style={styles.noGroupTitle}>RoomiePay'e Hoş Geldin!</Text>
          <Text style={styles.noGroupSubtitle}>
            Ev arkadaşların için bir grup oluştur ya da davet koduyla mevcut bir gruba katıl.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.push('./create-group' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>Grup Oluştur</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.push('./join-group' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryButtonText}>Davet Koduyla Katıl</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* ---- Groups exist ---- */
        <>
          {/* ---- Grup seçici çipler (sadece kayıtlı kullanıcılar için) ---- */}
          {!isGuest && (
            <View style={styles.groupSection}>
              <View style={styles.groupHeader}>
                <Text style={styles.sectionTitle}>Gruplarım</Text>
                <View style={styles.groupActions}>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => router.push('./create-group' as any)}
                  >
                    <Text style={styles.smallButtonText}>+ Yeni</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => router.push('./join-group' as any)}
                  >
                    <Text style={styles.smallButtonText}>Katıl</Text>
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
          )}

          {/* ---- Group name for guests ---- */}
          {isGuest && selectedGroup && (
            <View style={styles.guestGroupHeader}>
              <Text style={styles.sectionTitle}>{selectedGroup.name}</Text>
            </View>
          )}

          {/* ---- Bakiye kartı (tıklayınca kur değişir) ---- */}
          <TouchableOpacity
            style={styles.balanceCard}
            onPress={cycleDisplayCurrency}
            activeOpacity={0.85}
          >
            <Text style={styles.balanceLabel}>
              {selectedGroup?.name ?? 'Grup'} Toplam Harcama
            </Text>
            <Text style={styles.balanceAmount}>
              {formatCurrency(displayTotal, displayCurrency)}
            </Text>
            {displayCurrency !== 'TRY' && (
              <Text style={styles.balanceTryHint}>
                {formatCurrency(totalSpent, 'TRY')}
              </Text>
            )}
            <Text style={styles.balanceCurrencyHint}>
              Kur değiştirmek için dokun · {getCurrencySymbol(displayCurrency)}
            </Text>
          </TouchableOpacity>

          {/* ---- Grup Borç Durumu Butonu ---- */}
          {selectedGroupId && (
            <View style={styles.balancesButtonContainer}>
              <TouchableOpacity
                style={styles.balancesButton}
                onPress={() =>
                  router.push({
                    pathname: './group-balances' as any,
                    params: {
                      groupId: selectedGroupId,
                      groupName: selectedGroup?.name ?? 'Grup',
                    },
                  })
                }
                activeOpacity={0.8}
              >
                <Text style={styles.balancesButtonIcon}>⚖️</Text>
                <Text style={styles.balancesButtonText}>Kimin Kime Borcu Var?</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ---- Üye & misafir sayısı (tıklanabilir) ---- */}
          {selectedGroupId && (
            <TouchableOpacity
              style={styles.memberCountRow}
              activeOpacity={0.7}
              onPress={() =>
                router.push({
                  pathname: './group-members' as any,
                  params: {
                    groupId: selectedGroupId,
                    groupName: selectedGroup?.name ?? 'Grup',
                  },
                })
              }
            >
              <Text style={styles.memberCountText}>
                👥 {memberCount} üye{guestCount > 0 ? ` · ${guestCount} misafir` : ''}
              </Text>
              <Text style={styles.memberCountArrow}>›</Text>
            </TouchableOpacity>
          )}

          {/* ---- Invite code hint + share button (only for authenticated users) ---- */}
          {!isGuest && selectedGroup && (
            <View style={styles.inviteRow}>
              <Text style={styles.inviteLabel}>Davet kodu: </Text>
              <Text style={styles.inviteCode}>{selectedGroup.invite_code}</Text>
              <TouchableOpacity
                style={styles.shareButton}
                onPress={handleShareInviteCode}
                activeOpacity={0.7}
              >
                <Text style={styles.shareButtonText}>Paylaş</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ---- Harcamalar listesi ---- */}
          <Text style={styles.sectionTitle}>Son Harcamalar</Text>

          {expenses.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>
                {isGuest
                  ? 'Henüz harcama yok.'
                  : 'Henüz harcama yok. Eklemek için + butonuna bas!'}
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

      {/* ---- FAB: only show for authenticated users when a group is selected ---- */}
      {!isGuest && selectedGroupId && (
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

  /* ---- Guest banner ---- */
  guestBanner: {
    backgroundColor: '#FEF3C7',
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
  },
  guestBannerText: {
    fontSize: 13,
    color: '#92400E',
    textAlign: 'center',
    lineHeight: 18,
  },
  guestBannerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4F46E5',
  },

  /* ---- Guest group header ---- */
  guestGroupHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 4,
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
  balanceTryHint: {
    color: '#C7D2FE',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
  },
  balanceCurrencyHint: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    marginTop: 10,
  },

  /* ---- Balances Button ---- */
  balancesButtonContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
    marginTop: -8,
  },
  balancesButton: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balancesButtonIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  balancesButtonText: {
    color: '#92400E',
    fontSize: 15,
    fontWeight: '600',
  },

  /* ---- Member & guest count ---- */
  memberCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    marginTop: -8,
    gap: 6,
  },
  memberCountText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  memberCountArrow: {
    fontSize: 18,
    color: '#9CA3AF',
    fontWeight: '600',
  },

  /* ---- Invite code ---- */
  inviteRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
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
  shareButton: {
    backgroundColor: '#EEF2FF',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  shareButtonText: {
    color: '#4F46E5',
    fontSize: 12,
    fontWeight: '600',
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
  amountColumn: {
    alignItems: 'flex-end',
    marginRight: 4,
  },
  tryEquivalent: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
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

  /* ---- Expense actions ---- */
  expenseActions: {
    flexDirection: 'row',
    marginLeft: 8,
    gap: 4,
  },
  actionButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  editIcon: {
    fontSize: 14,
  },
  deleteIcon: {
    fontSize: 14,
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
