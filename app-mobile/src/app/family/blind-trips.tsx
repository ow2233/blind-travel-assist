/**
 * 亲友端「查看盲人的行程」：只读列表。
 * 展示某位已绑定盲人的历史行程，点击进入只读详情（含四段进度/SOS 状态）。
 */
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { blindTrips } from '@/api/family';
import { speak } from '@/services/tts';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TRIP_STATUS_MAP, TRANSPORT_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { Trip } from '@/types/api';

export default function BlindTrips() {
  const { blindUserId, realName } = useLocalSearchParams<{ blindUserId: string; realName?: string }>();
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!blindUserId) return;
    try {
      const page = await blindTrips(Number(blindUserId), 1, 30);
      setTrips(page.rows);
    } catch {
      setTrips([]);
    }
  }, [blindUserId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const go = (t: Trip) => {
    speak(`${t.destName}，${TRIP_STATUS_MAP[t.status]?.label ?? t.status}`);
    router.push(`/family/trip-detail?id=${t.id}`);
  };

  return (
    <SafeScreen>
      <ScreenHeader title={realName ? `${realName}的行程` : '行程记录'} showBack />
      <FlatList
        data={trips}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🧭</Text>
            <Text style={styles.emptyText}>暂无行程记录</Text>
          </View>
        }
        renderItem={({ item }) => {
          const st = TRIP_STATUS_MAP[item.status] ?? { label: item.status, color: Colors.textSecondary };
          return (
            <Pressable
              onPress={() => go(item)}
              accessibilityRole="button"
              accessibilityLabel={`去往${item.destName}，${st.label}`}
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <Text style={styles.dest} numberOfLines={1}>
                  {item.destName}
                </Text>
                <View style={[styles.statusBadge, { backgroundColor: st.color + '1a' }]}>
                  <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                </View>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{TRANSPORT_MAP[item.transportType] ?? item.transportType}</Text>
                <Text style={styles.metaText}>{formatTime(item.scheduledTime || item.createdAt)}</Text>
              </View>
              {item.etaTime && (
                <Text style={styles.etaText}>⏱️ 预计到达 {formatTime(item.etaTime)}</Text>
              )}
              {item.sosTriggered && <Text style={styles.sosFlag}>⚠️ 曾触发紧急求助</Text>}
            </Pressable>
          );
        }}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  empty: {
    alignItems: 'center',
    marginTop: 80,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: Spacing.md,
  },
  emptyText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dest: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  statusBadge: {
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  metaText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  etaText: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primary,
  },
  sosFlag: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    color: Colors.sos,
    fontWeight: '600',
  },
});
