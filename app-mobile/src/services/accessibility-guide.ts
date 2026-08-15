/**
 * 无障碍首启引导（任务 #7）。
 * 说明跳转高德后视障用户会遇到的操作方式，首次进入语音向导自动播报一次，
 * 之后可在向导页「无障碍引导」按钮重听。
 */
import { storage, STORAGE_KEYS } from '@/utils/storage';
import { speakQueue } from '@/services/tts';

const GUIDE_SENTENCES = [
  '出行无障碍提示，请留意。',
  '我会帮你问清目的地和出行方式，然后跳转到高德地图。',
  '选择打车，会直接打开高德打车下单；公交和步行则打开高德导航。',
  '高德会语音播报，请跟随提示操作。',
  '遇到困难，随时长按音量键，或摇晃手机，就能呼出紧急求助。',
  '从高德返回本应用后，会询问你是否已经到达。',
];

/** 首启自动播报一次（幂等）。返回是否真的播了（方便 UI 决定是否继续向导开场白） */
export async function playGuideIfFirstTime(): Promise<boolean> {
  const guided = await storage.getConfig<boolean>(STORAGE_KEYS.amapAccessibilityGuided, false);
  if (guided) return false;
  await storage.setConfig(STORAGE_KEYS.amapAccessibilityGuided, true);
  await speakQueue(GUIDE_SENTENCES);
  return true;
}

/** 手动重听无障碍引导 */
export async function playGuide(): Promise<void> {
  await speakQueue(GUIDE_SENTENCES);
}
