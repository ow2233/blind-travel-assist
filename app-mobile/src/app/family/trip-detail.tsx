/**
 * 亲友端「行程详情」（只读）。
 * - 四段进度展示 + SOS 状态
 * - 地图区（GaodeMapWebView，步骤6接入）
 * - 只读，无操作按钮
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { tripDetail } from '@/api/trips';
import { getErrandPrepByTrip } from '@/api/agent';
import { FamilyFollowMap } from '@/components/family/FamilyFollowMap';
import { TrackReplayMap } from '@/components/family/TrackReplayMap';
import { ErrandChecklist } from '@/components/errand/ErrandChecklist';
import { SafeScreen } from '@/components/common/SafeScreen';
import { SosAudioPlayer } from '@/components/common/SosAudioPlayer';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import {
  Colors,
  FontSize,
  Radius,
  Spacing,
  SEGMENTS,
  TRIP_STATUS_MAP,
  TRANSPORT_MAP,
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

type MapMode = 'live' | 'replay';

export default function FamilyTripDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [prep, setPrep] = useState<ErrandPrep | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<MapMode>('live');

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
    } catch {
      // 加载失败
    } finally {
      setLoading(false);
    }
  }, [id]);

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

  return (
    <SafeScreen>
      <ScreenHeader title="行程详情" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.overview}>
          <View style={styles.overviewTop}>
            <Text style={styles.dest} numberOfLines={1}>{trip.destName}</Text>
            <View style={[styles.statusBadge, { backgroundColor: st.color + '1a' }]}>
              <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaChip}>{TRANSPORT_MAP[trip.transportType] ?? trip.transportType}</Text>
            <Text style={styles.metaText}>{formatTime(trip.scheduledTime || trip.createdAt)}</Text>
          </View>
          {trip.etaTime && (
            <Text style={styles.etaText}>⏱️ 预计到达 {formatTime(trip.etaTime)}</Text>
          )}
          {trip.segmentArrival >= 2 && trip.status === 'IN_PROGRESS' ? (
            <Text style={styles.meetText}>已汇合，正在协助办事</Text>
          ) : trip.segmentArrival >= 2 && trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED' ? (
            <Text style={styles.waitText}>家人已到达门口，等待志愿者接应</Text>
          ) : null}
          {trip.sosTriggered && (
            <View style={styles.sosBox}>
              <Text style={styles.sosText}>🚨 该行程曾触发紧急求助</Text>
              <View style={styles.sosAudio}>
                <SosAudioPlayer tripId={trip.id} />
              </View>
            </View>
          )}
        </View>

        {/* 地图区：实时跟随 / 轨迹回放 切换 */}
        <View style={styles.mapToggle}>
          <Pressable
            onPress={() => setMode('live')}
            style={[styles.mapToggleBtn, mode === 'live' && styles.mapToggleActive]}
            accessibilityRole="button"
            accessibilityLabel="实时跟随"
          >
            <Text style={[styles.mapToggleText, mode === 'live' && styles.mapToggleTextActive]}>
              实时跟随
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('replay')}
            style={[styles.mapToggleBtn, mode === 'replay' && styles.mapToggleActive]}
            accessibilityRole="button"
            accessibilityLabel="轨迹回放"
          >
            <Text style={[styles.mapToggleText, mode === 'replay' && styles.mapToggleTextActive]}>
              轨迹回放
            </Text>
          </Pressable>
        </View>
        {mode === 'live' ? (
          <FamilyFollowMap blindUserId={trip.blindUserId} placeId={trip.placeId} />
        ) : (
          <TrackReplayMap tripId={trip.id} />
        )}

        <Text style={styles.sectionTitle}>出行进度</Text>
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

        {prep ? (
          <>
            <Text style={[styles.sectionTitle, { marginTop: Spacing.lg }]}>办事清单</Text>
            <ErrandChecklist prep={prep} />
          </>
        ) : null}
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
    marginBottom: Spacing.md,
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
  etaText: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },
  meetText: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.success,
  },
  waitText: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.warning,
  },
  sosBox: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.sos + '1a',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  sosAudio: {
    marginTop: Spacing.sm,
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
  mapToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    marginBottom: Spacing.sm,
  },
  mapToggleBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Radius.sm,
  },
  mapToggleActive: {
    backgroundColor: Colors.primary,
  },
  mapToggleText: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  mapToggleTextActive: {
    color: Colors.textOnPrimary,
  },
  segmentList: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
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
});
