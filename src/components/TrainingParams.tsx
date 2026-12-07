// src/components/TrainingParams.tsx
//
// Глобальные параметры тренировок: дни, длинная, силовые, объём в день.

import { useCallback, useEffect, useState } from 'react';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { InputNumber } from 'primereact/inputnumber';

import { api, type AthleteSettings, type CatalogItem, type DayKey } from '../api';
import {
  CATALOG_CATEGORY_LABELS,
  readHiddenCategories,
  writeHiddenCategories,
} from '../lib/catalogVisibility';
import AppIcon from './AppIcon';

const ALL_DAYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Пн',
  tue: 'Вт',
  wed: 'Ср',
  thu: 'Чт',
  fri: 'Пт',
  sat: 'Сб',
  sun: 'Вс',
};

export default function TrainingParams() {
  const [settings, setSettings] = useState<AthleteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(
    () => readHiddenCategories()
  );

  const load = useCallback(async () => {
    try {
      const res = await api.trainingSettings();
      setSettings(res.settings);
    } catch {
      setNotice('Не удалось загрузить параметры');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .workoutCatalog()
      .then((res) => setCatalog(res.items))
      .catch(() => setCatalog([]));
  }, []);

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

  const visibleCategoryCount = catalogCategories.filter(
    ([category]) => !hiddenCategories.has(category)
  ).length;

  const toggleCategory = (category: string) => {
    setHiddenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      writeHiddenCategories(next);
      return next;
    });
  };

  const showAllCategories = () => {
    const next = new Set<string>();
    writeHiddenCategories(next);
    setHiddenCategories(next);
  };

  const onlySmithrun = () => {
    const next = new Set(
      catalogCategories.map(([category]) => category).filter((c) => c !== 'smithrun')
    );
    writeHiddenCategories(next);
    setHiddenCategories(next);
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.saveTrainingSettings(settings);
      setSettings(res.settings);
      setNotice('Сохранено');
    } catch {
      setNotice('Не удалось сохранить');
    } finally {
      setSaving(false);
    }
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
          расписание атлета — для всех планов
        </span>
      </div>

      <div className="prep-params-body">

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
        <Dropdown
          value={settings.longDay}
          options={settings.trainingDays.map((day) => ({
            label: DAY_LABELS[day],
            value: day,
          }))}
          onChange={(e) => setLongDay(e.value as DayKey)}
          className="param-select"
        />
        <span className="param-label">Мин. длинная</span>
        <InputNumber
          value={settings.minLongKm}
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

      <div className="param-row">
        <span className="param-label">Качественные</span>
        <div className="param-chips">
          {[
            ['intervals', 'Интервалы'],
            ['tempo', 'Темповые'],
            ['fartlek', 'Фартлек'],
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
        <span className="param-label">В неделю, всего</span>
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
                          : 'интервальная'
                    )
                    .join(' + ')}`
                : settings.planQualityTypes[0] === 'tempo'
                  ? 'две темповые в неделю'
                  : settings.planQualityTypes[0] === 'intervals'
                    ? 'две интервальные в неделю'
                    : settings.planQualityTypes[0] === 'fartlek'
                      ? 'два фартлека в неделю'
                      : 'две качественные в неделю'}
        </span>
      </div>

      <div className="param-row">
        <span className="param-label">Силовые</span>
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

      <div className="param-row">
        <span className="param-label">Силовые</span>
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
            Скрытые категории не попадают в пикер «Выбрать из каталога» в
            «Силовых». Настройка хранится на этом устройстве.
          </span>

          <div className="param-catalog-list">
            {catalogCategories.map(([category, count]) => {
              const visible = !hiddenCategories.has(category);
              return (
                <button
                  key={category}
                  type="button"
                  className={`param-catalog-item${visible ? ' is-visible' : ''}`}
                  aria-pressed={visible}
                  onClick={() => toggleCategory(category)}
                >
                  <span className="param-catalog-name">
                    {CATALOG_CATEGORY_LABELS[category] ?? category}
                  </span>
                  <span className="param-catalog-count">{count}</span>
                </button>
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
          «Пересобрать» во вкладке «План».
        </div>
      )}
      </div>
    </section>
  );
}
