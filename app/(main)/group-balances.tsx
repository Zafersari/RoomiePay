/**
 * app/(main)/group-balances.tsx
 *
 * Shows who owes whom inside a group.
 *
 * Data flow
 * ---------
 * 1. Fetch group members  → MemberRow[]
 * 2. Fetch group expenses → convert each to TRY → ExpenseRow[]
 * 3. Pass both to calculateBalances() → balances + settlements
 * 4. Render the results.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  SectionList,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../services/supabase';
import { getRatesToTRY, type CurrencyCode } from '../../services/currency';
import {
  calculateBalances,
  type MemberBalance,
  type MemberRow,
  type ExpenseRow,
  type Settlement,
} from '../../services/balances';
import { formatCurrency } from '../../utils/helpers';

export default function GroupBalancesScreen() {
  const { groupId, groupName } = useLocalSearchParams<{
    groupId: string;
    groupName: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [balances, setBalances] = useState<MemberBalance[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (groupId) loadBalances(groupId);
  }, [groupId]);

  /* ---------------------------------------------------------------- */
  /*  Load and compute                                                 */
  /* ---------------------------------------------------------------- */
  const loadBalances = async (gid: string) => {
    setLoading(true);
    setError(null);

    try {
      /* ---- 1. Fetch members ---- */
      const { data: memberRows, error: memErr } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', gid);

      if (memErr) {
        setError('Üyeler yüklenemedi: ' + memErr.message);
        setLoading(false);
        return;
      }

      if (!memberRows || memberRows.length === 0) {
        setBalances([]);
        setSettlements([]);
        setLoading(false);
        return;
      }

      const userIds = memberRows.map((m) => m.user_id);

      /* ---- 2. Fetch user details ---- */
      const { data: users, error: usrErr } = await supabase
        .from('users')
        .select('id, full_name, email')
        .in('id', userIds);

      if (usrErr) {
        setError('Kullanıcı bilgileri yüklenemedi: ' + usrErr.message);
        setLoading(false);
        return;
      }

      const members: MemberRow[] = (users ?? []).map((u) => ({
        userId: u.id,
        name: u.full_name || u.email?.split('@')[0] || 'Kullanıcı',
      }));

      /* ---- 3. Fetch expenses ---- */
      const { data: expenses, error: expErr } = await supabase
        .from('expenses')
        .select('paid_by, amount, currency')
        .eq('group_id', gid);

      if (expErr) {
        setError('Harcamalar yüklenemedi: ' + expErr.message);
        setLoading(false);
        return;
      }

      /* ---- 4. Fetch exchange rates and convert to TRY ---- */
      const rates = await getRatesToTRY();

      const expenseRows: ExpenseRow[] = (expenses ?? []).map((e) => {
        const cur = (e.currency || 'TRY') as CurrencyCode;
        const rate = rates[cur] ?? 1;
        return {
          paidBy: e.paid_by,
          amountTRY: Number(e.amount) * rate,
        };
      });

      /* ---- 5. Calculate balances ---- */
      const result = calculateBalances(members, expenseRows);
      setBalances(result.balances);
      setSettlements(result.settlements);
    } catch (err) {
      setError('Beklenmeyen bir hata oluştu.');
      console.error('Balance calculation error:', err);
    } finally {
      setLoading(false);
    }
  };

  /* ---------------------------------------------------------------- */
  /*  Render helpers                                                    */
  /* ---------------------------------------------------------------- */

  const renderBalanceItem = ({ item }: { item: MemberBalance }) => {
    const isPositive = item.balance > 0.01;
    const isNegative = item.balance < -0.01;

    return (
      <View style={styles.balanceCard}>
        {/* Avatar */}
        <View
          style={[
            styles.avatar,
            isPositive && styles.avatarGreen,
            isNegative && styles.avatarRed,
          ]}
        >
          <Text style={styles.avatarText}>
            {item.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        {/* Name + paid info */}
        <View style={styles.balanceInfo}>
          <Text style={styles.balanceName}>{item.name}</Text>
          <Text style={styles.balancePaid}>
            Ödediği: {formatCurrency(item.totalPaidTRY, 'TRY')}
          </Text>
        </View>

        {/* Balance */}
        <View style={styles.balanceRight}>
          {isPositive && (
            <>
              <Text style={styles.balanceAmountGreen}>
                +{formatCurrency(item.balance, 'TRY')}
              </Text>
              <Text style={styles.balanceHint}>alacaklı</Text>
            </>
          )}
          {isNegative && (
            <>
              <Text style={styles.balanceAmountRed}>
                {formatCurrency(item.balance, 'TRY')}
              </Text>
              <Text style={styles.balanceHint}>borçlu</Text>
            </>
          )}
          {!isPositive && !isNegative && (
            <Text style={styles.balanceAmountNeutral}>Eşit ✓</Text>
          )}
        </View>
      </View>
    );
  };

  const renderSettlementItem = ({ item }: { item: Settlement }) => (
    <View style={styles.settlementCard}>
      <View style={styles.settlementRow}>
        {/* From */}
        <View style={[styles.settlementPerson, styles.settlementFrom]}>
          <Text style={styles.settlementPersonText}>{item.fromName}</Text>
        </View>

        {/* Arrow + amount */}
        <View style={styles.settlementArrow}>
          <Text style={styles.settlementAmount}>
            {formatCurrency(item.amount, 'TRY')}
          </Text>
          <Text style={styles.arrowIcon}>→</Text>
        </View>

        {/* To */}
        <View style={[styles.settlementPerson, styles.settlementTo]}>
          <Text style={styles.settlementPersonText}>{item.toName}</Text>
        </View>
      </View>
    </View>
  );

  /* ---------------------------------------------------------------- */
  /*  Main render                                                       */
  /* ---------------------------------------------------------------- */
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loaderWrap}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalGroupSpent = balances.reduce((s, b) => s + b.totalPaidTRY, 0);

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={[]}
        renderItem={null}
        ListHeaderComponent={
          <>
            {/* ---- Header summary ---- */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>
                {groupName ?? 'Grup'} — Borç Durumu
              </Text>
              <Text style={styles.headerSubtitle}>
                Toplam harcama: {formatCurrency(totalGroupSpent, 'TRY')} ·{' '}
                Kişi başı: {formatCurrency(balances[0]?.fairShareTRY ?? 0, 'TRY')}
              </Text>
            </View>

            {/* ---- Per-member balances ---- */}
            <Text style={styles.sectionTitle}>Üye Bakiyeleri</Text>
            {balances.map((item) => (
              <View key={item.userId} style={{ paddingHorizontal: 20 }}>
                {renderBalanceItem({ item })}
              </View>
            ))}

            {/* ---- Settlements ---- */}
            <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
              {settlements.length > 0
                ? 'Kim Kime Ödeyecek?'
                : 'Herkes Eşit! 🎉'}
            </Text>

            {settlements.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>
                  Hiç borç yok, herkes eşit ödemiş.
                </Text>
              </View>
            )}

            {settlements.map((item, idx) => (
              <View key={`s-${idx}`} style={{ paddingHorizontal: 20 }}>
                {renderSettlementItem({ item })}
              </View>
            ))}

            {/* Bottom padding */}
            <View style={{ height: 40 }} />
          </>
        }
      />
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
    padding: 32,
  },
  errorText: {
    fontSize: 15,
    color: '#DC2626',
    textAlign: 'center',
  },

  /* ---- Header ---- */
  header: {
    padding: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 6,
    lineHeight: 20,
  },

  /* ---- Section title ---- */
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    paddingHorizontal: 20,
    marginBottom: 12,
    marginTop: 8,
  },

  /* ---- Balance cards ---- */
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarGreen: {
    backgroundColor: '#D1FAE5',
  },
  avatarRed: {
    backgroundColor: '#FEE2E2',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#374151',
  },
  balanceInfo: {
    flex: 1,
  },
  balanceName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  balancePaid: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  balanceRight: {
    alignItems: 'flex-end',
  },
  balanceAmountGreen: {
    fontSize: 15,
    fontWeight: '700',
    color: '#059669',
  },
  balanceAmountRed: {
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
  },
  balanceAmountNeutral: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  balanceHint: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },

  /* ---- Settlement cards ---- */
  settlementCard: {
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
  settlementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settlementPerson: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  settlementFrom: {
    backgroundColor: '#FEE2E2',
  },
  settlementTo: {
    backgroundColor: '#D1FAE5',
  },
  settlementPersonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  settlementArrow: {
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  settlementAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F46E5',
  },
  arrowIcon: {
    fontSize: 18,
    color: '#9CA3AF',
    marginTop: 2,
  },

  /* ---- Empty state ---- */
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 15,
    color: '#9CA3AF',
  },
});
