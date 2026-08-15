/**
 * ASR provider 工厂：按 appStore.asrMode 返回 mock/cloud 单例。
 * 新增厂商（讯飞/本地）在此注册即可。
 */
import type { AsrProvider } from './types';
import { MockAsrProvider } from './mock';
import { CloudAsrProvider } from './cloud';
import { useAppStore } from '@/stores/app';

const providers: Record<string, AsrProvider> = {
  mock: MockAsrProvider,
  cloud: CloudAsrProvider,
};

/** 获取当前应使用的 ASR provider */
export function getAsrProvider(): AsrProvider {
  const mode = useAppStore.getState().asrMode;
  return providers[mode] ?? MockAsrProvider;
}
