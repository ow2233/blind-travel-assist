/**
 * 摇一摇检测（expo-sensors 加速度计）。
 * - Expo Go 下无法监听音量键，用摇一摇作为 SOS 的替代手势
 * - 阈值约 2.2g，带 10s 冷却，防误触
 * - 通过 useShake hook 挂载，页面卸载自动取消
 */
import { useEffect, useRef } from 'react';
import { Accelerometer } from 'expo-sensors';

const SHAKE_THRESHOLD = 2.2;
const COOLDOWN_MS = 10_000;

export function useShake(onShake: () => void, enabled = true) {
  const handlerRef = useRef(onShake);
  handlerRef.current = onShake;
  const lastTriggerRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    Accelerometer.setUpdateInterval(80);

    const sub = Accelerometer.addListener(({ x, y, z }) => {
      if (!mounted) return;
      const mag = Math.sqrt(x * x + y * y + z * z);
      if (mag > SHAKE_THRESHOLD) {
        const now = Date.now();
        if (now - lastTriggerRef.current > COOLDOWN_MS) {
          lastTriggerRef.current = now;
          handlerRef.current();
        }
      }
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, [enabled]);
}
