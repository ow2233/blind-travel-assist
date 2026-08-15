/**
 * 志愿者端「通知」：薄包装，复用共享 NotificationList。
 */
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { NotificationList } from '@/components/common/NotificationList';

export default function Notifications() {
  return (
    <SafeScreen>
      <ScreenHeader title="通知" showBack />
      <NotificationList />
    </SafeScreen>
  );
}
