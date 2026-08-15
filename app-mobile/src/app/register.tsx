/**
 * 注册页：手机号 + 密码 + 姓名 + 角色（盲人/亲友/志愿者）。
 * 盲人需选残障类型；注册成功即自动登录并按角色跳转对应端首页。
 */
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { register as apiRegister } from '@/api/auth';
import { errText } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { speak } from '@/services/tts';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';

type RoleKey = 'BLIND' | 'FAMILY' | 'VOLUNTEER';
type DisabilityKey = 'STICK' | 'WHEELCHAIR' | 'GUIDE_DOG';

const ROLE_OPTIONS: { key: RoleKey; label: string; desc: string; color: string }[] = [
  { key: 'BLIND', label: '我是盲人', desc: '需要出行帮助', color: Colors.roleBlind },
  { key: 'FAMILY', label: '我是亲友', desc: '陪伴/关注家人出行', color: Colors.roleFamily },
  { key: 'VOLUNTEER', label: '我是志愿者', desc: '提供陪护服务', color: Colors.roleVolunteer },
];

const DISABILITY_OPTIONS: { key: DisabilityKey; label: string }[] = [
  { key: 'STICK', label: '视障（使用盲杖）' },
  { key: 'WHEELCHAIR', label: '肢体障碍（轮椅）' },
  { key: 'GUIDE_DOG', label: '视障（导盲犬）' },
];

export default function RegisterScreen() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [realName, setRealName] = useState('');
  const [role, setRole] = useState<RoleKey>('BLIND');
  const [disabilityType, setDisabilityType] = useState<DisabilityKey>('STICK');
  const [loading, setLoading] = useState(false);

  const goHome = (r: string) => {
    if (r === 'BLIND') router.replace('/blind');
    else if (r === 'FAMILY') router.replace('/family');
    else if (r === 'VOLUNTEER') router.replace('/volunteer');
  };

  const doRegister = async () => {
    if (!/^1\d{10}$/.test(phone.trim())) {
      speak('请输入 11 位手机号');
      return;
    }
    if (password.length < 6) {
      speak('密码至少 6 位');
      return;
    }
    if (password !== confirm) {
      speak('两次输入的密码不一致');
      return;
    }
    if (!realName.trim()) {
      speak('请输入姓名');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRegister({
        phone: phone.trim(),
        password,
        realName: realName.trim(),
        role,
        disabilityType: role === 'BLIND' ? disabilityType : undefined,
      });
      await setSession(res);
      speak(`注册成功，欢迎，${res.realName}`);
      goHome(res.role);
    } catch (e) {
      const msg = errText(e);
      speak(msg);
      Alert.alert('注册失败', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeScreen>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>注册账号</Text>

        <Text style={styles.label}>手机号</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="11 位手机号"
          placeholderTextColor={Colors.textSecondary}
          keyboardType="phone-pad"
          maxLength={11}
          accessibilityLabel="手机号"
        />

        <Text style={styles.label}>姓名</Text>
        <TextInput
          style={styles.input}
          value={realName}
          onChangeText={setRealName}
          placeholder="真实姓名"
          placeholderTextColor={Colors.textSecondary}
          accessibilityLabel="姓名"
        />

        <Text style={styles.label}>密码</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="至少 6 位"
          placeholderTextColor={Colors.textSecondary}
          secureTextEntry
          accessibilityLabel="密码"
        />

        <Text style={styles.label}>确认密码</Text>
        <TextInput
          style={styles.input}
          value={confirm}
          onChangeText={setConfirm}
          placeholder="再次输入密码"
          placeholderTextColor={Colors.textSecondary}
          secureTextEntry
          accessibilityLabel="确认密码"
        />

        <Text style={styles.label}>我的身份</Text>
        <View style={styles.roleRow}>
          {ROLE_OPTIONS.map((r) => (
            <Pressable
              key={r.key}
              onPress={() => {
                setRole(r.key);
                speak(r.label);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: role === r.key }}
              style={[styles.roleCard, role === r.key && { borderColor: r.color, backgroundColor: r.color + '1a' }]}
            >
              <Text style={[styles.roleLabel, role === r.key && { color: r.color }]}>{r.label}</Text>
              <Text style={styles.roleDesc}>{r.desc}</Text>
            </Pressable>
          ))}
        </View>

        {role === 'BLIND' && (
          <>
            <Text style={styles.label}>残障类型（选一个）</Text>
            <View style={styles.disableWrap}>
              {DISABILITY_OPTIONS.map((d) => (
                <Pressable
                  key={d.key}
                  onPress={() => {
                    setDisabilityType(d.key);
                    speak(d.label);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: disabilityType === d.key }}
                  style={[
                    styles.disableChip,
                    disabilityType === d.key && { borderColor: Colors.primary, backgroundColor: Colors.primary + '1a' },
                  ]}
                >
                  <Text style={[styles.disableText, disabilityType === d.key && { color: Colors.primary, fontWeight: '700' }]}>
                    {d.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <AppButton title="注 册" large onPress={doRegister} loading={loading} style={styles.submitBtn} />

        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Text style={styles.linkText}>已有账号？返回登录</Text>
        </Pressable>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  title: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
    marginVertical: Spacing.lg,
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
  roleRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  roleCard: {
    flex: 1,
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    alignItems: 'center',
    minHeight: 96,
    justifyContent: 'center',
  },
  roleLabel: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  roleDesc: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  disableWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  disableChip: {
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: TouchTarget.min,
    justifyContent: 'center',
  },
  disableText: {
    fontSize: FontSize.md,
    color: Colors.text,
  },
  submitBtn: {
    marginTop: Spacing.xl,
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
});
