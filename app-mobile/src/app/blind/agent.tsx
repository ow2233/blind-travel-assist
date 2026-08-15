/**
 * 盲人端「语音出行管家」—— 向导式多轮状态机（任务 #4）。
 *
 * 设计：语音助手不再开放理解用户需求（测试不可靠），改为确定性参数向导：
 *   常用/新地址 → 目的地(POI候选确认) → 出行方式 → 最终确认 → 建单 → 跳高德深链
 * LLM 只做一件事：从一句口语里抠出「目的地关键词」（/agent/dest），填空，不开放理解。
 * 导航/无障碍交给高德 App 本体（深链跳转）。返回本 App 时由 useArrivalAsk 询问到达。
 *
 * 交互：语音优先（每步朗读 + 自动续听），同时屏幕渲染大按钮（点按兜底，可复用 mock 键盘）。
 */
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createTrip } from '@/api/trips';
import { extractDest, generateErrandPrep, saveErrandPrep } from '@/api/agent';
import { listPlaces } from '@/api/places';
import { errText } from '@/api/client';
import { getAsrProvider } from '@/services/asr';
import { speak, speakAndWait, stopSpeaking } from '@/services/tts';
import { playGuide, playGuideIfFirstTime } from '@/services/accessibility-guide';
import { success } from '@/services/haptics';
import { getFreshPosition, rememberTripDestination } from '@/services/location';
import { openAmapNavigation } from '@/utils/amap-deeplink';
import { useTripStore } from '@/stores/trip';
import { useAppStore } from '@/stores/app';
import { AppButton } from '@/components/common/AppButton';
import { SafeScreen } from '@/components/common/SafeScreen';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Colors, FontSize, Radius, Spacing, TouchTarget, TRANSPORT_MAP } from '@/constants/theme';
import type { DestCandidate, ErrandPrep, Place, TransportType } from '@/types/api';

type Step = 'init' | 'favorite' | 'dest_input' | 'dest_confirm' | 'transport' | 'errand' | 'confirm' | 'jumping';

interface Bubble {
  key: number;
  role: 'USER' | 'ASSISTANT';
  content: string;
}

interface Draft {
  destName: string;
  destLng?: number; // GCJ-02（高德 POI）
  destLat?: number;
  candidates: DestCandidate[];
  transport: TransportType | null;
  nearby?: boolean; // 附近搜索模式（「附近的银行」类模糊意图）
  errandPrep?: ErrandPrep | null; // 办事准备清单（办护照等，宁多不少）
}

let tempId = 0; // 本地临时气泡 key（负数避免冲突）

/** 识别序号：阿拉伯数字、中文数字、第 N 个 */
const CN_NUM: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
function numOf(text: string): number | null {
  const t = text.trim();
  const m = t.match(/^(\d+)$/);
  if (m) return Number(m[1]);
  if (CN_NUM[t] != null) return CN_NUM[t];
  const m2 = t.match(/第(\d+)/);
  if (m2) return Number(m2[1]);
  return null;
}

/** 办事意图识别：说「办护照/挂号」等命中 → 生成携带清单，而不是当目的地搜 POI */
const ERRAND_RE = /办|办理|补办|挂号|看病|就诊|体检|登记|续签|领证|公证|签证|通行证|社保|医保|公积金|户籍|落户|居住证|年检|过户|违章|上牌|缴税|缴费|换证/;
function detectErrand(text: string): boolean {
  return ERRAND_RE.test(text);
}

const STEP_LABEL: Record<Step, string> = {
  init: '目的地来源',
  favorite: '常用地点',
  dest_input: '说目的地',
  dest_confirm: '确认地点',
  transport: '出行方式',
  errand: '办事准备',
  confirm: '确认出发',
  jumping: '发布中',
};

