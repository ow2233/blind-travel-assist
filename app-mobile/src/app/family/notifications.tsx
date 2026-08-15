/**
 * 亲友端「通知」：薄包装，复用共享 NotificationList。
 * 亲友关注的盲人行程/SOS 告警都会推送到这里。
 */
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { NotificationList } from '@/components/common/NotificationList';

export default function FamilyNotifications() {
  return (
    <SafeScreen>
      <ScreenHeader title="通知" showBack />
      <NotificationList />
    </SafeScreen>
  );
}
