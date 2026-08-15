/**
 * 盲人端「我的」：个人信息 + 全局设置开关 + 退出登录。
 * - 语音识别模式：模拟（键盘）/ 云端（录音，需后端配置百度 key）
 * - 摇一摇紧急求助开关
 * - 全局语音播报开关
 */
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/stores/auth';
import { useAppStore } from '@/stores/app';
import { speak } from '@/services/tts';
import { getCurrentVersion } from '@/utils/app-version';
import { ServerAddressRow } from '@/components/common/ServerAddressRow';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';

const DISABILITY_LABEL: Record<string, string> = {
  STICK: '视障（盲杖）',
  WHEELCHAIR: '肢体障碍（轮椅）',
  GUIDE_DOG: '视障（导盲犬）',
};

export default function Profile() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { asrMode, shakeEnabled, speakEnabled, hydrated, setAsrMode, setShakeEnabled, setSpeakEnabled } = useAppStore();

  return (
    <SafeScreen>
      <ScreenHeader title="我的" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 个人信息 */}
        <View style={styles.card}>
          <View style={styles.avatarBox}>
            <Text style={styles.avatar}>{user?.realName?.charAt(0) ?? '友'}</Text>
          </View>
          <Text style={styles.name}>{user?.realName ?? '未登录'}</Text>
          <Text style={styles.phone}>{user?.phone ?? ''}</Text>
          {user?.disabilityType ? (
            <View style={styles.disBadge}>
              <Text style={styles.disBadgeText}>{DISABILITY_LABEL[user.disabilityType] ?? user.disabilityType}</Text>
            </View>
          ) : null}
        </View>

        {/* 设置 */}
        <Text style={styles.sectionTitle}>设置</Text>
        <View style={styles.settings}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>语音识别模式</Text>
              <Text style={styles.settingDesc}>
                {asrMode === 'cloud' ? '云端识别（需联网）' : '模拟输入（无 key 演示）'}
              </Text>
            </View>
            <View style={styles.modeRow}>
              <Switch
                value={asrMode === 'cloud'}
                disabled={!hydrated}
                onValueChange={async (v) => {
                  const next = v ? 'cloud' : 'mock';
                  await setAsrMode(next);
                  speak(next === 'cloud' ? '已切换云端语音识别' : '已切换模拟语音输入');
                }}
                trackColor={{ true: Colors.primary, false: Colors.border }}
              />
              <Text style={styles.modeLabel}>{asrMode === 'cloud' ? '云端' : '模拟'}</Text>
            </View>
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>摇一摇紧急求助</Text>
              <Text style={styles.settingDesc}>行程中摇动手机触发 SOS</Text>
            </View>
            <Switch
              value={shakeEnabled}
              disabled={!hydrated}
              onValueChange={async (v) => {
                await setShakeEnabled(v);
                speak(v ? '已开启摇一摇求助' : '已关闭摇一摇求助');
              }}
              trackColor={{ true: Colors.primary, false: Colors.border }}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>语音播报</Text>
              <Text style={styles.settingDesc}>全局语音提示开关</Text>
            </View>
            <Switch
              value={speakEnabled}
              disabled={!hydrated}
              onValueChange={async (v) => {
                await setSpeakEnabled(v);
                if (v) speak('已开启语音播报');
              }}
              trackColor={{ true: Colors.primary, false: Colors.border }}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>网络</Text>
        <View style={styles.serverWrap}>
          <ServerAddressRow />
        </View>

        <Text style={styles.sectionTitle}>关于</Text>
        <View style={styles.settings}>
          <Pressable
            onPress={() => router.push('/version')}
            accessibilityRole="button"
            accessibilityLabel="版本信息"
            style={styles.settingRow}
          >
            <View style={styles.settingTextWrap}>
              <Text style={styles.settingTitle}>版本信息</Text>
              <Text style={styles.settingDesc}>查看当前版本与更新说明</Text>
            </View>
            <Text style={styles.versionText}>v{getCurrentVersion()} ›</Text>
          </Pressable>
        </View>

        <AppButton
          title="退出登录"
          variant="outline"
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  avatarBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.textOnPrimary,
  },
  name: {
    marginTop: Spacing.md,
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
  },
  phone: {
    marginTop: Spacing.xs,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  disBadge: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.primary + '1a',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  disBadgeText: {
    fontSize: FontSize.xs,
    color: Colors.primary,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  settings: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    minHeight: TouchTarget.large,
  },
  settingTextWrap: {
    flex: 1,
    marginRight: Spacing.md,
  },
  settingTitle: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
  },
  settingDesc: {
    marginTop: 2,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  modeLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  versionText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  serverWrap: {
    marginBottom: Spacing.lg,
  },
  logoutBtn: {
    minHeight: TouchTarget.large,
  },
});
