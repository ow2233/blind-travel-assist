/**
 * 高德地图 App 深链跳转（方案：问清参数 → 跳高德，导航交给高德）。
 * - 目的地坐标必须是 GCJ-02（高德 POI 搜索返回），dev=0 表示已加密
 * - 出行方式用路线规划深链的 t 参数：0 驾车(打车) / 1 公交 / 2 步行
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

/** 拼原生深链 URL */
function buildNativeUrl(opts: AmapJumpOptions): string {
  const t = tParam(opts.transport);
  const dname = encodeURIComponent(opts.destName);
  const d = `dlat=${opts.destLat}&dlon=${opts.destLng}&dname=${dname}`;
  if (Platform.OS === 'ios') {
    // 起点缺省用高德当前定位；dev=0 表示坐标已是 GCJ-02
    return `iosamap://path?sourceApplication=${SOURCE}&${d}&dev=0&t=${t}`;
  }
  // Android 路线规划深链
  const base = `amapuri://route/plan/?sourceApplication=${SOURCE}&${d}&dev=0&t=${t}`;
  if (opts.originLng != null && opts.originLat != null) {
    const ogcj = wgs84ToGcj02(opts.originLng, opts.originLat);
    return `${base}&slat=${ogcj.lat}&slon=${ogcj.lng}`;
  }
  return base;
}

/** 网页版降级 URL（未装高德 App 时） */
function buildWebUrl(opts: AmapJumpOptions): string {
  const toName = encodeURIComponent(opts.destName);
  return `https://uri.amap.com/navigation?to=${opts.destLng},${opts.destLat}&toName=${toName}&mode=${webMode(opts.transport)}&coord=gaode`;
}

/**
 * 跳转高德导航。返回 'native'（唤起 App）/'web'（网页版降级）/'fail'（都失败）。
 * 任何失败都不抛错，由调用方决定提示文案。
 */
export async function openAmapNavigation(
  opts: AmapJumpOptions
): Promise<'native' | 'web' | 'fail'> {
  const native = buildNativeUrl(opts);
  const web = buildWebUrl(opts);
  try {
    if (Platform.OS === 'ios') {
      const ok = await Linking.canOpenURL(native);
      if (!ok) {
        await Linking.openURL(web);
        return 'web';
      }
    }
    await Linking.openURL(native);
    return 'native';
  } catch {
    try {
      await Linking.openURL(web);
      return 'web';
    } catch {
      return 'fail';
    }
  }
}
