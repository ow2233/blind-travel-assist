/**
 * 亲友端「绑定盲人」：输入盲人手机号 + 选择关系。
 * 成功后回到首页（列表自动刷新）。
 */
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { createBinding } from '@/api/family';
import { errText } from '@/api/client';
import { speak } from '@/services/tts';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

const RELATIONS = ['SPOUSE', 'PARENT', 'CHILD', 'SIBLING', 'FRIEND'];
const RELATION_LABEL: Record<string, string> = {
  SPOUSE: '配偶',
  PARENT: '父母',
  CHILD: '子女',
  SIBLING: '兄弟姐妹',
  FRIEND: '朋友',
};

export default function BindBlind() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('SPOUSE');
  const [loading, setLoading] = useState(false);

  const doBind = async () => {
    if (!/^1\d{10}$/.test(phone.trim())) {
      speak('请输入盲人 11 位手机号');
      return;
    }
    setLoading(true);
    try {
      const b = await createBinding({ blindPhone: phone.trim(), relation });
      const waiting = b.status === 'PENDING';
      const title = waiting ? '已发送申请' : '绑定成功';
      const msg = waiting
        ? `已向 ${b.realName} 发送绑定申请，对方确认后你才能查看行程和位置`
        : `已绑定 ${b.realName}`;
      speak(waiting ? `已向${b.realName}发送绑定申请，等待对方确认` : `已绑定${b.realName}`);
      Alert.alert(title, msg, [{ text: '好的', onPress: () => router.back() }]);
    } catch (e) {
      const msg = errText(e);
      speak(msg);
      Alert.alert('绑定失败', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeScreen>
      <ScreenHeader title="绑定盲人" showBack />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>盲人手机号</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="11 位手机号"
          placeholderTextColor={Colors.textSecondary}
          keyboardType="phone-pad"
          maxLength={11}
          accessibilityLabel="盲人手机号"
        />

        <Text style={styles.label}>与我的关系</Text>
        <View style={styles.relationRow}>
          {RELATIONS.map((r) => (
            <Pressable
              key={r}
              onPress={() => {
                setRelation(r);
                speak(RELATION_LABEL[r]);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: relation === r }}
              style={[styles.relationChip, relation === r && styles.relationChipActive]}
            >
              <Text style={[styles.relationText, relation === r && styles.relationTextActive]}>
                {RELATION_LABEL[r]}
              </Text>
            </Pressable>
          ))}
        </View>

        <AppButton
          title={loading ? '提交中…' : '发送绑定申请'}
          large
          loading={loading}
          onPress={doBind}
          style={styles.submit}
        />
        <Text style={styles.hint}>
          对方在盲人端确认后，你才能查看出行进度、实时位置与紧急求助信息
        </Text>
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  label: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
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
  relationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  relationChip: {
    borderWidth: 2,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.card,
    minWidth: '30%',
    alignItems: 'center',
  },
  relationChipActive: {
    borderColor: Colors.roleFamily,
    backgroundColor: Colors.roleFamily + '1a',
  },
  relationText: {
    fontSize: FontSize.md,
    color: Colors.text,
  },
  relationTextActive: {
    color: Colors.roleFamily,
    fontWeight: '700',
  },
  submit: {
    marginTop: Spacing.xl,
  },
  hint: {
    marginTop: Spacing.md,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: FontSize.md,
  },
});
