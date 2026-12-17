// src/pages/PlannerPage.tsx
//
// Отдельный вид PDF — «Беговой дневник» (v1.0): страницы с общей
// информацией и недельные развороты плана с полями для рукописных отметок.
// Открывается по #/print/planner, PDF собирается из A4-страниц.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import QRCode from 'qrcode';

import {
  api,
  type FormModelData,
  type GlobalPlan,
  type GlobalPlanRace,
  type PlanSession,
  type PlanWeek,
  type Readiness,
  type ReferralInfo,
  type TrainingLoad,
  type TrainingSummary,
} from '../api';
import AppIcon from '../components/AppIcon';
import { DIARY_VERSION, REPORT_VERSION, savePagesAsPdf } from '../lib/pdfExport';
import { withBase } from '../lib/router';
import {
  fmtDay,
  fmtShort,
  fmtTarget,
  km,
  shortKm,
  todayIso,
} from '../lib/format';

const APP_URL = 'https://smthrun.ru';

const PHASE_LABELS: Record<string, string> = {
  base: 'база',
  build: 'развитие',
  peak: 'пик',
  taper: 'тейпер',
  race: 'старт',
};

const DAY_LABELS: Record<string, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

type ReportWeek = PlanWeek & {
  races?: GlobalPlanRace[];
  isMainRace?: boolean;
};

function fmtPct(value: number | string): string {
  return String(value).replace('.', ',');
}

