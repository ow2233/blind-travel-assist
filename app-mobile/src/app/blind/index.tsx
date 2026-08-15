/**
 * 盲人端首页：语音管家式主页（真机反馈改版）。
 * - 进入即语音管家：屏幕中下放超大麦克风按钮，点按触发语音识别 → 进入语音管家对话
 * - 顶部：问候（朗读）+ 通知入口 + 退出
 * - 进行中的行程卡片（点击进详情，继续四段进度）
 * - 底部导航栏：语音叫车 / 我的行程 / 常去 / 求助 / 我的（大图标大文字）
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { myTrips } from '@/api/trips';
import { getBlindLocation } from '@/api/location';
import { unreadCount } from '@/api/notifications';
import { confirmBinding, listIncomingBindings, rejectBinding } from '@/api/family';
import { errText } from '@/api/client';
import { AppButton } from '@/components/common/AppButton';
import { useAuthStore } from '@/stores/auth';
import { useTripStore } from '@/stores/trip';
import { useUnreadPoller } from '@/services/notif-poller';
import { useShake } from '@/services/shake';
import { useAppStore } from '@/stores/app';
import { getAsrProvider } from '@/services/asr';
import { speak } from '@/services/tts';
import { SafeScreen } from '@/components/common/SafeScreen';
import { Badge } from '@/components/common/Badge';
import { SafetyStatusCard } from '@/components/common/SafetyStatusCard';
import { Colors, FontSize, Spacing, TouchTarget, TRIP_STATUS_MAP } from '@/constants/theme';
import type { IncomingBinding, Trip } from '@/types/api';

const RELATION_LABEL: Record<string, string> = {
  SPOUSE: '配偶',
  PARENT: '父母',
  CHILD: '子女',
  SIBLING: '兄弟姐妹',
  FRIEND: '朋友',
};

const NAV_ITEMS = [
  { key: 'ride', icon: '🚕', label: '语音叫车', route: '/blind/request-voice', sos: false },
  { key: 'trips', icon: '🧭', label: '我的行程', route: '/blind/trips', sos: false },
  { key: 'fav', icon: '⭐', label: '常去', route: '/blind/favorites', sos: false },
  { key: 'sos', icon: '🚨', label: '求助', route: '/blind/sos', sos: true },
  { key: 'me', icon: '👤', label: '我的', route: '/blind/profile', sos: false },
] as const;

export default function BlindHome() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const setCurrentTrip = useTripStore((s) => s.setCurrentTrip);
  const currentTrip = useTripStore((s) => s.currentTrip);
  const shakeEnabled = useAppStore((s) => s.shakeEnabled);
  const { unread } = useUnreadPoller(true);
  const [lastReportedAt, setLastReportedAt] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<IncomingBinding[]>([]);
  const [actingId, setActingId] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const asrMode = useAppStore((s) => s.asrMode);
  const [recording, setRecording] = useState(false);
  const recordingRef = useRef(false);
  // D1：进首页自动播报一次状态（防重复），点问候区可随时重读
  const spokenRef = useRef(false);
  const listeningRef = useRef(false);

  const isCloud = asrMode === 'cloud';

  // 拉一次自己最后定位时间，供安全状态卡展示（失败显示「—」）
  useEffect(() => {
    let mounted = true;
    if (currentTrip && user?.id) {
      getBlindLocation(user.id)
        .then((loc) => {
          if (mounted && loc?.reportedAt) setLastReportedAt(loc.reportedAt);
        })
        .catch(() => {});
    } else {
      setLastReportedAt(null);
    }
    return () => {
      mounted = false;
    };
  }, [currentTrip, user?.id]);

  // 行程中摇一摇 → 进入 SOS 页
  useShake(
    () => {
      router.push('/blind/sos');
    },
    shakeEnabled && !!currentTrip
  );

  /** 进入首页时恢复"进行中行程"，保证语音流程/SOS 共享同一份；顺带 D1 状态播报 */
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const page = await myTrips(1, 20);
          const active = page.rows.find(
            (t: Trip) => t.status === 'MATCHED' || t.status === 'IN_PROGRESS'
          );
          setCurrentTrip(active ?? null);
          let pending: IncomingBinding[] = [];
          try {
            pending = await listIncomingBindings();
            setIncoming(pending);
          } catch {
            setIncoming([]);
          }
          if (!spokenRef.current) {
            spokenRef.current = true;
            let unreadNow = unread;
            try {
              unreadNow = await unreadCount();
            } catch {
              // 未读数拉取失败用当前值
            }
            const hasTrip = active
              ? `，去往${active.destName}，${TRIP_STATUS_MAP[active.status]?.label ?? ''}`
              : '，当前没有进行中的行程';
            const sos = active?.sosTriggered ? '，你正处于求助状态' : '';
            const bindAsk =
              pending.length > 0 ? `，有${pending.length}条亲友绑定申请待确认` : '';
            speak(`你好，${user?.realName ?? '朋友'}${hasTrip}${sos}${bindAsk}，未读通知${unreadNow}条`);
          }
        } catch {
          // 后端不可达时保持现状
        }
      })();
    }, [setCurrentTrip])
  );

  const handleGreeting = () => {
    const active = currentTrip
      ? `，你有一个进行中的行程，去往${currentTrip.destName}，${TRIP_STATUS_MAP[currentTrip.status]?.label ?? ''}`
      : '';
    speak(`你好，${user?.realName ?? '朋友'}${active}。请选择要去的功能。`);
  };

  /** 超大麦克风按钮（mock 模式）：点按弹输入框，识别后进入语音管家对话 */
  const onMicPress = async () => {
    if (listeningRef.current) return;
    listeningRef.current = true;
    setListening(true);
    try {
      const text = await getAsrProvider().speechToText();
      if (text?.trim()) {
        router.push(`/blind/agent?q=${encodeURIComponent(text.trim())}`);
      } else {
        speak('没有听清，请再说一次。');
      }
    } catch (e) {
      speak(e instanceof Error ? e.message : '识别失败，请重试');
    } finally {
      listeningRef.current = false;
      setListening(false);
    }
  };

  /** 按住说话（cloud 模式）：按下开始录音 */
  const onMicPressIn = async () => {
    if (listeningRef.current || recordingRef.current) return;
    const started = await getAsrProvider().startRecording?.();
    if (started) {
      recordingRef.current = true;
      setRecording(true);
    }
  };

  /** 按住说话（cloud 模式）：松手停止录音并识别 */
  const onMicPressOut = async () => {
    if (!recordingRef.current || listeningRef.current) return;
    recordingRef.current = false;
    setRecording(false);
    listeningRef.current = true;
    setListening(true);
    try {
      const text = await getAsrProvider().stopRecording?.();
      if (text?.trim()) {
        router.push(`/blind/agent?q=${encodeURIComponent(text.trim())}`);
      } else {
        speak('没有听清，请再说一次。');
      }
    } catch (e) {
      speak(e instanceof Error ? e.message : '识别失败，请重试');
    } finally {
      listeningRef.current = false;
      setListening(false);
    }
  };

  const onNav = (route: Href, label: string) => {
    speak(label);
    router.push(route);
  };

  const handleIncoming = async (item: IncomingBinding, accept: boolean) => {
    setActingId(item.id);
    try {
      if (accept) {
        await confirmBinding(item.id);
        speak(`已同意${item.familyRealName}的绑定`);
      } else {
        await rejectBinding(item.id);
        speak(`已拒绝${item.familyRealName}的绑定`);
      }
      setIncoming((prev) => prev.filter((b) => b.id !== item.id));
    } catch (e) {
      speak(errText(e));
    } finally {
      setActingId(null);
    }
  };

  return (
    <SafeScreen>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 顶部问候 + 通知 + 退出 */}
        <View style={styles.header}>
          <Pressable
            onPress={handleGreeting}
            style={styles.greetBox}
            accessibilityRole="button"
            accessibilityLabel="朗读问候语"
          >
            <Text style={styles.greetMain}>你好，{user?.realName ?? '朋友'}</Text>
            <Text style={styles.greetSub}>按此处可朗读当前状态</Text>
          </Pressable>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/blind/notifications')}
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

        {incoming.length > 0 && (
          <View style={styles.bindList}>
            {incoming.map((item) => {
              const rel = item.relation ? RELATION_LABEL[item.relation] ?? item.relation : '';
              return (
                <View key={item.id} style={styles.bindCard}>
                  <Text style={styles.bindTitle}>亲友绑定申请</Text>
                  <Text style={styles.bindName}>
                    {item.familyRealName}
                    {rel ? `（${rel}）` : ''}
                  </Text>
                  {item.familyPhone ? (
                    <Text style={styles.bindPhone}>{item.familyPhone}</Text>
                  ) : null}
                  <View style={styles.bindActions}>
                    <AppButton
                      title="同意"
                      onPress={() => handleIncoming(item, true)}
                      loading={actingId === item.id}
                      disabled={actingId != null}
                      style={styles.bindBtn}
                    />
                    <AppButton
                      title="拒绝"
                      variant="outline"
                      onPress={() => handleIncoming(item, false)}
                      disabled={actingId != null}
                      style={styles.bindBtn}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* 进行中行程 · 安全状态卡 */}
        {currentTrip && (
          <Pressable
            onPress={() => router.push(`/blind/trip-detail?id=${currentTrip.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`进行中行程，去往${currentTrip.destName}，点击查看进度`}
            style={styles.tripCardWrap}
          >
            <View style={styles.tripCardBody}>
              <SafetyStatusCard trip={currentTrip} lastReportedAt={lastReportedAt} />
            </View>
            <Text style={styles.tripCardArrow}>›</Text>
          </Pressable>
        )}

        {/* 语音管家 · 超大麦克风按钮区 */}
        <View style={styles.voiceZone}>
          <Pressable
            onPress={isCloud ? undefined : onMicPress}
            onPressIn={isCloud ? onMicPressIn : undefined}
            onPressOut={isCloud ? onMicPressOut : undefined}
            style={styles.micButton}
            accessibilityRole="button"
            accessibilityLabel={
              recording
                ? '正在听你说话，松开发送'
                : listening
                  ? '正在识别'
                  : isCloud
                    ? '按住说话'
                    : '按下说话，语音出行管家'
            }
          >
            {recording || listening ? (
              <Text style={styles.micListeningText}>
                {recording ? '🎙️\n正在听…' : '🎙️\n正在识别…'}
              </Text>
            ) : (
              <Text style={styles.micIconText}>🎙️</Text>
            )}
          </Pressable>
          <Text style={styles.voiceTitle}>语音出行管家</Text>
          <Text style={styles.voiceHint}>
            {recording
              ? '正在听，松开发送…'
              : listening
                ? '识别中…'
                : isCloud
                  ? '按住麦克风说话，松开发送'
                  : '点按麦克风，说出想去哪里或需要的帮助'}
          </Text>
        </View>

        <Text style={styles.hint}>摇一摇手机，可快速触发紧急求助（行程中有效）</Text>
      </ScrollView>

      {/* 底部导航栏：其他功能放这里，元素放大 */}
      <View style={styles.bottomNav}>
        {NAV_ITEMS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => onNav(item.route, item.label)}
            style={styles.navItem}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            <Text style={[styles.navIcon, item.sos && styles.navIconSos]}>{item.icon}</Text>
            <Text style={[styles.navLabel, item.sos && styles.navLabelSos]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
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
  bindList: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  bindCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.roleFamily,
    padding: Spacing.md,
  },
  bindTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.roleFamily,
  },
  bindName: {
    marginTop: Spacing.xs,
    fontSize: FontSize.md,
    fontWeight: '800',
    color: Colors.text,
  },
  bindPhone: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  bindActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  bindBtn: {
    flex: 1,
  },
  tripCardWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tripCardBody: {
    flex: 1,
  },
  tripCardArrow: {
    fontSize: FontSize.xl,
    color: Colors.textSecondary,
  },
  voiceZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
  },
  micButton: {
    width: TouchTarget.sos,
    height: TouchTarget.sos,
    borderRadius: TouchTarget.sos,
    backgroundColor: Colors.primary,
    borderWidth: 6,
    borderColor: Colors.primaryPress,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  micIconText: {
    fontSize: 72,
    color: Colors.textOnPrimary,
  },
  micListeningText: {
    fontSize: 34,
    color: Colors.textOnPrimary,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 42,
  },
  voiceTitle: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  voiceHint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 26,
    paddingHorizontal: Spacing.md,
  },
  hint: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingBottom: Spacing.sm + 4,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 76,
    gap: 4,
  },
  navIcon: {
    fontSize: 28,
  },
  navLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.text,
  },
  navIconSos: {
    color: Colors.sos,
  },
  navLabelSos: {
    color: Colors.sos,
  },
});
