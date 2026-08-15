/**
 * 通知未读数轮询 + 通知到达自动朗读（D3）。
 * - Expo Go 无远程推送，用 30s 轮询 + AppState 切前台立即刷新
 * - 未读数增加 → 拉最新一条通知朗读（模块级 lastSpokenNotifId 去重，多页面共用不重复播）
 * - 朗读受全局 speakEnabled 控制（speak 内部处理）
 * - 未来可平滑替换为 WebSocket/推送（后端 /ws STOMP 端点已预留）——调用方只依赖本 hook
 */
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { listNotifications, unreadCount } from '@/api/notifications';
import { speak } from '@/services/tts';

const POLL_INTERVAL_MS = 30_000;

/** 模块级：最近一次已朗读的通知 id（防止多个页面各自朗读同一条） */
let lastSpokenNotifId = 0;

/** 新通知到达 → 朗读最新一条（id 递增才播，模块级去重） */
async function speakLatestNotification() {
  try {
    const page = await listNotifications(1, 1);
    const latest = page.rows[0];
    if (!latest || latest.id <= lastSpokenNotifId) return;
    lastSpokenNotifId = latest.id;
    speak(`新通知：${latest.title}。${latest.content}`);
  } catch {
    // 朗读失败静默，不影响主流程
  }
}

/**
 * @returns unread 当前未读数；refresh 手动刷新
 */
export function useUnreadPoller(enabled = true): { unread: number; refresh: () => void } {
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);
  const prevUnreadRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const load = async () => {
      try {
        const n = await unreadCount();
        if (cancelled) return;
        const prev = prevUnreadRef.current;
        // 未读数增加 → 有新通知到达，朗读
        if (prev !== null && n > prev) {
          speakLatestNotification();
        }
        prevUnreadRef.current = n;
        setUnread(n);
      } catch {
        // 网络异常时保持原值
      }
    };

    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled, tick]);

  const refresh = () => setTick((t) => t + 1);
  return { unread, refresh };
}
