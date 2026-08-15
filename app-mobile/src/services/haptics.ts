/**
 * 触感反馈封装（expo-haptics）。
 * - 轻触 / 成功 / 警告 三种，供关键操作（建单、接单、SOS）反馈
 * - try-catch 静默：无振动硬件或权限异常时不阻塞流程
 */
import * as Haptics from 'expo-haptics';

/** 轻触（选择、确认） */
export async function tap() {
  try {
    await Haptics.selectionAsync();
  } catch {
    // 静默
  }
}

/** 成功（建单成功、接单成功） */
export async function success() {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // 静默
  }
}

/** 警告（SOS、异常） */
export async function warning() {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // 静默
  }
}
