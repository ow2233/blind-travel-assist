/**
 * 页面头部：大标题 + 返回按钮 + 可选右侧元素。
 * 大字号、无障碍朗读标题。
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors, FontSize, Spacing, TouchTarget } from '@/constants/theme';

interface Props {
  title: string;
  showBack?: boolean;
  right?: React.ReactNode;
  onBack?: () => void;
}

export function ScreenHeader({ title, showBack, right, onBack }: Props) {
  const router = useRouter();
  const handleBack = onBack ?? (() => router.back());

  return (
    <View style={styles.row} accessibilityRole="header">
      {showBack ? (
        <Pressable
          onPress={handleBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="返回"
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    marginBottom: Spacing.sm,
  },
  back: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    justifyContent: 'center',
  },
  backText: {
    fontSize: FontSize.xl,
    color: Colors.primary,
    lineHeight: FontSize.xl,
    fontWeight: '600',
  },
  title: {
    flex: 1,
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  right: {
    width: TouchTarget.min,
    alignItems: 'flex-end',
  },
});
