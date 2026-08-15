/**
 * 亲友端路由守卫。
 */
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/common/RoleGuard';

export default function FamilyLayout() {
  return (
    <RoleGuard role="FAMILY">
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </RoleGuard>
  );
}
