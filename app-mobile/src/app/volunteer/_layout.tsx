/**
 * 志愿者端路由守卫。
 */
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/common/RoleGuard';

export default function VolunteerLayout() {
  return (
    <RoleGuard role="VOLUNTEER">
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </RoleGuard>
  );
}
