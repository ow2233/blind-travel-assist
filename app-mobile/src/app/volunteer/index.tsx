/**
 * 志愿者端工作台首页。
 * - 顶部：问候 + 通知入口（未读角标）+ 退出
 * - 我正在进行中的陪护任务卡（点击进执行页）
 * - 双入口：接单大厅 / 我的任务
 */
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { volunteerMine } from '@/api/trips';
import { useAuthStore } from '@/stores/auth';
import { useUnreadPoller } from '@/services/notif-poller';
import { speak } from '@/services/tts';
import { getCurrentVersion } from '@/utils/app-version';
import { ServerAddressRow } from '@/components/common/ServerAddressRow';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { Badge } from '@/components/common/Badge';
import { Colors, FontSize, Spacing, TouchTarget, TRIP_STATUS_MAP } from '@/constants/theme';
import type { Trip } from '@/types/api';

export default function VolunteerHome() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { unread } = useUnreadPoller(true);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);

  // 进入首页时恢复"进行中的陪护"
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const page = await volunteerMine(1, 20);
          const active = page.rows.find(
            (t: Trip) => t.status === 'MATCHED' || t.status === 'IN_PROGRESS'
          );
          setActiveTrip(active ?? null);
        } catch {
          // 后端不可达时保持现状
        }
      })();
    }, [])
  );

  const handleGreeting = () => {
    const active = activeTrip
      ? `，你有一个进行中的陪护，去往${activeTrip.destName}`
      : '';
    speak(`你好，${user?.realName ?? '志愿者'}${active}。`);
  };

  return (
    <SafeScreen>
      <ScrollView contentContainerStyle={styles.container}>
        {/* 顶部问候 + 通知 + 退出 */}
        <View style={styles.header}>
          <Pressable
            onPress={handleGreeting}
            style={styles.greetBox}
            accessibilityRole="button"
            accessibilityLabel="朗读问候语"
          >
            <Text style={styles.greetMain}>你好，{user?.realName ?? '志愿者'}</Text>
            <Text style={styles.greetSub}>按此处可朗读当前状态</Text>
          </Pressable>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/volunteer/notifications')}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel={`通知，未读${unread}条`}
            >
              <Text style={styles.iconText}>🔔</Text>
              <Badge count={unread} />
            </Pressable>
            <Pressable
              onPress={async () => {
                await logout();
                router.replace('/login');
              }}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="退出登录"
            >
              <Text style={styles.iconText}>⏻</Text>
            </Pressable>
          </View>
        </View>

        {/* 进行中陪护任务卡 */}
        {activeTrip ? (
          <Pressable
            onPress={() => router.push(`/volunteer/trip-detail?id=${activeTrip.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`进行中的陪护，去往${activeTrip.destName}，点击进入`}
            style={styles.tripCard}
          >
            <View style={[styles.tripStatusDot, { backgroundColor: TRIP_STATUS_MAP[activeTrip.status]?.color ?? Colors.primary }]} />
            <View style={styles.tripCardBody}>
              <Text style={styles.tripCardLabel}>进行中的陪护</Text>
              <Text style={styles.tripCardDest} numberOfLines={1}>
                去往 {activeTrip.destName}
              </Text>
              <Text style={styles.tripCardMeta}>
                {TRIP_STATUS_MAP[activeTrip.status]?.label ?? activeTrip.status}
              </Text>
            </View>
            <Text style={styles.tripCardArrow}>›</Text>
          </Pressable>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>当前没有进行中的陪护任务</Text>
          </View>
        )}

        {/* 双入口 */}
        <View style={styles.actions}>
          <AppButton
            title="🧭 接单大厅"
            large
            onPress={() => {
              speak('接单大厅');
              router.push('/volunteer/hall');
            }}
            style={styles.actionBtn}
          />
          <AppButton
            title="📋 我的任务"
            large
            variant="outline"
            onPress={() => {
              speak('我的任务');
              router.push('/volunteer/my-trips');
            }}
            style={styles.actionBtn}
          />
        </View>

        <Text style={styles.hint}>接到任务后记得联系盲人，确认出发时间与地点</Text>

        <View style={styles.serverWrap}>
          <ServerAddressRow />
        </View>

        <Pressable
          onPress={() => router.push('/version')}
          accessibilityRole="button"
          accessibilityLabel="版本信息"
          style={styles.versionRow}
        >
          <Text style={styles.versionText}>版本 v{getCurrentVersion()}</Text>
          <Text style={styles.versionArrow}>›</Text>
        </Pressable>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  greetBox: {
    flex: 1,
  },
  greetMain: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
  },
  greetSub: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconText: {
    fontSize: FontSize.lg,
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  tripStatusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: Spacing.md,
  },
  tripCardBody: {
    flex: 1,
  },
  tripCardLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  tripCardDest: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.xs,
  },
  tripCardMeta: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.primary,
    fontWeight: '600',
  },
  tripCardArrow: {
    fontSize: FontSize.xl,
    color: Colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  emptyText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  actions: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  actionBtn: {
    minHeight: TouchTarget.large,
  },
  hint: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  serverWrap: {
    marginBottom: Spacing.lg,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  versionText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  versionArrow: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginLeft: Spacing.xs,
  },
});
