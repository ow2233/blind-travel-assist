/**
 * 盲人端位置上报：有进行中行程时，周期性把自身位置报到后端。
 * 亲友端据此实时跟随（GET /location/blind/{id}）。
 * - 仅在 currentTrip 为 MATCHED/IN_PROGRESS 时上报（不打扰无行程时段）
 * - 间隔默认 5s，前端节流（表按 user_id+created_at 索引）
 */
import { useEffect, useRef } from 'react';
import { useTripStore } from '@/stores/trip';
import { reportLocation } from '@/api/location';
import { watchPosition, type GeoPoint } from '@/services/location';

export function useLocationReporter(intervalMs = 5000) {
  const currentTrip = useTripStore((s) => s.currentTrip);
  const tripRef = useRef(currentTrip);
  tripRef.current = currentTrip;

  const active = !!currentTrip &&
    (currentTrip.status === 'MATCHED' || currentTrip.status === 'IN_PROGRESS');

  useEffect(() => {
    if (!active) return;
    const cleanup = watchPosition(async (p: GeoPoint) => {
      const trip = tripRef.current;
      if (!trip) return;
      try {
        await reportLocation(p.lng, p.lat, trip.id);
      } catch {
        // 上报失败静默（网络抖动时下一轮重试）
      }
    }, intervalMs);
    return cleanup;
  }, [active, intervalMs]);
}
