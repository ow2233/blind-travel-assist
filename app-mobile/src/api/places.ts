/**
 * 场所接口：列表/详情/附近。
 */
import { client, unwrap } from './client';
import type { Place } from '@/types/api';

export async function listPlaces(category?: string): Promise<Place[]> {
  const data = await unwrap<Place[] | { rows: Place[]; total: number }>(
    await client.get('/places', { params: category ? { category } : {} })
  );
  // 兼容直接数组与分页包装
  return Array.isArray(data) ? data : (data?.rows ?? []);
}

export async function placeDetail(id: number): Promise<Place> {
  return unwrap(await client.get(`/places/${id}`));
}

export async function nearbyPlaces(lng: number, lat: number, limit = 10): Promise<Place[]> {
  const data = await unwrap<Place[] | { rows: Place[]; total: number }>(
    await client.get('/places/nearby', { params: { lng, lat, limit } })
  );
  return Array.isArray(data) ? data : (data?.rows ?? []);
}
