// src/components/TrainingParams.tsx
//
// Глобальные параметры тренировок: дни, длинная, силовые, объём в день.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { InputNumber } from 'primereact/inputnumber';

import {
  api,
  type AthleteSettings,
  type CatalogItem,
  type DayKey,
} from '../api';
import { CATALOG_CATEGORY_LABELS } from '../lib/catalogVisibility';
import { learnPath } from '../lib/router';
import AppIcon from './AppIcon';
import DateField from './DateField';

const ALL_DAYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const QUALITY_KIND_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'intervals', label: 'Интервалы' },
  { key: 'tempo', label: 'Темповая' },
  { key: 'fartlek', label: 'Фартлек' },
  { key: 'progression', label: 'Прогрессивная' },
  { key: 'hills', label: 'Горки' },
];

const PERIODIZATION_OPTIONS: Array<{
  value: AthleteSettings['periodization'];
  label: string;
}> = [
  { value: 'linear', label: 'Линейная' },
  { value: 'block', label: 'Блочная' },
];

const DELOAD_PATTERN_OPTIONS: Array<{
  value: AthleteSettings['deloadPattern'];
  label: string;
}> = [
  { value: 'auto', label: 'Авто' },
  { value: '1:1', label: '1:1' },
  { value: '2:1', label: '2:1' },
  { value: '3:1', label: '3:1' },
  { value: '4:1', label: '4:1' },
];

function deloadPatternHint(pattern: AthleteSettings['deloadPattern']): string {
  if (pattern === 'auto') {
    return '1:1 — очень низкая база; 2:1 — небольшая база или 3 дня; 4:1 — подготовленные с высоким объёмом; иначе 3:1';
  }
  if (pattern === '1:1') return '1 рабочая неделя + разгрузка — для очень низкой базы и возвращения';
  if (pattern === '2:1') return '2 рабочие недели + разгрузка — безопаснее при небольшой базе';
  if (pattern === '4:1') return '4 рабочие недели + разгрузка — для подготовленных с высоким объёмом';
  return '3 рабочие недели + разгрузка — стандартный цикл';
}

const SOURCE_LABELS: Record<string, string> = {
  zepp: 'Zepp',
  intervals: 'Intervals.icu',
  strava: 'Strava',
  garmin: 'Garmin',
  coros: 'COROS',
  polar: 'Polar',
  suunto: 'Suunto',
  file: 'Файл (FIT/GPX/TCX, архив Strava)',
  manual: 'Вручную',
};

const DEFAULT_SOURCE_PRIORITY = [
  'intervals',
  'strava',
  'garmin',
  'coros',
  'zepp',
  'polar',
  'suunto',
  'file',
  'manual',
];

const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

function todayLocalIso(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function expandSkipRange(from: string, to: string): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  const out: string[] = [];
  for (let ms = start; ms <= end && out.length <= 180; ms += 86400_000) {
    out.push(new Date(ms).toISOString().slice(0, 10));
  }
  return out;
}

function fmtSkipDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

