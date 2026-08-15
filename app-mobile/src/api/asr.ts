/**
 * 语音识别代理接口。
 * 后端对应：POST /api/v1/asr（Phase 1.3 新增，百度短语音识别）
 */
import { client, unwrap } from './client';
import type { AsrResponse } from '@/types/api';

/**
 * multipart 上传录音文件。
 * @param uri 本地录音文件 uri（expo-audio 产出 m4a）
 */
export async function recognizeAudio(uri: string): Promise<AsrResponse> {
  const form = new FormData();
  // react-native 的 FormData 文件对象：{ uri, name, type }
  form.append('audio', {
    uri,
    name: 'audio.m4a',
    type: 'audio/mp4',
  } as unknown as Blob);
  return unwrap(await client.post('/asr', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }));
}
