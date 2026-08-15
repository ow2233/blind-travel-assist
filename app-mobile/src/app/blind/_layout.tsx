/**
 * 盲人端路由守卫。
 * 挂载 useLocationReporter：有进行中行程时自动上报位置（亲友端实时跟随）。
 */
import { Stack } from 'expo-router';
import { RoleGuard } from '@/components/common/RoleGuard';
import { useLocationReporter } from '@/hooks/useLocationReporter';
import { useArrivalAsk } from '@/services/arrival';
import { TripProgressAnnouncer } from '@/components/blind/TripProgressAnnouncer';

function LocationReporter() {
  useLocationReporter();
  return null;
}

/** 从高德返回前台时自动确认到达（语音向导建单 + 跳高德方案的回环） */
function ArrivalAsker() {
  useArrivalAsk();
  return null;
}

export default function BlindLayout() {
  return (
    <RoleGuard role="BLIND">
      <LocationReporter />
      <ArrivalAsker />
      <TripProgressAnnouncer />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
    </RoleGuard>
  );
}
