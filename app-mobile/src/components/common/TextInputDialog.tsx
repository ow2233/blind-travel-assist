/**
 * 全局文本输入对话框：Mock ASR 用。
 * 挂载在根布局，注册 TextInputDialog；任何页面调用 getAsrProvider().speechToText() 都会弹出。
 * 大字号、明确按钮、无障碍朗读提示。
 */
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { registerTextInputDialog } from '@/services/asr/types';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export function TextInputDialog() {
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState('');
  const resolverRef = useRef<((value: string) => void) | null>(null);

  useEffect(() => {
    registerTextInputDialog(() => {
      setText('');
      setVisible(true);
      return new Promise<string>((resolve) => {
        resolverRef.current = resolve;
      });
    });
    return () => registerTextInputDialog(null);
  }, []);

  const close = (value: string) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setVisible(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => close('')}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            语音模式演示
          </Text>
          <Text style={styles.hint}>请在此输入你想说的话（真实语音识别将在配置 Key 后启用）</Text>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            autoFocus
            placeholder="例如：去北京协和医院"
            placeholderTextColor={Colors.textSecondary}
            accessibilityLabel="语音输入内容"
          />
          <View style={styles.row}>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnCancel, pressed && styles.pressed]}
              onPress={() => close('')}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: Colors.text }]}>取消</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.btn, styles.btnOk, pressed && styles.pressed]}
              onPress={() => close(text.trim())}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, { color: Colors.textOnPrimary }]}>确认</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  title: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  hint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: FontSize.md,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  btn: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
  },
  btnCancel: {
    backgroundColor: Colors.bg,
  },
  btnOk: {
    backgroundColor: Colors.primary,
  },
  btnText: {
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
