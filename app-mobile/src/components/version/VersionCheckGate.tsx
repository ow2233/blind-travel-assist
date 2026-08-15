/**
 * 全局版本检查（挂在根布局，App 启动时运行一次）：
 * - required 强制重装 → 全屏阻断 Modal，仅可「立即更新」（无下载地址时降级为可关闭提示）
 * - optional 可选补丁 → 普通 Alert，可取消
 * - maintenance 维护态 → 普通 Alert，提示后继续使用
 * 同一次启动只检查一次（session 级标志），后端不可达时静默跳过。
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { initApiBaseUrl } from '@/api/client';
import { getAppVersion } from '@/api/version';
import { decideUpdate, getCurrentVersion, type UpdateDecision } from '@/utils/app-version';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';

let checkedThisSession = false;

export function VersionCheckGate() {
  const [decision, setDecision] = useState<UpdateDecision | null>(null);
  const startedRef = useRef(false);

  // 启动检查一次
  useEffect(() => {
    if (startedRef.current || checkedThisSession) return;
    startedRef.current = true;
    checkedThisSession = true;
    (async () => {
      try {
        // 先恢复用户自定义的服务器地址，再查版本（避免打到默认地址）
        await initApiBaseUrl();
        const remote = await getAppVersion();
        setDecision(decideUpdate(getCurrentVersion(), remote));
      } catch {
        // 后端不可达 / 未配置 → 静默跳过，不影响使用
      }
    })();
  }, []);

  // optional / maintenance → 普通 Alert（可关闭）；none/required → 不弹（required 走下方 Modal）
  useEffect(() => {
    if (!decision || decision.kind === 'none' || decision.kind === 'required') return;
    const info = decision.info;
    const isMaintenance = decision.kind === 'maintenance';

    if (isMaintenance) {
      Alert.alert('系统维护中', info.releaseNotes?.trim() || '系统正在维护，部分功能可能暂时不可用。', [
        { text: '知道了' },
      ]);
    } else {
      const doUpdate = () => {
        if (info.downloadUrl) Linking.openURL(info.downloadUrl).catch(() => {});
      };
      Alert.alert(
        `发现新版本 ${info.version}`,
        info.releaseNotes?.trim() || '建议更新以获得更好体验。',
        info.downloadUrl
          ? [
              { text: '稍后', style: 'cancel' },
              { text: '立即更新', onPress: doUpdate },
            ]
          : [{ text: '知道了' }]
      );
    }
    setDecision(null);
  }, [decision]);

  // required：全屏阻断（Android 返回键无效）
  if (!decision || decision.kind !== 'required') return null;
  const info = decision.info;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.icon}>⬆️</Text>
          <Text style={styles.title}>需要更新到 {info.version}</Text>
          {info.releaseNotes?.trim() ? (
            <Text style={styles.notes}>{info.releaseNotes.trim()}</Text>
          ) : null}
          {info.minVersion ? (
            <Text style={styles.meta}>当前版本低于最低支持版本（{info.minVersion}），请重装新版 App。</Text>
          ) : (
            <Text style={styles.meta}>此版本为重要更新，安装新版后即可继续使用。</Text>
          )}
          {info.downloadUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="立即更新"
              onPress={() => Linking.openURL(info.downloadUrl!).catch(() => {})}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.primaryBtnText}>立即更新</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="知道了"
              onPress={() => setDecision(null)}
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.primaryBtnText}>知道了</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  icon: {
    fontSize: 44,
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  notes: {
    marginTop: Spacing.md,
    fontSize: FontSize.sm,
    color: Colors.text,
    lineHeight: FontSize.sm + 8,
    textAlign: 'center',
  },
  meta: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: FontSize.sm + 6,
  },
  primaryBtn: {
    marginTop: Spacing.xl,
    alignSelf: 'stretch',
    minHeight: TouchTarget.large,
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
});
