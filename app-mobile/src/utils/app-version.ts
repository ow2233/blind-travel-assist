/**
 * 版本概念工具：语义化比较 + 更新决策。
 * - 小更新（patch/optional）= 可选补丁，弹窗可取消
 * - 大更新（major/minor/required）= 强制重装，弹窗不可取消
 * - 低于后端 minVersion = 强制更新
 * - maintenance = 维护态提示
 */
import Constants from 'expo-constants';
import type { AppVersionInfo } from '@/api/version';

export type UpdateDecision =
  | { kind: 'none' }
  | { kind: 'maintenance'; info: AppVersionInfo }
  | { kind: 'optional'; info: AppVersionInfo }
  | { kind: 'required'; info: AppVersionInfo };

/**
 * 语义化版本比较：a<b → -1，a==b → 0，a>b → 1。
 * 兼容 "1" / "1.2" / "1.2.3"（缺位按 0 补齐）。
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.trim().split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.trim().split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** 本地安装版本（读 app.json 的 version） */
export function getCurrentVersion(): string {
  return Constants.expoConfig?.version ?? '1.0.0';
}

/**
 * 更新决策：优先 maintenance，其次 minVersion 强制，再按 updateType 分 optional/required。
 */
export function decideUpdate(
  local: string,
  remote: AppVersionInfo | null | undefined
): UpdateDecision {
  if (!remote || !remote.version) return { kind: 'none' };
  if (remote.updateType === 'maintenance') return { kind: 'maintenance', info: remote };
  if (remote.minVersion && compareVersions(local, remote.minVersion) < 0) {
    return { kind: 'required', info: remote };
  }
  if (compareVersions(local, remote.version) < 0) {
    return remote.updateType === 'required'
      ? { kind: 'required', info: remote }
      : { kind: 'optional', info: remote };
  }
  return { kind: 'none' };
}
