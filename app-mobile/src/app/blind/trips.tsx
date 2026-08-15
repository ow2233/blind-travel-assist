/**
 * 盲人端「我的行程」列表。
 * 按时间倒序展示出行卡片；点击进入详情（四段进度/取消/SOS）。
 */
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { myTrips } from '@/api/trips';
import { speak } from '@/services/tts';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TRIP_STATUS_MAP, TRANSPORT_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { Trip } from '@/types/api';

export default function Trips() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const page = await myTrips(1, 50);
      setTrips(page.rows);
    } catch {
      // 列表加载失败保持现状
    }
  }, []);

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

  return (
    <SafeScreen>
      <ScreenHeader title="我的行程" showBack />
      <FlatList
        data={trips}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🧭</Text>
            <Text style={styles.emptyText}>还没有出行记录</Text>
            <Text style={styles.emptySub}>点击首页麦克风，用语音管家开始第一次出行</Text>
          </View>
        }
        renderItem={({ item }) => {
          const st = TRIP_STATUS_MAP[item.status] ?? { label: item.status, color: Colors.textSecondary };
          return (
            <Pressable
              onPress={() => {
                speak(`${item.destName}，${st.label}`);
                router.push(`/blind/trip-detail?id=${item.id}`);
              }}
              accessibilityRole="button"
              accessibilityLabel={`行程，去往${item.destName}，${st.label}`}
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
              <View style={styles.cardMeta}>
                <Text style={styles.metaText}>{TRANSPORT_MAP[item.transportType] ?? item.transportType}</Text>
                <Text style={styles.metaText}>{formatTime(item.scheduledTime || item.createdAt)}</Text>
              </View>
              {item.sosTriggered && (
                <Text style={styles.sosFlag}>⚠️ 曾触发紧急求助</Text>
              )}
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
    fontWeight: '700',
    color: Colors.text,
  },
  emptySub: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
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
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  metaText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  sosFlag: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    color: Colors.sos,
    fontWeight: '600',
  },
});
