/**
 * 导航播报格式化：把高德路线 steps 转成适合 TTS 朗读的短句。
 * 原则（与《AI输出约束规范》一致）：语音不可扫读，多一字=多一秒等待。
 * - 短句、结论在前
 * - 过滤"到达目的地"等收尾步
 * - 每句 ≤ 20 字
 */

import type { RouteStep } from '@/types/api';

function distText(meters: number): string {
  if (meters <= 0) return '';
  if (meters < 100) return `${Math.max(1, Math.round(meters))}米`;
  return `${Math.round(meters / 10) * 10}米`;
}

/**
 * 单步 → 播报句。
 * 高德 instruction 形如："沿王府井大街向东北步行120米""左转"。
 * 我们在其后补充距离信息，并去掉过长的冗余。
 */
export function stepToSpeech(step: RouteStep): string {
  const inst = step.instruction.trim().replace(/[，。]+$/, '');
  const d = distText(step.distance);
  if (!d) return inst;
  // instruction 已含距离则不再追加
  if (inst.includes('米')) return inst;
  // 追加距离并限制长度
  const joined = `${inst}，${d}`;
  return joined.length > 24 ? inst : joined;
}

/** 整段路线 → 播报列表（含首条"出发"提示、末条"到达"提示） */
export function routeToSpeech(steps: RouteStep[]): string[] {
  if (!steps || steps.length === 0) return ['路线规划失败，请稍后再试'];
  const out: string[] = ['导航开始'];
  for (const s of steps) {
    const inst = s.instruction.trim();
    if (/到达目的地|到达终点|目的地/.test(inst)) {
      out.push('即将到达目的地');
      continue;
    }
    out.push(stepToSpeech(s));
  }
  // 限制总条数，避免语音过长
  return out.slice(0, 12);
}
