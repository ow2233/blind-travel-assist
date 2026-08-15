/**
 * 亲友端实时跟随地图：轮询盲人最新位置 → 更新 marker；可顺带画去目的地的路线。
 * - 5s 轮询 GET /location/blind/{blindUserId}
 * - 后端位置存 WGS-84，显示前 wgs84→gcj02（高德系）
 * - 目的地：trip.placeId 交给后端解析；route polyline 直接可画
 */
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GaodeMapWebView, type GaodeMapHandle } from '@/components/map/GaodeMapWebView';
import { getBlindLocation } from '@/api/location';
import { getRoute } from '@/api/map';
import { wgs84ToGcj02 } from '@/utils/coordinate';
import { Colors, Radius, Spacing } from '@/constants/theme';

interface Props {
  blindUserId: number;
  /** 目的场所 id（有则尝试画路线） */
  placeId?: number | null;
  pollMs?: number;
  height?: number;
}

export function FamilyFollowMap({ blindUserId, placeId, pollMs = 5000, height = 220 }: Props) {
  const mapRef = useRef<GaodeMapHandle>(null);
  const routeDrawnRef = useRef(false);
  const lastPosRef = useRef<{ lng: number; lat: number } | null>(null);

  const drawRouteOnce = useCallback(async (lng: number, lat: number) => {
    if (routeDrawnRef.current || !placeId) return;
    try {
      const route = await getRoute({
        originLng: lng,
        originLat: lat,
        placeId,
        mode: 'walking',
      });
      routeDrawnRef.current = true;
      // 终点取最后一段 polyline 的末点（后端解析 placeId 后的坐标）
      const steps = route.steps;
      let dest: [number, number] | undefined;
      if (steps.length > 0) {
        const last = steps[steps.length - 1].polyline.split(';').pop();
        if (last) {
          const [dlng, dlat] = last.split(',').map(Number);
          if (isFinite(dlng) && isFinite(dlat)) dest = [dlng, dlat];
        }
      }
      const polyline = steps.map((s) => s.polyline).join(';');
      mapRef.current?.drawRoute(polyline, [wgs84ToGcj02(lng, lat).lng, wgs84ToGcj02(lng, lat).lat], dest);
    } catch {
      // 无路线也能跟随位置
    }
  }, [placeId]);

  const poll = useCallback(async () => {
    try {
      const loc = await getBlindLocation(blindUserId);
      if (!loc || typeof loc.lng !== 'number') return;
      lastPosRef.current = { lng: loc.lng, lat: loc.lat };
      const gcj = wgs84ToGcj02(loc.lng, loc.lat);
      mapRef.current?.updateLocation(gcj.lng, gcj.lat, '家人位置');
      drawRouteOnce(loc.lng, loc.lat);
    } catch {
      // 轮询失败静默
    }
  }, [blindUserId, drawRouteOnce]);

  useEffect(() => {
    poll();
    const timer = setInterval(poll, pollMs);
    return () => clearInterval(timer);
  }, [poll, pollMs]);

  return (
    <View style={[styles.wrap, { height }]}>
      <GaodeMapWebView ref={mapRef} style={styles.map} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    backgroundColor: Colors.card,
  },
  map: {
    flex: 1,
  },
});
