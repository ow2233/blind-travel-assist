/**
 * 志愿者端「接单大厅」：可接任务（PENDING）列表 + 一键接单。
 * - 下拉刷新
 * - 接单需确认；成功后自动进入陪护执行页
 */
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { acceptTrip, availableTrips } from '@/api/trips';
import { errText } from '@/api/client';
import { speak } from '@/services/tts';
import { success } from '@/services/haptics';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TRANSPORT_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { Trip } from '@/types/api';

export default function Hall() {
  const router = useRouter();
  const [rows, setRows] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await availableTrips(1, 30);
      setRows(page.rows);
    } catch {
      // 加载失败保持现状
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const confirmAccept = (trip: Trip) => {
    Alert.alert(
      '确认接单',
      `接下去往「${trip.destName}」的陪护任务吗？接单后请尽快联系盲人。`,
      [
        { text: '再想想', style: 'cancel' },
        {
          text: '确认接单',
          onPress: async () => {
            setAcceptingId(trip.id);
            try {
              await acceptTrip(trip.id);
              success(); // 触感反馈：接单成功
              speak(`已接单，前往${trip.destName}`);
              router.replace(`/volunteer/trip-detail?id=${trip.id}`);
            } catch (e) {
              speak(errText(e));
              Alert.alert('接单失败', errText(e));
              await load();
            } finally {
              setAcceptingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeScreen>
      <ScreenHeader title="接单大厅" showBack />
      <FlatList
        data={rows}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} tintColor={Colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🫧</Text>
            <Text style={styles.emptyTitle}>{loading ? '加载中…' : '暂无待接任务'}</Text>
            <Text style={styles.emptyDesc}>下拉刷新看看有没有新任务</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.dest} numberOfLines={1}>{item.destName}</Text>
              <Text style={styles.metaChip}>{TRANSPORT_MAP[item.transportType] ?? item.transportType}</Text>
            </View>
            <Text style={styles.origin} numberOfLines={1}>
              出发：{item.originName}
            </Text>
            {item.blindUserName ? (
              <Text style={styles.origin} numberOfLines={1}>
                盲人：{item.blindUserName}
              </Text>
            ) : null}
            <View style={styles.cardBottom}>
              <Text style={styles.time}>
                {item.scheduledTime ? `预约 ${formatTime(item.scheduledTime)}` : `发布 ${formatTime(item.createdAt)}`}
              </Text>
              <AppButton
                title={acceptingId === item.id ? '接单中…' : '接单'}
                variant="primary"
                onPress={() => confirmAccept(item)}
                loading={acceptingId === item.id}
                style={styles.acceptBtn}
              />
            </View>
          </View>
        )}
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
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  metaChip: {
    fontSize: FontSize.xs,
    color: Colors.primary,
    backgroundColor: Colors.primary + '1a',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  origin: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  time: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    flex: 1,
    marginRight: Spacing.sm,
  },
  acceptBtn: {
    minWidth: 96,
    minHeight: 44,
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
