/**
 * 志愿者端「我的任务」：我接过的所有陪护任务（进行中优先）。
 */
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { volunteerMine } from '@/api/trips';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TRANSPORT_MAP, TRIP_STATUS_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { Trip } from '@/types/api';

export default function MyTrips() {
  const router = useRouter();
  const [rows, setRows] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const page = await volunteerMine(1, 30);
      setRows(page.rows);
    } catch {
      // 保持现状
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <SafeScreen>
      <ScreenHeader title="我的任务" showBack />
      <FlatList
        data={rows}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} tintColor={Colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>📭</Text>
            <Text style={styles.emptyTitle}>还没有接过的任务</Text>
            <Text style={styles.emptyDesc}>去「接单大厅」看看吧</Text>
          </View>
        }
        renderItem={({ item }) => {
          const st = TRIP_STATUS_MAP[item.status] ?? { label: item.status, color: Colors.textSecondary };
          return (
            <Pressable
              onPress={() => router.push(`/volunteer/trip-detail?id=${item.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`任务，去往${item.destName}，${st.label}`}
              style={styles.card}
            >
              <View style={[styles.statusDot, { backgroundColor: st.color }]} />
              <View style={styles.body}>
                <Text style={styles.dest} numberOfLines={1}>{item.destName}</Text>
                <Text style={styles.meta}>
                  {TRANSPORT_MAP[item.transportType] ?? item.transportType}
                  {item.scheduledTime ? ` · ${formatTime(item.scheduledTime)}` : ` · ${formatTime(item.createdAt)}`}
                </Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: st.color + '1a' }]}>
                <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: Spacing.md,
    gap: Spacing.md,
    flexGrow: 1,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: Spacing.md,
  },
  body: {
    flex: 1,
  },
  dest: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  meta: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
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
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  emptyDesc: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
});
