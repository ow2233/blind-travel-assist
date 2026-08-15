/**
 * 录音宿主：把 expo-audio 的 useAudioRecorder（仅限组件内）通过注册机制暴露给 CloudAsrProvider。
 * 挂载在根布局。
 */
import { useEffect } from 'react';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import { registerRecordingSession, type RecordingSession } from '@/services/asr/types';
import { stopSpeaking } from '@/services/tts';

export function RecorderHost() {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    // 百度短语音识别（标准版 server_api）只认 16kHz 单声道 m4a；
    // HIGH_QUALITY 默认 44.1kHz 双声道会被百度拒识（err 3301「暂不支持语音采样」）
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 64000,
  });

  useEffect(() => {
    const session: RecordingSession = {
      async start() {
        try {
          // 录音前先停 TTS：Android 上播放(TextToSpeech)与录音(AudioRecord)抢占音频设备，
          // 是高概率灰屏崩溃源。await 确保 TTS 真正停止后再切录音模式。
          await stopSpeaking();
          // 留一小段缓冲让 native 音频引擎彻底释放，避免与录音初始化竞争
          await new Promise((r) => setTimeout(r, 120));
          const perm = await AudioModule.getRecordingPermissionsAsync();
          if (!perm.granted) {
            // 不在此处 request：现场弹框会与音频焦点冲突（MIUI 灰屏源）。
            // 权限已在挂载时预热过；若仍无权限，交由上层提示用户去系统设置开启。
            return false;
          }
          await AudioModule.setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: true,
          });
          await recorder.prepareToRecordAsync();
          recorder.record();
          return true;
        } catch {
          return false;
        }
      },
      async stop() {
        await recorder.stop();
        const uri = recorder.uri ?? '';
        // 先把文件交给识别，音频模式切回可在后台做，少卡 100ms+
        void AudioModule.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
        return uri;
      },
    };
    registerRecordingSession(session);
    return () => registerRecordingSession(null);
  }, [recorder]);

  return null;
}
