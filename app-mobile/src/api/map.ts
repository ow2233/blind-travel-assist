/**
 * 地图/导航代理接口（经后端转发高德，key 不出客户端）。
 * 后端对应：/api/v1/map/route、/api/v1/map/regeo（Phase 1.3 新增）
 */
import { client, unwrap } from './client';
import type { RegeoResponse, RouteResponse } from '@/types/api';

export type RouteMode = 'walking' | 'driving';

export interface RouteParams {
  originLng?: number;
  originLat?: number;
  destLng?: number;
  destLat?: number;
  mode?: RouteMode;
  placeId?: number; // 传 placeId 时后端直接取场所坐标
}

export async function getRoute(params: RouteParams): Promise<RouteResponse> {
  return unwrap(await client.get('/map/route', { params }));
}

export async function regeo(lng: number, lat: number): Promise<RegeoResponse> {
  return unwrap(await client.get('/map/regeo', { params: { lng, lat } }));
}

/** POI 关键词搜索（返回 GCJ-02 坐标候选，语音向导目的地确认用） */
export async function searchPoi(keywords: string): Promise<Array<{ name: string; address: string; adname: string; lng: number; lat: number }>> {
  return unwrap(await client.get('/map/search', { params: { keywords } }));
}

export interface MapConfig {
  provider: string;
  jsKey: string;
  securityJsCode: string;
}

/** WebView 地图初始化配置（js-key / security-js-code） */
export async function getMapConfig(): Promise<MapConfig> {
  return unwrap(await client.get('/map/config'));
}
