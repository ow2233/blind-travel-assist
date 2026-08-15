/**
 * 入口分发：等待 auth 恢复完成后按角色跳转。
 */
import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuthStore } from '@/stores/auth';
import { Colors } from '@/constants/theme';

export default function Index() {
  const isLoading = useAuthStore((s) => s.isLoading);
  const role = useAuthStore((s) => s.user?.role ?? null);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (role === 'BLIND') return <Redirect href="/blind" />;
  if (role === 'FAMILY') return <Redirect href="/family" />;
  if (role === 'VOLUNTEER') return <Redirect href="/volunteer" />;
  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
