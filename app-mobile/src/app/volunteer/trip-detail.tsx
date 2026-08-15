/**
 * 志愿者端「陪护执行页」。
 * - 概览：目的地、盲人、出行方式、状态
 * - SOS 警示（盲人触发求助时醒目提示）
 * - 四段进度只读（盲人端推进，志愿者看）
 * - 主操作：开始陪护（MATCHED→IN_PROGRESS）/ 完成陪护（IN_PROGRESS→COMPLETED）
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { tripDetail, updateTripStatus } from '@/api/trips';
import { errText } from '@/api/client';
import { speak } from '@/services/tts';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, SEGMENTS, TRIP_STATUS_MAP, TRANSPORT_MAP } from '@/constants/theme';
import { formatTime } from '@/utils/date';
import type { SegmentType, Trip } from '@/types/api';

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

export default function VolunteerTripDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setTrip(await tripDetail(Number(id)));
    } catch {
      // 加载失败
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const startEscort = () => {
    if (!trip) return;
    Alert.alert('开始陪护', '确认已与盲人汇合、开始本次陪护吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '开始',
        onPress: async () => {
          setUpdating(true);
          try {
            const t = await updateTripStatus(trip.id, 'IN_PROGRESS');
            setTrip(t);
            speak('已开始陪护，注意引导盲人安全出行');
          } catch (e) {
            speak(errText(e));
            Alert.alert('操作失败', errText(e));
          } finally {
            setUpdating(false);
          }
        },
      },
    ]);
  };

  const completeEscort = () => {
    if (!trip) return;
    Alert.alert('完成陪护', `确认已将盲人安全送达「${trip.destName}」吗？`, [
      { text: '再等等', style: 'cancel' },
      {
        text: '确认送达',
        style: 'destructive',
        onPress: async () => {
          setUpdating(true);
          try {
            const t = await updateTripStatus(trip.id, 'COMPLETED');
            setTrip(t);
            speak('陪护完成，辛苦你了');
          } catch (e) {
            speak(errText(e));
            Alert.alert('操作失败', errText(e));
          } finally {
            setUpdating(false);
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
        <ScreenHeader title="陪护执行" showBack />
        <Text style={styles.missing}>未找到该任务</Text>
      </SafeScreen>
    );
  }

  const st = TRIP_STATUS_MAP[trip.status] ?? { label: trip.status, color: Colors.textSecondary };

  return (
    <SafeScreen>
      <ScreenHeader title="陪护执行" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 概览 */}
        <View style={styles.overview}>
          <View style={styles.overviewTop}>
            <Text style={styles.dest} numberOfLines={1}>{trip.destName}</Text>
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
          {trip.blindUserName && (
            <View style={styles.blindBox}>
              <Text style={styles.blindText}>🧑‍🦯 盲人：{trip.blindUserName}</Text>
            </View>
          )}
          {trip.sosTriggered && (
            <View style={styles.sosBox}>
              <Text style={styles.sosText}>🚨 该盲人已触发紧急求助，请立即确认安全并协助！</Text>
            </View>
          )}
        </View>

        {/* 四段只读进度 */}
        <Text style={styles.sectionTitle}>出行进度（盲人端推进）</Text>
        <View style={styles.segmentList}>
          {SEGMENTS.map((seg) => {
            const cur = trip[segmentKey(seg.key)];
            const state = SEGMENT_STATE[cur] ?? SEGMENT_STATE[0];
            return (
              <View key={seg.key} style={styles.segmentRow}>
                <Text style={styles.segmentName}>{seg.label}</Text>
                <View style={styles.segmentBar}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={[styles.barSeg, i <= cur && { backgroundColor: state.color }]} />
                  ))}
                </View>
                <Text style={[styles.segmentState, { color: state.color }]}>{state.label}</Text>
              </View>
            );
          })}
        </View>

        {/* 主操作 */}
        <View style={styles.actions}>
          {trip.status === 'MATCHED' && (
            <AppButton
              title="🚶 开始陪护"
              large
              onPress={startEscort}
              loading={updating}
              style={styles.actionBtn}
            />
          )}
          {trip.status === 'IN_PROGRESS' && (
            <AppButton
              title="✅ 完成陪护（安全送达）"
              large
              variant="primary"
              onPress={completeEscort}
              loading={updating}
              style={styles.actionBtn}
            />
          )}
          {trip.status === 'COMPLETED' && (
            <View style={styles.doneBox}>
              <Text style={styles.doneText}>本次陪护已完成，辛苦你了 👏</Text>
            </View>
          )}
          {trip.status === 'PENDING' && (
            <View style={styles.doneBox}>
              <Text style={styles.doneText}>该任务已被其他志愿者接走</Text>
            </View>
          )}
          <AppButton
            title="返回我的任务"
            variant="ghost"
            onPress={() => router.replace('/volunteer/my-trips')}
            style={styles.actionBtn}
          />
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
  blindBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  blindText: {
    fontSize: FontSize.sm,
    color: Colors.text,
    fontWeight: '600',
  },
  sosBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.sos + '1a',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  sosText: {
    fontSize: FontSize.sm,
    color: Colors.sos,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  segmentList: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segmentName: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    width: 64,
  },
  segmentBar: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
    marginHorizontal: Spacing.sm,
  },
  barSeg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.border,
  },
  segmentState: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    width: 56,
    textAlign: 'right',
  },
  actions: {
    gap: Spacing.md,
  },
  actionBtn: {
    minHeight: 56,
  },
  doneBox: {
    backgroundColor: Colors.success + '1a',
    borderRadius: Radius.md,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  doneText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.success,
    textAlign: 'center',
  },
});
