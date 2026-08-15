/**
 * 盲人端「语音叫车」向导（核心流程）。
 * 步骤：目的地（ASR/常用地点）→ 出行方式 → 出行目的 → 确认创建。
 * - 语音优先：每步朗读引导，识别结果复述
 * - 可插拔 ASR：mock（键盘对话框）→ cloud（录音）由「我的」页切换
 * - 起点默认"当前位置"，后续可接高德 regeo 填真实地址
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { createTrip } from '@/api/trips';
import { listPlaces } from '@/api/places';
import { errText } from '@/api/client';
import { getAsrProvider } from '@/services/asr';
import { speak, stopSpeaking } from '@/services/tts';
import { success } from '@/services/haptics';
import { getCurrentPosition } from '@/services/location';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TouchTarget, TRANSPORT_MAP, PURPOSE_MAP } from '@/constants/theme';
import type { Place, TransportType, TripPurpose } from '@/types/api';

type Step = 'dest' | 'transport' | 'purpose' | 'confirm';

const TRANSPORTS: TransportType[] = ['TAXI', 'BUS', 'SUBWAY', 'WALK'];
const PURPOSES: TripPurpose[] = ['ERRAND', 'LEISURE', 'COMMUTE'];

export default function RequestVoice() {
  const router = useRouter();
  const { place, placeId: placeIdParam } = useLocalSearchParams<{ place?: string; placeId?: string }>();
  const [step, setStep] = useState<Step>('dest');
  const [destName, setDestName] = useState('');
  const [placeId, setPlaceId] = useState<number | undefined>(undefined);
  const [transport, setTransport] = useState<TransportType | null>(null);
  const [purpose, setPurpose] = useState<TripPurpose | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const greeted = useRef(false);

  // 预取常用地点 + 首次引导 + 支持外部带入目的地（常用地点/历史行程发起）
  useEffect(() => {
    (async () => {
      try {
        setPlaces(await listPlaces());
      } catch {
        // 常用地点加载失败不阻塞流程
      }
    })();
    if (place && !greeted.current) {
      greeted.current = true;
      setDestName(place);
      setPlaceId(placeIdParam ? Number(placeIdParam) : undefined);
      speak(`去${place}，选哪种方式？`);
      setTimeout(() => setStep('transport'), 900);
      return;
    }
    if (!greeted.current) {
      greeted.current = true;
      setTimeout(() => speak('你要去哪里？请说出目的地，或从常用地点中选择。'), 400);
    }
  }, [place, placeIdParam]);

  const goto = (s: Step) => {
    stopSpeaking();
    setStep(s);
  };

  /** 用 ASR 说出目的地 */
  const sayDest = async () => {
    setListening(true);
    try {
      const text = await getAsrProvider().speechToText();
      const t = text.trim();
      if (!t) return;
      setDestName(t);
      setPlaceId(undefined);
      speak(`去${t}，对吗？`);
      setTimeout(() => goto('transport'), 1200);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '识别失败';
      speak(msg);
    } finally {
      setListening(false);
    }
  };

  /** 从常用地点选择 */
  const pickPlace = (p: Place) => {
    setDestName(p.name);
    setPlaceId(p.id);
    speak(`去${p.name}`);
    setTimeout(() => goto('transport'), 800);
  };

  const chooseTransport = (t: TransportType) => {
    setTransport(t);
    speak(`选择${TRANSPORT_MAP[t]}`);
    goto('purpose');
  };

  const choosePurpose = (p: TripPurpose) => {
    setPurpose(p);
    speak(`选择${PURPOSE_MAP[p]}`);
    goto('confirm');
  };

  const doCreate = async () => {
    if (!destName || !transport || !purpose) return;
    setSubmitting(true);
    try {
      const pos = await getCurrentPosition();
      const trip = await createTrip({
        originName: pos ? '当前位置' : '当前位置',
        destName,
        placeId,
        purpose,
        transportType: transport,
      });
      success(); // 触感反馈：建单成功
      speak(`已为你发布行程，去往${trip.destName}，${TRANSPORT_MAP[trip.transportType]}。`);
      router.replace(`/blind/trip-detail?id=${trip.id}`);
    } catch (e) {
      const msg = errText(e);
      speak(msg);
      // 失败留在确认页，方便重试
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeScreen>
      <ScreenHeader title="语音叫车" showBack />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 步骤指示 */}
        <View style={styles.stepper}>
          {(['dest', 'transport', 'purpose', 'confirm'] as Step[]).map((s, i) => {
            const names: Record<Step, string> = { dest: '目的地', transport: '方式', purpose: '目的', confirm: '确认' };
            const idx = ['dest', 'transport', 'purpose', 'confirm'].indexOf(step);
            const active = i <= idx;
            return (
              <View key={s} style={styles.stepItem}>
                <View style={[styles.stepDot, active && styles.stepDotActive]}>
                  <Text style={[styles.stepDotText, active && styles.stepDotTextActive]}>{i + 1}</Text>
                </View>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]}>{names[s]}</Text>
              </View>
            );
          })}
        </View>

        {/* 步骤1：目的地 */}
        {step === 'dest' && (
          <View>
            <Text style={styles.question}>你要去哪里？</Text>
            <AppButton
              title={listening ? '正在听你说话…' : '🎤 说出目的地'}
              large
              loading={listening}
              onPress={sayDest}
              style={styles.bigAction}
            />
            {destName ? (
              <Pressable
                onPress={() => goto('transport')}
                style={styles.destChip}
                accessibilityRole="button"
                accessibilityLabel={`目的地${destName}，继续`}
              >
                <Text style={styles.destChipText}>📍 {destName}　继续 ›</Text>
              </Pressable>
            ) : null}

            <Text style={styles.sectionLabel}>或从常用地点选择</Text>
            <View style={styles.placeGrid}>
              {places.slice(0, 8).map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => pickPlace(p)}
                  style={styles.placeChip}
                  accessibilityRole="button"
                  accessibilityLabel={p.name}
                >
                  <Text style={styles.placeName}>{p.name}</Text>
                  <Text style={styles.placeCategory}>{p.category}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* 步骤2：出行方式 */}
        {step === 'transport' && (
          <View>
            <Text style={styles.question}>去{destName}，选哪种方式？</Text>
            <View style={styles.optionList}>
              {TRANSPORTS.map((t) => (
                <AppButton
                  key={t}
                  title={`${TRANSPORT_MAP[t]}`}
                  variant={transport === t ? 'primary' : 'outline'}
                  large
                  onPress={() => chooseTransport(t)}
                  style={styles.optionBtn}
                />
              ))}
            </View>
          </View>
        )}

        {/* 步骤3：出行目的 */}
        {step === 'purpose' && (
          <View>
            <Text style={styles.question}>这次出门办什么事？</Text>
            <View style={styles.optionList}>
              {PURPOSES.map((p) => (
                <AppButton
                  key={p}
                  title={`${PURPOSE_MAP[p]}`}
                  variant={purpose === p ? 'primary' : 'outline'}
                  large
                  onPress={() => choosePurpose(p)}
                  style={styles.optionBtn}
                />
              ))}
            </View>
          </View>
        )}

        {/* 步骤4：确认 */}
        {step === 'confirm' && (
          <View>
            <Text style={styles.question}>请确认以下信息</Text>
            <View style={styles.confirmCard}>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>目的地</Text>
                <Text style={styles.confirmVal}>{destName}</Text>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>出行方式</Text>
                <Text style={styles.confirmVal}>{transport ? TRANSPORT_MAP[transport] : ''}</Text>
              </View>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmKey}>出行目的</Text>
                <Text style={styles.confirmVal}>{purpose ? PURPOSE_MAP[purpose] : ''}</Text>
              </View>
            </View>
            <AppButton
              title={submitting ? '正在发布…' : '✅ 确认叫车'}
              large
              loading={submitting}
              onPress={doCreate}
              style={styles.bigAction}
            />
            <AppButton
              title="返回修改"
              variant="ghost"
              onPress={() => goto('dest')}
              style={styles.backBtn}
            />
          </View>
        )}
      </ScrollView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: Spacing.xl,
  },
  stepper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  stepItem: {
    alignItems: 'center',
    flex: 1,
  },
  stepDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: Colors.primary,
  },
  stepDotText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  stepDotTextActive: {
    color: Colors.textOnPrimary,
  },
  stepLabel: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  stepLabelActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  question: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  bigAction: {
    minHeight: TouchTarget.large,
    marginBottom: Spacing.md,
  },
  destChip: {
    backgroundColor: Colors.primary + '1a',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  destChipText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.primary,
  },
  sectionLabel: {
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  placeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  placeChip: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minWidth: '45%',
    flexGrow: 1,
  },
  placeName: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  placeCategory: {
    marginTop: Spacing.xs,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  optionList: {
    gap: Spacing.md,
  },
  optionBtn: {
    minHeight: TouchTarget.large,
  },
  confirmCard: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  confirmKey: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  confirmVal: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: Spacing.md,
  },
  backBtn: {
    marginTop: Spacing.sm,
  },
});
