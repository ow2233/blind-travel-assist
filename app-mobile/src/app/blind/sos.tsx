/**
 * 盲人端「紧急求助 SOS」。
 * 三重触发（Expo Go 无音量键监听，改用下列手势）：
 * 1. 全屏大按钮：点按 → 语音确认 → 3 秒自动发送（期间再点取消）
 * 2. 长按：立即发送
 * 3. 摇一摇：本页启用（行程中首页亦可用，见 _layout/首页）
 * 发送时附带当前定位（WGS-84），后端通知亲友/志愿者/平台。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { triggerSos, uploadSosAudio } from '@/api/sos';
import { tripDetail } from '@/api/trips';
import { errText } from '@/api/client';
import { useTripStore } from '@/stores/trip';
import { useAppStore } from '@/stores/app';
import { useShake } from '@/services/shake';
import { getCurrentPosition } from '@/services/location';
import { getRecordingSession } from '@/services/asr/types';
import { speak, speakAndWait, stopSpeaking } from '@/services/tts';
import { warning } from '@/services/haptics';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { AppButton } from '@/components/common/AppButton';
import { Colors, FontSize, Radius, Spacing, TouchTarget } from '@/constants/theme';
import type { Trip } from '@/types/api';

type Phase = 'idle' | 'arming' | 'sending' | 'sent';

export default function SosScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const currentTrip = useTripStore((s) => s.currentTrip);
  const shakeEnabled = useAppStore((s) => s.shakeEnabled);
  const [trip, setTrip] = useState<Trip | null>(currentTrip);
  const [phase, setPhase] = useState<Phase>('idle');
  const [count, setCount] = useState(3);
  const [recording, setRecording] = useState(false);
  const [recStatus, setRecStatus] = useState<'idle' | 'recording' | 'saved' | 'failed'>('idle');
  const [recCount, setRecCount] = useState(0);
  const sentAt = useRef('');
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingRef = useRef(false);
  const abortRef = useRef(false); // 倒计时/发送期间点按取消求助

  /** SOS 触发时自动录音存证（15 秒，可手动停止），不等发送完成，保证录到求助现场 */
  const stopAndUpload = useCallback(async () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (!recordingRef.current) return;
    recordingRef.current = false;
    setRecording(false);
    const rec = getRecordingSession();
    if (!rec) return;
    let uri = '';
    try {
      uri = await rec.stop();
    } catch {
      setRecStatus('failed');
      return;
    }
    if (!trip) return;
    try {
      await uploadSosAudio(trip.id, uri, 15000);
      setRecStatus('saved');
    } catch {
      setRecStatus('failed'); // 失败静默，不影响求助主流程
    }
  }, [trip]);

  /** 取消求助 / 发送失败时：停止录音并丢弃（不上传） */
  const stopRecordingDiscard = useCallback(() => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recordingRef.current) {
      recordingRef.current = false;
      getRecordingSession()?.stop().catch(() => {});
    }
    setRecording(false);
    setRecStatus('idle');
  }, []);

  const startSosRecording = useCallback(async () => {
    const rec = getRecordingSession();
    if (!rec) return;
    const ok = await rec.start();
    if (!ok) return;
    if (abortRef.current) {
      // 录音启动途中被取消 → 丢弃
      rec.stop().catch(() => {});
      return;
    }
    recordingRef.current = true;
    setRecording(true);
    setRecStatus('recording');
    setRecCount(15);
    recTimerRef.current = setInterval(() => {
      setRecCount((c) => {
        if (c <= 1) {
          stopAndUpload();
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }, [stopAndUpload]);

  /** 取消求助（倒计时或发送中均可用） */
  const cancelSos = useCallback(() => {
    abortRef.current = true;
    stopSpeaking();
    stopRecordingDiscard();
    setPhase('idle');
    speak('已取消求助');
  }, [stopRecordingDiscard]);

  // 卸载时停止录音，避免残留
  useEffect(() => {
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (recordingRef.current) {
        getRecordingSession()?.stop().catch(() => {});
      }
    };
  }, []);

  // 优先使用参数指定行程，否则当前行程
  useEffect(() => {
    if (id) {
      tripDetail(Number(id)).then(setTrip).catch(() => {});
    }
  }, [id]);

  // 3 秒倒计时自动发送
  useEffect(() => {
    if (phase !== 'arming') return;
    abortRef.current = false;
    setCount(3);
    speak('紧急求助，3秒后自动发送，点击屏幕可取消');
    const timer = setInterval(() => {
      setCount((c) => {
        if (c <= 1) {
          clearInterval(timer);
          sendSos();
          return c;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const sendSos = async () => {
    if (!trip) return;
    abortRef.current = false;
    setPhase('sending');
    stopSpeaking();
    // 触发 SOS 即自动录音存证（不等发送完成/播报），保证录到求助现场
    startSosRecording();
    try {
      const pos = await getCurrentPosition({ staleOk: true });
      if (abortRef.current) return; // 发送途中被取消
      const updated = await triggerSos(trip.id, {
        lng: pos?.lng,
        lat: pos?.lat,
        remark: '用户紧急求助',
      });
      if (abortRef.current) return; // 发送途中被取消
      sentAt.current = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      setTrip(updated);
      setPhase('sent');
      warning(); // 触感反馈：求助已送达
      await speakAndWait('求助已发送，已通知你的亲友和平台。');
    } catch (e) {
      if (abortRef.current) return; // 被取消，不提示失败
      const msg = errText(e);
      setPhase('idle');
      stopRecordingDiscard();
      speak(msg);
      Alert.alert('发送失败', msg);
    }
  };

  // 摇一摇触发（本页始终可用，受全局开关控制）
  useShake(() => {
    if (phase === 'idle' && trip) setPhase('arming');
  }, shakeEnabled && !!trip);

  if (!trip) {
    return (
      <SafeScreen>
        <ScreenHeader title="紧急求助" showBack />
        <View style={styles.noTrip}>
          <Text style={styles.noTripIcon}>🚨</Text>
          <Text style={styles.noTripTitle}>当前没有进行中的行程</Text>
          <Text style={styles.noTripDesc}>紧急求助需要关联一个行程，请先发起出行</Text>
          <AppButton
            title="去发起行程"
            large
            onPress={() => {
              speak('语音叫车');
              router.push('/blind/request-voice');
            }}
            style={styles.noTripBtn}
          />
        </View>
      </SafeScreen>
    );
  }

  const pressing = phase === 'arming';

  return (
    <SafeScreen>
      <ScreenHeader title="紧急求助" showBack />
      <View style={styles.container}>
        <Text style={styles.destInfo}>行程：{trip.destName}</Text>
        <Text style={styles.hint}>
          {phase === 'idle' && '点按求助，3 秒后可取消；长按立即发送；也可摇一摇'}
          {phase === 'arming' && `正在准备发送… ${count} 秒后自动发送，再点一次取消`}
          {phase === 'sending' && '正在发送… 再点一次可取消'}
          {phase === 'sent' && '求助已送达'}
        </Text>

        {phase === 'sent' ? (
          <View style={styles.sentBox}>
            <Text style={styles.sentIcon}>✅</Text>
            <Text style={styles.sentTitle}>求助已发送</Text>
            <Text style={styles.sentMeta}>已通知亲友 / 志愿者 / 平台</Text>
            <Text style={styles.sentMeta}>发送时间：{sentAt.current}</Text>

            {/* SOS 录音存证：自动录音 15 秒，可手动停止 */}
            {recStatus === 'recording' && (
              <View style={styles.recBox}>
                <Text style={styles.recText}>🔴 正在录音存证… {recCount} 秒</Text>
                <AppButton
                  title="停止并保存"
                  variant="outline"
                  large
                  onPress={stopAndUpload}
                  style={styles.recBtn}
                />
              </View>
            )}
            {recStatus === 'saved' && <Text style={styles.recSaved}>🎙️ 录音已保存</Text>}
            {recStatus === 'failed' && <Text style={styles.recFailed}>录音上传失败，不影响求助</Text>}

            <AppButton
              title="我已安全"
              variant="outline"
              large
              onPress={() => {
                if (recordingRef.current) {
                  stopAndUpload();
                }
                speak('好的，注意安全');
                router.back();
              }}
              style={styles.safeBtn}
            />
          </View>
        ) : (
          <Pressable
            onPress={() => {
              if (phase === 'idle') setPhase('arming');
              else if (phase === 'arming' || phase === 'sending') {
                cancelSos();
              }
            }}
            onLongPress={() => {
              if (phase === 'idle') sendSos();
            }}
            delayLongPress={600}
            accessibilityRole="button"
            accessibilityLabel={pressing ? '取消紧急求助' : '紧急求助'}
            style={[styles.sosButton, pressing && styles.sosButtonPressing, phase === 'sending' && styles.sosButtonPressing]}
          >
            <Text style={styles.sosText}>{pressing || phase === 'sending' ? 'SOS\n点击取消' : 'SOS'}</Text>
          </Pressable>
        )}

        <Text style={styles.footer}>请尽量留在安全位置，等待帮助</Text>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  destInfo: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  hint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    minHeight: FontSize.lg + 8,
    marginBottom: Spacing.lg,
    lineHeight: FontSize.md,
  },
  sosButton: {
    width: TouchTarget.sos * 1.4,
    height: TouchTarget.sos * 1.4,
    borderRadius: TouchTarget.sos,
    backgroundColor: Colors.sos,
    borderWidth: 6,
    borderColor: Colors.sosPress,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosButtonPressing: {
    backgroundColor: Colors.sosPress,
    transform: [{ scale: 1.04 }],
  },
  sosText: {
    color: Colors.textOnPrimary,
    fontSize: FontSize.sos,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: FontSize.sos + 8,
  },
  sentBox: {
    alignItems: 'center',
  },
  sentIcon: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  sentTitle: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.success,
  },
  sentMeta: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  safeBtn: {
    marginTop: Spacing.xl,
    alignSelf: 'stretch',
  },
  recBox: {
    marginTop: Spacing.lg,
    alignSelf: 'stretch',
    backgroundColor: Colors.sos + '1a',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  recText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.sos,
    textAlign: 'center',
  },
  recBtn: {
    minHeight: TouchTarget.min,
  },
  recSaved: {
    marginTop: Spacing.md,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.success,
  },
  recFailed: {
    marginTop: Spacing.md,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  footer: {
    position: 'absolute',
    bottom: Spacing.xl,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  noTrip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  noTripIcon: {
    fontSize: 64,
    marginBottom: Spacing.md,
  },
  noTripTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  noTripDesc: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  noTripBtn: {
    marginTop: Spacing.lg,
    alignSelf: 'stretch',
  },
});
