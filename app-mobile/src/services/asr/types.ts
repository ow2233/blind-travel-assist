/**
 * ASR 可插拔接口。
 * - mock：键盘输入对话框（答辩/无 key 保底）
 * - cloud：真实录音 → 后端百度识别
 * 新增厂商（讯飞/本地）只需新增一个 Provider 并注册到 index.ts。
 */

export interface AsrProvider {
  readonly name: 'mock' | 'cloud';
  /** 当前环境是否可用 */
  isAvailable(): Promise<boolean>;
  /** 完整"获取用户语音→文字"流程，UI 层只调用这一个方法 */
  speechToText(): Promise<string>;
  /** 按住说话：开始录音（仅 cloud 实现；mock 无此方法，调用返回 undefined） */
  startRecording?(): Promise<boolean>;
  /** 按住说话：停止录音并识别，返回文字（仅 cloud 实现） */
  stopRecording?(): Promise<string>;
}

/**
 * UI 注入：mock 模式需要一个全局文本输入对话框。
 * 由根布局挂载的 <TextInputDialog> 调用 registerTextInputDialog 注册。
 */
export type TextInputDialog = () => Promise<string>;

/**
 * UI 注入：cloud 模式需要录音宿主（expo-audio 的 useAudioRecorder 只能在组件内使用）。
 * 由根布局挂载的 <RecorderHost> 注册。
 */
export interface RecordingSession {
  start(): Promise<boolean>;
  /** 返回录音文件 uri（m4a） */
  stop(): Promise<string>;
}

let textInputDialog: TextInputDialog | null = null;
let recordingSession: RecordingSession | null = null;

export function registerTextInputDialog(fn: TextInputDialog | null) {
  textInputDialog = fn;
}
export function registerRecordingSession(session: RecordingSession | null) {
  recordingSession = session;
}
export function getTextInputDialog(): TextInputDialog | null {
  return textInputDialog;
}
export function getRecordingSession(): RecordingSession | null {
  return recordingSession;
}
