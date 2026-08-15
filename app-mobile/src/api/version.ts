/**
 * App 版本检查接口（公开，无需登录）。
 * 后端对应：GET /api/v1/app/version（版本管理，Phase 1.3）
 */
import { client, unwrap } from './client';

/** 后端发布版本信息 */
export interface AppVersionInfo {
  version: string;
  /** optional=可选补丁 / required=强制重装 / maintenance=维护态 */
  updateType: 'optional' | 'required' | 'maintenance';
  /** 最低可运行版本（低于则强制更新） */
  minVersion?: string | null;
  releaseNotes?: string | null;
  downloadUrl?: string | null;
}

/** 当前发布版本；后端未配置时返回 null */
export async function getAppVersion(): Promise<AppVersionInfo | null> {
  return unwrap<AppVersionInfo | null>(await client.get('/app/version'));
}
