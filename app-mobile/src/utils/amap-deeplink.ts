/**
 * 高德地图 App 深链跳转（方案：问清参数 → 跳高德，导航/打车交给高德）。
 * - 目的地坐标必须是 GCJ-02（高德 POI 搜索返回），dev=0 表示已加密
 * - 打车：amapuri://drive/takeTaxi 直接进高德打车下单（不是驾车规划再切 Tab）
 * - 公交/步行：路线规划深链 t=1 / t=2
 * - 跳转失败（未装高德 / 唤起异常）→ 静默降级到高德网页版 uri.amap.com，不打断语音流
 * - iOS 需在 app.json infoPlist.LSApplicationQueriesSchemes 加 "iosamap"
 */
import { Linking, Platform } from 'react-native';
import type { TransportType } from '@/types/api';
import { wgs84ToGcj02 } from '@/utils/coordinate';

export interface AmapJumpOptions {
  destName: string;
  /** GCJ-02 终点坐标（来自高德 POI 搜索） */
  destLng: number;
  destLat: number;
  /** WGS-84 起点坐标（可省略，缺省用高德当前定位） */
  originLng?: number;
  originLat?: number;
  transport: TransportType;
}

const SOURCE = encodeURIComponent('盲人出行协助');

function originQuery(opts: AmapJumpOptions): string {
  if (opts.originLng == null || opts.originLat == null) return '';
  const ogcj = wgs84ToGcj02(opts.originLng, opts.originLat);
  return `&slat=${ogcj.lat}&slon=${ogcj.lng}&sname=${encodeURIComponent('当前位置')}`;
}

function destQuery(opts: AmapJumpOptions): string {
  const dname = encodeURIComponent(opts.destName);
  return `dlat=${opts.destLat}&dlon=${opts.destLng}&dname=${dname}`;
}

function tParam(transport: TransportType): number {
  switch (transport) {
    case 'TAXI':
      return 0;
    case 'WALK':
      return 2;
    default:
      return 1; // BUS / SUBWAY
  }
}

function webMode(transport: TransportType): string {
  switch (transport) {
    case 'TAXI':
      return 'car';
    case 'WALK':
      return 'walk';
    default:
      return 'bus';
  }
}

/** 高德打车下单页（Android amapuri / iOS iosamap） */
function buildTaxiUrl(opts: AmapJumpOptions): string {
  const q = `${destQuery(opts)}${originQuery(opts)}&dev=0`;
  if (Platform.OS === 'ios') {
    return `iosamap://drive/takeTaxi?sourceApplication=${SOURCE}&${q}`;
  }
  return `amapuri://drive/takeTaxi?sourceApplication=${SOURCE}&${q}`;
}

/** 拼原生路线规划深链 URL（公交/步行；打车唤起失败时兜底） */
function buildNativeUrl(opts: AmapJumpOptions): string {
  const t = tParam(opts.transport);
  const d = destQuery(opts);
  if (Platform.OS === 'ios') {
    return `iosamap://path?sourceApplication=${SOURCE}&${d}&dev=0&t=${t}`;
  }
  const base = `amapuri://route/plan/?sourceApplication=${SOURCE}&${d}&dev=0&t=${t}`;
  return `${base}${originQuery(opts)}`;
}

/** 网页版降级 URL（未装高德 App 时；网页没有打车下单页，只能开驾车路线） */
function buildWebUrl(opts: AmapJumpOptions): string {
  const toName = encodeURIComponent(opts.destName);
  return `https://uri.amap.com/navigation?to=${opts.destLng},${opts.destLat}&toName=${toName}&mode=${webMode(opts.transport)}&coord=gaode`;
}

async function tryOpen(url: string): Promise<boolean> {
  try {
    if (Platform.OS === 'ios') {
      const ok = await Linking.canOpenURL(url);
      if (!ok) return false;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * 跳转高德。打车进打车下单；公交/步行进路线规划。
 * 返回 'native'（唤起 App）/'web'（网页版降级）/'fail'（都失败）。
 * 任何失败都不抛错，由调用方决定提示文案。
 */
export async function openAmapNavigation(
  opts: AmapJumpOptions
): Promise<'native' | 'web' | 'fail'> {
  if (opts.transport === 'TAXI') {
    if (await tryOpen(buildTaxiUrl(opts))) return 'native';
  }
  if (await tryOpen(buildNativeUrl(opts))) return 'native';
  if (await tryOpen(buildWebUrl(opts))) return 'web';
  return 'fail';
}
