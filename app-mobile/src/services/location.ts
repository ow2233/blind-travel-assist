/**
 * 定位封装（expo-location）。
 * - 统一返回 WGS-84 {lng, lat}
 * - 需要转高德坐标时用 utils/coordinate.wgs84ToGcj02
 */
import * as Location from 'expo-location';

export interface GeoPoint {
  lng: number;
  lat: number;
}

/** 申请前台定位权限（启动预热用，会弹系统权限框）；返回是否成功 */
export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

/** 检查定位权限是否已授予（不弹框）。语音交互中禁用现场 request：权限框在音频焦点切换间隙弹出会导致 MIUI 灰屏 */
async function hasLocationPermission(): Promise<boolean> {
  const { status } = await Location.getForegroundPermissionsAsync();
  return status === 'granted';
}

/** 获取当前定位（WGS-84） */
export async function getCurrentPosition(): Promise<GeoPoint | null> {
  const ok = await hasLocationPermission();
  if (!ok) return null;
  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { lng: pos.coords.longitude, lat: pos.coords.latitude };
  } catch {
    // 实时定位失败时退回最近一次已知位置（如刚从高德导航返回 / 室内弱定位）。
    // 保证附近搜索（poiAround 需要中心点坐标）不会因单次失败降级成全城搜索。
    try {
      const last = await Location.getLastKnownPositionAsync();
      if (last) return { lng: last.coords.longitude, lat: last.coords.latitude };
    } catch {
      // ignore
    }
    return null;
  }
}

/** 启动位置订阅，返回取消函数 */
export function watchPosition(
  onUpdate: (p: GeoPoint) => void,
  intervalMs = 5000
): () => void {
  let disposed = false;
  let sub: Location.LocationSubscription | null = null;

  const start = async () => {
    const ok = await hasLocationPermission();
    if (!ok || disposed) return;
    sub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 3, // 米
        timeInterval: intervalMs,
      },
      (pos) => {
        if (!disposed) {
          onUpdate({ lng: pos.coords.longitude, lat: pos.coords.latitude });
        }
      }
    );
  };
  start();

  return () => {
    disposed = true;
    sub?.remove();
  };
}
