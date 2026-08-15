/**
 * 根布局：
 * - 启动时恢复 auth（secure-store）与 app 配置，完成后隐藏 Splash
 * - 挂载全局 TextInputDialog（Mock ASR 输入）与 RecorderHost（Cloud ASR 录音）
 * - 路由按端分组：/blind、/family、/volunteer，各自守卫
 */
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useAuthStore } from '@/stores/auth';
import { useAppStore } from '@/stores/app';
import { TextInputDialog } from '@/components/common/TextInputDialog';
import { RecorderHost } from '@/components/common/RecorderHost';
import { PermissionWarmup } from '@/components/common/PermissionWarmup';
import { VersionCheckGate } from '@/components/version/VersionCheckGate';
import { initApiBaseUrl } from '@/api/client';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydrateApp = useAppStore((s) => s.hydrate);

  useEffect(() => {
    Promise.all([hydrateAuth(), hydrateApp(), initApiBaseUrl()]).then(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrateAuth, hydrateApp]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="blind" />
        <Stack.Screen name="family" />
        <Stack.Screen name="volunteer" />
      </Stack>
      <TextInputDialog />
      <RecorderHost />
      <PermissionWarmup />
      <VersionCheckGate />
    </>
  );
}
