/**
 * 盲人端「行程详情」：四段进度交互核心。
 * - 顶部：目的地 + 状态 + 出行方式 + 时间
 * - 四段进度卡（出发/路程/到达/办事）：未开始→进行中→已完成，点击推进
 * - 志愿者信息（已匹配后）
 * - 待接单可取消；紧急求助入口
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { tripDetail, updateSegment, updateTripStatus } from '@/api/trips';
import { getErrandPrepByTrip } from '@/api/agent';
import { errText } from '@/api/client';
import { useTripStore } from '@/stores/trip';
import { speak, stopSpeaking } from '@/services/tts';
import { confirmArrival } from '@/services/arrival';
import { announceNavigation } from '@/services/navigation';
import { AppButton } from '@/components/common/AppButton';
import { ErrandChecklist } from '@/components/errand/ErrandChecklist';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Alert } from 'react-native';
import {
  Colors,
  FontSize,
  Radius,
  Spacing,
  SEGMENTS,
  TRIP_STATUS_MAP,
  TRANSPORT_MAP,
  TouchTarget,
} from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { ErrandPrep, SegmentType, Trip } from '@/types/api';

const SEGMENT_STATE = [
  { label: '未开始', color: Colors.textSecondary },
  { label: '进行中', color: Colors.warning },
  { label: '已完成', color: Colors.success },
];

function segmentKey(type: SegmentType): 'segmentDeparture' | 'segmentTransit' | 'segmentArrival' | 'segmentService' {
  const map: Record<SegmentType, 'segmentDeparture' | 'segmentTransit' | 'segmentArrival' | 'segmentService'> = {
    DEPARTURE: 'segmentDeparture',
    TRANSIT: 'segmentTransit',
    ARRIVAL: 'segmentArrival',
    SERVICE: 'segmentService',
  };
  return map[type];
}

export default function TripDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const setCurrentTrip = useTripStore((s) => s.setCurrentTrip);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [prep, setPrep] = useState<ErrandPrep | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [navigating, setNavigating] = useState(false);

  const startNavigation = async () => {
    if (!trip || navigating) return;
    setNavigating(true);
    try {
      await announceNavigation({
        destName: trip.destName,
        placeId: trip.placeId ?? undefined,
        mode: trip.transportType === 'TAXI' ? 'driving' : 'walking',
      });
    } catch {
      speak('导航暂时不可用');
    } finally {
      setNavigating(false);
    }
  };

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const t = await tripDetail(Number(id));
      setTrip(t);
      try {
        setPrep(await getErrandPrepByTrip(t.id));
      } catch {
        setPrep(null);
      }
      // PENDING 也算当前行程（向导建单后回前台需要到达询问上下文）
      setCurrentTrip(t.status === 'COMPLETED' || t.status === 'CANCELLED' ? null : t);
    } catch {
      // 详情加载失败
    } finally {
      setLoading(false);
    }
  }, [id, setCurrentTrip]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => {
      load();
    }, 15000);
    return () => clearInterval(timer);
  }, [id, load]);

  const advanceSegment = async (type: SegmentType, current: number) => {
    if (!trip || updating) return;
    const next = current === 2 ? 2 : current + 1; // 0→1→2；已完成再点不变
    setUpdating(true);
    try {
      await updateSegment(trip.id, type, next);
      const seg = SEGMENTS.find((s) => s.key === type)!;
      speak(current === 2 ? `${seg.label}已完成` : `${seg.label}，${SEGMENT_STATE[next].label}`);
      await load();
    } catch (e) {
      speak(errText(e));
    } finally {
      setUpdating(false);
    }
  };

  /** 手动确认到达（语音询问失败时的兜底）：到达段完成，等待志愿者门口接应 */
  const handleArrived = async () => {
    if (!trip || updating) return;
    setUpdating(true);
    try {
      const ok = await confirmArrival(trip.id);
      if (ok) await load();
    } catch {
      // confirmArrival 内部已播报错误
    } finally {
      setUpdating(false);
    }
  };

  const confirmCancel = () => {
    if (!trip) return;
    Alert.alert('取消行程', `确定取消去往「${trip.destName}」的行程吗？`, [
      { text: '再想想', style: 'cancel' },
      {
        text: '确定取消',
        style: 'destructive',
        onPress: async () => {
          try {
            const t = await updateTripStatus(trip.id, 'CANCELLED', '用户主动取消');
            setTrip(t);
            setCurrentTrip(null);
            speak('行程已取消');
          } catch (e) {
            speak(errText(e));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeScreen>
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 60 }} />
      </SafeScreen>
    );
  }
  if (!trip) {
    return (
      <SafeScreen>
        <ScreenHeader title="行程详情" showBack />
        <Text style={styles.missing}>未找到该行程</Text>
      </SafeScreen>
    );
  }

  const st = TRIP_STATUS_MAP[trip.status] ?? { label: trip.status, color: Colors.textSecondary };
  const canCancel = trip.status === 'PENDING';

  return (
    <SafeScreen>
      <ScreenHeader title="行程详情" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 概览卡 */}
        <View style={styles.overview}>
          <View style={styles.overviewTop}>
            <Text style={styles.dest} numberOfLines={1}>
              {trip.destName}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: st.color + '1a' }]}>
              <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaChip}>{TRANSPORT_MAP[trip.transportType] ?? trip.transportType}</Text>
            <Text style={styles.metaText}>
              {trip.scheduledTime ? formatTime(trip.scheduledTime) : formatTime(trip.createdAt)}
            </Text>
          </View>
          {trip.volunteerName && (
            <View style={styles.volunteerBox}>
              <Text style={styles.volunteerText}>
                🙋 志愿者：{trip.volunteerName}
              </Text>
            </View>
          )}
          {trip.segmentArrival >= 2 && trip.status === 'IN_PROGRESS' ? (
            <View style={styles.volunteerBox}>
              <Text style={styles.volunteerText}>已与志愿者汇合，正在办事</Text>
            </View>
          ) : trip.segmentArrival >= 2 && trip.status === 'MATCHED' ? (
            <View style={styles.waitBox}>
              <Text style={styles.waitText}>已到达门口，等待志愿者接应</Text>
            </View>
          ) : null}
        </View>

        {/* 四段进度 */}
        <Text style={styles.sectionTitle}>出行进度</Text>
        <View style={styles.segmentList}>
          {SEGMENTS.map((seg) => {
            const cur = trip[segmentKey(seg.key)];
            const state = SEGMENT_STATE[cur] ?? SEGMENT_STATE[0];
            const isDone = cur === 2;
            return (
              <View key={seg.key} style={styles.segmentCard}>
                <View style={styles.segmentHead}>
                  <Text style={styles.segmentName}>{seg.label}</Text>
                  <View style={[styles.stateBadge, { backgroundColor: state.color + '1a' }]}>
                    <Text style={[styles.stateText, { color: state.color }]}>{state.label}</Text>
                  </View>
                </View>
                <View style={styles.segmentBar}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={[styles.barSeg, i <= cur && { backgroundColor: state.color }]} />
                  ))}
                </View>
                {!isDone ? (
                  <AppButton
                    title={cur === 0 ? `开始${seg.label}` : `完成${seg.label}`}
                    variant={cur === 0 ? 'primary' : 'outline'}
                    onPress={() => advanceSegment(seg.key, cur)}
                    loading={updating}
                    style={styles.segmentBtn}
                  />
                ) : (
                  <Text style={styles.doneText}>{seg.done} ✓</Text>
                )}
              </View>
            );
          })}
        </View>

        {prep ? <ErrandChecklist prep={prep} /> : null}

        {/* 操作区 */}
        <View style={styles.actions}>
          {(trip.status === 'MATCHED' || trip.status === 'IN_PROGRESS') && trip.segmentArrival < 2 && (
            <AppButton
              title="✅ 我已到达（门口等待）"
              variant="primary"
              onPress={handleArrived}
              loading={updating}
              style={styles.actionBtn}
            />
          )}
          {(trip.status === 'MATCHED' || trip.status === 'IN_PROGRESS') && (
            <AppButton
              title={navigating ? '正在规划…' : '🗣️ 开始导航'}
              variant="outline"
              onPress={startNavigation}
              loading={navigating}
              style={styles.actionBtn}
            />
          )}
          {canCancel && (
            <AppButton title="取消行程" variant="outline" onPress={confirmCancel} style={styles.actionBtn} />
          )}
          <AppButton
            title="🚨 紧急求助 SOS"
            variant="sos"
            onPress={() => router.push(`/blind/sos?id=${trip.id}`)}
            style={styles.actionBtn}
          />
          {trip.status === 'COMPLETED' && (
            <AppButton
              title="重新发起该行程"
              variant="outline"
              onPress={() => {
                stopSpeaking();
                router.push(
                  trip.destName
                    ? `/blind/agent?q=${encodeURIComponent(trip.destName)}`
                    : '/blind/agent'
                );
              }}
              style={styles.actionBtn}
            />
          )}
        </View>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  missing: {
    textAlign: 'center',
    marginTop: 60,
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  overview: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  overviewTop: {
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
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  metaChip: {
    fontSize: FontSize.xs,
    color: Colors.primary,
    backgroundColor: Colors.primary + '1a',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    marginRight: Spacing.sm,
    overflow: 'hidden',
  },
  metaText: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  volunteerBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.success + '1a',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  volunteerText: {
    fontSize: FontSize.sm,
    color: Colors.success,
    fontWeight: '600',
  },
  waitBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.warning + '1a',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  waitText: {
    fontSize: FontSize.sm,
    color: Colors.warning,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  segmentList: {
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  segmentCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  segmentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segmentName: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  stateBadge: {
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  stateText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  segmentBar: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  barSeg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  segmentBtn: {
    minHeight: TouchTarget.min,
  },
  doneText: {
    fontSize: FontSize.sm,
    color: Colors.success,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  actions: {
    gap: Spacing.sm,
  },
  actionBtn: {
    minHeight: TouchTarget.large,
  },
});
