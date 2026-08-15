/**
 * 亲友端首页：绑定盲人列表。
 * 每个卡片显示：姓名/关系/残障类型、进行中行程与状态、SOS 告警角标。
 * 点击进入该盲人的行程列表。绑定入口 /family/bind。
 */
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { listBindings } from '@/api/family';
import { unreadCount } from '@/api/notifications';
import { useAuthStore } from '@/stores/auth';
import { useUnreadPoller } from '@/services/notif-poller';
import { speak } from '@/services/tts';
import { getCurrentVersion } from '@/utils/app-version';
import { ServerAddressRow } from '@/components/common/ServerAddressRow';
import { SafeScreen } from '@/components/common/SafeScreen';
import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { SafetyStatusCard } from '@/components/common/SafetyStatusCard';
import { Colors, FontSize, Spacing, TouchTarget } from '@/constants/theme';
import type { FamilyBinding } from '@/types/api';

export default function FamilyHome() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { unread } = useUnreadPoller(true);
  const [bindings, setBindings] = useState<FamilyBinding[]>([]);
  const [loading, setLoading] = useState(true);
  // D1：进首页自动播报一次家人状态（防重复）
  const spokenRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        try {
          const list = await listBindings();
          setBindings(list);
          if (!spokenRef.current) {
            spokenRef.current = true;
            let unreadNow = unread;
            try {
              unreadNow = await unreadCount();
            } catch {
              // 未读数拉取失败用当前值
            }
            const active = list.filter((b) => b.status !== 'PENDING');
            const pending = list.filter((b) => b.status === 'PENDING').length;
            const inProgress = active.filter(
              (b) =>
                b.activeTrip &&
                (b.activeTrip.status === 'PENDING' ||
                  b.activeTrip.status === 'MATCHED' ||
                  b.activeTrip.status === 'IN_PROGRESS')
            ).length;
            const sos = active.filter((b) => b.sosActive).length;
            speak(
              `你已绑定${active.length}位家人` +
                `${pending > 0 ? `，${pending}条等待对方确认` : ''}` +
                `，${inProgress}位在出行中` +
                `${sos > 0 ? `，${sos}位正在求助` : ''}，未读通知${unreadNow}条`
            );
          }
        } catch {
          setBindings([]);
        } finally {
          setLoading(false);
        }
      })();
    }, [])
  );

  return (
    <SafeScreen>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>亲友模式</Text>
          <Text style={styles.greet}>你好，{user?.realName ?? '亲友'}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/family/notifications')}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel={`通知，未读${unread}条`}
        >
          <Text style={styles.iconText}>🔔</Text>
          <Badge count={unread} />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loading} />
      ) : bindings.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>👨‍👩‍👧</Text>
          <Text style={styles.emptyTitle}>还没有绑定家人</Text>
          <Text style={styles.emptyDesc}>发送申请并由家人确认后，即可查看出行进度、位置与求助信息</Text>
          <AppButton
            title="绑定盲人"
            large
            onPress={() => {
              speak('绑定盲人');
              router.push('/family/bind');
            }}
            style={styles.bindBtn}
          />
        </View>
      ) : (
        <FlatList
          data={bindings}
          keyExtractor={(b) => String(b.blindUserId)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <AppButton
              title="＋ 绑定新的盲人"
              variant="outline"
              onPress={() => router.push('/family/bind')}
              style={styles.addBtn}
            />
          }
          renderItem={({ item }) => {
            const trip = item.activeTrip;
            const waiting = item.status === 'PENDING';
            return (
              <Pressable
                onPress={() => {
                  if (waiting) {
                    speak(`${item.realName}还未确认绑定`);
                    return;
                  }
                  speak(`${item.realName}的行程`);
                  router.push(`/family/blind-trips?blindUserId=${item.blindUserId}`);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  waiting
                    ? `${item.realName}，等待对方确认绑定`
                    : `${item.realName}，${item.sosActive ? '正在求助' : ''}${trip ? `，${trip.destName}` : ''}`
                }
                style={styles.card}
              >
                <View style={styles.cardHead}>
                  <Text style={styles.cardName}>{item.realName}</Text>
                  {item.relation ? <Text style={styles.cardRelation}>{item.relation}</Text> : null}
                  {waiting && (
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingBadgeText}>等待确认</Text>
                    </View>
                  )}
                  {item.sosActive && (
                    <View style={styles.sosBadge}>
                      <Text style={styles.sosBadgeText}>SOS 求助中</Text>
                    </View>
                  )}
                </View>
                {waiting ? (
                  <Text style={styles.pendingHint}>对方确认后即可查看行程和位置</Text>
                ) : (
                  <SafetyStatusCard trip={trip ?? null} sosActive={item.sosActive} bordered={false} />
                )}
                {!waiting && <Text style={styles.cardArrow}>›</Text>}
              </Pressable>
            );
          }}
        />
      )}

      <View style={styles.serverWrap}>
        <ServerAddressRow />
      </View>
      <Pressable
        onPress={() => router.push('/version')}
        accessibilityRole="button"
        accessibilityLabel="版本信息"
        style={styles.versionRow}
      >
        <Text style={styles.versionText}>版本 v{getCurrentVersion()} ›</Text>
      </Pressable>
      <AppButton
        title="退出登录"
        variant="ghost"
        onPress={async () => {
          await logout();
          router.replace('/login');
        }}
        style={styles.logout}
      />
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.roleFamily,
  },
  greet: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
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
  loading: {
    marginTop: Spacing.xl,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    fontSize: 64,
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
    textAlign: 'center',
    lineHeight: FontSize.lg,
  },
  bindBtn: {
    marginTop: Spacing.lg,
    alignSelf: 'stretch',
  },
  list: {
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  addBtn: {
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 110,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardName: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  cardRelation: {
    fontSize: FontSize.xs,
    color: Colors.roleFamily,
    backgroundColor: Colors.roleFamily + '1a',
    borderRadius: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  pendingBadge: {
    marginLeft: 'auto',
    backgroundColor: Colors.warning,
    borderRadius: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  pendingBadgeText: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  pendingHint: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  sosBadge: {
    marginLeft: 'auto',
    backgroundColor: Colors.sos,
    borderRadius: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  sosBadgeText: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  cardArrow: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    fontSize: FontSize.lg,
    color: Colors.textSecondary,
  },
  logout: {
    marginBottom: Spacing.sm,
  },
  versionRow: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  versionText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  serverWrap: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
});