function fmtDurationMin(min: number | null | undefined): string {
  if (min == null || !Number.isFinite(min)) return '—';
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} ч ${String(m).padStart(2, '0')} мин` : `${m} мин`;
}

function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dayDate(weekStart: string, index: number): string {
  const iso = addDaysIso(weekStart, index);
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
}

function weekSessions(week: ReportWeek): PlanSession[] {
  if (week.sessions && week.sessions.length > 0) return week.sessions;
  const list: PlanSession[] = [];
  if (week.longKm > 0) {
    list.push({
      day: week.longDay ?? 'sun',
      type: 'long',
      km: week.longKm,
      label: 'длинная',
    });
  }
  if (week.qualitySessions && week.qualitySessions.length > 0) {
    for (const item of week.qualitySessions) {
      list.push({
        day: item.day,
        type: 'quality',
        km: null,
        label: item.label,
      });
    }
  } else if (week.qualityDay && week.quality) {
    list.push({
      day: week.qualityDay,
      type: 'quality',
      km: null,
      label: week.quality,
    });
  }
  return list;
}

function Lines({ count = 4 }: { count?: number }) {
  return (
    <div className="planner-lines">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

function PlannerHeader({
  brand,
  logoSrc,
  right,
}: {
  brand: string;
  logoSrc: string;
  right: string;
}) {
  return (
    <div className="pdf-page-header planner-page-header">
      <img src={logoSrc} alt="smith.run" />
      <span>
        {brand} · {right}
      </span>
    </div>
  );
}

function InfoCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="planner-kpi">
      <span>{label}</span>
      <b>{value}</b>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export default function PlannerPage({
  brand,
  onBack,
}: {
  brand: string;
  onBack: () => void;
}) {
  const [globalPlan, setGlobalPlan] = useState<GlobalPlan | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [summary, setSummary] = useState<TrainingSummary | null>(null);
  const [load, setLoad] = useState<TrainingLoad | null>(null);
  const [formModel, setFormModel] = useState<FormModelData | null>(null);
  const [referral, setReferral] = useState<ReferralInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [qrApp, setQrApp] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [qrRef, setQrRef] = useState('');
  const pagesWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const gpRes = await api.globalPlan();
        const main = gpRes.plan.mainRace;
        const [rdRes, summaryRes, loadRes, formRes, refRes] =
          await Promise.all([
            api
              .trainingReadiness({ plannedRaceId: main.id })
              .catch(() => null),
            api.trainingSummary(90).catch(() => null),
            api.trainingLoad(90).catch(() => null),
            api.trainingFormModel().catch(() => null),
            api.referral().catch(() => null),
          ]);
        if (!alive) return;
        setGlobalPlan(gpRes.plan);
        setReadiness(rdRes?.readiness ?? null);
        setSummary(summaryRes?.summary ?? null);
        setLoad(loadRes);
        setFormModel(formRes?.model ?? null);
        setReferral(refRes?.referral ?? null);
      } catch {
        if (alive) {
          setError(
            'Не удалось собрать дневник. Нужны главный старт и история пробежек.'
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [retryTick]);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(APP_URL, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: 'M',
      color: { dark: '#141922', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrApp(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loading || error) return;
    const el = pagesWrapRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      setPreviewScale(Math.min(1, Math.max(0.3, (width - 12) / 794)));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [loading, error]);

  useEffect(() => {
    const link = referral?.link;
    if (!link) {
      setQrRef('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(link, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: 'M',
      color: { dark: '#141922', light: '#ffffff' },
    })
      .then((url) => {
        if (alive) setQrRef(url);
      })
      .catch(() => {
        if (alive) setQrRef('');
      });
    return () => {
      alive = false;
    };
  }, [referral?.link]);

  const plan = readiness?.plan ?? null;
  const mainRace = globalPlan?.mainRace ?? null;
  const weeks: ReportWeek[] = useMemo(() => {
    if (globalPlan) return globalPlan.weeks;
    return (plan?.weeks ?? []).map((week) => ({
      ...week,
      races: [],
      isMainRace: week.phase === 'race',
    }));
  }, [globalPlan, plan]);
  const today = todayIso();
  const currentWeekNo =
    weeks.find((week) => today >= week.startDate && today <= week.endDate)
      ?.week ?? null;
  const weekPairs = useMemo(() => {
    const pairs: ReportWeek[][] = [];
    for (let i = 0; i < weeks.length; i += 2) pairs.push(weeks.slice(i, i + 2));
    return pairs;
  }, [weeks]);
  const totalPages = 1 + 2 + weekPairs.length + 2;
  const logoSrc = withBase('/logo-smithrun.png');
  const generatedLabel = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const predictedLabel = readiness?.predictedLabel ?? '—';
  const projectedLabel =
    readiness?.projection?.projectedLabel ?? plan?.projectedLabel ?? '—';
  const targetLabel =
    mainRace?.targetTimeSec != null ? fmtTarget(mainRace.targetTimeSec) : '—';
  const phaseRanges = useMemo(() => {
    const result: Array<{
      phase: string;
      from: number;
      to: number;
      startDate: string;
      endDate: string;
      kmMin: number;
      kmMax: number;
    }> = [];
    for (const week of weeks) {
      const last = result[result.length - 1];
      if (last && last.phase === week.phase) {
        last.to = week.week;
        last.endDate = week.endDate;
        last.kmMin = Math.min(last.kmMin, week.km);
        last.kmMax = Math.max(last.kmMax, week.km);
      } else {
        result.push({
          phase: week.phase,
          from: week.week,
          to: week.week,
          startDate: week.startDate,
          endDate: week.endDate,
          kmMin: week.km,
          kmMax: week.km,
        });
      }
    }
    return result;
  }, [weeks]);

  const savePdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfNotice(null);
    try {
      await document.fonts.ready;
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      const pages = Array.from(
        document.querySelectorAll<HTMLElement>('.planner-pages .pdf-page')
      );
      await savePagesAsPdf(
        pages,
        `smthrun-diary-v${DIARY_VERSION}-${todayIso()}.pdf`,
        (done, total) => setPdfProgress(`${done} / ${total}`)
      );
    } catch (err) {
      console.error('[planner] pdf failed', err);
      setPdfNotice('Не удалось сохранить PDF — открываю печать.');
      window.print();
    } finally {
      setPdfBusy(false);
      setPdfProgress(null);
    }
  };

  if (loading) {
    return (
      <div className="report-shell planner-shell">
        <div className="report-topbar">
          <Button text onClick={onBack}>
            <AppIcon name="arrow_back" size={18} />
            Назад
          </Button>
        </div>
        <div className="report-loading">Собираем дневник…</div>
      </div>
    );
  }

  if (error || !globalPlan || !mainRace) {
    return (
      <div className="report-shell planner-shell">
        <div className="report-topbar">
          <Button text onClick={onBack}>
            <AppIcon name="arrow_back" size={18} />
            Назад
          </Button>
        </div>
        <div className="report-loading">
          <p>{error ?? 'Нет данных для дневника.'}</p>
          <Button size="small" onClick={() => setRetryTick((v) => v + 1)}>
            <AppIcon name="refresh" size={16} />
            Повторить
          </Button>
        </div>
      </div>
    );
  }

  const renderFooter = (pageNo: number) => (
    <div className="pdf-page-footer planner-page-footer">
      <span>
        {brand} · дневник v{DIARY_VERSION} · {generatedLabel}
      </span>
      <span>
        {pageNo} / {totalPages}
      </span>
    </div>
  );

  const renderWeekBlock = (week: ReportWeek, key: string) => {
    const sessions = weekSessions(week);
    const isRace = week.isMainRace || week.phase === 'race';
    const isCurrent = week.week === currentWeekNo;
    return (
      <div
        className={`planner-week-block${isRace ? ' is-race' : ''}${
          isCurrent ? ' is-current' : ''
        }`}
        key={key}
      >
        <div className="planner-week-head">
          <div className="planner-week-title">
            <b>Неделя {week.week}</b>
            <span>
              {fmtShort(week.startDate)} — {fmtShort(week.endDate)}
            </span>
            <i>{PHASE_LABELS[week.phase] ?? week.phase}</i>
          </div>
          <div className="planner-week-plan">
            <span>
              План: <b>{week.km} км</b> · длинная {shortKm(week.longKm)} км
            </span>
            <span className="planner-week-fact">
              Факт: <u> </u> км
            </span>
          </div>
        </div>
        <div className="planner-day-head">
          <span>День</span>
          <span>План тренировки</span>
          <span />
          <span>км</span>
          <span>темп</span>
          <span>пульс</span>
          <span>Заметка</span>
        </div>
        {DAY_ORDER.map((day, index) => {
          const list = sessions.filter((session) => session.day === day);
          const planText = list
            .map((session) => {
              const label = session.label ?? session.type;
              return `${label}${
                session.km != null ? ` · ${shortKm(session.km)} км` : ''
              }`;
            })
            .join(' + ');
          const rowType = list.length > 0 ? list[0].type : 'rest';
          return (
            <div className={`planner-day-row type-${rowType}`} key={day}>
              <div className="planner-day-date">
                <b>{DAY_LABELS[day]}</b>
                <span>{dayDate(week.startDate, index)}</span>
              </div>
              <div className="planner-day-plan">
                {planText || 'отдых'}
              </div>
              <span className="planner-check" />
              <span className="planner-write" />
              <span className="planner-write" />
              <span className="planner-write" />
              <span className="planner-write planner-write-note" />
            </div>
          );
        })}
        <div className="planner-week-summary">
          <span>Итоги недели и самочувствие:</span>
          <i />
        </div>
      </div>
    );
  };

  let pageNo = 1;
  const nextPage = () => {
    pageNo += 1;
    return pageNo;
  };

  return (
    <div className="report-shell planner-shell">
      <div className="report-topbar">
        <Button text onClick={onBack}>
          <AppIcon name="arrow_back" size={18} />
          Назад
        </Button>
        <div className="report-topbar-actions">
          <a className="report-variant-link" href="#/print/report">
            Отчёт v{REPORT_VERSION}
          </a>
          {pdfNotice && (
            <span className="report-screen-hint">{pdfNotice}</span>
          )}
          <Button
            disabled={pdfBusy || !qrApp || (referral != null && !qrRef)}
            onClick={() => void savePdf()}
          >
            <AppIcon name="download" size={16} />
            {pdfBusy
              ? `Сохраняем PDF…${pdfProgress ? ` ${pdfProgress}` : ''}`
              : 'Скачать PDF'}
          </Button>
        </div>
      </div>

      <div className="planner-pages-wrap" ref={pagesWrapRef}>
        <div
          className="planner-pages"
          style={
            pdfBusy
              ? undefined
              : ({ zoom: previewScale } as React.CSSProperties)
          }
        >
        {/* 1. Обложка дневника */}
        <div className="pdf-page planner-page planner-cover-page">
          <div className="planner-cover-inner">
            <div className="planner-cover-top">
              <img className="planner-logo" src={logoSrc} alt="smith.run" />
              <div className="planner-cover-date">
                <span>Беговой дневник</span>
                <b>Версия {DIARY_VERSION}</b>
                <small>{generatedLabel}</small>
              </div>
            </div>

            <div className="planner-cover-main">
              <span className="planner-kicker">Ежедневник подготовки</span>
              <h1>
                Мой беговой
                <br />
                дневник
              </h1>
              <p className="planner-cover-lead">
                {brand} · план тренировок, старты и место для рукописных
                заметок. Распечатайте или заполняйте на планшете.
              </p>

              <div className="planner-cover-race">
                <div>
                  <span>Главный старт</span>
                  <b>{mainRace.name ?? 'Старт'}</b>
                </div>
                <div>
                  <span>Дата</span>
                  <b>{fmtDay(mainRace.date)}</b>
                </div>
                <div>
                  <span>Дистанция</span>
                  <b>{km(mainRace.distanceKm)}</b>
                </div>
                <div>
                  <span>Цель</span>
                  <b>{targetLabel}</b>
                </div>
              </div>

              <div className="planner-cover-fields">
                <label>
                  <span>Моя цель на подготовку</span>
                  <i />
                </label>
                <label>
                  <span>Целевое время на старте</span>
                  <i />
                </label>
                <label>
                  <span>Что для меня важно в этом цикле</span>
                  <i />
                </label>
              </div>

              <div className="planner-cover-targets">
                <span>
                  Прогноз сейчас: <b>{predictedLabel}</b>
                </span>
                <span>
                  По плану: <b>{projectedLabel}</b>
                </span>
                <span>
                  Недель до старта: <b>{plan?.weeksAvailable ?? weeks.length}</b>
                </span>
              </div>
            </div>

            <div className="planner-cover-share">
              <div className="planner-cover-qr">
                {qrApp ? <img src={qrApp} alt="QR-код" /> : null}
              </div>
              <div>
                <b>
                  Открыть в {brand}: {APP_URL.replace('https://', '')}
                </b>
                <span>
                  {referral
                    ? `Код приглашения: ${referral.code}`
                    : 'План, прогноз и разбор пробежек'}
                </span>
              </div>
              <span className="planner-cover-page-no">
                1 / {totalPages}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Общая информация */}
        <div className="pdf-page planner-page">
          <PlannerHeader
            brand={brand}
            logoSrc={logoSrc}
            right={`дневник v${DIARY_VERSION}`}
          />
          <div className="pdf-page-body planner-body">
            <h2 className="planner-h2">Общая информация</h2>
            <div className="planner-race-line">
              <div>
                <span>Главный старт</span>
                <b>
                  {mainRace.name ?? 'Старт'} · {fmtDay(mainRace.date)} ·{' '}
                  {km(mainRace.distanceKm)}
                </b>
              </div>
              <div>
                <span>Цель</span>
                <b>{targetLabel}</b>
              </div>
            </div>

            <div className="planner-kpi-grid">
              <InfoCard
                label="Текущий прогноз"
                value={predictedLabel}
                hint={`на ${km(mainRace.distanceKm)}`}
              />
              <InfoCard
                label="Прогноз по плану"
                value={projectedLabel}
                hint={
                  plan
                    ? `пик ${plan.peakKm} км/нед · длинная ${plan.peakLongKm} км`
                    : undefined
                }
              />
              <InfoCard
                label="Объём за 90 дней"
                value={summary ? `${shortKm(summary.totalKm)} км` : '—'}
                hint={
                  summary
                    ? `${fmtPct(
                        Math.round(summary.weeklyKm * 10) / 10
                      )} км/нед · ${fmtPct(summary.daysPerWeek)} дн/нед`
                    : undefined
                }
              />
              <InfoCard
                label="Оценка готовности"
                value={
                  readiness?.score != null
                    ? `${readiness.score}/100`
                    : '—'
                }
                hint={
                  readiness?.level
                    ? readiness.level === 'ready'
                      ? 'высокая готовность'
                      : readiness.level === 'almost'
                        ? 'почти готов'
                        : 'низкая готовность'
                    : undefined
                }
              />
            </div>

            <div className="planner-info-cols">
              <div className="planner-info-block">
                <h3>Форма и объём</h3>
                <ul className="planner-info-list">
                  <li>
                    Пробежек за 90 дней:{' '}
                    <b>{summary?.runs ?? '—'}</b>
                  </li>
                  <li>
                    Средний темп: <b>{summary?.avgPaceLabel ?? '—'}</b>
                    {summary?.avgHr != null
                      ? ` · пульс ${summary.avgHr}`
                      : ''}
                  </li>
                  <li>
                    Длинная:{' '}
                    <b>
                      {summary?.longest
                        ? km(summary.longest.distanceKm)
                        : '—'}
                    </b>
                  </li>
                  <li>
                    HRmax / пульс покоя:{' '}
                    <b>
                      {summary?.zones?.hrMax ?? '—'} /{' '}
                      {summary?.zones?.restingHr ?? '—'}
                    </b>
                  </li>
                  <li>
                    Нагрузка:{' '}
                    <b>
                      {load?.current
                        ? `CTL ${Math.round(
                            load.current.ctl
                          )} · ATL ${Math.round(
                            load.current.atl
                          )} · TSB ${Math.round(load.current.tsb)}`
                        : '—'}
                    </b>
                  </li>
                  {formModel?.durability && (
                    <li>
                      Выносливость:{' '}
                      <b>
                        CS {formModel.durability.csMps.toFixed(2)} м/с · D’{' '}
                        {Math.round(formModel.durability.dPrimeM)} м
                      </b>
                    </li>
                  )}
                </ul>
              </div>
              <div className="planner-info-block">
                <h3>Фазы подготовки</h3>
                <ul className="planner-info-list planner-phases">
                  {phaseRanges.map((phase) => (
                    <li key={`${phase.phase}-${phase.from}`}>
                      <b>
                        {PHASE_LABELS[phase.phase] ?? phase.phase}
                      </b>
                      : недели {phase.from}
                      {phase.to !== phase.from ? `–${phase.to}` : ''} ·{' '}
                      {phase.kmMin === phase.kmMax
                        ? `${phase.kmMin} км/нед`
                        : `${phase.kmMin}–${phase.kmMax} км/нед`}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <h3>Мои ориентиры и заметки</h3>
            <Lines count={5} />
          </div>
          {renderFooter(nextPage())}
        </div>

        {/* 3. Старты и заметки */}
        <div className="pdf-page planner-page">
          <PlannerHeader
            brand={brand}
            logoSrc={logoSrc}
            right={`дневник v${DIARY_VERSION}`}
          />
          <div className="pdf-page-body planner-body">
            <h2 className="planner-h2">Старты и заметки</h2>
            <div className="planner-races">
              {(globalPlan.races ?? []).map((race) => {
                const isMain = race.id === mainRace.id;
                return (
                  <div
                    className={`planner-race-card priority-${race.priority}${
                      isMain ? ' is-main' : ''
                    }`}
                    key={`planner-race-${race.id}`}
                  >
                    <div className="planner-race-card-head">
                      <b>{race.name ?? 'Старт'}</b>
                      <span className={`priority-${race.priority}`}>
                        {race.priority}
                      </span>
                    </div>
                    <div className="planner-race-card-meta">
                      {fmtDay(race.date)} · {km(race.distanceKm)} ·{' '}
                      {isMain
                        ? 'главный старт'
                        : race.priority === 'C'
                          ? 'проходной'
                          : 'контрольный'}
                    </div>
                    <div className="planner-race-fields">
                      <label>
                        <span>Цель / результат</span>
                        <i />
                      </label>
                      <label>
                        <span>Заметки</span>
                        <i />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <h3>Чек-лист перед стартом</h3>
            <div className="planner-checklist">
              {[
                'Сон и восстановление в последние 2–3 ночи',
                'Проверил трассу, рельеф и пункты питания',
                'План темпа и запасная стратегия',
                'Разминка, форма и обувь проверены',
              ].map((item) => (
                <div key={item} className="planner-check-item">
                  <span className="planner-check" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <h3>Заметки по подготовке</h3>
            <Lines count={6} />
          </div>
          {renderFooter(nextPage())}
        </div>

        {/* 4. Недельные развороты */}
        {weekPairs.map((pair, pairIndex) => {
          const page = nextPage();
          return (
            <div className="pdf-page planner-page planner-week-page" key={`week-pair-${pairIndex}`}>
              <PlannerHeader
                brand={brand}
                logoSrc={logoSrc}
                right={`дневник v${DIARY_VERSION}`}
              />
              <div className="pdf-page-body planner-body">
                <div className="planner-weeks-title">
                  <h2 className="planner-h2">План по неделям</h2>
                  <span>
                    Недели {pair[0]?.week}
                    {pair[1] && pair[1].week !== pair[0].week
                      ? `–${pair[1].week}`
                      : ''}
                  </span>
                </div>
                <div className="planner-week-blocks">
                  {pair.map((week) =>
                    renderWeekBlock(
                      week,
                      `week-block-${week.week}-${week.startDate}`
                    )
                  )}
                </div>
              </div>
              {renderFooter(page)}
            </div>
          );
        })}

        {/* 5. Заметки и выводы */}
        <div className="pdf-page planner-page">
          <PlannerHeader
            brand={brand}
            logoSrc={logoSrc}
            right={`дневник v${DIARY_VERSION}`}
          />
          <div className="pdf-page-body planner-body">
            <h2 className="planner-h2">Заметки и выводы</h2>
            <h3>Что сработало</h3>
            <Lines count={4} />
            <h3>Что изменить в подготовке</h3>
            <Lines count={4} />
            <h3>Восстановление и самочувствие</h3>
            <Lines count={4} />
            <h3>Заметки к старту</h3>
            <Lines count={4} />
            <p className="planner-final-note">
              {brand} · {APP_URL.replace('https://', '')} · этот дневник —
              часть персонального отчёта о подготовке.
            </p>
          </div>
          {renderFooter(nextPage())}
        </div>

        {/* 6. Последняя страница: тёмная, ссылки и QR как в отчёте */}
        <div className="pdf-page pdf-share-page planner-share-page">
          <div className="pdf-page-header">
            <img src={logoSrc} alt="smith.run" />
            <span>
              {brand} · дневник v{DIARY_VERSION}
            </span>
          </div>
          <div className="pdf-page-body pdf-share-body">
            <h2 className="pdf-h2">
              Открыть в {brand} и пригласить друга
            </h2>
            <p className="report-lead">
              Дневник можно распечатать или заполнять на планшете.
              QR-коды ведут в приложение и на регистрацию по персональному
              коду.
            </p>
            <div className="pdf-share-cards">
              <div className="pdf-share-card-dark">
                <h3>Открыть в {brand}</h3>
                <div className="pdf-share-qr-box">
                  {qrApp ? (
                    <img src={qrApp} alt="QR-код: открыть приложение" />
                  ) : null}
                </div>
                <a href={APP_URL}>{APP_URL.replace('https://', '')}</a>
                <p>Наведи камеру телефона — приложение откроется сразу.</p>
              </div>
              {referral && (
                <div className="pdf-share-card-dark">
                  <h3>Пригласить друга</h3>
                  <div className="pdf-share-qr-box">
                    {qrRef ? (
                      <img src={qrRef} alt="QR-код: пригласить друга" />
                    ) : null}
                  </div>
                  <div className="pdf-share-code">
                    Код приглашения
                    <b>{referral.code}</b>
                  </div>
                  <a href={referral.link}>{referral.link}</a>
                  <p>
                    Друг отсканирует QR или введёт код при регистрации.
                    {referral.invitedCount > 0
                      ? ` Уже пришло по коду: ${referral.invitedCount}.`
                      : ''}
                  </p>
                </div>
              )}
            </div>
            <div className="pdf-share-note">
              <b>
                {brand} · {APP_URL.replace('https://', '')}
              </b>
              <span>
                Беговой дневник — часть персонального отчёта о подготовке.
                Сохраните PDF и поделитесь им: QR открывает приложение, а код
                приглашает друзей.
              </span>
            </div>
          </div>
          {renderFooter(nextPage())}
        </div>
        </div>
      </div>
    </div>
  );
}
