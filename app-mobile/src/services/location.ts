/**
 * 定位封装（expo-location）。
 *
 * 搜索/导航起点只用「新鲜点」：系统 lastKnown 和行程 watch 经常停在上次目的地，
 * 把那种点传给周边搜索，就会在旧医院周围找下一家店。
 * SOS 才允许用旧点兜底。
 */
import * as Location from 'expo-location';
import { wgs84ToGcj02 } from '@/utils/coordinate';
import { storage, STORAGE_KEYS } from '@/utils/storage';
import { useTripStore } from '@/stores/trip';

export interface GeoPoint {
  lng: number;
  lat: number;
}

const FRESH_MAX_AGE_MS = 60 * 1000;
const HIGHEST_FIX_TIMEOUT_MS = 8000;
const HIGH_FIX_TIMEOUT_MS = 6000;
const SAME_POINT_METERS = 80;
const LAST_DEST_METERS = 150;

let memoryFix: { point: GeoPoint; at: number } | null = null;

function remember(point: GeoPoint) {
  memoryFix = { point, at: Date.now() };
}

export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

async function hasLocationPermission(): Promise<boolean> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

function toPoint(pos: Location.LocationObject): GeoPoint {
  return { lng: pos.coords.longitude, lat: pos.coords.latitude };
}

function ageMs(timestamp: number): number {
  const ms = timestamp > 0 && timestamp < 1e12 ? timestamp * 1000 : timestamp;
  return Date.now() - ms;
}

function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

async function lastKnownObject(): Promise<Location.LocationObject | null> {
  try {
    return await Location.getLastKnownPositionAsync();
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

/** 建单后记下目的地（GCJ-02）。下次搜索若 GPS 仍停在这里，不当作当前位置。 */
export async function rememberTripDestination(gcj: GeoPoint): Promise<void> {
  await storage.setConfig(STORAGE_KEYS.lastTripDest, { ...gcj, at: Date.now() });
}

function onActiveTrip(): boolean {
  const trip = useTripStore.getState().currentTrip;
  if (!trip) return false;
  return trip.status !== 'COMPLETED' && trip.status !== 'CANCELLED';
}

async function nearLastTripDest(wgs: GeoPoint): Promise<boolean> {
  if (onActiveTrip()) return false;
  const last = await storage.getConfig<{ lng: number; lat: number } | null>(
    STORAGE_KEYS.lastTripDest,
    null
  );
  if (!last || typeof last.lng !== 'number' || typeof last.lat !== 'number') return false;
  const gcj = wgs84ToGcj02(wgs.lng, wgs.lat);
  return distanceMeters(gcj, last) < LAST_DEST_METERS;
}

function looksLikeFusedCache(
  fresh: Location.LocationObject,
  known: Location.LocationObject | null
): boolean {
  const freshAge = ageMs(fresh.timestamp);
  if (freshAge > FRESH_MAX_AGE_MS) return true;
  if (typeof fresh.coords.accuracy === 'number' && fresh.coords.accuracy > 800) return true;
  if (!known) return false;
  const knownAge = ageMs(known.timestamp);
  const knownPoint = toPoint(known);
  const point = toPoint(fresh);
  return knownAge > FRESH_MAX_AGE_MS && distanceMeters(point, knownPoint) < SAME_POINT_METERS;
}

/**
 * 搜索用定位：只要新鲜点。
 * 若 getCurrentPosition 实际返回的是「很久没更新的 lastKnown」（上次目的地），丢掉，改由后端按当前城市搜。
 */
export async function getFreshPosition(): Promise<GeoPoint | null> {
  const ok = await hasLocationPermission();
  if (!ok) return null;

  const known = await lastKnownObject();
  let fresh = await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }),
    HIGHEST_FIX_TIMEOUT_MS
  );
  if (!fresh) {
    fresh = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      HIGH_FIX_TIMEOUT_MS
    );
  }
  if (!fresh) return null;
  if (looksLikeFusedCache(fresh, known)) return null;

  const point = toPoint(fresh);
  if (await nearLastTripDest(point)) return null;

  remember(point);
  return point;
}

/** SOS / 预热：允许旧点，避免求助时没有坐标。搜索不要走这个。 */
export async function getCurrentPosition(opts?: { staleOk?: boolean }): Promise<GeoPoint | null> {
  if (!opts?.staleOk) {
    return getFreshPosition();
  }
  const fresh = await getFreshPosition();
  if (fresh) return fresh;
  if (memoryFix) return memoryFix.point;
  const known = await lastKnownObject();
  return known ? toPoint(known) : null;
}

export async function prefetchLocation(): Promise<void> {
  await getFreshPosition();
}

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
        distanceInterval: 3,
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
