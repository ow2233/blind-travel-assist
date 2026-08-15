/**
 * 权限预热：在 App 启动空闲时刻一次性请求语音交互所需的系统权限（录音 + 定位）。
 *
 * 为什么不能在语音交互中途现场弹权限框：MIUI(HyperOS) 上，系统权限框若在
 * 录音结束 / TTS 播报的音频焦点切换间隙弹出，会与主 Activity 反复抢前台焦点，
 * 导致 UI 冻结灰屏（已用 adb logcat 复现确认：录音成功→停止→权限框弹出→灰屏）。
 * 因此这里把两类权限都前置到启动早期、无任何音频竞争时申请一次。
 */
import { useEffect } from 'react';
import { AudioModule } from 'expo-audio';
import { prefetchLocation, requestLocationPermission } from '@/services/location';

export function PermissionWarmup() {
  useEffect(() => {
    let cancelled = false;
    const warmUp = async () => {
      try {
        // 等首帧渲染完再弹，避免与启动动画/首屏抢焦点
        await new Promise((r) => setTimeout(r, 1500));
        if (cancelled) return;

        // 录音权限
        const rec = await AudioModule.getRecordingPermissionsAsync();
        if (!rec.granted) {
          await AudioModule.requestRecordingPermissionsAsync();
        }

        // 定位权限（语音向导 doDestSearch/confirmGo 需要）
        const locOk = await requestLocationPermission();
        if (locOk) {
          void prefetchLocation();
        }
      } catch {
        // 预热失败忽略；各功能点还有兜底（无权限时走缓存/降级）
      }
    };
    warmUp();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
