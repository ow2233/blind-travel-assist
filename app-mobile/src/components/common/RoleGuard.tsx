/**
 * 角色守卫：仅允许指定角色访问其下路由，否则重定向到登录。
 * 三端复用；新增角色（如未来 ADMIN 移动端）直接加一个 Guard。
 */
import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuthStore } from '@/stores/auth';
import { Colors } from '@/constants/theme';
import type { Role } from '@/types/api';

interface Props {
  role: Role;
  children: React.ReactNode;
}

export function RoleGuard({ role, children }: Props) {
  const isLoading = useAuthStore((s) => s.isLoading);
  const current = useAuthStore((s) => s.user?.role ?? null);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  if (current !== role) {
    return <Redirect href="/login" />;
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