export default function BlindAgent() {
  const router = useRouter();
  // 首页大麦克风识别出的目的地，经 ?q= 带入直接进入目的地搜索
  const { q } = useLocalSearchParams<{ q?: string }>();

  const [step, setStep] = useState<Step>('init');
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const asrMode = useAppStore((s) => s.asrMode);
  const isCloud = asrMode === 'cloud';
  const [recording, setRecording] = useState(false);
  // 云端（按住说话）没有「自动续听」概念，默认关闭；mock 保留自动续听
  const [autoListen, setAutoListen] = useState(!isCloud);

  const scrollRef = useRef<ScrollView>(null);
  const stepRef = useRef<Step>('init');
  const draftRef = useRef<Draft>({ destName: '', candidates: [], transport: null });
  const autoListenRef = useRef(!isCloud);
  const recordingRef = useRef(false);
  const busyRef = useRef(false);
  const listeningRef = useRef(false);
  const placesRef = useRef<Place[]>([]);
  const greetedRef = useRef(false);
  // 向导启动即取的定位缓存（WGS-84）：附近搜索 / 行程起点 / ETA 三用
  const positionRef = useRef<{ lng: number; lat: number } | null>(null);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  autoListenRef.current = autoListen;
  listeningRef.current = listening;

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);

  const pushAssistant = useCallback((text: string) => {
    setBubbles((prev) => [...prev, { key: --tempId, role: 'ASSISTANT', content: text }]);
    scrollToEnd();
  }, [scrollToEnd]);

  const pushUser = useCallback((text: string) => {
    setBubbles((prev) => [...prev, { key: --tempId, role: 'USER', content: text }]);
    scrollToEnd();
  }, [scrollToEnd]);

  /** 当前步骤的朗读文案（依赖 places / draft 动态生成） */
  const promptFor = useCallback((s: Step): string => {
    switch (s) {
      case 'init':
        return '你想去哪里？常用地点，还是说新地址？1 常用地点；2 说新地址。';
      case 'favorite': {
        const names = places.map((p, i) => `${i + 1} ${p.name}`).join('；');
        return places.length
          ? `常去的地点有：${names}。请说序号，或点屏幕。`
          : '还没有常用地点。请说新地址。';
      }
      case 'dest_input':
        return '请说出目的地，比如：去人民医院。';
      case 'dest_confirm': {
        const cs = draftRef.current.candidates;
        const list = cs.map((c, i) => `${i + 1} ${c.name}`).join('；');
        const prefix = draftRef.current.nearby ? '为你找到附近的这些地点：' : '为你找到这些地点：';
        return `${prefix}${list}。说序号选择，或说重新说。`;
      }
      case 'transport':
        return '出行方式：1 打车；2 公交地铁；3 步行。说序号，或点屏幕。';
      case 'errand':
        return '你要办什么事？比如办护照、去医院挂号。说「跳过」直接出发。';
      case 'confirm': {
        const d = draftRef.current;
        const t = d.transport ? TRANSPORT_MAP[d.transport] : '';
        const jump = d.transport === 'TAXI' ? '将打开高德打车。' : '将打开高德导航。';
        return `确认出发：去${d.destName}，${t}，现在出发。${jump}1 确认；2 改目的地；3 改方式。`;
      }
      case 'jumping':
        return '正在发布行程，请稍候。';
    }
  }, [places]);

  /** 进入某步骤：切状态 + 播朗读 + 自动续听 */
  const enterStep = useCallback(async (s: Step) => {
    stopSpeaking();
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    setStep(s);
    stepRef.current = s;
    const prompt = promptFor(s);
    pushAssistant(prompt);
    await speakAndWait(prompt);
    scrollToEnd();
    if (autoListenRef.current && s !== 'jumping') {
      resumeTimer.current = setTimeout(() => {
        startListening();
      }, 600);
    }
  }, [promptFor, pushAssistant, scrollToEnd]);

  /** 重播当前步骤的引导（没听懂时） */
  const retryPrompt = useCallback(async () => {
    const prompt = promptFor(stepRef.current);
    await speakAndWait(prompt);
    if (autoListenRef.current) {
      resumeTimer.current = setTimeout(() => {
        startListening();
      }, 600);
    }
  }, [promptFor]);

  /** 办事准备：调后端生成携带清单 → 语音播报（宁多不少）。
   *  next='confirm'（原流程：选完方式后）→ 进确认；next='dest_input'（办事意图前置）→ 有「去哪办」关键词则自动搜候选，否则问目的地。 */
  const doErrandPrep = useCallback(async (text: string, next: 'confirm' | 'dest_input' = 'confirm') => {
    const errandText = text.trim();
    if (!errandText || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const prep = await generateErrandPrep(errandText, draftRef.current.destName);
      draftRef.current = { ...draftRef.current, errandPrep: prep };
      const itemsText = prep.items?.length ? prep.items.join('、') : '无';
      const stepsText = prep.steps?.length ? `大致流程：${prep.steps.join('，')}。` : '';
      let spoken = `办理${prep.errandType}，建议携带：${itemsText}。${stepsText}`;
      if (next === 'dest_input' && !prep.destKeyword) {
        spoken += '请说你要去的办理点。';
      }
      pushAssistant(spoken);
      await speakAndWait(spoken);
      if (next === 'dest_input' && prep.destKeyword) {
        // 前置入口 + AI 给了「去哪办」关键词：直接搜候选（内联，避免与 doDestSearch 循环依赖）
        const pos = await getFreshPosition();
        if (pos) positionRef.current = pos;
        const { candidates, mode } = await extractDest(prep.destKeyword, pos?.lng, pos?.lat);
        if (candidates && candidates.length > 0) {
          draftRef.current = { ...draftRef.current, candidates, nearby: mode === 'nearby' };
          await enterStep('dest_confirm');
        } else {
          await enterStep('dest_input');
        }
      } else {
        await enterStep(next);
      }
    } catch (e) {
      const msg = errText(e);
      pushAssistant(msg);
      await speakAndWait(msg);
      await enterStep(next);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [enterStep, pushAssistant]);

  /** 目的地搜索：LLM 抠关键词 → POI 候选（统一入口：口语/常用地点/q 都走这） */
  const doDestSearch = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      // 有新鲜定位才带坐标做周边搜；旧点（上次目的地）宁可不带，改由后端按当前城市搜
      const pos = await getFreshPosition();
      if (pos) positionRef.current = pos;
      const { candidates, mode } = await extractDest(text, pos?.lng, pos?.lat);
      if (!candidates || candidates.length === 0) {
        // 搜不到地点：可能是办事意图（「办护照」），识别后生成携带清单再问目的地
        if (detectErrand(text)) {
          busyRef.current = false;
          setBusy(false);
          await doErrandPrep(text, 'dest_input');
          return;
        }
        pushAssistant(
          mode === 'nearby'
            ? '附近没有找到，请说出具体名称，比如梧州市人民医院。'
            : '没有找到这个地点，请重新说目的地。'
        );
        // 统一回到「说目的地」步骤重新听（兼容从常用地点/?q= 进来的情况）
        await enterStep('dest_input');
        return;
      }
      draftRef.current = { ...draftRef.current, candidates, nearby: mode === 'nearby' };
      await enterStep('dest_confirm');
    } catch (e) {
      const msg = errText(e);
      pushAssistant(msg);
      await speakAndWait(msg);
      await enterStep('dest_input');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [enterStep, pushAssistant, doErrandPrep]);

  /** 选中候选：记录目的地（GCJ-02 坐标，深链/建单直接用），保留已生成的办事准备清单 */
  const pickCandidate = useCallback((c: DestCandidate) => {
    draftRef.current = {
      ...draftRef.current,
      destName: c.name,
      destLng: c.lng,
      destLat: c.lat,
    };
    speak(`选择${c.name}`);
    enterStep('transport');
  }, [enterStep]);

  /** 选出行方式 → 办事准备（向导所有行程 purpose=ERRAND，问清办什么事，生成携带清单） */
  const pickTransport = useCallback((t: TransportType) => {
    draftRef.current = { ...draftRef.current, transport: t };
    speak(`选择${TRANSPORT_MAP[t]}`);
    // 办事清单已提前生成（「办护照」前置入口）则跳过重复询问，直接进确认
    enterStep(draftRef.current.errandPrep ? 'confirm' : 'errand');
  }, [enterStep]);

  /** 确认 → 建单 → 跳高德 */
  const confirmGo = useCallback(async () => {
    const d = draftRef.current;
    if (!d.destName || !d.destLng || !d.destLat || !d.transport || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setStep('jumping');
    stepRef.current = 'jumping';
    try {
      const pos = await getFreshPosition();
      if (pos) positionRef.current = pos;
      const trip = await createTrip({
        originName: '当前位置',
        destName: d.destName,
        purpose: 'ERRAND',
        transportType: d.transport,
        originLng: pos?.lng,
        originLat: pos?.lat,
        destLng: d.destLng,
        destLat: d.destLat,
      });
      useTripStore.getState().setCurrentTrip(trip);
      void rememberTripDestination({ lng: d.destLng, lat: d.destLat });
      success(); // 触感：建单成功

      // 办事准备清单落库 + 通知亲友（清单已在「办事准备」步骤语音播报过，此处仅持久化）
      const prep = d.errandPrep;
      if (prep && prep.items?.length) {
        try {
          await saveErrandPrep({
            tripId: trip.id,
            errandType: prep.errandType,
            items: prep.items,
            steps: prep.steps ?? [],
            source: prep.source,
            confidence: prep.confidence,
          });
        } catch {
          // 落库失败不阻塞建单/导航（清单已播报，用户已获知）
        }
      }

      const kind = await openAmapNavigation({
        destName: trip.destName,
        destLng: d.destLng,
        destLat: d.destLat,
        originLng: pos?.lng,
        originLat: pos?.lat,
        transport: trip.transportType,
      });
      // 无论唤起成败都落到详情页（失败时用户可直接查看/手动导航）
      router.replace(`/blind/trip-detail?id=${trip.id}`);
      if (kind === 'web') {
        await speakAndWait(
          d.transport === 'TAXI'
            ? '行程已发布。未检测到高德App，已打开网页版路线，请自行叫车。'
            : '行程已发布。未检测到高德App，已为你打开网页版路线。'
        );
      } else if (kind === 'fail') {
        await speakAndWait('行程已发布。未能打开高德，可到「我的行程」里查看。');
      }
      // kind === 'native'：已唤起高德（本 App 被压后台），不再朗读；
      // 返回本 App 时由 useArrivalAsk 询问到达情况。
    } catch (e) {
      const msg = errText(e);
      pushAssistant(msg);
      await speakAndWait(msg);
      setStep('confirm');
      stepRef.current = 'confirm';
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [pushAssistant, router]);

  /** 处理识别出的文字 → 按当前步骤解释（mock 点击 / cloud 按住说话共用） */
  const handleTranscribed = useCallback(async (rawText: string) => {
    const t = rawText?.trim();
    if (!t) return;
    // 统一显示用户原话：任何步骤都能看到「我刚说了什么」，便于确认系统听对没有
    pushUser(t);
    const s = stepRef.current;
    const n = numOf(t);
    const placesList = placesRef.current;
    switch (s) {
      case 'init': {
        if (n === 1 || /常|常用|历史/.test(t)) {
          await enterStep('favorite');
        } else if (n === 2 || /新地址|说地址|新的/.test(t)) {
          await enterStep('dest_input');
        } else if (detectErrand(t)) {
          // 一进来就说「办护照」：先生成携带清单，再问要去的办理点
          await doErrandPrep(t, 'dest_input');
        } else {
          // 直接说「去人民医院」也搜，不要求先选 1/2
          await doDestSearch(t);
        }
        break;
      }
      case 'favorite': {
        if (n && placesList[n - 1]) {
          await doDestSearch(placesList[n - 1].name);
        } else if (n) {
          await retryPrompt();
        } else {
          const hit = placesList.find((p) => t.includes(p.name) || p.name.includes(t));
          if (hit) await doDestSearch(hit.name);
          else await doDestSearch(t);
        }
        break;
      }
      case 'dest_input':
        await doDestSearch(t);
        break;
      case 'dest_confirm': {
        const cs = draftRef.current.candidates;
        if (n && cs[n - 1]) {
          pickCandidate(cs[n - 1]);
        } else if (/重新|重说|换|不是|没有/.test(t)) {
          await enterStep('dest_input');
        } else {
          const hit = cs.find((c) => t.includes(c.name) || c.name.includes(t));
          if (hit) pickCandidate(hit);
          else await retryPrompt();
        }
        break;
      }
      case 'transport': {
        if (n === 1 || /打车|出租|的士/.test(t)) pickTransport('TAXI');
        else if (n === 2 || /公交|地铁|巴士/.test(t)) pickTransport('BUS');
        else if (n === 3 || /步行|走路/.test(t)) pickTransport('WALK');
        else await retryPrompt();
        break;
      }
      case 'errand': {
        if (/跳过|不用|不知道|直接|出发|没有|算了/.test(t)) {
          await speakAndWait('好的，直接出发。');
          await enterStep('confirm');
        } else {
          await doErrandPrep(t);
        }
        break;
      }
      case 'confirm': {
        if (/取消|算了|不了/.test(t)) {
          await speakAndWait('好的，已取消。');
          stopSpeaking();
          router.back();
        } else if (/确认|出发|开始|对|可以|^1$/.test(t)) {
          await confirmGo();
        } else if (n === 2 || /改目的地|重选目的/.test(t)) {
          draftRef.current = { ...draftRef.current, errandPrep: null };
          await enterStep('dest_input');
        } else if (n === 3 || /改方式|换方式/.test(t)) {
          await enterStep('transport');
        } else {
          await retryPrompt();
        }
        break;
      }
      default:
        break;
    }
  }, [pickCandidate, pickTransport, doDestSearch, doErrandPrep, enterStep, retryPrompt, pushUser, confirmGo, router]);

  /** 收听用户语音（mock 点击）：整段识别 → 解释 */
  const startListening = useCallback(async () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    if (busyRef.current || listeningRef.current) return;
    listeningRef.current = true;
    setListening(true);
    await stopSpeaking(); // 开麦前停掉未播完的 TTS，避免录音/播放抢占音频设备导致灰屏
    try {
      const text = await getAsrProvider().speechToText();
      if (text?.trim()) {
        await handleTranscribed(text);
      } else {
        pushAssistant('没有听清，请再说一次。');
        speak('没有听清，请再说一次。');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '识别失败，请重试';
      pushAssistant(msg);
      speak(msg);
    } finally {
      listeningRef.current = false;
      setListening(false);
    }
  }, [handleTranscribed, pushAssistant]);

  /** 按住说话（cloud）：按下开始录音 */
  const onMicPressIn = useCallback(async () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    if (busyRef.current || listeningRef.current || recordingRef.current) return;
    await stopSpeaking(); // 开麦前停掉 TTS，避免抢占音频设备
    const started = await getAsrProvider().startRecording?.();
    if (started) {
      recordingRef.current = true;
      setRecording(true);
    }
  }, []);

  /** 按住说话（cloud）：松手停止录音并识别 */
  const onMicPressOut = useCallback(async () => {
    if (!recordingRef.current || listeningRef.current) return;
    recordingRef.current = false;
    setRecording(false);
    listeningRef.current = true;
    setListening(true);
    try {
      const text = await getAsrProvider().stopRecording?.();
      if (text?.trim()) {
        await handleTranscribed(text);
      } else {
        pushAssistant('没有听清，请再说一次。');
        speak('没有听清，请再说一次。');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '识别失败，请重试';
      pushAssistant(msg);
      speak(msg);
    } finally {
      listeningRef.current = false;
      setListening(false);
    }
  }, [handleTranscribed, pushAssistant]);

  /** 打断朗读 + 取消待开麦 */
  const handleInterrupt = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    stopSpeaking();
  }, []);

  /** 重新开始向导 */
  const handleNew = useCallback(() => {
    handleInterrupt();
    draftRef.current = { destName: '', candidates: [], transport: null, nearby: false, errandPrep: null };
    positionRef.current = null;
    setBubbles([]);
    enterStep('init');
  }, [enterStep, handleInterrupt]);

  /** 进入页面：预取常用地点 + 无障碍首启引导 + ?q= 直连目的地 */
  useFocusEffect(
    useCallback(() => {
      (async () => {
        if (greetedRef.current) return;
        greetedRef.current = true;

        const first = typeof q === 'string' ? q.trim() : '';
        // 首页带入的原话立刻上屏，不要等定位 / 常用地点（那两步会让人以为识别很慢）
        if (first) {
          pushUser(first);
        }

        const placesPromise = listPlaces()
          .then((list) => {
            placesRef.current = list;
            setPlaces(list);
          })
          .catch(() => {
            // 常用地点加载失败不阻塞向导
          });
        const posPromise = getFreshPosition()
          .then((pos) => {
            positionRef.current = pos;
          })
          .catch(() => {
            positionRef.current = null;
          });

        if (first) {
          await posPromise;
          await doDestSearch(first);
          await placesPromise;
          return;
        }

        await Promise.all([placesPromise, posPromise]);
        await playGuideIfFirstTime(); // 无障碍首启引导（幂等）
        await enterStep('init');
      })();
      // 页面失焦：停朗读、取消自动开麦
      return () => {
        if (resumeTimer.current) clearTimeout(resumeTimer.current);
        stopSpeaking();
      };
    }, [doDestSearch, enterStep, pushUser, q])
  );

  /** 当前步骤的屏幕大按钮（语音之外的点按兜底） */
  const renderOptions = () => {
    switch (step) {
      case 'init':
        return (
          <View style={styles.options}>
            <AppButton title="⭐ 常用地点" large onPress={() => enterStep('favorite')} style={styles.optBtn} />
            <AppButton title="🗣️ 说新地址" large variant="outline" onPress={() => enterStep('dest_input')} style={styles.optBtn} />
          </View>
        );
      case 'favorite':
        return (
          <View style={styles.options}>
            {places.length === 0 ? (
              <Text style={styles.hint}>暂无常用地点</Text>
            ) : (
              places.slice(0, 8).map((p, i) => (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    pushUser(p.name);
                    doDestSearch(p.name);
                  }}
                  style={styles.choiceBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`${i + 1} ${p.name}`}
                >
                  <Text style={styles.choiceNo}>{i + 1}</Text>
                  <Text style={styles.choiceName}>{p.name}</Text>
                </Pressable>
              ))
            )}
            <AppButton title="↩ 返回" variant="ghost" onPress={() => enterStep('init')} style={styles.backBtn} />
          </View>
        );
      case 'dest_input':
        return (
          <View style={styles.options}>
            <Text style={styles.hint}>说出目的地，或点下方麦克风。也可说「常用地点」。</Text>
            <AppButton title="↩ 返回常用地点" variant="ghost" onPress={() => enterStep('init')} style={styles.backBtn} />
          </View>
        );
      case 'dest_confirm':
        return (
          <View style={styles.options}>
            {draftRef.current.candidates.slice(0, 6).map((c, i) => (
              <Pressable
                key={`${c.name}-${c.lng}`}
                onPress={() => pickCandidate(c)}
                style={styles.choiceBtn}
                accessibilityRole="button"
                accessibilityLabel={`${i + 1} ${c.name} ${c.address}`}
              >
                <Text style={styles.choiceNo}>{i + 1}</Text>
                <View style={styles.choiceBody}>
                  <Text style={styles.choiceName}>{c.name}</Text>
                  <Text style={styles.choiceSub} numberOfLines={1}>
                    {c.address || c.adname}
                  </Text>
                </View>
              </Pressable>
            ))}
            <AppButton title="↩ 重新说目的地" variant="ghost" onPress={() => enterStep('dest_input')} style={styles.backBtn} />
          </View>
        );
      case 'transport':
        return (
          <View style={styles.options}>
            {(['TAXI', 'BUS', 'WALK'] as TransportType[]).map((t, i) => (
              <AppButton
                key={t}
                title={`${i + 1} ${TRANSPORT_MAP[t]}`}
                large
                variant={draftRef.current.transport === t ? 'primary' : 'outline'}
                onPress={() => pickTransport(t)}
                style={styles.optBtn}
              />
            ))}
            <AppButton title="↩ 换目的地" variant="ghost" onPress={() => enterStep('dest_confirm')} style={styles.backBtn} />
          </View>
        );
      case 'errand':
        return (
          <View style={styles.options}>
            <Text style={styles.hint}>说出要办的事，比如「办护照」。说「跳过」直接出发。</Text>
            <AppButton
              title="⏭ 跳过，直接出发"
              variant="outline"
              large
              onPress={() => enterStep('confirm')}
              style={styles.optBtn}
            />
          </View>
        );
      case 'confirm':
        return (
          <View style={styles.options}>
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>📍 {draftRef.current.destName}</Text>
              <Text style={styles.confirmMeta}>
                {draftRef.current.transport ? TRANSPORT_MAP[draftRef.current.transport] : ''}
                {'　·　'}现在出发
              </Text>
              {draftRef.current.errandPrep?.items?.length ? (
                <Text style={styles.confirmErrand}>
                  📋 需带：{draftRef.current.errandPrep.items.join('、')}
                </Text>
              ) : null}
            </View>
            <AppButton title="✅ 确认出发" large onPress={confirmGo} style={styles.optBtn} />
            <AppButton title="✏️ 改目的地" variant="outline" onPress={() => { draftRef.current = { ...draftRef.current, errandPrep: null }; enterStep('dest_input'); }} style={styles.optBtn} />
            <AppButton title="🚌 改方式" variant="outline" onPress={() => enterStep('transport')} style={styles.optBtn} />
          </View>
        );
      case 'jumping':
        return (
          <View style={styles.options}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.hint}>
              {draftRef.current.transport === 'TAXI'
                ? '正在发布行程并打开高德打车…'
                : '正在发布行程并打开高德导航…'}
            </Text>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <SafeScreen>
      <ScreenHeader title="语音出行管家" showBack />
      {/* 当前步骤指示 + 无障碍引导重听 */}
      <View style={styles.stepperRow}>
        <Text style={styles.stepperText}>{STEP_LABEL[step]}</Text>
        <Pressable
          onPress={() => {
            handleInterrupt();
            playGuide();
          }}
          style={styles.guideBtn}
          accessibilityRole="button"
          accessibilityLabel="重听无障碍引导"
        >
          <Text style={styles.stepperDesc}>♿ 无障碍引导</Text>
        </Pressable>
      </View>
      <ScrollView
        ref={scrollRef}
        style={styles.chatArea}
        contentContainerStyle={styles.chatContent}
      >
        {bubbles.map((b) => (
          <View
            key={b.key}
            style={[styles.bubbleRow, b.role === 'USER' ? styles.userRow : styles.assistantRow]}
          >
            <View style={[styles.bubble, b.role === 'USER' ? styles.userBubble : styles.assistantBubble]}>
              <Text style={[styles.bubbleText, b.role === 'USER' && styles.userBubbleText]}>
                {b.content}
              </Text>
            </View>
          </View>
        ))}
        {busy && (
          <View style={[styles.bubbleRow, styles.assistantRow]}>
            <View style={[styles.bubble, styles.assistantBubble, styles.thinkingBubble]}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.thinkingText}>正在查找地点…</Text>
            </View>
          </View>
        )}
        {renderOptions()}
      </ScrollView>

      {/* 底部控制区 */}
      <View style={styles.controls}>
        <View style={styles.controlRow}>
          <Pressable onPress={handleNew} style={styles.auxBtn} accessibilityRole="button" accessibilityLabel="重新开始">
            <Text style={styles.auxBtnText}>重新开始</Text>
          </Pressable>
          <Pressable onPress={handleInterrupt} style={styles.auxBtn} accessibilityRole="button" accessibilityLabel="打断">
            <Text style={styles.auxBtnText}>打断</Text>
          </Pressable>
          {!isCloud && (
            <Pressable
              onPress={() => setAutoListen((v) => !v)}
              style={[styles.auxBtn, autoListen && styles.auxBtnActive]}
              accessibilityRole="button"
              accessibilityLabel={autoListen ? '自动续听已开启' : '自动续听已关闭'}
            >
              <Text style={[styles.auxBtnText, autoListen && styles.auxBtnTextActive]}>
                {autoListen ? '自动续听' : '手动收听'}
              </Text>
            </Pressable>
          )}
        </View>
        {isCloud ? (
          <Pressable
            onPressIn={onMicPressIn}
            onPressOut={onMicPressOut}
            style={styles.micHoldBtn}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={recording ? '正在听，松开发送' : '按住说话'}
          >
            <Text style={styles.micHoldText}>
              {recording ? '🎙️ 正在听…松开发送' : '🎙️ 按住说话'}
            </Text>
          </Pressable>
        ) : (
          <AppButton
            title={listening ? '正在听你说话…' : '🎤 说话'}
            large
            loading={listening}
            disabled={busy}
            onPress={startListening}
            style={styles.micBtn}
          />
        )}
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  stepperText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primary,
  },
  stepperDesc: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  guideBtn: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  bubbleRow: {
    flexDirection: 'row',
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  assistantRow: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  userBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: FontSize.md,
    lineHeight: 22,
    color: Colors.text,
  },
  userBubbleText: {
    color: Colors.textOnPrimary,
  },
  thinkingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  thinkingText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  options: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  optBtn: {
    minHeight: TouchTarget.large,
  },
  hint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  choiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: TouchTarget.large,
    gap: Spacing.md,
  },
  choiceNo: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.primary,
    width: 32,
    textAlign: 'center',
  },
  choiceBody: {
    flex: 1,
  },
  choiceName: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  choiceSub: {
    marginTop: 2,
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
  },
  backBtn: {
    marginTop: Spacing.sm,
  },
  confirmCard: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  confirmTitle: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
  },
  confirmMeta: {
    marginTop: Spacing.sm,
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  confirmErrand: {
    marginTop: Spacing.sm,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: Colors.primary,
  },
  controls: {
    padding: Spacing.md,
    paddingBottom: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.bg,
    gap: Spacing.md,
  },
  controlRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  auxBtn: {
    flex: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  auxBtnActive: {
    borderColor: Colors.primary,
  },
  auxBtnText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  auxBtnTextActive: {
    color: Colors.primary,
  },
  micBtn: {
    minHeight: TouchTarget.large,
  },
  micHoldBtn: {
    minHeight: TouchTarget.large,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.primaryPress,
  },
  micHoldText: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.textOnPrimary,
  },
});
