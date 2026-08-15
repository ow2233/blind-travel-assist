/**
 * 导航播报服务。
 * - 调后端 /map/route 拿高德路线 steps（后端已统一转 GCJ-02）
 * - 解析 steps[].instruction → 过滤收尾步 → 短句队列 → expo-speech 播报
 * - 降级链：路线不可用（无 Key/无坐标）→ TTS 直接播报"步行前往"+距离文本 → 兜底提示
 */
import { getRoute, regeo, type RouteParams } from '@/api/map';
import { speakQueue, speak } from '@/services/tts';
import { getCurrentPosition } from '@/services/location';

/** 单步播报文本（去掉冗余收尾步） */
function stepToSpeech(step: { instruction: string; distance: number }): string | null {
  const ins = (step.instruction || '').trim();
  if (!ins) return null;
  // 过滤「到达终点/目的地方向」等收尾步，避免结尾突兀
  if (/到达.{0,12}附近|到达目的地|目的地方向|终点/.test(ins)) return null;
  // 去掉括号内补充说明（如"(向左前方)"重复），保留主干
  return ins.replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, '');
}

/**
 * 语音导航：解析路线步骤并逐条播报。
 * @param destName 目的地名称（播报开头用）
 * @returns 是否成功拿到路线并播报
 */
export async function announceNavigation(opts: {
  destName: string;
  destLng?: number;
  destLat?: number;
  placeId?: number;
  mode?: 'walking' | 'driving';
}): Promise<boolean> {
  const mode = opts.mode ?? 'walking';
  const position = await getCurrentPosition();
  if (!position) {
    await speak(`无法获取当前位置，请打开定位权限后重试`);
    return false;
  }
  // 坐标为 WGS-84 原样上送，后端统一转 GCJ-02（避免双重转换偏移）
  const params: RouteParams = {
    originLng: position.lng,
    originLat: position.lat,
    destLng: opts.destLng,
    destLat: opts.destLat,
    placeId: opts.placeId,
    mode,
  };

  try {
    const route = await getRoute(params);
    if (!route.steps || route.steps.length === 0) {
      await speak(`已规划前往${opts.destName}，全程约${Math.max(1, Math.round(route.distance / 10))}米`);
      return true;
    }
    const sentences = [`前往${opts.destName}，开始语音导航`];
    for (const s of route.steps) {
      const t = stepToSpeech(s);
      if (t) sentences.push(t);
    }
    if (route.duration) {
      const min = Math.max(1, Math.round(route.duration / 60));
      sentences.push(`预计${min}分钟到达`);
    }
    await speakQueue(sentences);
    return true;
  } catch (e) {
    // 降级：无法规划路线时，尽量播报"前往目的地"
    const dist = opts.destLng && opts.destLat
      ? await estimateByRegeo(opts.destLng, opts.destLat)
      : '';
    await speak(`前往${opts.destName}${dist}。请沿人行道靠右慢行，注意安全。`);
    return false;
  }
}

/** 降级：无 Web Key 时用逆地理给一个文字目标（若同样不可用则静默） */
async function estimateByRegeo(lng: number, lat: number): Promise<string> {
  try {
    const r = await regeo(lng, lat);
    return r.address ? `，位于${r.address}` : '';
  } catch {
    return '';
  }
}
