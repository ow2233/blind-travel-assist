/**
 * 实时位置接口。
 * 后端对应：POST /api/v1/location/report、GET /api/v1/location/blind/{blindUserId}
 */
import { client, unwrap } from './client';

export interface BlindLocation {
  lng: number;
  lat: number;
  accuracy?: number;
  reportedAt?: string;
}

/** 盲人端上报自身位置（节流由调用方保证，建议 ≥5s） */
export async function reportLocation(lng: number, lat: number, tripId?: number, accuracy?: number): Promise<void> {
  await client.post('/location/report', { lng, lat, tripId: tripId ?? null, accuracy: accuracy ?? null });
}

/** 亲友端拉取盲人最新位置（绑定校验在后端） */
export async function getBlindLocation(blindUserId: number): Promise<BlindLocation | null> {
  const data = unwrap<BlindLocation>(await client.get(`/location/blind/${blindUserId}`));
  if (!data || typeof data.lng !== 'number') return null;
  return data;
}