export default function TrainingParams({
  isOwner = false,
}: {
  isOwner?: boolean;
}) {
  const [settings, setSettings] = useState<AthleteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [skipFrom, setSkipFrom] = useState('');
  const [skipTo, setSkipTo] = useState('');
  const [skipError, setSkipError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.trainingSettings();
      setSettings({
        ...res.settings,
        plannedSkips: res.settings.plannedSkips ?? [],
        sourcePriority:
          res.settings.sourcePriority?.length > 0
            ? res.settings.sourcePriority
            : DEFAULT_SOURCE_PRIORITY,
      });
      setMoreOpen(res.settings.advancedMode);
    } catch {
      setNotice('Не удалось загрузить параметры');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!isOwner) {
      setCatalog([]);
      return;
    }
    api
      .workoutCatalog()
      .then((res) => setCatalog(res.items))
      .catch(() => setCatalog([]));
  }, [isOwner]);

  const update = (patch: Partial<AthleteSettings>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const toggleTrainingDay = (day: DayKey) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const has = prev.trainingDays.includes(day);
      if (has && prev.trainingDays.length === 1) return prev;
      const trainingDays = has
        ? prev.trainingDays.filter((item) => item !== day)
        : [...prev.trainingDays, day];
      return {
        ...prev,
        trainingDays,
        longDay: trainingDays.includes(prev.longDay)
          ? prev.longDay
          : trainingDays[0],
      };
    });
  };

  const setLongDay = (day: DayKey) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            longDay: day,
            trainingDays: prev.trainingDays.includes(day)
              ? prev.trainingDays
              : [...prev.trainingDays, day],
          }
        : prev
    );
  };

  const toggleStrengthDay = (day: DayKey) => {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        strengthDays: prev.strengthDays.includes(day)
          ? prev.strengthDays.filter((item) => item !== day)
          : [...prev.strengthDays, day],
      };
    });
  };

  const moveSource = (index: number, delta: number) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const list = [...(prev.sourcePriority ?? DEFAULT_SOURCE_PRIORITY)];
      const target = index + delta;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, sourcePriority: list };
    });
  };

  const toggleSessionTime = (time: 'morning' | 'evening') => {
    setSettings((prev) => {
      if (!prev) return prev;
      const has = prev.sessionTimes.includes(time);
      if (has && prev.sessionTimes.length === 1) return prev;
      return {
        ...prev,
        sessionTimes: has
          ? prev.sessionTimes.filter((item) => item !== time)
          : [...prev.sessionTimes, time],
      };
    });
  };

  const catalogCategories = (() => {
    const counts = new Map<string, number>();
    for (const item of catalog) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  })();

  const hidden = new Set(settings?.hiddenCatalogs ?? []);

  const visibleCategoryCount = catalogCategories.filter(
    ([category]) => !hidden.has(category)
  ).length;

  const setHidden = (next: Set<string>) => {
    update({ hiddenCatalogs: [...next] });
  };

  const toggleCategory = (category: string) => {
    const next = new Set(hidden);
    if (next.has(category)) next.delete(category);
    else next.add(category);
    setHidden(next);
  };

  const showAllCategories = () => setHidden(new Set());

  const onlySmithrun = () =>
    setHidden(
      new Set(
        catalogCategories
          .map(([category]) => category)
          .filter((category) => category !== 'smithrun')
      )
    );

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.saveTrainingSettings({
        ...settings,
      });
      setSettings(res.settings);
      setNotice('Сохранено');
    } catch {
      setNotice('Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  };

  const selectOrdinary = () => {
    update({ advancedMode: false });
    setMoreOpen(false);
  };

  const selectPrepared = () => {
    update({ advancedMode: true });
    setMoreOpen(true);
  };

  const addSkipRange = () => {
    if (!settings) return;
    const from = skipFrom;
    const to = skipTo || skipFrom;
    if (!from) {
      setSkipError('Выберите дату начала');
      return;
    }
    if (to < from) {
      setSkipError('Дата окончания раньше начала');
      return;
    }
    const dates = expandSkipRange(from, to);
    if (dates.length === 0) {
      setSkipError('Не удалось разобрать диапазон дат');
      return;
    }
    const next = [
      ...new Set([...(settings.plannedSkips ?? []), ...dates]),
    ].sort();
    if (next.length > 180) {
      setSkipError('Слишком много дат — максимум 180');
      return;
    }
    update({ plannedSkips: next });
    setSkipFrom('');
    setSkipTo('');
    setSkipError(null);
  };

  const removeSkip = (date: string) => {
    if (!settings) return;
    update({
      plannedSkips: (settings.plannedSkips ?? []).filter((item) => item !== date),
    });
  };

  if (!settings) {
    return null;
  }

  return (
    <section className="prep-params">
      <div className="prep-params-head">
        <span className="prep-params-title">
          <AppIcon name="tune" size={18} /> Параметры тренировок
        </span>
        <span className="prep-params-note">
          основное — для всех планов
        </span>
      </div>

      <div className="prep-params-body">
        <div className="param-section">
          <div className="param-section-title">Расписание</div>
          <div className="param-row">
            <span className="param-label">Дни</span>
            <div className="param-chips">
              {ALL_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`prep-chip${settings.trainingDays.includes(day) ? ' is-active' : ''}`}
                  onClick={() => toggleTrainingDay(day)}
                >
                  {DAY_LABELS[day]}
                </button>
              ))}
            </div>
          </div>

          <div className="param-row">
            <span className="param-label">Длинная</span>
            <div className="param-chips">
              {ALL_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={`prep-chip${settings.longDay === day ? ' is-active' : ''}`}
                  aria-pressed={settings.longDay === day}
                  onClick={() => setLongDay(day)}
                >
                  {DAY_LABELS[day]}
                </button>
              ))}
            </div>
          </div>

          <div className="param-row">
            <span className="param-label">Мин. длинная</span>
            <InputNumber
              value={settings.minLongKm}
              aria-label="Минимальная длинная тренировка, км"
              onValueChange={(e) => update({ minLongKm: e.value ?? 0 })}
              allowEmpty
              min={0}
              max={100}
              maxFractionDigits={1}
              suffix=" км"
              locale="ru-RU"
              useGrouping={false}
              inputClassName="prep-number-sm"
            />
          </div>
        </div>

        <div className="param-section">
          <div className="param-section-title">Запланированные пропуски</div>
          <span className="param-hint">
            Даты, когда не сможешь бегать: план уберёт тренировки с этих дней
            и перенесёт их на свободные дни недели, а объём пересчитает.
            Можно добавить одну дату или диапазон.
          </span>
          <div className="skip-range-row">
            <DateField
              value={skipFrom}
              min={todayLocalIso()}
              onChange={(value) => {
                setSkipFrom(value);
                setSkipError(null);
                if (value && skipTo && skipTo < value) setSkipTo('');
              }}
              placeholder="С даты"
              ariaLabel="Первый день пропуска"
            />
            <span className="skip-range-dash">—</span>
            <DateField
              value={skipTo}
              min={skipFrom || todayLocalIso()}
              onChange={(value) => {
                setSkipTo(value);
                setSkipError(null);
              }}
              placeholder="По дату"
              ariaLabel="Последний день пропуска"
            />
            <Button size="small" disabled={!skipFrom} onClick={addSkipRange}>
              <AppIcon name="add" size={16} />
              <span>Добавить</span>
            </Button>
          </div>
          {skipError && <div className="prep-error">{skipError}</div>}
          {(settings.plannedSkips ?? []).length > 0 ? (
            <div className="param-chips skip-chips">
              {(settings.plannedSkips ?? []).map((date) => (
                <button
                  key={date}
                  type="button"
                  className="prep-chip is-active skip-chip"
                  onClick={() => removeSkip(date)}
                  title="Убрать дату"
                  aria-label={`Убрать пропуск ${date}`}
                >
                  <AppIcon name="event_busy" size={14} />
                  <span>{fmtSkipDate(date)}</span>
                  <AppIcon name="close" size={14} />
                </button>
              ))}
            </div>
          ) : (
            <span className="param-hint">Пропусков нет.</span>
          )}
        </div>

        <div className="param-section">
          <div className="param-section-title">Опыт</div>
          <div className="param-row">
            <div className="param-chips">
              <button
                type="button"
                className={`prep-chip${!settings.advancedMode ? ' is-active' : ''}`}
                onClick={selectOrdinary}
              >
                Обычный
              </button>
              <button
                type="button"
                className={`prep-chip${settings.advancedMode ? ' is-active' : ''}`}
                onClick={selectPrepared}
              >
                Подготовленный
              </button>
            </div>
            <span className="param-hint">
              {settings.advancedMode
                ? 'Расширенные потолки объёма и индивидуальный запас роста'
                : 'Базовые потоки и ограничения для любителей'}
            </span>
          </div>
        </div>

        <div className="param-section">
          <div className="param-section-title">Качественные тренировки</div>
            <div className="param-row">
              <span className="param-label">Какие</span>
              <div className="param-chips">
                {[
                  ['intervals', 'Интервалы'],
                  ['tempo', 'Темповые'],
                  ['fartlek', 'Фартлек'],
                  ['progression', 'Прогрессии'],
                  ['hills', 'Горки'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`prep-chip${
                      settings.planQualityTypes.includes(key) ? ' is-active' : ''
                    }`}
                    onClick={() =>
                      update({
                        planQualityTypes: settings.planQualityTypes.includes(key)
                          ? settings.planQualityTypes.filter((item) => item !== key)
                          : [...settings.planQualityTypes, key],
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="param-row">
                            <span className="param-label">Сколько в неделю</span>
              <div className="param-chips">
                {[0, 1, 2].map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`prep-chip${
                      settings.planMaxQuality === count ? ' is-active' : ''
                    }`}
                    onClick={() => update({ planMaxQuality: count })}
                  >
                    {count}
                  </button>
                ))}
              </div>
              <span className="param-hint">
                {settings.planMaxQuality === 0
                  ? 'без качественных тренировок'
                  : settings.planMaxQuality === 1
                    ? 'одна качественная в неделю'
                    : settings.planQualityTypes.length >= 2
                      ? `две в неделю: ${settings.planQualityTypes
                          .slice(0, 2)
                          .map((key) =>
                            key === 'tempo'
                              ? 'темповая'
                              : key === 'fartlek'
                                ? 'фартлек'
                                : key === 'progression'
                                  ? 'прогрессия'
                                  : key === 'hills'
                                    ? 'горки'
                                    : 'интервальная'
                          )
                          .join(' + ')}`
                      : settings.planQualityTypes[0] === 'tempo'
                        ? 'две темповые в неделю'
                        : settings.planQualityTypes[0] === 'intervals'
                          ? 'две интервальные в неделю'
                          : settings.planQualityTypes[0] === 'fartlek'
                            ? 'два фартлека в неделю'
                            : settings.planQualityTypes[0] === 'progression'
                              ? 'две прогрессии в неделю'
                              : settings.planQualityTypes[0] === 'hills'
                                ? 'две горки в неделю'
                                : 'две качественные в неделю'}
              </span>
            </div>
        </div>

        <details
          className="param-more"
          open={moreOpen}
          onToggle={(event) => setMoreOpen(event.currentTarget.open)}
        >
          <summary className="param-more-summary">
            <AppIcon name="tune" size={16} />
            <span>Дополнительные настройки</span>
            <span className="param-more-note">
              потолок объёма, разгрузки, периодизация
            </span>
          </summary>

          <div className="param-more-body">
            {settings.advancedMode && (
              <div className="param-row">
                <span className="param-label">Потолок объёма</span>
                <InputNumber
                  value={settings.peakLimitKm}
                  aria-label="Потолок объёма, км в неделю"
                  onValueChange={(e) =>
                    update({
                      peakLimitKm: e.value == null ? null : Number(e.value),
                    })
                  }
                  allowEmpty
                  min={5}
                  max={300}
                  maxFractionDigits={1}
                  placeholder="Авто"
                  locale="ru-RU"
                  useGrouping={false}
                  inputClassName="prep-number-sm"
                />
                <span className="param-unit">км/нед</span>
                <span className="param-hint">
                  только для подготовленного режима: пусто — автоматически по
                  профилю и личному максимуму; значение только снижает верхнюю
                  границу, текущий объём не срезается
                </span>
              </div>
            )}

            <div className="param-row">
              <span className="param-label">Разгрузки</span>
              <div className="param-chips">
                {DELOAD_PATTERN_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prep-chip${
                      settings.deloadPattern === option.value ? ' is-active' : ''
                    }`}
                    onClick={() => update({ deloadPattern: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="param-hint">
                {deloadPatternHint(settings.deloadPattern)}{' '}
                <a className="term-link" href={learnPath('deload')}>
                  Что такое разгрузочная неделя
                </a>
              </span>
            </div>

            <div className="param-row">
              <span className="param-label">Периодизация</span>
              <div className="param-chips">
                {PERIODIZATION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`prep-chip${
                      settings.periodization === option.value ? ' is-active' : ''
                    }`}
                    onClick={() => update({ periodization: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="param-hint">
                {settings.periodization === 'block' ? (
                  'Блоки: накопление → трансмутация → реализация; меньше качества в накоплении, объём снижается в реализации'
                ) : (
                  <>
                    База → развитие → пик →{' '}
                    <a className="term-link" href={learnPath('taper')}>
                      тейпер
                    </a>
                    ; классическая последовательная подготовка
                  </>
                )}
              </span>
            </div>

            <div className="param-row">
              <span className="param-label">Приоритет источников</span>
              <div className="invite-list" style={{ width: '100%' }}>
                {(settings.sourcePriority ?? DEFAULT_SOURCE_PRIORITY).map(
                  (source, index, list) => (
                    <div className="invite-row" key={source}>
                      <div className="invite-row-main">
                        <b>
                          {index + 1}. {SOURCE_LABELS[source] ?? source}
                        </b>
                        <span>
                          {index === 0
                            ? 'основной источник при дублях'
                            : 'ниже приоритетом'}
                        </span>
                      </div>
                      <div className="invite-row-actions">
                        <button
                          type="button"
                          className="prep-chip"
                          disabled={index === 0}
                          onClick={() => moveSource(index, -1)}
                        >
                          Выше
                        </button>
                        <button
                          type="button"
                          className="prep-chip"
                          disabled={index === list.length - 1}
                          onClick={() => moveSource(index, 1)}
                        >
                          Ниже
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
              <span className="param-hint">
                Если одна пробежка пришла из нескольких сервисов, остаётся
                запись из источника выше по списку. Для владельца основной —
                Zepp.
              </span>
            </div>

            <div className="param-row">
              <span className="param-label">В день</span>
              <div className="param-chips">
                {[1, 2].map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`prep-chip${settings.sessionsPerDay === count ? ' is-active' : ''}`}
                    onClick={() => update({ sessionsPerDay: count as 1 | 2 })}
                  >
                    {count}
                  </button>
                ))}
              </div>
              <span className="param-label">Время</span>
              <div className="param-chips">
                {[
                  ['morning', 'Утро'],
                  ['evening', 'Вечер'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`prep-chip${settings.sessionTimes.includes(value as 'morning' | 'evening') ? ' is-active' : ''}`}
                    onClick={() =>
                      toggleSessionTime(value as 'morning' | 'evening')
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </details>

                <details className="param-catalog">
                  <summary className="param-catalog-summary">
                    <AppIcon name="speed" size={16} />
                    <span>Автодетект тренировок</span>
                    <span className="param-catalog-note">
                      {(settings.stridesDetection ? 1 : 0) +
                        settings.autoQualityKinds.length}{' '}
                      включено
                    </span>
                  </summary>

                  <div className="param-catalog-body">
                    <span className="param-hint">
                      Какие качественные тренировки искать и предлагать. Подтверждение
                      всё равно остаётся за тобой в деталях пробежки. «Другое» — только
                      вручную.
                    </span>

                    <div className="param-catalog-list">
                      <label className="param-catalog-check">
                        <input
                          type="checkbox"
                          checked={settings.stridesDetection}
                          onChange={(e) =>
                            update({ stridesDetection: e.target.checked })
                          }
                        />
                        <span className="param-catalog-name">Ускорения</span>
                      </label>
                      {QUALITY_KIND_OPTIONS.map((option) => (
                        <label key={option.key} className="param-catalog-check">
                          <input
                            type="checkbox"
                            checked={settings.autoQualityKinds.includes(option.key)}
                            onChange={(e) =>
                              update({
                                autoQualityKinds: e.target.checked
                                  ? [
                                      ...new Set([
                                        ...settings.autoQualityKinds,
                                        option.key,
                                      ]),
                                    ]
                                  : settings.autoQualityKinds.filter(
                                      (item) => item !== option.key
                                    ),
                              })
                            }
                          />
                          <span className="param-catalog-name">{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </details>

        {isOwner && (
          <div className="param-section param-section-owner">
            <div className="param-section-title">Только для владельца</div>

            <div className="param-row">
              <span className="param-label">Силовые в плане</span>
              <div className="param-chips">
                <button
                  type="button"
                  className={`prep-chip${
                    settings.planStrength ? ' is-active' : ''
                  }`}
                  onClick={() => update({ planStrength: !settings.planStrength })}
                >
                  {settings.planStrength ? 'Включены' : 'Выключены'}
                </button>
              </div>
              <span className="param-hint">СБУ и голеностоп в плане</span>
            </div>

            <div className="param-row">
              <span className="param-label">Дни силовых</span>
              <div className="param-chips">
                {ALL_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className={`prep-chip${settings.strengthDays.includes(day) ? ' is-active' : ''}`}
                    onClick={() => toggleStrengthDay(day)}
                  >
                    {DAY_LABELS[day]}
                  </button>
                ))}
              </div>
            </div>

            <div className="param-row">
              <span className="param-label">Питание и вода</span>
              <div className="param-chips">
                <button
                  type="button"
                  className={`prep-chip${
                    settings.nutritionEnabled ? ' is-active' : ''
                  }`}
                  onClick={() =>
                    update({ nutritionEnabled: !settings.nutritionEnabled })
                  }
                >
                  {settings.nutritionEnabled ? 'Учитывать' : 'Не учитывать'}
                </button>
              </div>
              <span className="param-hint">
                углеводы, жидкость и соль на длинных
              </span>
            </div>


            <details className="param-catalog">
              <summary className="param-catalog-summary">
                <AppIcon name="list" size={16} />
                <span>Каталог упражнений</span>
                <span className="param-catalog-note">
                  {catalog.length === 0
                    ? 'пусто — синхронизируй Prana'
                    : `${visibleCategoryCount} из ${catalogCategories.length} категорий`}
                </span>
              </summary>

              <div className="param-catalog-body">
                <span className="param-hint">
                  Галочки включают и выключают каталоги в пикере «Выбрать из
                  каталога» в «Силовых». Настройка сохраняется в аккаунте —
                  работает на всех устройствах.
                </span>

                <div className="param-catalog-list">
                  {catalogCategories.map(([category, count]) => {
                    const visible = !hidden.has(category);
                    return (
                      <label key={category} className="param-catalog-check">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={() => toggleCategory(category)}
                        />
                        <span className="param-catalog-name">
                          {CATALOG_CATEGORY_LABELS[category] ?? category}
                        </span>
                        <span className="param-catalog-count">{count}</span>
                      </label>
                    );
                  })}
                  {catalogCategories.length === 0 && (
                    <span className="param-hint">Каталог пуст.</span>
                  )}
                </div>

                <div className="param-catalog-actions">
                  <button
                    type="button"
                    className="prep-chip"
                    onClick={showAllCategories}
                  >
                    Показывать все
                  </button>
                  <button type="button" className="prep-chip" onClick={onlySmithrun}>
                    Только Кузницу
                  </button>
                </div>
              </div>
            </details>
          </div>
        )}

        <div className="prep-params-actions">
          <Button size="small" disabled={saving} onClick={() => void save()}>
            {saving ? 'Сохраняем…' : 'Сохранить'}
          </Button>
        </div>

        {notice && (
          <div className={notice === 'Сохранено' ? 'prep-params-ok' : 'prep-error'}>
            {notice}
          </div>
        )}
        {notice === 'Сохранено' && (
          <div className="param-hint">
            Сохранённый план сам не меняется — обнови его кнопкой
            «Перестроить» во вкладке «План».
          </div>
        )}
      </div>
    </section>
  );
}
