// src/pages/RacePage.tsx

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';
import { InputText } from 'primereact/inputtext';
import { InputSwitch } from 'primereact/inputswitch';

import { api, type RaceAnalysis, type RaceSession, type RaceSplit } from '../api';
import AppIcon from '../components/AppIcon';
import Wheel from '../components/Wheel';
import { hapticPattern } from '../lib/haptics';
import { useSlideConfirm } from '../lib/useSlideConfirm';

interface Props {
  onBack: () => void;
  testMode?: boolean;
  showTestBar?: boolean;
  noindex?: boolean;
  onOpenCurrent?: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const HR_VALUES = Array.from({ length: 181 }, (_, i) => 40 + i);

const ACTIVE_KEY = 'smithrun_race_active';
const QUEUE_KEY = 'smithrun_race_queue';

function loadActive(): { id: string; startedAt: string } | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function fmt(sec: number | null): string {
  if (sec == null) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${m}:${String(ss).padStart(2, '0')}`;
}

export default function RacePage({
  onBack,
  testMode = false,
  showTestBar = false,
  noindex = false,
  onOpenCurrent,
}: Props) {
  const [session, setSession] = useState<RaceSession | null>(null);
  const [splits, setSplits] = useState<RaceSplit[]>([]);
  const [analysis, setAnalysis] = useState<RaceAnalysis | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);

  // start form
  const [distance, setDistance] = useState<number | null>(42.195);
  const [sessionType, setSessionType] = useState<'training' | 'race'>('race');
  const [targetH, setTargetH] = useState<number | null>(4);
  const [targetM, setTargetM] = useState<number | null>(0);
  const [name, setName] = useState('');
  const [forecast, setForecast] = useState<any>(null);
  const [forecastBusy, setForecastBusy] = useState(false);

  // checkpoint wheels
  const [km, setKm] = useState<number>(1);
  const [hours, setHours] = useState<number | null>(0);
  const [minutes, setMinutes] = useState<number | null>(0);
  const [hr, setHr] = useState<number | null>(() => {
    try {
      const stored = Number(localStorage.getItem('smithrun_race_hr'));
      return stored >= 40 && stored <= 220 ? stored : 120;
    } catch {
      return 120;
    }
  });
  const [manualMarkTime, setManualMarkTime] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiEvery, setAiEvery] = useState<number>(5);
  const [aiBusy, setAiBusy] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [aiHold, setAiHold] = useState(0);
  const aiHoldTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const aiHoldRef = useRef(0);
  const [lastAiKm, setLastAiKm] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [undoId, setUndoId] = useState<string | null>(null);
  const [undoSec, setUndoSec] = useState(0);
  const [pending, setPending] = useState<{ message: string; run: () => void } | null>(null);
  const undoTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const wakeLockRef = useRef<any>(null);
  const finishingRef = useRef(false);

  // Голосовое управление (Web Speech API) — в тестовом Штурмане.
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(() => {
    try {
      return localStorage.getItem('smithrun_race_voice_enabled') !== '0';
    } catch {
      return true;
    }
  });
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceFinalRef = useRef('');
  const voiceTranscriptRef = useRef('');
  const voiceHadErrorRef = useRef(false);
  const voiceProcessRef = useRef<(text: string) => void>(() => undefined);

  useEffect(() => {
    const w = window as any;
    setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    if (!noindex) return;
    let meta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex,nofollow';
      document.head.appendChild(meta);
    } else {
      meta.content = 'noindex,nofollow';
    }
    return () => {
      if (created && meta) meta.remove();
    };
  }, [noindex]);

  const flushQueue = useCallback(async (id: string) => {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      if (!raw) return;
      const queue: Array<{ km: number; cumulativeSec: number; hr: number | null }> =
        JSON.parse(raw);
      localStorage.removeItem(QUEUE_KEY);
      for (const item of queue) {
        await api.raceSplit(id, item);
      }
    } catch {
      /* останется на следующий раз */
    }
  }, []);

  const load = useCallback(
    async (id: string) => {
      try {
        const res = await api.raceGet(id);
        setSession(res.session);
        setSplits(res.splits);
        setAnalysis(res.analysis);
        const started = new Date(res.session.started_at).getTime();
        localStorage.setItem(
          ACTIVE_KEY,
          JSON.stringify({ id, startedAt: new Date(started).toISOString() })
        );
        await flushQueue(id);
      } catch {
        setError('Нет связи — таймер продолжает идти локально');
      }
    },
    [flushQueue]
  );

  useEffect(() => {
    const active = loadActive();
    if (active) void load(active.id);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const onOnline = () => {
      const active = loadActive();
      if (active) void flushQueue(active.id);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushQueue]);

  useEffect(() => {
    if (!undoId) {
      setUndoSec(0);
      return;
    }
    setUndoSec(10);
    const t = setInterval(() => {
      setUndoSec((v) => {
        if (v <= 1) {
          clearInterval(t);
          setUndoId(null);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [undoId]);

  useEffect(() => {
    const nav = navigator as any;
    if (session?.status === 'active' && nav.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((lock: any) => {
          wakeLockRef.current = lock;
        })
        .catch(() => undefined);
    }
    return () => {
      wakeLockRef.current?.release?.().catch?.(() => undefined);
      wakeLockRef.current = null;
    };
  }, [session?.id, session?.status]);

  const lastSplit = splits[splits.length - 1];
  const lastKm = lastSplit ? Number(lastSplit.km) : 0;
  const lastSec = lastSplit ? Number(lastSplit.cumulative_sec) : 0;
  const lastHour = Math.floor(lastSec / 3600);
  const lastMinute = Math.ceil((lastSec % 3600) / 60);

  useEffect(() => {
    if (lastKm > 0 && km <= lastKm) setKm(lastKm + 1);
  }, [lastKm, km]);

  const elapsed = session
    ? Math.max(0, Math.round((now - new Date(session.started_at).getTime()) / 1000))
    : 0;

  // при старте и каждую минуту подставляем время в колёсики
  const prevMinute = useRef(-1);
  useEffect(() => {
    if (!session || manualMarkTime) return;
    const m = Math.floor(elapsed / 60);
    if (m !== prevMinute.current) {
      prevMinute.current = m;
      setHours(Math.floor(elapsed / 3600));
      setMinutes(Math.floor((elapsed % 3600) / 60));
    }
  }, [elapsed, session, manualMarkTime]);

  const getForecast = async () => {
    if (!distance) return;
    setForecastBusy(true);
    setError(null);
    try {
      const target =
        targetH == null && targetM == null
          ? null
          : (targetH ?? 0) * 3600 + (targetM ?? 0) * 60;
      const res = await api.trainingForecast(distance, target);
      setForecast(res.forecast);
    } catch {
      setError('Не удалось получить прогноз (нужна история пробежек)');
    } finally {
      setForecastBusy(false);
    }
  };

  const applyForecastTarget = () => {
    const sec = Number(forecast?.predictedSec);
    if (!Number.isFinite(sec) || sec <= 0) return;
    setTargetH(Math.floor(sec / 3600));
    setTargetM(Math.floor((sec % 3600) / 60));
  };

  const start = async () => {
    if (!distance) return;
    setError(null);
    try {
      const target =
        targetH == null && targetM == null
          ? null
          : (targetH ?? 0) * 3600 + (targetM ?? 0) * 60;
      const res = await api.raceCreate({
        name: name.trim() || undefined,
        distanceKm: distance,
        targetTimeSec: target,
        sessionType,
      });
      localStorage.setItem(
        ACTIVE_KEY,
        JSON.stringify({ id: res.session.id, startedAt: res.session.started_at })
      );
      setSession(res.session);
      setSplits([]);
      setAnalysis(null);
      setLastAiKm(0);
      setManualMarkTime(false);
    } catch {
      setError('Не удалось начать забег');
    }
  };

  const fix = async (
    force = false,
    override?: { km?: number; cumulativeSec?: number; hr?: number | null }
  ) => {
    if (!session) return;
    const effectiveKm = Math.max(override?.km ?? km, lastKm + 1);
    if (effectiveKm !== km) setKm(effectiveKm);
    if (effectiveKm <= 0) return;
    const cumulative =
      override?.cumulativeSec ?? (hours ?? 0) * 3600 + (minutes ?? 0) * 60;
    const recordedHr = override?.hr !== undefined ? override.hr : hr;
    const diff = cumulative - elapsed;
    if (!force && (diff < -180 || diff > 300)) {
      setPending({
        message: `Таймер ${fmt(elapsed)}, вводишь ${fmt(cumulative)}. Всё верно?`,
        run: () =>
          void fix(true, {
            km: effectiveKm,
            cumulativeSec: cumulative,
            hr: recordedHr,
          }),
      });
      return;
    }
    const last = splits[splits.length - 1];
    if (last) {
      if (effectiveKm <= Number(last.km)) {
        setError(`Км ${effectiveKm} уже был или меньше (последний ${Number(last.km)}). Введи больше.`);
        return;
      }
      if (cumulative <= last.cumulative_sec) {
        setError(`Время ${fmt(cumulative)} меньше предыдущего (${fmt(last.cumulative_sec)}). Проверь.`);
        return;
      }
      const dk = effectiveKm - Number(last.km);
      const dt = cumulative - last.cumulative_sec;
      const pace = dt / dk;
      const targetPace =
        session.target_time_sec && Number(session.distance_km) > 0
          ? session.target_time_sec / Number(session.distance_km)
          : Number(last.cumulative_sec) / Number(last.km);
      const deviates = targetPace > 0 && Math.abs(pace - targetPace) / targetPace > 0.3;
      if (!force && (pace < 150 || pace > 900 || deviates)) {
        setPending({
          message: `Темп ${fmt(pace)}/км отличается от ожидаемого ${fmt(targetPace)}/км. Зафиксировать?`,
          run: () =>
            void fix(true, {
              km: effectiveKm,
              cumulativeSec: cumulative,
              hr: recordedHr,
            }),
        });
        return;
      }
    }
    setError(null);
    setSplits((prev) => [
      ...prev,
      {
        id: `local-${effectiveKm}`,
        km: effectiveKm,
        cumulative_sec: cumulative,
        split_sec: null,
        hr: recordedHr,
        note: null,
      },
    ]);
    try {
      const res = await api.raceSplit(session.id, {
        km: effectiveKm,
        cumulativeSec: cumulative,
        hr: recordedHr,
      });
      setSplits(res.splits);
      setAnalysis(res.analysis);
      hapticPattern([12]);
      (window as any).Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light');
      const newLast = res.splits[res.splits.length - 1];
      if (newLast) {
        setUndoId(newLast.id);
        if (undoTimeout.current) clearTimeout(undoTimeout.current);
        undoTimeout.current = setTimeout(() => setUndoId(null), 10000);
      }
      if (aiEnabled && effectiveKm >= lastAiKm + Math.max(1, aiEvery)) {
        setLastAiKm(effectiveKm);
        void askAi();
      }
    } catch {
      const raw = localStorage.getItem(QUEUE_KEY);
      const queue = raw ? JSON.parse(raw) : [];
      queue.push({ km: effectiveKm, cumulativeSec: cumulative, hr: recordedHr });
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
      setError('Нет связи — отметка сохранена локально');
    }
    setKm(effectiveKm + 1);
    setManualMarkTime(false);
  };

  const quickCumulative = manualMarkTime
    ? (hours ?? 0) * 3600 + (minutes ?? 0) * 60
    : elapsed;

  const quickMark = (overrideKm?: number) => {
    void fix(false, {
      km: overrideKm,
      cumulativeSec: quickCumulative,
      hr,
    });
  };

  const changeHr = (value: number | null) => {
    if (value == null || !Number.isFinite(value)) return;
    const next = Math.min(220, Math.max(40, Math.round(value)));
    setHr(next);
    hapticPattern([8]);
    try {
      localStorage.setItem('smithrun_race_hr', String(next));
    } catch {
      /* не критично */
    }
  };

  const changeMarkMinutes = (deltaMinutes: number) => {
    const base = manualMarkTime
      ? (hours ?? 0) * 3600 + (minutes ?? 0) * 60
      : elapsed;
    const minSec = lastKm > 0 ? lastSec + 1 : 0;
    const next = Math.max(
      minSec,
      Math.min(23 * 3600 + 59 * 60, base + deltaMinutes * 60)
    );
    setHours(Math.floor(next / 3600));
    setMinutes(Math.floor((next % 3600) / 60));
    setManualMarkTime(true);
    hapticPattern([6]);
  };

  const changeKm = (delta: number) => {
    const current = Math.max(km, lastKm + 1);
    const maxKm = Math.max(
      lastKm + 1,
      Math.ceil(Number(session?.distance_km ?? 0))
    );
    const next = Math.min(maxKm, Math.max(lastKm + 1, current + delta));
    setKm(next);
    hapticPattern([6]);
  };

  const changeTargetHours = (delta: number) => {
    const next = Math.min(23, Math.max(0, (targetH ?? 0) + delta));
    setTargetH(next);
    hapticPattern([6]);
  };

  const changeTargetMinutes = (delta: number) => {
    const total = Math.max(
      0,
      Math.min(
        23 * 60 + 59,
        (targetH ?? 0) * 60 + (targetM ?? 0) + delta
      )
    );
    setTargetH(Math.floor(total / 60));
    setTargetM(total % 60);
    hapticPattern([6]);
  };

  const startAiHold = () => {
    if (aiHoldTimer.current) return;
    let p = 0;
    aiHoldRef.current = 1;
    setAiHold(1);
    aiHoldTimer.current = setInterval(() => {
      p += 100 / 20;
      if (p >= 100) {
        if (aiHoldTimer.current) clearInterval(aiHoldTimer.current);
        aiHoldTimer.current = null;
        aiHoldRef.current = 0;
        setAiHold(0);
        hapticPattern([12, 40, 18]);
        setAskOpen(false);
        void askAi();
      } else {
        aiHoldRef.current = p;
        setAiHold(p);
      }
    }, 100);
  };

  const endAiHold = () => {
    if (aiHoldTimer.current) clearInterval(aiHoldTimer.current);
    aiHoldTimer.current = null;
    if (aiHoldRef.current > 0 && aiHoldRef.current < 100) {
      setAskOpen((v) => !v);
    }
    aiHoldRef.current = 0;
    setAiHold(0);
  };

  const stdAnswer = (key: string) => {
    if (!session) return;
    const distance = Number(session.distance_km);
    const target = session.target_time_sec;
    const covered = splits.length ? Number(splits[splits.length - 1].km) : 0;
    const projected = analysis?.projectedFinishSec ?? null;
    const targetPace = target ? target / distance : null;

    if (key === 'finish') {
      setAnswer(
        projected != null
          ? `Прогноз финиша: ${fmt(projected)}. Пройдено ${covered} км за ${fmt(elapsed)}.`
          : 'Пока мало данных — отметьте хотя бы 1 км.'
      );
      return;
    }
    if (key === 'target') {
      if (!target) {
        setAnswer('Цель не задана — укажите её при старте.');
        return;
      }
      setAnswer(
        `Чтобы уложиться в ${fmt(target)}, нужен темп ${fmt(targetPace)}/км.`
      );
      return;
    }
    if (key === 'ontrack') {
      if (!targetPace) {
        setAnswer('Цель не задана.');
        return;
      }
      const planSec = targetPace * covered;
      const diff = elapsed - planSec;
      setAnswer(
        `По графику на ${covered} км: ${fmt(planSec)}, у вас ${fmt(elapsed)} — ${
          diff <= 0 ? 'впереди на ' + fmt(-diff) : 'отставание ' + fmt(diff)
        }.`
      );
      return;
    }
    if (key === 'last3') {
      const last = splits.slice(-3);
      if (last.length === 0) {
        setAnswer('Отметок ещё нет.');
        return;
      }
      const sec = Number(last[last.length - 1].cumulative_sec) - Number(last[0].cumulative_sec);
      const km = Number(last[last.length - 1].km) - Number(last[0].km);
      setAnswer(
        km > 0
          ? `Последние ${km} км: темп ${fmt(sec / km)}/км.`
          : 'Недостаточно отметок для тренда.'
      );
      return;
    }
    if (key === 'hr') {
      const hrs = splits.map((x) => x.hr).filter((x): x is number => x != null);
      if (hrs.length < 2) {
        setAnswer('Пульс отмечен мало раз.');
        return;
      }
      const first = hrs[0];
      const lastHr = hrs[hrs.length - 1];
      setAnswer(
        `Пульс: первый ${first}, последний ${lastHr} (${
          lastHr - first >= 0 ? '+' : ''
        }${lastHr - first}).`
      );
      return;
    }
  };

  const undoLast = async () => {
    if (!session || !undoId) return;
    try {
      const res = await api.raceDeleteSplit(session.id, undoId);
      setSplits(res.splits);
      setAnalysis(res.analysis);
    } finally {
      setUndoId(null);
      if (undoTimeout.current) clearTimeout(undoTimeout.current);
    }
  };

  const startHold = () => {
    if (holdTimer.current) return;
    let p = 0;
    setHoldProgress(1);
    holdTimer.current = setInterval(() => {
      p += 100 / 20; // 2 секунды
      if (p >= 100) {
        if (holdTimer.current) clearInterval(holdTimer.current);
        holdTimer.current = null;
        setHoldProgress(0);
        void fix();
      } else {
        setHoldProgress(p);
      }
    }, 100);
  };

  const cancelHold = () => {
    if (holdTimer.current) clearInterval(holdTimer.current);
    holdTimer.current = null;
    setHoldProgress(0);
  };

  const askAi = async () => {
    if (!session) return;
    setAiBusy(true);
    try {
      const res = await api.raceAnalyze(session.id);
      setAnalysis(res.analysis);
    } catch (err) {
      const code = (err as { message?: string }).message ?? '';
      setError(
        code === 'pro_required'
          ? 'ИИ-анализ доступен в «СмитРан Про».'
          : code === 'ai_limit_reached'
            ? 'Лимит ИИ-действий исчерпан — купите пакет в Аккаунте.'
            : 'ИИ недоступен — показан расчётный прогноз'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const finish = async () => {
    if (!session || finishingRef.current) return;
    finishingRef.current = true;
    try {
      await api.raceFinish(session.id);
      localStorage.removeItem(ACTIVE_KEY);
      localStorage.removeItem(QUEUE_KEY);
      setSession(null);
      setSplits([]);
      setAnalysis(null);
    } catch {
      setError('Не удалось завершить забег');
    } finally {
      finishingRef.current = false;
    }
  };

  const slider = useSlideConfirm({
    trackRef,
    disabled: !session,
    onConfirm: () => void finish(),
  });

  const startVoice = () => {
    if (!testMode || !voiceEnabled) return;
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceError('Этот браузер не поддерживает распознавание речи.');
      return;
    }
    if (voiceListening) return;
    const recognition = new Ctor();
    recognition.lang = 'ru-RU';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    voiceFinalRef.current = '';
    voiceTranscriptRef.current = '';
    voiceHadErrorRef.current = false;
    setVoiceTranscript('');
    setVoiceMessage(null);
    setVoiceError(null);
    recognition.onresult = (event: any) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript ?? '';
        if (result?.isFinal) finalText += ` ${piece}`;
        else interim += ` ${piece}`;
      }
      if (finalText.trim()) {
        voiceFinalRef.current = `${voiceFinalRef.current} ${finalText}`.trim();
      }
      const combined = (voiceFinalRef.current || interim).trim();
      voiceTranscriptRef.current = combined;
      setVoiceTranscript(combined);
    };
    recognition.onerror = (event: any) => {
      voiceHadErrorRef.current = true;
      const code = event?.error;
      setVoiceError(
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Нет доступа к микрофону — разрешите его в браузере.'
          : code === 'no-speech'
            ? 'Ничего не услышал — попробуйте ещё раз.'
            : 'Не удалось распознать голос.'
      );
      setVoiceListening(false);
    };
    recognition.onend = () => {
      setVoiceListening(false);
      recognitionRef.current = null;
      const text = (voiceFinalRef.current || voiceTranscriptRef.current).trim();
      if (text) {
        void voiceProcessRef.current(text);
      } else if (!voiceHadErrorRef.current) {
        setVoiceMessage('Не расслышал команду — попробуйте ещё раз.');
      }
    };
    recognitionRef.current = recognition;
    setVoiceListening(true);
    try {
      recognition.start();
    } catch {
      setVoiceListening(false);
      setVoiceError('Не удалось запустить микрофон.');
    }
  };

  const stopVoice = () => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch {
      /* уже остановлен */
    }
  };

  const changeVoiceEnabled = (value: boolean) => {
    setVoiceEnabled(value);
    try {
      localStorage.setItem('smithrun_race_voice_enabled', value ? '1' : '0');
    } catch {
      /* не критично */
    }
    if (!value) {
      voiceFinalRef.current = '';
      voiceTranscriptRef.current = '';
      voiceHadErrorRef.current = true;
      setVoiceListening(false);
      setVoiceTranscript('');
      setVoiceError(null);
      setVoiceMessage(null);
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        try {
          recognition.abort?.();
        } catch {
          /* уже остановлен */
        }
      }
    }
  };

  const processVoiceCommand = (raw: string) => {
    const text = raw
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[.,!?;:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) return;

    const numberWords: Record<string, number> = {
      один: 1, два: 2, три: 3, четыре: 4, пять: 5, шесть: 6,
      семь: 7, восемь: 8, девять: 9, десять: 10,
      одиннадцать: 11, двенадцать: 12, тринадцать: 13, четырнадцать: 14,
      пятнадцать: 15, шестнадцать: 16, семнадцать: 17, восемнадцать: 18,
      девятнадцать: 19, двадцать: 20, тридцать: 30, сорок: 40,
    };
    const numberFromText = (value: string): number | null => {
      const digits = value.match(/\d{1,3}/);
      if (digits) return Number(digits[0]);
      for (const [word, num] of Object.entries(numberWords)) {
        if (new RegExp(`(^|\\s)${word}(\\s|$)`).test(value)) return num;
      }
      return null;
    };

    if (!session) {
      setVoiceMessage('Сначала начните тренировку или забег.');
      return;
    }
    if (/(помощь|что умеешь|команды)/.test(text)) {
      setVoiceMessage(
        'Команды: «отметить километр», «километр 5», «пульс 145», «какой темп», «прогноз финиша», «по графику», «последние 3 км», «спроси ИИ», «отменить».'
      );
      return;
    }
    if (/(финиш|завершить|закончить)/.test(text)) {
      setVoiceMessage('Для финиша потяните ползунок вправо — голосом забег не завершаю.');
      return;
    }
    const hrMatch = text.match(/(?:пульс|чсс|сердце)[^\d]{0,12}(\d{2,3})/);
    if (hrMatch) {
      const value = Number(hrMatch[1]);
      if (value >= 40 && value <= 220) {
        changeHr(value);
        setVoiceMessage(`Пульс: ${value}.`);
      } else {
        setVoiceMessage('Пульс должен быть от 40 до 220.');
      }
      return;
    }
    const kmMatch = text.match(/(?:километр|км)[^\d]{0,12}(\d{1,2})/);
    if (kmMatch && !/(отметить|отметка|зафиксировать)/.test(text)) {
      const value = Number(kmMatch[1]);
      if (value > lastKm) {
        setKm(value);
        setVoiceMessage(`Километр: ${value}.`);
      } else {
        setVoiceMessage(`Километр ${value} уже позади — следующий ${lastKm + 1}.`);
      }
      return;
    }
    if (/(отметить|отметка|зафиксировать|запиши)/.test(text)) {
      const value = text.match(/(\d{1,2})/);
      if (value) {
        const targetKm = Number(value[1]);
        if (targetKm > lastKm) {
          setKm(targetKm);
          setVoiceMessage(
            `Отмечаю ${targetKm} км — время ${fmt(quickCumulative)}, пульс ${
              hr ?? '—'
            }.`
          );
          quickMark(targetKm);
          return;
        }
      }
      setVoiceMessage(
        `Отмечаю ${Math.max(km, lastKm + 1)} км — время ${fmt(
          quickCumulative
        )}, пульс ${hr ?? '—'}.`
      );
      quickMark();
      return;
    }
    if (/(отмен|убери|удали)/.test(text)) {
      if (undoId) {
        setVoiceMessage('Отменяю последнюю отметку.');
        void undoLast();
      } else {
        setVoiceMessage('Сейчас нечего отменять.');
      }
      return;
    }
    if (/(спроси ии|ии анализ|анализ ии|спроси тренера)/.test(text)) {
      setVoiceMessage('Запрашиваю ИИ-анализ…');
      void askAi();
      return;
    }
    if (/(по графику|где я|ид[еу] по графику)/.test(text)) {
      setAskOpen(true);
      stdAnswer('ontrack');
      setVoiceMessage('Ответ по графику — ниже.');
      return;
    }
    if (/(какой темп|нужен темп|темп цели|целевой темп)/.test(text)) {
      setAskOpen(true);
      stdAnswer('target');
      setVoiceMessage('Целевой темп — ниже.');
      return;
    }
    if (/(прогноз|финиш|сколько осталось|осталось)/.test(text)) {
      setAskOpen(true);
      stdAnswer('finish');
      setVoiceMessage('Прогноз финиша — ниже.');
      return;
    }
    if (/(последние|последних|тренд|темп)/.test(text)) {
      const n = /(последн)/.test(text) ? numberFromText(text) : null;
      if (/последн/.test(text)) {
        setAskOpen(true);
        stdAnswer('last3');
        setVoiceMessage(
          n ? `Последние ${n} км — ниже.` : 'Последние 3 км — ниже.'
        );
        return;
      }
    }
    if (/(пульс)/.test(text)) {
      setAskOpen(true);
      stdAnswer('hr');
      setVoiceMessage('Пульс по отметкам — ниже.');
      return;
    }
    setVoiceMessage('Не понял команду. Скажите «помощь», чтобы услышать список.');
  };

  voiceProcessRef.current = processVoiceCommand;

  const markFields = (
    <>
    <div className="account-subtitle">Отметка</div>
    {testMode ? (
      <>
        <div className="account-subtitle" style={{ marginTop: 0 }}>Километр</div>
        <div className="race-step-row">
          <button
            type="button"
            className="race-step-btn"
            aria-label="Предыдущий километр"
            onClick={() => changeKm(-1)}
            disabled={Math.max(km, lastKm + 1) <= lastKm + 1}
          >
            −1
          </button>
          <b className="race-step-value">
            {Math.max(km, lastKm + 1)}
            <small>км</small>
          </b>
          <button
            type="button"
            className="race-step-btn"
            aria-label="Следующий километр"
            onClick={() => changeKm(1)}
            disabled={
              Math.max(km, lastKm + 1) >=
              Math.max(
                lastKm + 1,
                Math.ceil(Number(session?.distance_km ?? 0))
              )
            }
          >
            +1
          </button>
        </div>
        <div className="account-subtitle" style={{ marginTop: 0 }}>
          Время от старта
        </div>
        <div className="race-step-row is-five">
          <button
            type="button"
            className="race-step-btn is-coarse"
            aria-label="Уменьшить время на 5 минут"
            onClick={() => changeMarkMinutes(-5)}
          >
            −5
          </button>
          <button
            type="button"
            className="race-step-btn is-fine"
            aria-label="Уменьшить время на 1 минуту"
            onClick={() => changeMarkMinutes(-1)}
          >
            −1
          </button>
          <b className="race-step-value">
            {fmt((hours ?? 0) * 3600 + (minutes ?? 0) * 60)}
            <small>время</small>
          </b>
          <button
            type="button"
            className="race-step-btn is-fine"
            aria-label="Увеличить время на 1 минуту"
            onClick={() => changeMarkMinutes(1)}
          >
            +1
          </button>
          <button
            type="button"
            className="race-step-btn is-coarse"
            aria-label="Увеличить время на 5 минут"
            onClick={() => changeMarkMinutes(5)}
          >
            +5
          </button>
        </div>
        {manualMarkTime && (
          <button
            type="button"
            className="race-step-reset"
            onClick={() => {
              setManualMarkTime(false);
              setHours(Math.floor(elapsed / 3600));
              setMinutes(Math.floor((elapsed % 3600) / 60));
            }}
          >
            Вернуть время по таймеру
          </button>
        )}
        <span className="race-step-hint">
          Кнопки меняют время в минутах; при +/−1 точность до минуты. Быстрая
          отметка без правок берёт точное время таймера.
        </span>
      </>
    ) : (
      <>
    <div className="account-subtitle" style={{ marginTop: 0 }}>Километр</div>
    <Wheel
      values={Array.from(
        {
          length: Math.max(
            1,
            Math.ceil(Number(session?.distance_km ?? 0)) - lastKm
          ),
        },
        (_, i) => lastKm + 1 + i
      )}
      value={Math.max(km, lastKm + 1)}
      onChange={setKm}
      label="км"
    />
    <div className="account-subtitle" style={{ marginTop: 0 }}>Время от старта</div>
    <div className="wheel-row">
      <Wheel
        values={HOURS.filter((h) => h >= lastHour)}
        value={Math.max(hours ?? 0, lastHour)}
        onChange={(v) => { setHours(v); setManualMarkTime(true); }}
        label="часы"
      />
      <Wheel
        values={MINUTES.filter(
          (m) => (Math.max(hours ?? 0, lastHour) > lastHour ? true : m >= lastMinute)
        )}
        value={Math.max(minutes ?? 0, (hours ?? 0) > lastHour ? 0 : lastMinute)}
        onChange={(v) => { setMinutes(v); setManualMarkTime(true); }}
        label="минуты"
      />
    </div>
      </>
    )}
    {!testMode && (
      <>
        <div className="account-subtitle" style={{ marginTop: 0 }}>Пульс</div>
        <Wheel values={HR_VALUES} value={hr ?? 120} onChange={(v) => changeHr(v)} label="уд/мин" />
      </>
    )}

    {!testMode && (
      <>
        <div className="account-row">
          <span className="account-label">ИИ при отметке</span>
          <InputSwitch checked={aiEnabled} onChange={(e) => setAiEnabled(e.value)} />
        </div>
        {aiEnabled && (
          <div className="account-row">
            <span className="account-label">Каждые, км</span>
            <InputNumber value={aiEvery} onValueChange={(e) => setAiEvery(e.value ?? 5)} min={1} max={42} showButtons />
          </div>
        )}
      </>
    )}
    </>
  );

  const aiHoldControl = (
    <div className="hold-wrap">
      <Button
        severity="secondary"
        outlined
        disabled={aiBusy}
        onPointerDown={startAiHold}
        onPointerUp={endAiHold}
        onPointerLeave={endAiHold}
        onPointerCancel={endAiHold}
        onContextMenu={(e) => e.preventDefault()}
      >
        <AppIcon name="auto_awesome" size={18} />
        <span>
          {aiBusy
            ? 'ИИ…'
            : aiHold > 0
              ? 'Держи для ИИ…'
              : 'Спросить ИИ'}
        </span>
      </Button>
      <div className="hold-bar" style={{ width: `${aiHold}%` }} />
    </div>
  );

  const finishControl = (
    <>
                  <div
                    className={`finish-track${slider.ready ? ' is-ready' : ''}`}
                    ref={trackRef}
                  >
                    <span
                      className="finish-track__fill"
                      style={{ width: `${Math.max(0, slider.dragX + 52)}px` }}
                    />
                    <span className="finish-track__label">Потяни вправо для финиша</span>
                    <div
                      className={`finish-knob${slider.dragging ? ' is-dragging' : ''}${
                        slider.ready ? ' is-ready' : ''
                      }`}
                      style={{
                        transform: `translateX(${slider.dragX}px) scale(${
                          slider.ready ? 1.1 : slider.dragging ? 1.05 : 1
                        })`,
                      }}
                      {...slider.handlers}
                    >
                      <AppIcon name="double_arrow" size={24} />
                    </div>
                  </div>
    </>
  );

  return (
    <div className="timeline">
      <h1 className="sr-only">Штурман</h1>
      <header className="timeline-header">
        <Button rounded text aria-label="Назад" onClick={onBack}>
          <AppIcon name="arrow_back" size={20} />
        </Button>
        <div className="brand">
          <AppIcon name="explore" size={22} />
          <span>Штурман</span>
        </div>
        <div className="header-spacer" />
        {session && session.status === 'active' && (
          <div className="race-header-live" aria-label="Текущий забег">
            <b className="race-header-time">{fmt(elapsed)}</b>
            <span className="race-header-progress">
              {lastKm}/{Number(session.distance_km)}
            </span>
            <div className="race-header-marks">
              {splits.length === 0 ? (
                <span className="race-header-empty">нет отметок</span>
              ) : (
                splits.map((split) => (
                  <span className="race-header-mark" key={split.id}>
                    <b>{Number(split.km)}</b>
                    <span>{fmt(split.cumulative_sec)}</span>
                  </span>
                ))
              )}
            </div>
          </div>
        )}
      </header>

      <main
        className={`timeline-main${testMode ? ' race-test-main' : ''}${
          testMode && session?.status === 'active' ? ' race-has-quickbar' : ''
        }`}
      >
        {testMode && showTestBar && (
          <div className="race-testbar">
            <span>
              <b>Новый Штурман · прототип</b>
              <span className="race-testbar-note">
                голосовое управление · текущая версия не изменена
              </span>
            </span>
            {onOpenCurrent && (
              <button
                type="button"
                className="race-testbar-link"
                onClick={onOpenCurrent}
              >
                Текущий Штурман
              </button>
            )}
          </div>
        )}
        {(!testMode || !session) && (
        <section className="account-card race-assistant-intro">
          <div className="account-title">
            <AppIcon name="explore" size={18} /> Штурман — помощник на дистанции
          </div>
          <p className="race-assistant-intro-text">
            Штурман нужен на старте, к которому ты шёл, и на тренировке.
            Он работает, даже когда GPS глушат: отмечай километры вручную —
            Штурман посчитает темп, прогноз финиша и покажет, где ты по
            графику. Удерживай «Спросить ИИ» 2 секунды — он ответит про
            темп, пульс и последние километры.
          </p>
        </section>
        )}
        {error && <div className="timeline-error">{error}</div>}

        {!session ? (
          <section className={`account-card${testMode ? ' race-start-card' : ''}`}>
            {testMode && (
              <div className="race-start-head">
                <div className="landing-kicker">Штурман</div>
                <h2>
                  {sessionType === 'race' ? 'Новый забег' : 'Новая тренировка'}
                </h2>
                <p>
                  Отмечайте километры вручную или голосом — темп, прогноз и
                  финиш Штурман посчитает сам.
                </p>
              </div>
            )}
            {!testMode && (
              <div className="account-subtitle">
                {sessionType === 'race' ? 'Новый забег' : 'Новая тренировка'}
              </div>
            )}
            <div className="race-type-chips">
              <button
                type="button"
                className={`race-type-chip${sessionType === 'training' ? ' is-active' : ''}`}
                onClick={() => setSessionType('training')}
              >
                Тренировка
              </button>
              <button
                type="button"
                className={`race-type-chip${sessionType === 'race' ? ' is-active' : ''}`}
                onClick={() => setSessionType('race')}
              >
                Забег
              </button>
            </div>
            <InputText
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Название (необязательно)"
              className="w-full"
            />
            <div className="account-subtitle">Дистанция, км</div>
            {testMode && (
              <div className="race-distance-presets">
                {[5, 10, 21.1, 42.2].map((preset) => {
                  const active =
                    distance != null &&
                    Math.abs(distance - preset) < 0.06;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`race-distance-chip${
                        active ? ' is-active' : ''
                      }`}
                      onClick={() => setDistance(preset)}
                    >
                      {String(preset).replace('.', ',')} км
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`race-distance-chip${
                    distance == null ||
                    ![5, 10, 21.1, 42.2].some(
                      (preset) => Math.abs(distance - preset) < 0.06
                    )
                      ? ' is-active'
                      : ''
                  }`}
                  onClick={() => setDistance(null)}
                >
                  Своя
                </button>
              </div>
            )}
            {(!testMode ||
              distance == null ||
              ![5, 10, 21.1, 42.2].some(
                (preset) => Math.abs(distance - preset) < 0.06
              )) && (
              <div style={{ width: '100%' }}>
                <InputNumber
                  value={distance}
                  onValueChange={(e) => setDistance(e.value ?? null)}
                  allowEmpty
                  minFractionDigits={1}
                  maxFractionDigits={3}
                  locale="ru-RU"
                  useGrouping={false}
                  style={{ width: '100%' }}
                  inputStyle={{ width: '100%' }}
                />
              </div>
            )}
            <div className="account-subtitle">Цель (ч : мин)</div>
            {testMode && (
              <span className="race-start-hint">
                Можно оставить нули — тогда цель не задаётся и Штурман считает
                только прогноз.
              </span>
            )}
            {testMode ? (
              <div className="race-target-controls">
                <div className="race-target-group">
                  <span className="race-target-label">Часы</span>
                  <div className="race-step-row">
                    <button
                      type="button"
                      className="race-step-btn"
                      aria-label="Уменьшить цель на 1 час"
                      onClick={() => changeTargetHours(-1)}
                      disabled={(targetH ?? 0) <= 0}
                    >
                      −1
                    </button>
                    <b className="race-step-value">
                      {targetH ?? 0}
                      <small>ч</small>
                    </b>
                    <button
                      type="button"
                      className="race-step-btn"
                      aria-label="Увеличить цель на 1 час"
                      onClick={() => changeTargetHours(1)}
                      disabled={(targetH ?? 0) >= 23}
                    >
                      +1
                    </button>
                  </div>
                </div>
                <div className="race-target-group">
                  <span className="race-target-label">Минуты</span>
                  <div className="race-step-row is-five">
                    <button
                      type="button"
                      className="race-step-btn is-coarse"
                      aria-label="Уменьшить цель на 5 минут"
                      onClick={() => changeTargetMinutes(-5)}
                      disabled={
                        (targetH ?? 0) * 60 + (targetM ?? 0) <= 0
                      }
                    >
                      −5
                    </button>
                    <button
                      type="button"
                      className="race-step-btn is-fine"
                      aria-label="Уменьшить цель на 1 минуту"
                      onClick={() => changeTargetMinutes(-1)}
                      disabled={
                        (targetH ?? 0) * 60 + (targetM ?? 0) <= 0
                      }
                    >
                      −1
                    </button>
                    <b className="race-step-value">
                      {String(targetM ?? 0).padStart(2, '0')}
                      <small>мин</small>
                    </b>
                    <button
                      type="button"
                      className="race-step-btn is-fine"
                      aria-label="Увеличить цель на 1 минуту"
                      onClick={() => changeTargetMinutes(1)}
                      disabled={
                        (targetH ?? 0) * 60 + (targetM ?? 0) >=
                        23 * 60 + 59
                      }
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="race-step-btn is-coarse"
                      aria-label="Увеличить цель на 5 минут"
                      onClick={() => changeTargetMinutes(5)}
                      disabled={
                        (targetH ?? 0) * 60 + (targetM ?? 0) >=
                        23 * 60 + 59
                      }
                    >
                      +5
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="wheel-row">
                <Wheel values={HOURS} value={targetH ?? 0} onChange={(v) => setTargetH(v)} label="часы" />
                <Wheel values={MINUTES} value={targetM ?? 0} onChange={(v) => setTargetM(v)} label="минуты" />
              </div>
            )}

            <Button
              severity="secondary"
              outlined
              className={testMode ? 'race-start-forecast' : undefined}
              onClick={() => void getForecast()}
              disabled={!distance || forecastBusy}
            >
              <AppIcon name="auto_awesome" size={18} />
              <span>{forecastBusy ? 'Считаем…' : 'Прогноз по истории'}</span>
            </Button>
            {forecast && (
              <div className="account-hint" style={{ fontSize: '0.8rem' }}>
                <div>
                  Прогноз: <b>{forecast.predictedLabel}</b>
                  {' · '}
                  {forecast.source === 'v2'
                    ? forecast.calibrated
                      ? 'v2, откалиброван'
                      : 'v2, прикидка'
                    : 'эвристика'}
                </div>
                <div className="forecast-source">
                  {forecast.runsUsed} пробежек за 120 дней
                  {forecast.raceResultsUsed > 0
                    ? ` · ${forecast.raceResultsUsed} прошедших стартов`
                    : ''}
                </div>

                {forecast.intervalPct != null &&
                  forecast.intervalLoLabel &&
                  forecast.intervalHiLabel && (
                    <div className="forecast-source">
                      Интервал ±{Math.round(forecast.intervalPct)}%:{' '}
                      {forecast.intervalLoLabel} — {forecast.intervalHiLabel}
                    </div>
                  )}

                {forecast.scales.length > 0 && (
                  <div className="forecast-breakdown">
                    {forecast.scales.map((scale: { tau: number; paceSecPerKm: number }) => (
                      <span key={scale.tau}>
                        τ {scale.tau} дн.
                        <b>
                          {Math.floor(scale.paceSecPerKm / 60)}:
                          {String(scale.paceSecPerKm % 60).padStart(2, '0')}
                          /км
                        </b>
                      </span>
                    ))}
                  </div>
                )}

                {forecast.dataQuality &&
                  forecast.dataQuality.checks.some(
                    (check: {
                      ok: boolean;
                      label: string;
                      have: number;
                      need: number;
                    }) => !check.ok
                  ) && (
                    <div className="forecast-source">
                      Для уверенного прогноза:{' '}
                      {forecast.dataQuality.checks
                        .filter(
                          (check: {
                            ok: boolean;
                            label: string;
                            have: number;
                            need: number;
                          }) => !check.ok
                        )
                        .slice(0, 2)
                        .map(
                          (check: {
                            label: string;
                            have: number;
                            need: number;
                          }) => `${check.label} ${check.have}/${check.need}`
                        )
                        .join(' · ')}
                    </div>
                  )}

                <Button size="small" text onClick={applyForecastTarget}>
                  <AppIcon name="flag" size={16} />
                  Подставить в цель
                </Button>

                {forecast.advice?.length > 0 && (
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1rem' }}>
                    {forecast.advice.map((a: string, i: number) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <Button
              className={testMode ? 'race-start-run' : undefined}
              onClick={() => void start()}
              disabled={!distance}
            >
              <AppIcon name="play_arrow" size={18} />
              <span>Старт</span>
            </Button>
          </section>
        ) : (
          <>
            <section className="account-card">
              <div className="account-row">
                <span className="account-label">Время</span>
                <b style={{ fontSize: '2rem', fontFamily: 'monospace' }}>{fmt(elapsed)}</b>
              </div>
              <div className="account-row">
                <span className="account-label">Пройдено</span>
                <b>
                  {splits.length > 0 ? Number(splits[splits.length - 1].km) : 0} /{' '}
                  {Number(session.distance_km)} км
                </b>
              </div>
              {testMode && (
                <div className="race-progress" aria-hidden="true">
                  <span
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          2,
                          (lastKm / Math.max(0.1, Number(session.distance_km))) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              )}
              {testMode && (
                <div className="race-hr-row">
                  <span className="race-hr-label">
                    <AppIcon name="favorite" size={16} /> Пульс на отметке
                  </span>
                  <div className="race-hr-controls">
                    <button
                      type="button"
                      className="race-hr-step is-coarse"
                      aria-label="Уменьшить пульс на 5"
                      onClick={() => changeHr((hr ?? 120) - 5)}
                    >
                      −5
                    </button>
                    <button
                      type="button"
                      className="race-hr-step is-fine"
                      aria-label="Уменьшить пульс на 1"
                      onClick={() => changeHr((hr ?? 120) - 1)}
                    >
                      −1
                    </button>
                    <b className="race-hr-value">
                      {hr ?? '—'} <small>уд/мин</small>
                    </b>
                    <button
                      type="button"
                      className="race-hr-step is-fine"
                      aria-label="Увеличить пульс на 1"
                      onClick={() => changeHr((hr ?? 120) + 1)}
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="race-hr-step is-coarse"
                      aria-label="Увеличить пульс на 5"
                      onClick={() => changeHr((hr ?? 120) + 5)}
                    >
                      +5
                    </button>
                  </div>
                </div>
              )}

              {testMode && (
                <div className="race-ai-block">
                  <div className="race-ai-settings">
                    <div className="race-ai-setting">
                      <span>ИИ при отметке</span>
                      <InputSwitch
                        checked={aiEnabled}
                        onChange={(e) => setAiEnabled(e.value)}
                      />
                    </div>
                    {aiEnabled && (
                      <div className="race-ai-setting">
                        <span>Каждые, км</span>
                        <InputNumber
                          value={aiEvery}
                          onValueChange={(e) => setAiEvery(e.value ?? 5)}
                          min={1}
                          max={42}
                          showButtons
                        />
                      </div>
                    )}
                  </div>
                  {aiHoldControl}
                  <span className="race-ai-hint">
                    Удерживайте кнопку 2 секунды — Штурман разберёт темп, пульс и
                    график.
                  </span>
                </div>
              )}

              {testMode && (
                <div className={`race-voice${voiceEnabled ? '' : ' is-off'}`}>
                  <div className="race-voice-head">
                    <span className="race-voice-title">
                      <AppIcon name="mic" size={18} /> Голосовое управление
                    </span>
                    <div className="race-voice-switch">
                      <span>{voiceEnabled ? 'Голос' : 'Вручную'}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={voiceEnabled}
                        aria-label="Голосовое управление"
                        className={`race-voice-toggle${
                          voiceEnabled ? ' is-on' : ''
                        }`}
                        onClick={() => changeVoiceEnabled(!voiceEnabled)}
                      >
                        <span className="race-voice-toggle-knob" />
                      </button>
                    </div>
                  </div>
                  {voiceEnabled ? (
                    <>
                      {!voiceSupported && (
                        <span className="race-voice-warn">
                          Браузер не поддерживает распознавание речи — работайте
                          кнопками ниже.
                        </span>
                      )}
                      <div className="race-voice-row">
                        <button
                          type="button"
                          className={`race-voice-btn${
                            voiceListening ? ' is-listening' : ''
                          }`}
                          disabled={!voiceSupported}
                          onPointerDown={startVoice}
                          onPointerUp={stopVoice}
                          onPointerLeave={stopVoice}
                          onPointerCancel={stopVoice}
                          onContextMenu={(event) => event.preventDefault()}
                        >
                          <AppIcon
                            name={voiceListening ? 'mic' : 'mic_none'}
                            size={20}
                          />
                          <span>
                            {voiceListening
                              ? 'Слушаю…'
                              : 'Держите и говорите'}
                          </span>
                        </button>
                        <div className="race-voice-status">
                          {voiceTranscript ? (
                            <b>«{voiceTranscript}»</b>
                          ) : (
                            <span>
                              «Отметить километр», «пульс 145», «какой темп»,
                              «прогноз финиша», «спроси ИИ», «помощь»
                            </span>
                          )}
                          {voiceMessage && (
                            <span className="race-voice-message">
                              {voiceMessage}
                            </span>
                          )}
                          {voiceError && (
                            <span className="race-voice-error">
                              {voiceError}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="race-voice-hint">
                        Голосовые команды работают через распознавание речи
                        браузера. Микрофон включается только на время
                        удержания кнопки.
                      </div>
                    </>
                  ) : (
                    <div className="race-voice-off">
                      Голос выключен — управляйте отметками, ИИ и финишем
                      кнопками ниже.
                    </div>
                  )}
                </div>
              )}

              {testMode && (
                <div className="race-mark-preview">
                  <span>Следующая отметка</span>
                  <b>
                    {Math.max(km, lastKm + 1)} км · {fmt(quickCumulative)}
                    {manualMarkTime ? ' (вручную)' : ' (таймер)'} · пульс{' '}
                    {hr ?? '—'}
                  </b>
                </div>
              )}
              {testMode ? (
                <details className="race-mark-fold">
                  <summary>
                    {testMode
                      ? 'Изменить км и время отметки'
                      : 'Изменить км, время и пульс'}
                  </summary>
                  {markFields}
                </details>
              ) : (
                markFields
              )}

              {askOpen && (
                <div className="ask-panel">
                  <div className="account-hint" style={{ fontSize: '0.72rem' }}>
                    Готовые ответы (без ИИ). Удерживай кнопку 2 сек — спросить ИИ.
                  </div>
                  <div className="ask-chips">
                    {[
                      ['finish', 'Прогноз финиша'],
                      ['target', 'Какой темп нужен'],
                      ['ontrack', 'Где я по графику'],
                      ['last3', 'Последние 3 км'],
                      ['hr', 'Пульс'],
                    ].map(([key, label]) => (
                      <button key={key} className="ask-chip" onClick={() => stdAnswer(key)}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {answer && <div className="ask-answer">{answer}</div>}
                </div>
              )}
              {error && (
                <div className="timeline-error" style={{ marginTop: '0.35rem' }}>
                  {error}
                </div>
              )}
              {(pending || !testMode) && (
              <div
                className={`account-actions race-actions${
                  testMode ? ' race-test-actions' : ''
                }`}
              >
                {pending ? (
                  <>
                    <div className="account-hint" style={{ width: '100%', textAlign: 'center' }}>
                      {pending.message}
                    </div>
                    <Button
                      onClick={() => {
                        const run = pending.run;
                        setPending(null);
                        run();
                      }}
                    >
                      <AppIcon name="check" size={18} />
                      <span>Да, верно</span>
                    </Button>
                    <Button severity="secondary" outlined onClick={() => setPending(null)}>
                      <AppIcon name="edit" size={18} />
                      <span>Исправить</span>
                    </Button>
                  </>
                ) : !testMode ? (
                  undoId ? (
                    <Button severity="secondary" outlined onClick={() => void undoLast()}>
                      <AppIcon name="undo" size={18} />
                      <span>Отменить · {undoSec}с</span>
                    </Button>
                  ) : (
                    <div className="hold-wrap">
                      <Button
                        onPointerDown={startHold}
                        onPointerUp={cancelHold}
                        onPointerLeave={cancelHold}
                        onPointerCancel={cancelHold}
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        <AppIcon name="flag" size={18} />
                        <span>{holdProgress > 0 ? 'Держи…' : 'Держи 2 сек'}</span>
                      </Button>
                      <div className="hold-bar" style={{ width: `${holdProgress}%` }} />
                    </div>
                  )
                ) : null}
                {!testMode && aiHoldControl}
                {!testMode && finishControl}
              </div>
              )}
            </section>

            {analysis && (
              <section className="account-card">
                <div className="account-card-head">
                  <span className="account-title">
                    <AppIcon name="insights" size={20} /> Прогноз
                  </span>
                  {analysis.ai && <span className="account-hint">ИИ</span>}
                </div>
                <div className="account-row">
                  <span className="account-label">Средний темп</span>
                  <b>{analysis.paceLabel ?? '—'}/км</b>
                </div>
                <div className="account-row">
                  <span className="account-label">Прогноз финиша</span>
                  <b>{analysis.projectedLabel ?? '—'}</b>
                </div>
                {analysis.deltaSec != null && (
                  <div className="account-row">
                    <span className="account-label">К цели</span>
                    <b style={{ color: analysis.deltaSec > 0 ? '#e8a838' : '#6fbf73' }}>
                      {analysis.deltaSec > 0 ? '+' : ''}
                      {Math.round(analysis.deltaSec / 60)} мин
                    </b>
                  </div>
                )}
                <div className="account-row">
                  <span className="account-label">Тренд</span>
                  <b>
                    {analysis.trend === 'faster' ? 'ускоряешься' : analysis.trend === 'slower' ? 'замедляешься' : 'стабильно'}
                  </b>
                </div>
                {analysis.advice?.length > 0 && (
                  <ul className="account-hint" style={{ margin: 0, paddingLeft: '1rem' }}>
                    {analysis.advice.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {splits.length > 0 && (
              <section className="account-card">
                <div className="account-subtitle">Отметки</div>
                {splits.map((s) => (
                  <div key={s.id} className="account-row">
                    <span className="account-label">{Number(s.km)} км</span>
                    <span style={{ fontFamily: 'monospace' }}>
                      {fmt(s.cumulative_sec)}
                      {s.hr ? ` · HR ${s.hr}` : ''}
                    </span>
                  </div>
                ))}
              </section>
            )}

            {testMode && (
              <section className="account-card race-finish-card">
                <div className="account-card-head">
                  <span className="account-title">
                    <AppIcon name="flag" size={20} /> Финиш забега
                  </span>
                  <span className="account-hint">
                    потяните ползунок вправо
                  </span>
                </div>
                {finishControl}
              </section>
            )}
          </>
        )}
      </main>
      {testMode && session && session.status === 'active' && (
        <div className="race-quickbar" role="region" aria-label="Быстрые действия">
          {pending ? (
            <div className="race-quickbar-note">
              Подтвердите отметку в карточке выше
            </div>
          ) : undoId ? (
            <button
              type="button"
              className="race-quickbar-mark is-undo"
              onClick={() => void undoLast()}
            >
              <AppIcon name="undo" size={22} />
              <span>
                <b>Отменить отметку</b>
                <small>{undoSec} с</small>
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="race-quickbar-mark"
              onClick={() => quickMark()}
            >
              <AppIcon name="flag" size={22} />
              <span>
                <b>Отметить {Math.max(km, lastKm + 1)} км</b>
                <small>
                  {fmt(quickCumulative)} · пульс {hr ?? '—'}
                </small>
              </span>
            </button>
          )}
          {voiceEnabled && voiceSupported && (
            <button
              type="button"
              className={`race-quickbar-mic${
                voiceListening ? ' is-listening' : ''
              }`}
              aria-label="Голосовая команда"
              onPointerDown={startVoice}
              onPointerUp={stopVoice}
              onPointerLeave={stopVoice}
              onPointerCancel={stopVoice}
              onContextMenu={(event) => event.preventDefault()}
            >
              <AppIcon name={voiceListening ? 'mic' : 'mic_none'} size={22} />
              <span>{voiceListening ? 'Слушаю…' : 'Голос'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
