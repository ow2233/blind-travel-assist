/**
 * SOS 求助 + 录音存证接口。
 * 后端对应（Phase 1.3 / Phase 2 模块 B-2）：
 * - POST /api/v1/trips/{tripId}/sos              触发求助
 * - POST /api/v1/trips/{tripId}/sos/audio        上传录音（multipart）
 * - GET  /api/v1/trips/{tripId}/sos/audio/meta   查询录音元信息
 * - GET  /api/v1/trips/{tripId}/sos/audio        下载录音（流式）
 */
import { File, Paths } from 'expo-file-system';
import { client, getApiBaseUrl, unwrap } from './client';
import { useAuthStore } from '@/stores/auth';
import type { SosAudioMeta, Trip } from '@/types/api';

export interface SosPayload {
  /** 当前定位（WGS-84），后端入库前由后端/前端转 GCJ-02 均可，此处传原始定位 */
  lng?: number;
  lat?: number;
  remark?: string;
}

export async function triggerSos(tripId: number, payload?: SosPayload): Promise<Trip> {
  return unwrap(await client.post(`/trips/${tripId}/sos`, payload ?? {}));
}

/** 上传 SOS 录音（multipart 字段 audio，仅盲人本人可上传） */
export async function uploadSosAudio(tripId: number, uri: string, durationMs?: number): Promise<void> {
  const form = new FormData();
  // react-native 的 FormData 文件对象：{ uri, name, type }
  form.append('audio', {
    uri,
    name: 'sos-audio.m4a',
    type: 'audio/mp4',
  } as unknown as Blob);
  return unwrap(
    await client.post(`/trips/${tripId}/sos/audio`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params: durationMs ? { durationMs } : {},
    })
  );
}

/** 查询录音元信息 */
export async function getSosAudioMeta(tripId: number): Promise<SosAudioMeta> {
  return unwrap(await client.get(`/trips/${tripId}/sos/audio/meta`));
}

/**
 * 下载录音到本地缓存并返回本地文件 uri（供 expo-audio 播放）。
 * 接口需要 JWT，因此不能直接用 <audio src> 或裸 URL —— 用 expo-file-system 带 header 下载。
 */
export async function downloadSosAudio(tripId: number): Promise<string> {
  const token = useAuthStore.getState().accessToken;
  const url = `${getApiBaseUrl()}/trips/${tripId}/sos/audio`;
  const dest = new File(Paths.cache, `sos-${tripId}.m4a`);
  const file = await File.downloadFileAsync(url, dest, {
    idempotent: true,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return file.uri;
}
