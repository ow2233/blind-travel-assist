/**
 * 云端 ASR：录音（expo-audio，由根布局 RecorderHost 提供）→ 上传后端 → 百度识别。
 * 提供「按住说话」两步（startRecording / stopRecording）：松手即停即识别；speechToText 保留固定秒数兜底。
 */
import { getRecordingSession, type AsrProvider } from './types';
import { recognizeAudio } from '@/api/asr';

const MAX_RECORD_MS = 6000;

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 开始录音（按住说话用）：返回是否成功；失败不抛错，UI 静默忽略继续播报。 */
async function doStartRecording(): Promise<boolean> {
  const session = getRecordingSession();
  if (!session) return false;
  try {
    return await session.start();
  } catch {
    return false;
  }
}

/** 停止录音并识别（按住说话用）：返回文字；没听清抛错由 UI 提示。 */
async function doStopRecording(): Promise<string> {
  const session = getRecordingSession();
  if (!session) throw new Error('录音服务未就绪');
  const uri = await session.stop();
  const res = await recognizeAudio(uri);
  const text = (res.text || '').trim();
  if (!text) throw new Error('没有听清，请重试');
  return text;
}

export const CloudAsrProvider: AsrProvider = {
  name: 'cloud',

  async isAvailable() {
    return !!getRecordingSession();
  },

  /** 按住说话：按下开始录音，松手时 UI 调用 stopRecording() 停止并识别 */
  async startRecording() {
    return doStartRecording();
  },

  async stopRecording() {
    return doStopRecording();
  },

  /** 完整流程（自动录音固定时长）：保留给旧入口/兜底；按住说话走 start/stop 两步 */
  async speechToText() {
    const started = await doStartRecording();
    if (!started) {
      throw new Error('无法使用麦克风，请检查权限');
    }
    try {
      await delay(MAX_RECORD_MS);
      return await doStopRecording();
    } catch (e) {
      // 确保异常时也停止录音
      try {
        await getRecordingSession()?.stop();
      } catch {
        // ignore
      }
      throw e;
    }
    // 注意：不再在 finally 里 speak。向导步骤会自己播报下一句；
    // 这里的额外 speak 会和向导播报叠加、反复切换 audio mode，真机上易导致灰屏崩溃。
  },
};
