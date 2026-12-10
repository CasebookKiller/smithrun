// src/components/OwnerDaily.tsx
//
// Дневник питания владельца: продукты и БЖУ, баланс с расходом,
// вода и вес. Логика повторяет Prana-Bindu.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { api, type MealType, type NutritionDay } from '../api';
import AppIcon from './AppIcon';

const MEALS: Array<{ value: MealType; label: string }> = [
  { value: 'breakfast', label: 'Завтрак' },
  { value: 'lunch', label: 'Обед' },
  { value: 'dinner', label: 'Ужин' },
  { value: 'snack', label: 'Перекус' },
];

const MEAL_LABELS: Record<string, string> = Object.fromEntries(
  MEALS.map((meal) => [meal.value, meal.label])
);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmt(value: number | null | undefined, unit = ''): string {
  if (value == null) return '—';
  return `${value}${unit}`;
}

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${value}`;
}

export default function OwnerDaily() {
  const [summary, setSummary] = useState<NutritionDay | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalCalories, setGoalCalories] = useState('');
  const [goalProtein, setGoalProtein] = useState('');
  const [goalWater, setGoalWater] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [birthDate, setBirthDate] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.nutritionDay(todayIso());
      setSummary(res);
    } catch {
      setError('Не удалось загрузить дневник питания');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, NutritionDay['entries']>();
    for (const entry of summary?.entries ?? []) {
      const list = map.get(entry.meal_type) ?? [];
      list.push(entry);
      map.set(entry.meal_type, list);
    }
    return map;
  }, [summary]);

  const resetForm = () => {
    setEditingId(null);
    setFoodName('');
    setCalories('');
    setProtein('');
    setFat('');
    setCarbs('');
  };

  const startEdit = (entry: NutritionDay['entries'][number]) => {
    setEditingId(entry.id);
    setMealType(entry.meal_type);
    setFoodName(entry.food_name);
    setCalories(entry.calories == null ? '' : String(entry.calories));
    setProtein(entry.protein_g == null ? '' : String(entry.protein_g));
    setFat(entry.fat_g == null ? '' : String(entry.fat_g));
    setCarbs(entry.carbs_g == null ? '' : String(entry.carbs_g));
  };

  const saveFood = async () => {
    if (!foodName.trim()) {
      setError('Укажи продукт');
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      date: todayIso(),
      mealType,
      foodName: foodName.trim(),
      calories: calories.trim() ? Number(calories.replace(',', '.')) : null,
      proteinG: protein.trim() ? Number(protein.replace(',', '.')) : null,
      fatG: fat.trim() ? Number(fat.replace(',', '.')) : null,
      carbsG: carbs.trim() ? Number(carbs.replace(',', '.')) : null,
    };
    try {
      if (editingId) {
        await api.nutritionUpdateEntry(editingId, input);
        setNotice('Изменено');
      } else {
        await api.nutritionAddEntry(input);
        setNotice('Добавлено');
      }
      resetForm();
      await load();
    } catch {
      setError(
        editingId ? 'Не удалось изменить продукт' : 'Не удалось добавить продукт'
      );
    } finally {
      setBusy(false);
    }
  };

  const removeEntry = async (id: string) => {
    setBusy(true);
    try {
      await api.nutritionDeleteEntry(id);
      await load();
    } catch {
      setError('Не удалось удалить продукт');
    } finally {
      setBusy(false);
    }
  };

  const addWater = async (delta: number) => {
    setBusy(true);
    try {
      await api.updateDaily({ waterDelta: delta });
      await load();
    } catch {
      setError('Не удалось записать воду');
    } finally {
      setBusy(false);
    }
  };

  const openGoals = () => {
    if (!summary) return;
    const profile = summary.profile;
    setGoalCalories(profile.goals.calories == null ? '' : String(profile.goals.calories));
    setGoalProtein(profile.goals.proteinG == null ? '' : String(profile.goals.proteinG));
    setGoalWater(profile.goals.waterMl == null ? '' : String(profile.goals.waterMl));
    setGoalWeight(profile.goals.weightKg == null ? '' : String(profile.goals.weightKg));
    setHeightCm(profile.heightCm == null ? '' : String(profile.heightCm));
    setBirthDate(profile.birthDate ?? '');
    setGoalsOpen(true);
  };

  const saveGoals = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.nutritionSaveProfile({
        heightCm: heightCm.trim() ? Number(heightCm) : null,
        birthDate: birthDate.trim() || null,
        goals: {
          calories: goalCalories.trim() ? Number(goalCalories) : null,
          proteinG: goalProtein.trim() ? Number(goalProtein) : null,
          waterMl: goalWater.trim() ? Number(goalWater) : null,
          weightKg: goalWeight.trim() ? Number(goalWeight) : null,
        },
      });
      setGoalsOpen(false);
      setNotice('Цели сохранены');
      await load();
    } catch {
      setError('Не удалось сохранить цели');
    } finally {
      setBusy(false);
    }
  };

  if (!summary) {
    return (
      <section className="prep-panel owner-daily">
        <div className="prep-panel-head">
          <AppIcon name="restaurant" size={18} />
          <span>Дневник питания</span>
        </div>
        <div className="prep-panel-body">
          <div className="prep-hint">{error ?? 'Загружаем…'}</div>
        </div>
      </section>
    );
  }

  const { eaten, burned, water, weight, remaining } = summary;

  return (
    <section className="prep-panel owner-daily">
      <div className="prep-panel-head">
        <AppIcon name="restaurant" size={18} />
        <span>Дневник питания</span>
        <span className="stability-owner">владелец · позже Pro</span>
        <Button size="small" text onClick={openGoals}>
          <AppIcon name="tune" size={16} />
          <span>Цели</span>
        </Button>
      </div>

      <div className="prep-panel-body">
        {(error || notice) && (
          <div className={error ? 'timeline-error' : 'account-notice'}>
            {error ?? notice}
          </div>
        )}

        <div className="nutrition-summary">
          <div>
            <span>Съедено</span>
            <b>{eaten.calories} ккал</b>
            <em>
              Б {eaten.proteinG} · Ж {eaten.fatG} · У {eaten.carbsG}
            </em>
          </div>
          <div>
            <span>Расход</span>
            <b>{burned.total} ккал</b>
            <em>
              BMR {burned.bmr} + бег {burned.runKcal}
              {summary.bmrSource === 'estimate' ? ' · оценка' : ''}
            </em>
          </div>
          <div>
            <span>Баланс</span>
            <b className={summary.balance > 0 ? 'metric-gain' : 'metric-loss'}>
              {signed(summary.balance)} ккал
            </b>
            <em>
              {summary.balance > 0 ? 'профицит' : 'дефицит'}
              {remaining.calories != null
                ? ` · остаток ${remaining.calories}`
                : ''}
            </em>
          </div>
          <div>
            <span>Вес</span>
            <b>{fmt(weight.latest, ' кг')}</b>
            <em>
              {weight.trend7 != null
                ? `7 дн ${signed(weight.trend7)} кг`
                : 'нет тренда'}
              {weight.goal != null ? ` · цель ${weight.goal}` : ''}
            </em>
          </div>
        </div>

        <div className="nutrition-water">
          <b>Вода</b>
          <span>
            {water.totalMl} / {water.goalMl} мл
            {water.auto ? ' · норма по весу' : ''}
          </span>
          <div className="owner-daily-actions">
            <button type="button" disabled={busy} onClick={() => void addWater(250)}>
              +250
            </button>
            <button type="button" disabled={busy} onClick={() => void addWater(500)}>
              +500
            </button>
            <button type="button" disabled={busy} onClick={() => void addWater(-250)}>
              −250
            </button>
          </div>
        </div>

        <div className="nutrition-add">
          <Dropdown
            value={mealType}
            options={MEALS}
            onChange={(e) => setMealType(e.value)}
            aria-label="Приём пищи"
          />
          <InputText
            value={foodName}
            onChange={(e) => setFoodName(e.target.value)}
            placeholder="Продукт"
            aria-label="Продукт"
            className="nutrition-food"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void saveFood();
            }}
          />
          <InputText
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            placeholder="ккал"
            aria-label="Калории"
            inputMode="numeric"
            className="nutrition-num"
          />
          <InputText
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            placeholder="Б"
            aria-label="Белки"
            inputMode="decimal"
            className="nutrition-macro"
          />
          <InputText
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            placeholder="Ж"
            aria-label="Жиры"
            inputMode="decimal"
            className="nutrition-macro"
          />
          <InputText
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
            placeholder="У"
            aria-label="Углеводы"
            inputMode="decimal"
            className="nutrition-macro"
          />
          <Button size="small" disabled={busy} onClick={() => void saveFood()}>
            <AppIcon name={editingId ? 'check' : 'add'} size={16} />
            <span>{editingId ? 'Сохранить' : 'Добавить'}</span>
          </Button>
          {editingId && (
            <Button size="small" text disabled={busy} onClick={resetForm}>
              <span>Отмена</span>
            </Button>
          )}
        </div>

        <div className="nutrition-meals">
          {MEALS.map((meal) => {
            const items = grouped.get(meal.value) ?? [];
            if (items.length === 0) return null;
            return (
              <div className="nutrition-meal" key={meal.value}>
                <div className="nutrition-meal-head">{meal.label}</div>
                {items.map((entry) => (
                  <div className="nutrition-entry" key={entry.id}>
                    <span>{entry.food_name}</span>
                    <span className="nutrition-entry-macros">
                      {entry.calories != null ? `${entry.calories} ккал` : ''}
                      {entry.protein_g != null ? ` · Б ${entry.protein_g}` : ''}
                      {entry.fat_g != null ? ` · Ж ${entry.fat_g}` : ''}
                      {entry.carbs_g != null ? ` · У ${entry.carbs_g}` : ''}
                    </span>
                    <Button
                      size="small"
                      text
                      aria-label="Изменить продукт"
                      disabled={busy}
                      onClick={() => startEdit(entry)}
                    >
                      <AppIcon name="edit" size={14} />
                    </Button>
                    <Button
                      size="small"
                      text
                      severity="danger"
                      aria-label="Удалить продукт"
                      disabled={busy}
                      onClick={() => void removeEntry(entry.id)}
                    >
                      <AppIcon name="close" size={14} />
                    </Button>
                  </div>
                ))}
              </div>
            );
          })}
          {summary.entries.length === 0 && (
            <div className="account-hint">
              Пока пусто. Добавь первый продукт — посчитаем баланс.
            </div>
          )}
        </div>
      </div>

      <Dialog
        visible={goalsOpen}
        onHide={() => setGoalsOpen(false)}
        header="Цели и параметры"
        style={{ width: '480px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-goals">
          <label className="pub-field">
            <span>Цель по калориям</span>
            <InputText
              value={goalCalories}
              onChange={(e) => setGoalCalories(e.target.value)}
              inputMode="numeric"
              placeholder="например 2400"
              aria-label="Цель по калориям"
            />
          </label>
          <label className="pub-field">
            <span>Цель по белку, г</span>
            <InputText
              value={goalProtein}
              onChange={(e) => setGoalProtein(e.target.value)}
              inputMode="decimal"
              placeholder="например 120"
              aria-label="Цель по белку"
            />
          </label>
          <label className="pub-field">
            <span>Цель по воде, мл (пусто — 30 × вес)</span>
            <InputText
              value={goalWater}
              onChange={(e) => setGoalWater(e.target.value)}
              inputMode="numeric"
              placeholder="например 2500"
              aria-label="Цель по воде"
            />
          </label>
          <label className="pub-field">
            <span>Целевой вес, кг</span>
            <InputText
              value={goalWeight}
              onChange={(e) => setGoalWeight(e.target.value)}
              inputMode="decimal"
              placeholder="например 75"
              aria-label="Целевой вес"
            />
          </label>
          <label className="pub-field">
            <span>Рост, см (для формулы BMR)</span>
            <InputText
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              inputMode="numeric"
              placeholder="например 180"
              aria-label="Рост"
            />
          </label>
          <label className="pub-field">
            <span>Дата рождения (для BMR)</span>
            <InputText
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              aria-label="Дата рождения"
            />
          </label>
          <div className="account-actions">
            <Button disabled={busy} onClick={() => void saveGoals()}>
              <AppIcon name="check" size={16} />
              <span>Сохранить</span>
            </Button>
            <Button text severity="secondary" onClick={() => setGoalsOpen(false)}>
              Отмена
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}
