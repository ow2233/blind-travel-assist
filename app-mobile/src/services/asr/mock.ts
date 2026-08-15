/**
 * 模拟 ASR：弹出文本输入对话框（由根布局注册），返回用户输入。
 * 用于无 key 演示、答辩保底、自动化演示。
 */
import { getTextInputDialog, type AsrProvider } from './types';

export const MockAsrProvider: AsrProvider = {
  name: 'mock',

  async isAvailable() {
    return true;
  },

  async speechToText() {
    const open = getTextInputDialog();
    if (!open) {
      throw new Error('未注册文本输入对话框');
    }
    return open();
  },
};
