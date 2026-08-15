/**
 * 「服务器地址」设置行（自包含卡片 + 编辑弹窗）。
 * 点击弹出输入框 → 保存后立即生效并持久化。
 * 用于实体 App 部署后改后端地址（换局域网/上公网），免重新打包。
 */
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getApiBaseUrl, setApiBaseUrl } from '@/api/client';
import { speak } from '@/services/tts';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

/** 取主机部分用于展示（避免整条 URL 过长） */
function hostOf(url: string): string {
  try {
    return url.replace(/^https?:\/\//, '').split('/')[0];
  } catch {
    return url;
  }
}

export function ServerAddressRow() {
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const open = () => {
    setDraft(getApiBaseUrl());
    setVisible(true);
  };

  const close = () => setVisible(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const ok = await setApiBaseUrl(draft);
    setSaving(false);
    setVisible(false);
    if (ok) {
      speak('服务器地址已更新');
    } else {
      speak('地址格式不正确');
    }
  };

  return (
    <>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`服务器地址，${hostOf(getApiBaseUrl())}，点击修改`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      >
        <View style={styles.textWrap}>
          <Text style={styles.title}>服务器地址</Text>
          <Text style={styles.desc} numberOfLines={1}>
            {hostOf(getApiBaseUrl())}
          </Text>
        </View>
        <Text style={styles.edit}>✎ 修改</Text>
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.modalTitle} accessibilityRole="header">
              服务器地址
            </Text>
            <Text style={styles.modalHint}>后端接口地址，例如 http://192.168.5.24:8080/api/v1</Text>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              keyboardType="url"
              placeholder="http://192.168.5.24:8080/api/v1"
              placeholderTextColor={Colors.textSecondary}
              accessibilityLabel="服务器地址输入框"
            />
            <View style={styles.rowBtns}>
              <Pressable
                style={({ pressed }) => [styles.btn, styles.btnCancel, pressed && { opacity: 0.8 }]}
                onPress={close}
                accessibilityRole="button"
              >
                <Text style={[styles.btnText, { color: Colors.text }]}>取消</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.btn, styles.btnOk, pressed && { opacity: 0.8 }]}
                onPress={save}
                accessibilityRole="button"
              >
                <Text style={[styles.btnText, { color: Colors.textOnPrimary }]}>
                  {saving ? '保存中…' : '保存'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 64,
  },
  textWrap: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  desc: {
    marginTop: 2,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  edit: {
    fontSize: FontSize.sm,
    color: Colors.primary,
    fontWeight: '600',
  },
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
  modalTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  modalHint: {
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
  rowBtns: {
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
});
