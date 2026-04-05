/**
 * app/(main)/group-members.tsx
 * Shows the full list of registered members and guests for a group.
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../services/supabase';

interface MemberItem {
  id: string;
  name: string;
  isGuest: boolean;
}

export default function GroupMembersScreen() {
  const { groupId, groupName } = useLocalSearchParams<{
    groupId: string;
    groupName: string;
  }>();

  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (groupId) fetchMembers(groupId);
  }, [groupId]);

  const fetchMembers = async (gid: string) => {
    setLoading(true);
    try {
      // 1. Fetch registered members
      const { data: memberRows } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', gid);

      const registeredMembers: MemberItem[] = [];

      if (memberRows && memberRows.length > 0) {
        const userIds = memberRows.map((m) => m.user_id);
        const { data: users } = await supabase
          .from('users')
          .select('id, full_name, email')
          .in('id', userIds);

        if (users) {
          for (const u of users) {
            registeredMembers.push({
              id: u.id,
              name: u.full_name || u.email?.split('@')[0] || 'Kullanıcı',
              isGuest: false,
            });
          }
        }
      }

      // 2. Fetch guest members
      const { data: guestRows } = await supabase
        .from('guest_members')
        .select('id, display_name')
        .eq('group_id', gid);

      const guestMembers: MemberItem[] = (guestRows ?? []).map((g) => ({
        id: g.id,
        name: g.display_name,
        isGuest: true,
      }));

      // 3. Combine: registered first, then guests
      setMembers([...registeredMembers, ...guestMembers]);
    } catch (err) {
      console.error('Error fetching members:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderMember = ({ item }: { item: MemberItem }) => (
    <View style={styles.memberCard}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {item.name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{item.name}</Text>
        {item.isGuest && (
          <View style={styles.guestBadge}>
            <Text style={styles.guestBadgeText}>Misafir</Text>
          </View>
        )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header info */}
      <View style={styles.headerInfo}>
        <Text style={styles.headerTitle}>{groupName ?? 'Grup'}</Text>
        <Text style={styles.headerSubtitle}>
          {members.filter((m) => !m.isGuest).length} üye
          {members.filter((m) => m.isGuest).length > 0
            ? ` · ${members.filter((m) => m.isGuest).length} misafir`
            : ''}
        </Text>
      </View>

      {members.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Henüz üye yok.</Text>
        </View>
      ) : (
        <FlatList
          data={members}
          keyExtractor={(item) => item.id}
          renderItem={renderMember}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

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

  /* ---- Header ---- */
  headerInfo: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },

  /* ---- List ---- */
  list: {
    padding: 20,
    gap: 10,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  /* ---- Avatar ---- */
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4F46E5',
  },

  /* ---- Member info ---- */
  memberInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memberName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
    flex: 1,
  },
  guestBadge: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  guestBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },

  /* ---- Empty ---- */
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#9CA3AF',
  },
});
