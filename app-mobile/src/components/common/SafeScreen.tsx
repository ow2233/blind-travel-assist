/**
 * 安全区屏幕容器：统一背景色 + 内边距。
 */
import { StyleSheet, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '@/constants/theme';

export function SafeScreen({ style, children, ...rest }: ViewProps) {
  return (
    <SafeAreaView style={[styles.safe, style]} edges={['top', 'left', 'right']} {...rest}>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
});
