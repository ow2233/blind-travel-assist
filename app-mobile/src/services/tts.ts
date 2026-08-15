/**
 * 语音播报封装（expo-speech）。
 * - 遵守全局语音开关（appStore.speakEnabled）
 * - iOS 需 playsInSilentMode 否则静音键下无声
 * - speakQueue：顺序朗读多句（导航播报），基于 isSpeakingAsync 轮询等待
 * - announce：无障碍实时播报（TalkBack/旁白）
 */
import * as Speech from 'expo-speech';
import { AccessibilityInfo } from 'react-native';
import { useAppStore } from '@/stores/app';

async function ensureAudioMode() {
  try {
    const { AudioModule } = await import('expo-audio');
    await AudioModule.setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    // expo-audio 不可用时忽略
  }
}

/** 检测是否有中文语音（无则提示安装，见 README） */
export async function hasChineseVoice(): Promise<boolean> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    return voices.some((v) => /zh|cmn|普通话|中文/i.test(v.language || v.name || ''));
  } catch {
    return true; // 检测失败时假定可用
  }
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 朗读单句（受全局开关控制） */
export async function speak(text: string, opts?: { rate?: number }) {
  if (!useAppStore.getState().speakEnabled) return;
  if (!text) return;
  await ensureAudioMode();
  Speech.speak(text, {
    language: 'zh-CN',
    rate: opts?.rate ?? 0.95,
    pitch: 1.0,
  });
}

/** 停止朗读（用户打断/页面退出）。返回 promise，切录音前应 await 确保 TTS 完全停止 */
export async function stopSpeaking() {
  try {
    await Speech.stop();
  } catch {
    // 停止失败忽略（可能本来就没在播）
  }
}

/** 朗读一句并等待播完（对话式交互：播完再收下一句） */
export async function speakAndWait(text: string, opts?: { rate?: number }) {
  if (!useAppStore.getState().speakEnabled) return;
  if (!text) return;
  await ensureAudioMode();
  Speech.speak(text, { language: 'zh-CN', rate: opts?.rate ?? 0.95, pitch: 1.0 });
  await waitForIdle(Math.max(2500, text.length * 260));
}

/** 等待当前朗读结束（轮询 isSpeakingAsync，带兜底超时） */
async function waitForIdle(timeoutMs: number) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const speaking = await Speech.isSpeakingAsync();
      if (!speaking) return;
    } catch {
      return;
    }
    await delay(150);
  }
}

/** 顺序朗读多句（队列） */
export async function speakQueue(sentences: string[]) {
  if (!useAppStore.getState().speakEnabled) return;
  await ensureAudioMode();
  for (const s of sentences) {
    if (!s) continue;
    Speech.speak(s, { language: 'zh-CN', rate: 0.95, pitch: 1.0 });
    // 兜底时长：按字数估算（中文约每秒 4 字）
    await waitForIdle(Math.max(2500, s.length * 260));
  }
}

/** 无障碍实时播报（不依赖语音开关，关键状态提示） */
export function announce(text: string) {
  AccessibilityInfo.announceForAccessibility(text);
}
