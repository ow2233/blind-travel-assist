/**
 * 到达确认（深链跳高德方案的关键一环）。
 * - 从高德返回 App 前台时自动询问一次：1 已到达 / 2 还在路上 / 3 取消行程
 * - 「我已到达」手动按钮兜底（trip-detail）
 * 触发条件：行程进行中（PENDING/MATCHED/IN_PROGRESS）、未确认到达、且非 5 分钟内的重复询问。
 * 不依赖 etaTime：盲人没开 GPS/无 ETA 时同样要能确认到达。
 */
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { tripDetail, updateSegment, updateTripStatus } from '@/api/trips';
import { errText } from '@/api/client';
import { useTripStore } from '@/stores/trip';
import { getAsrProvider } from '@/services/asr';
import { speak, speakAndWait } from '@/services/tts';
import type { Trip } from '@/types/api';

/** 确认到达：置到达段完成，播报办事段开场（含志愿者接应信息） */
export async function confirmArrival(tripId: number): Promise<boolean> {
  try {
    const t = await tripDetail(tripId);
    await updateSegment(tripId, 'ARRIVAL', 2);
    const fresh: Trip = { ...t, segmentArrival: 2 };
    const active = fresh.status === 'MATCHED' || fresh.status === 'IN_PROGRESS';
    useTripStore.getState().setCurrentTrip(active ? fresh : null);
    const msg = fresh.volunteerName
      ? `已记录你到达${fresh.destName}。请在门口附近等待，志愿者${fresh.volunteerName}会来接你。`
      : `已记录你到达${fresh.destName}。请在门口附近等待接应。`;
    await speakAndWait(msg);
    return true;
  } catch (e) {
    speak(errText(e));
    return false;
  }
}

/**
 * 语音询问到达情况并处理答复。
 * 由 useArrivalAsk（回前台）或手动触发调用。
 */
export async function askArrival(trip: Trip): Promise<void> {
  await speakAndWait(`你到达${trip.destName}了吗？请说：1 已到达；2 还在路上；3 取消行程。`);
  let text = '';
  try {
    text = ((await getAsrProvider().speechToText()) ?? '').trim();
  } catch {
    text = '';
  }
  if (!text) {
    speak('没有听清。请到「我的行程」里手动确认到达。');
    return;
  }
  if (/^1|到达|到了|已到/.test(text)) {
    await confirmArrival(trip.id);
  } else if (/^2|路上|还没|没有/.test(text)) {
    await speakAndWait('好的，请留意脚下安全，需要帮助随时说。');
  } else if (/^3|取消/.test(text)) {
    try {
      await updateTripStatus(trip.id, 'CANCELLED', '到达确认时取消');
      useTripStore.getState().setCurrentTrip(null);
      speak('行程已取消。');
    } catch (e) {
      speak(errText(e));
    }
  } else {
    speak('没有听清。请到「我的行程」里手动确认到达。');
  }
}

const ASK_THROTTLE_MS = 5 * 60 * 1000; // 5 分钟内不重复问

/**
 * 回前台到达询问：监听 AppState background→active（从高德导航返回时触发）。
 * 冷启动是 unknown→active，不会误问。
 */
export function useArrivalAsk() {
  const prevState = useRef(AppState.currentState);
  const lastAskedAt = useRef(0);
  const askingRef = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = prevState.current;
      prevState.current = next;
      if (prev !== 'background' || next !== 'active') return;

      const trip = useTripStore.getState().currentTrip;
      if (!trip) return;
      const active = trip.status === 'PENDING' || trip.status === 'MATCHED' || trip.status === 'IN_PROGRESS';
      if (!active) return;
      // 不再以 etaTime 为门槛（B3 修复：GPS 缺失时无 ETA 也要能确认到达）
      if (trip.segmentArrival >= 2) return;
      const now = Date.now();
      if (now - lastAskedAt.current < ASK_THROTTLE_MS) return;
      if (askingRef.current) return;

      askingRef.current = true;
      lastAskedAt.current = now;
      (async () => {
        try {
          await askArrival(trip);
        } finally {
          askingRef.current = false;
        }
      })();
    });
    return () => sub.remove();
  }, []);
}
