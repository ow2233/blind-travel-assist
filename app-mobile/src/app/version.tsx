/**
 * 版本信息页：当前版本 + 最新发布版本 + 更新说明 + 手动检查更新。
 * 三态说明：可选更新（小补丁）/ 强制更新（大版本请重装）/ 维护态。
 */
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getAppVersion, type AppVersionInfo } from '@/api/version';
import { decideUpdate, getCurrentVersion } from '@/utils/app-version';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';

const UPDATE_TYPE_LABEL: Record<string, { label: string; color: string }> = {
  optional: { label: '可选更新 · 小补丁', color: Colors.success },
  required: { label: '强制更新 · 请重装', color: Colors.danger },
  maintenance: { label: '维护态', color: Colors.warning },
};

export default function VersionPage() {
  const current = getCurrentVersion();
  const [remote, setRemote] = useState<AppVersionInfo | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRemote(await getAppVersion());
    } catch {
      // 失败保持现状
    } finally {
      setLoading(false);
    }
  }, []);

  const checkUpdate = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getAppVersion();
      setRemote(r);
      const d = decideUpdate(current, r);
      if (d.kind === 'none') {
        Alert.alert('已是最新版本', `当前版本 ${current} 已经是最新版本。`);
        return;
      }
      const info = d.info;
      if (d.kind === 'maintenance') {
        Alert.alert('系统维护中', info.releaseNotes?.trim() || '系统正在维护，请稍后再试。', [
          { text: '知道了' },
        ]);
        return;
      }
      const doUpdate = () => {
        if (info.downloadUrl) Linking.openURL(info.downloadUrl).catch(() => {});
      };
      const buttons =
        info.downloadUrl && d.kind === 'optional'
          ? [
              { text: '稍后', style: 'cancel' as const },
              { text: '立即更新', onPress: doUpdate },
            ]
          : [{ text: info.downloadUrl ? '立即更新' : '知道了', onPress: doUpdate }];
      Alert.alert(
        d.kind === 'required' ? `需要更新到 ${info.version}` : `发现新版本 ${info.version}`,
        info.releaseNotes?.trim() || '建议更新以获得更好体验。',
        buttons
      );
    } catch {
      Alert.alert('检查失败', '无法连接服务器，请稍后再试。');
    } finally {
      setLoading(false);
    }
  }, [current]);

  const type = remote ? UPDATE_TYPE_LABEL[remote.updateType] : null;
  const hasUpdate = remote && decideUpdate(current, remote).kind !== 'none';

  return (
    <SafeScreen>
      <ScreenHeader title="版本信息" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.logoBox}>
          <Text style={styles.logoEmoji}>🦯</Text>
          <Text style={styles.appName}>盲人出行协助平台</Text>
          <Text style={styles.appDesc}>语音管家 · 亲友跟随 · 志愿者陪护</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>当前版本</Text>
            <Text style={styles.rowValue}>v{current}</Text>
          </View>
          {remote ? (
            <>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text style={styles.rowLabel}>最新版本</Text>
                <Text style={styles.rowValue}>v{remote.version}</Text>
              </View>
              {type && (
                <View style={[styles.badge, { backgroundColor: type.color + '1a' }]}>
                  <Text style={[styles.badgeText, { color: type.color }]}>{type.label}</Text>
                </View>
              )}
              {remote.minVersion ? (
                <Text style={styles.minText}>最低支持版本：v{remote.minVersion}</Text>
              ) : null}
            </>
          ) : (
            <>
              <View style={styles.divider} />
              <View style={styles.row}>
                <Text style={styles.rowLabel}>最新版本</Text>
                <Text style={styles.rowValue}>{loading ? '查询中…' : '—'}</Text>
              </View>
            </>
          )}
        </View>

        {remote?.releaseNotes?.trim() ? (
          <View style={styles.notesCard}>
            <Text style={styles.notesTitle}>更新说明</Text>
            <Text style={styles.notesBody}>{remote.releaseNotes.trim()}</Text>
          </View>
        ) : null}

        {!remote && !loading ? (
          <Pressable
            onPress={load}
            accessibilityRole="button"
            accessibilityLabel="加载最新版本信息"
            style={styles.loadHint}
          >
            <Text style={styles.loadHintText}>点击加载最新版本信息</Text>
          </Pressable>
        ) : null}

        <AppButton
          title={hasUpdate ? '立即更新' : '检查更新'}
          large
          onPress={checkUpdate}
          loading={loading}
          style={styles.checkBtn}
        />

        <Text style={styles.tip}>
          小更新（可选补丁）不影响使用；大更新（强制）需要重新安装新版 App。请留意发布说明。
        </Text>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  logoBox: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  logoEmoji: {
    fontSize: 52,
  },
  appName: {
    marginTop: Spacing.md,
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
  },
  appDesc: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  rowLabel: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  rowValue: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    marginTop: Spacing.sm,
  },
  badgeText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  minText: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  notesCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  notesTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  notesBody: {
    fontSize: FontSize.sm,
    color: Colors.text,
    lineHeight: FontSize.sm + 8,
  },
  loadHint: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginBottom: Spacing.sm,
  },
  loadHintText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
  },
  checkBtn: {
    minHeight: TouchTarget.large,
  },
  tip: {
    marginTop: Spacing.md,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: FontSize.sm + 4,
  },
});
