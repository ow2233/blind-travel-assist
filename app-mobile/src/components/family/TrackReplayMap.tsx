/**
 * 亲友端「轨迹回放」地图：拉取整条行程轨迹 → 一次性画线 + 起终点 marker。
 * - GET /trips/{tripId}/track（后端 ST_X/ST_Y 读出，WGS-84）
 * - 所有点 wgs84→gcj02 后拼 polyline，drawRoute 会自动 fitView 到轨迹范围
 * - MVP 静态展示；后续可加逐点播放动效
 * - 无轨迹点/地图未配置 Key 时降级为文字提示
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { GaodeMapWebView, type GaodeMapHandle } from '@/components/map/GaodeMapWebView';
import { getTripTrack } from '@/api/trips';
import { wgs84ToGcj02 } from '@/utils/coordinate';
import { formatTime } from '@/utils/date';
import { Colors, Radius, Spacing } from '@/constants/theme';

interface Props {
  tripId: number;
  height?: number;
}

export function TrackReplayMap({ tripId, height = 260 }: Props) {
  const mapRef = useRef<GaodeMapHandle>(null);
  const [pointCount, setPointCount] = useState(0);
  const [timeRange, setTimeRange] = useState<{ start?: string; end?: string }>({});
  const [loading, setLoading] = useState(true);
  const [noData, setNoData] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const track = await getTripTrack(tripId);
        if (!mounted) return;
        const pts = track.points;
        if (!pts || pts.length === 0) {
          setNoData(true);
          return;
        }
        // 全部转 GCJ-02，拼 "lng,lat;lng,lat" 轨迹线
        const gcj = pts.map((p) => wgs84ToGcj02(p.lng, p.lat));
        const polyline = gcj.map((p) => `${p.lng},${p.lat}`).join(';');
        mapRef.current?.drawRoute(
          polyline,
          [gcj[0].lng, gcj[0].lat],
          [gcj[gcj.length - 1].lng, gcj[gcj.length - 1].lat]
        );
        setPointCount(pts.length);
        setTimeRange({ start: track.startTime ?? undefined, end: track.endTime ?? undefined });
      } catch {
        // 加载失败按无数据降级
        if (mounted) setNoData(true);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [tripId]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.mapBox, { height }]}>
        <GaodeMapWebView ref={mapRef} style={styles.map} />
      </View>

      {loading ? (
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.statusText}>轨迹加载中…</Text>
        </View>
      ) : noData ? (
        <View style={styles.statusRow}>
          <Text style={styles.statusText}>📍 暂无轨迹数据（行程尚未产生定位上报）</Text>
        </View>
      ) : (
        <View style={styles.infoRow}>
          <Text style={styles.infoText}>
            共 <Text style={styles.infoNum}>{pointCount}</Text> 个轨迹点
          </Text>
          {timeRange.start && timeRange.end ? (
            <Text style={styles.infoText}>
              {formatTime(timeRange.start)} → {formatTime(timeRange.end)}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  mapBox: {
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  statusText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  infoText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  infoNum: {
    color: Colors.primary,
    fontWeight: '700',
  },
});
