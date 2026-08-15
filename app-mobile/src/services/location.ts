/**
 * 定位封装（expo-location）。
 * - 统一返回 WGS-84 {lng, lat}
 * - 需要转高德坐标时用 utils/coordinate.wgs84ToGcj02
 * - 搜索/导航必须优先现场 GPS：行程中的 watch 会把「上次目的地」写进内存，
 *   若再优先读缓存，下一次「附近的医院」会搜到上一次办完事的地方。
 */
import * as Location from 'expo-location';

export interface GeoPoint {
  lng: number;
  lat: number;
}

/** 仅作 GPS 超时后的短兜底，避免沿用几十分钟前的目的地 */
const MEMORY_TTL_MS = 45 * 1000;
const OS_LAST_KNOWN_MAX_AGE_MS = 2 * 60 * 1000;
const FRESH_FIX_TIMEOUT_MS = 8000;

let memoryFix: { point: GeoPoint; at: number } | null = null;

function remember(point: GeoPoint) {
  memoryFix = { point, at: Date.now() };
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

function toPoint(pos: Location.LocationObject): GeoPoint {
  return { lng: pos.coords.longitude, lat: pos.coords.latitude };
}

async function lastKnown(maxAgeMs?: number): Promise<GeoPoint | null> {
  try {
    const last = await Location.getLastKnownPositionAsync(
      maxAgeMs != null ? { maxAge: maxAgeMs } : undefined
    );
    return last ? toPoint(last) : null;
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise
      .then((v) => {
        clearTimeout(timer);
        resolve(v);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
  });
}

/** 启动后预热一次 GPS，写入内存。失败不抛错。 */
export async function prefetchLocation(): Promise<void> {
  const ok = await hasLocationPermission();
  if (!ok) return;
  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    remember(toPoint(pos));
  } catch {
    const last = await lastKnown(OS_LAST_KNOWN_MAX_AGE_MS);
    if (last) remember(last);
  }
}

/**
 * 获取当前定位（WGS-84）。
 * 默认先等现场 GPS；超时才用几十秒内的缓存。SOS 可 staleOk，避免求助时干等。
 */
export async function getCurrentPosition(opts?: { staleOk?: boolean }): Promise<GeoPoint | null> {
  const ok = await hasLocationPermission();
  if (!ok) return null;

  const fresh = await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    FRESH_FIX_TIMEOUT_MS
  );
  if (fresh) {
    const point = toPoint(fresh);
    remember(point);
    return point;
  }

  if (memoryFix && Date.now() - memoryFix.at < MEMORY_TTL_MS) {
    return memoryFix.point;
  }

  const cached = await lastKnown(OS_LAST_KNOWN_MAX_AGE_MS);
  if (cached) {
    remember(cached);
    return cached;
  }

  if (opts?.staleOk) {
    if (memoryFix) return memoryFix.point;
    return lastKnown();
  }
  return null;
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
          const point = toPoint(pos);
          remember(point);
          onUpdate(point);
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
