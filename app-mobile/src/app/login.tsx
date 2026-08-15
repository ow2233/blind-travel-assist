/**
 * 登录页：用户名/手机号 + 密码。
 * 成功后按角色跳转对应端首页；管理员提示使用网页端。
 */
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { login as apiLogin } from '@/api/auth';
import { errText } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ServerAddressRow } from '@/components/common/ServerAddressRow';
import { speak } from '@/services/tts';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export default function LoginScreen() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const goHome = (role: string) => {
    if (role === 'BLIND') router.replace('/blind');
    else if (role === 'FAMILY') router.replace('/family');
    else if (role === 'VOLUNTEER') router.replace('/volunteer');
  };

  const doLogin = async () => {
    if (!account.trim() || !password) {
      speak('请输入账号和密码');
      return;
    }
    setLoading(true);
    try {
      const res = await apiLogin({ account: account.trim(), password });
      if (res.role === 'ADMIN') {
        Alert.alert('提示', '管理员请使用电脑端后台登录');
        return;
      }
      await setSession(res);
      speak(`登录成功，欢迎，${res.realName}`);
      goHome(res.role);
    } catch (e) {
      const msg = errText(e);
      speak(msg);
      Alert.alert('登录失败', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeScreen>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.appName}>无障碍出行助手</Text>
          <Text style={styles.slogan}>帮你完成出门要办的事</Text>
        </View>

        <Text style={styles.label}>账号（用户名或手机号）</Text>
        <TextInput
          style={styles.input}
          value={account}
          onChangeText={setAccount}
          placeholder="例如：wangfang"
          placeholderTextColor={Colors.textSecondary}
          autoCapitalize="none"
          accessibilityLabel="账号"
        />

        <Text style={styles.label}>密码</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="请输入密码"
          placeholderTextColor={Colors.textSecondary}
          secureTextEntry
          accessibilityLabel="密码"
        />

        <AppButton title="登 录" large onPress={doLogin} loading={loading} style={styles.loginBtn} />

        <Pressable
          onPress={() => router.push('/register')}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Text style={styles.linkText}>没有账号？立即注册</Text>
        </Pressable>

        <View style={styles.demoBox}>
          <Text style={styles.demoTitle}>演示账号（密码统一 admin123）</Text>
          <Text style={styles.demoLine}>盲人：wangfang　亲友：chenjing　志愿者：zhaoli</Text>
        </View>

        {/* 登录前可改服务器地址，避免后端地址变化时无法登录（应急入口） */}
        <View style={styles.serverRow}>
          <ServerAddressRow />
        </View>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  hero: {
    alignItems: 'center',
    marginVertical: Spacing.xl,
  },
  appName: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.primary,
  },
  slogan: {
    marginTop: Spacing.sm,
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  label: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: FontSize.md,
    color: Colors.text,
    minHeight: 58,
  },
  loginBtn: {
    marginTop: Spacing.lg,
  },
  link: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  linkText: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '600',
  },
  demoBox: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  demoTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  demoLine: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: FontSize.md + 4,
  },
  serverRow: {
    marginTop: Spacing.md,
  },
});
