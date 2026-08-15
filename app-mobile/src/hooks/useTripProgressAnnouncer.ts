/**
 * 行程进度自动播报（D2）。
 * - 读 useTripStore.currentTrip，20s 轮询 tripDetail 刷新四段/状态
 * - 快照比对：段变化播报；汇合/到达用专用句；COMPLETED「办事已完成」
 * - 挂载后首轮只记快照不播报（避免与首页状态播报 D1 重复）
 * - 受全局 speakEnabled 控制（speak 内部处理）
 */
import { useEffect, useRef } from 'react';
import { tripDetail } from '@/api/trips';
import { useTripStore } from '@/stores/trip';
import { speak } from '@/services/tts';
import { SEGMENTS } from '@/constants/theme';
import type { Trip } from '@/types/api';

const POLL_INTERVAL_MS = 20_000;

/** 状态快照（status + 四段），用于检测变化 */
function snapshot(t: Trip | null): string {
  if (!t) return '';
  return [
    t.status,
    t.segmentDeparture,
    t.segmentTransit,
    t.segmentArrival,
    t.segmentService,
  ].join('|');
}

/** 比对前后快照，生成需要播报的文案 */
function announceChanges(t: Trip, prevSnap: string) {
  const [prevStatus, pd, pt, pa, ps] = prevSnap.split('|');
  const msgs: string[] = [];
  const prevArrival = Number(pa);
  const meetupNow = t.segmentArrival >= 2 && prevArrival < 2 && t.status === 'IN_PROGRESS';

  if (t.status === 'COMPLETED' && prevStatus !== 'COMPLETED') {
    msgs.push('办事已完成');
  } else if (meetupNow) {
    msgs.push('志愿者已接到你，办事开始');
  } else if (t.segmentArrival >= 2 && prevArrival < 2) {
    msgs.push('已到达门口，请等待志愿者接应');
  } else if (t.status === 'IN_PROGRESS' && prevStatus !== 'IN_PROGRESS') {
    msgs.push('行程开始，请注意安全');
  }

  if (t.status !== 'COMPLETED' && !meetupNow) {
    const segStates = [
      { key: 'DEPARTURE' as const, cur: t.segmentDeparture, prev: Number(pd) },
      { key: 'TRANSIT' as const, cur: t.segmentTransit, prev: Number(pt) },
      { key: 'ARRIVAL' as const, cur: t.segmentArrival, prev: Number(pa) },
      { key: 'SERVICE' as const, cur: t.segmentService, prev: Number(ps) },
    ];
    for (const seg of segStates) {
      if (seg.cur === seg.prev) continue;
      if (seg.key === 'ARRIVAL') continue;
      const label = SEGMENTS.find((s) => s.key === seg.key)?.label ?? seg.key;
      if (seg.cur === 1) msgs.push(`开始${label}`);
      if (seg.cur === 2) msgs.push(`${label}完成`);
    }
  }

  if (msgs.length > 0) speak(msgs.join('，'));
}

export function useTripProgressAnnouncer() {
  const currentTrip = useTripStore((s) => s.currentTrip);
  const prevRef = useRef<{ tripId: number | null; snap: string }>({ tripId: null, snap: '' });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const check = async () => {
      if (!currentTrip) return;
      try {
        const t = await tripDetail(currentTrip.id);
        if (cancelled) return;
        const prev = prevRef.current;
        // 新行程：只记快照，首轮不播报
        if (prev.tripId !== t.id) {
          prevRef.current = { tripId: t.id, snap: snapshot(t) };
          return;
        }
        const snap = snapshot(t);
        if (prev.snap === snap) return;
        announceChanges(t, prev.snap);
        prevRef.current = { tripId: t.id, snap };
      } catch {
        // 网络异常跳过本轮，下轮重试
      }
    };

    if (currentTrip) {
      check();
      timer = setInterval(check, POLL_INTERVAL_MS);
    }

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [currentTrip]);
}
