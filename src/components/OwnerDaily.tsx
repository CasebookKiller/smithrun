// src/components/OwnerDaily.tsx
//
// Дневник питания владельца: продукты и БЖУ, баланс с расходом,
// вода и вес. Логика повторяет Prana-Bindu.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type MealType,
  type NutritionDay,
  type NutritionRecipe,
  type RecipeItem,
  type RecipeUnit,
} from '../api';
import AppIcon from './AppIcon';
import SlideToConfirm from './SlideToConfirm';
import { metrikaGoal } from '../lib/metrica';
import NutritionMenu from './NutritionMenu';
import NutritionShopping from './NutritionShopping';
import LogoSpinner from './LogoSpinner';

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

function numOrNull(value: string): number | null {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const PORTION_OPTIONS = [
  { value: 0.5, label: '0,5 порции' },
  { value: 1, label: '1 порция' },
  { value: 1.5, label: '1,5 порции' },
  { value: 2, label: '2 порции' },
  { value: 3, label: '3 порции' },
];

const RECIPE_UNITS: Array<{ value: RecipeUnit; label: string }> = [
  { value: 'g', label: 'г' },
  { value: 'ml', label: 'мл' },
  { value: 'pcs', label: 'шт' },
];

interface RecipeRowDraft {
  foodName: string;
  calories: string;
  protein: string;
  fat: string;
  carbs: string;
  amount: string;
  unit: RecipeUnit;
}

function emptyRecipeRow(): RecipeRowDraft {
  return {
    foodName: '',
    calories: '',
    protein: '',
    fat: '',
    carbs: '',
    amount: '',
    unit: 'g',
  };
}

function draftTotals(rows: RecipeRowDraft[]): {
  calories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
} {
  const sum = (pick: (row: RecipeRowDraft) => string) =>
    rows.reduce((acc, row) => acc + (numOrNull(pick(row)) ?? 0), 0);
  return {
    calories: Math.round(sum((row) => row.calories)),
    proteinG: round1(sum((row) => row.protein)),
    fatG: round1(sum((row) => row.fat)),
    carbsG: round1(sum((row) => row.carbs)),
  };
}

function perServing(recipe: NutritionRecipe): {
  calories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
} {
  const servings = Math.max(1, recipe.servings);
  const sum = (pick: (item: RecipeItem) => number | null) =>
    recipe.items.reduce((acc, item) => acc + (pick(item) ?? 0), 0);
  return {
    calories: Math.round(sum((item) => item.calories) / servings),
    proteinG: round1(sum((item) => item.proteinG) / servings),
    fatG: round1(sum((item) => item.fatG) / servings),
    carbsG: round1(sum((item) => item.carbsG) / servings),
  };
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
  const [editEntry, setEditEntry] = useState<
    NutritionDay['entries'][number] | null
  >(null);
  const [editMeal, setEditMeal] = useState<MealType>('breakfast');
  const [editName, setEditName] = useState('');
  const [editKcal, setEditKcal] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  const [view, setView] = useState<
    'diary' | 'menu' | 'shopping' | 'recipes'
  >('diary');
  const [recipes, setRecipes] = useState<NutritionRecipe[]>([]);
  const [addRecipe, setAddRecipe] = useState<NutritionRecipe | null>(null);
  const [addMeal, setAddMeal] = useState<MealType>('breakfast');
  const [addPortions, setAddPortions] = useState(1);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeServings, setRecipeServings] = useState('1');
  const [recipeNotes, setRecipeNotes] = useState('');
  const [recipeRows, setRecipeRows] = useState<RecipeRowDraft[]>([
    emptyRecipeRow(),
  ]);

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
    try {
      const res = await api.nutritionRecipes();
      setRecipes(res.items);
    } catch {
      setRecipes([]);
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
    setFoodName('');
    setCalories('');
    setProtein('');
    setFat('');
    setCarbs('');
  };

  const addFood = async () => {
    if (!foodName.trim()) {
      setError('Укажи продукт');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.nutritionAddEntry({
        date: todayIso(),
        mealType,
        foodName: foodName.trim(),
        calories: calories.trim()
          ? Number(calories.replace(',', '.'))
          : null,
        proteinG: protein.trim()
          ? Number(protein.replace(',', '.'))
          : null,
        fatG: fat.trim() ? Number(fat.replace(',', '.')) : null,
        carbsG: carbs.trim() ? Number(carbs.replace(',', '.')) : null,
      });
      setNotice('Добавлено');
      resetForm();
      metrikaGoal('nutrition_entry');
      await load();
    } catch {
      setError('Не удалось добавить продукт');
    } finally {
      setBusy(false);
    }
  };

  const openEditEntry = (entry: NutritionDay['entries'][number]) => {
    setEditEntry(entry);
    setEditMeal(entry.meal_type);
    setEditName(entry.food_name);
    setEditKcal(entry.calories == null ? '' : String(entry.calories));
    setEditProtein(entry.protein_g == null ? '' : String(entry.protein_g));
    setEditFat(entry.fat_g == null ? '' : String(entry.fat_g));
    setEditCarbs(entry.carbs_g == null ? '' : String(entry.carbs_g));
    setError(null);
  };

  const saveEditedEntry = async () => {
    if (!editEntry) return;
    if (!editName.trim()) {
      setError('Укажи продукт');
      return;
    }
    setEditBusy(true);
    setError(null);
    try {
      await api.nutritionUpdateEntry(editEntry.id, {
        date: todayIso(),
        mealType: editMeal,
        foodName: editName.trim(),
        calories: editKcal.trim()
          ? Number(editKcal.replace(',', '.'))
          : null,
        proteinG: editProtein.trim()
          ? Number(editProtein.replace(',', '.'))
          : null,
        fatG: editFat.trim() ? Number(editFat.replace(',', '.')) : null,
        carbsG: editCarbs.trim()
          ? Number(editCarbs.replace(',', '.'))
          : null,
      });
      setNotice('Изменено');
      setEditEntry(null);
      await load();
    } catch {
      setError('Не удалось изменить продукт');
    } finally {
      setEditBusy(false);
    }
  };

  const deleteEditedEntry = async () => {
    if (!editEntry) return;
    setEditBusy(true);
    setError(null);
    try {
      await api.nutritionDeleteEntry(editEntry.id);
      setNotice('Продукт удалён');
      setEditEntry(null);
      await load();
    } catch {
      setError('Не удалось удалить продукт');
    } finally {
      setEditBusy(false);
    }
  };

  const openRecipe = (recipe?: NutritionRecipe) => {
    setError(null);
    setRecipeId(recipe?.id ?? null);
    setRecipeTitle(recipe?.title ?? '');
    setRecipeServings(recipe ? String(recipe.servings) : '1');
    setRecipeNotes(recipe?.notes ?? '');
    setRecipeRows(
      recipe && recipe.items.length > 0
        ? recipe.items.map((item) => ({
            foodName: item.foodName,
            calories: item.calories == null ? '' : String(item.calories),
            protein: item.proteinG == null ? '' : String(item.proteinG),
            fat: item.fatG == null ? '' : String(item.fatG),
            carbs: item.carbsG == null ? '' : String(item.carbsG),
            amount: item.amount == null ? '' : String(item.amount),
            unit: item.unit ?? 'g',
          }))
        : [emptyRecipeRow()]
    );
    setRecipeOpen(true);
  };

  const patchRecipeRow = (index: number, patch: Partial<RecipeRowDraft>) => {
    setRecipeRows((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  };

  const saveRecipe = async () => {
    const title = recipeTitle.trim();
    if (!title) {
      setError('Укажи название рецепта');
      return;
    }
    const items: RecipeItem[] = recipeRows
      .filter((row) => row.foodName.trim())
      .map((row) => ({
        foodName: row.foodName.trim(),
        calories: numOrNull(row.calories),
        proteinG: numOrNull(row.protein),
        fatG: numOrNull(row.fat),
        carbsG: numOrNull(row.carbs),
        amount: numOrNull(row.amount),
        unit: row.unit,
      }));
    if (items.length === 0) {
      setError('Добавь хотя бы один продукт');
      return;
    }
    const servings = Math.min(
      50,
      Math.max(1, Math.round(Number(recipeServings.replace(',', '.')) || 1))
    );
    setBusy(true);
    setError(null);
    const input = {
      title,
      servings,
      items,
      notes: recipeNotes.trim() || null,
    };
    try {
      if (recipeId) {
        await api.nutritionRecipeUpdate(recipeId, input);
        setNotice('Рецепт обновлён');
      } else {
        await api.nutritionRecipeCreate(input);
        setNotice('Рецепт создан');
      }
      setRecipeOpen(false);
      await load();
    } catch {
      setError('Не удалось сохранить рецепт');
    } finally {
      setBusy(false);
    }
  };

  const removeRecipe = async (id: string) => {
    setBusy(true);
    try {
      await api.nutritionRecipeDelete(id);
      setNotice('Рецепт удалён');
      setRecipeOpen(false);
      await load();
    } catch {
      setError('Не удалось удалить рецепт');
    } finally {
      setBusy(false);
    }
  };

  const openAddRecipe = (recipe: NutritionRecipe) => {
    setAddRecipe(recipe);
    setAddMeal(mealType);
    setAddPortions(1);
  };

  const confirmAddRecipe = async () => {
    if (!addRecipe) return;
    const per = perServing(addRecipe);
    const kcal = Math.round(per.calories * addPortions);
    const p = round1(per.proteinG * addPortions);
    const f = round1(per.fatG * addPortions);
    const c = round1(per.carbsG * addPortions);
    setBusy(true);
    setError(null);
    try {
      await api.nutritionAddEntry({
        date: todayIso(),
        mealType: addMeal,
        foodName: addRecipe.title,
        calories: kcal,
        proteinG: p,
        fatG: f,
        carbsG: c,
      });
      setNotice(`«${addRecipe.title}» добавлен в дневник`);
      setAddRecipe(null);
      await load();
    } catch {
      setError('Не удалось добавить рецепт в дневник');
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
          <span>Питание</span>
        </div>
        <div className="prep-panel-body">
          <div className="prep-hint">{error ?? <><LogoSpinner />Загружаем…</>}</div>
        </div>
      </section>
    );
  }

  const { eaten, burned, water, weight, remaining } = summary;

  return (
    <section className="prep-panel owner-daily">
      <div className="prep-panel-head">
        <AppIcon name="restaurant" size={18} />
        <span>Питание</span>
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

        <div className="nutrition-views" role="tablist" aria-label="Разделы питания">
          {[
            { key: 'diary' as const, label: 'Дневник', icon: 'restaurant' },
            { key: 'menu' as const, label: 'Меню', icon: 'calendar_month' },
            {
              key: 'shopping' as const,
              label: 'Покупки',
              icon: 'shopping_cart',
            },
            { key: 'recipes' as const, label: 'Рецепты', icon: 'list' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={view === item.key}
              className={`nutrition-view${view === item.key ? ' is-active' : ''}`}
              onClick={() => setView(item.key)}
            >
              <AppIcon name={item.icon} size={16} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {view === 'diary' && (
        <>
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
          <b>
            <AppIcon name="water_drop" size={16} />
            <span>Вода</span>
          </b>
          <span>
            {water.totalMl} / {water.goalMl} мл
            {water.auto ? ' · норма по весу' : ''}
          </span>
          <div className="owner-daily-actions">
            <button
              type="button"
              disabled={busy}
              aria-label="Добавить стакан, 250 мл"
              title="Стакан, 250 мл"
              onClick={() => void addWater(250)}
            >
              <AppIcon name="local_drink" size={16} />
              <span>250</span>
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label="Добавить бутылку, 500 мл"
              title="Бутылка, 500 мл"
              onClick={() => void addWater(500)}
            >
              <AppIcon name="water_bottle" size={16} />
              <span>500</span>
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label="Убрать 250 мл"
              title="Убрать 250 мл"
              onClick={() => void addWater(-250)}
            >
              <AppIcon name="remove" size={16} />
              <span>250</span>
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
              if (e.key === 'Enter') void addFood();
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
          <Button size="small" disabled={busy} onClick={() => void addFood()}>
            <AppIcon name="add" size={16} />
            <span>Добавить</span>
          </Button>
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
                      aria-label={`Изменить «${entry.food_name}»`}
                      disabled={busy}
                      onClick={() => openEditEntry(entry)}
                    >
                      <AppIcon name="edit" size={14} />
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
        </>
        )}

        {view === 'menu' && (
          <NutritionMenu recipes={recipes} onFilled={load} />
        )}

        {view === 'shopping' && <NutritionShopping recipes={recipes} />}

        {view === 'recipes' && (
        <div className="nutrition-recipes">
          <div className="nutrition-recipes-head">
            <b>Рецепты</b>
            <Button size="small" text onClick={() => openRecipe()}>
              <AppIcon name="add" size={16} />
              <span>Новый рецепт</span>
            </Button>
          </div>
          {recipes.length === 0 ? (
            <div className="account-hint">
              Собери блюдо из продуктов — потом добавляй его в дневник
              одной кнопкой. Видно только тебе.
            </div>
          ) : (
            <div className="recipe-list">
              {recipes.map((recipe) => {
                const per = perServing(recipe);
                return (
                  <div className="recipe-card" key={recipe.id}>
                    <div className="recipe-card-main">
                      <b>{recipe.title}</b>
                      <em>
                        {recipe.servings > 1
                          ? `${recipe.servings} порц. · `
                          : ''}
                        {per.calories} ккал на порцию
                      </em>
                      <span className="nutrition-entry-macros">
                        Б {per.proteinG} · Ж {per.fatG} · У {per.carbsG}
                      </span>
                    </div>
                    <div className="recipe-card-actions">
                      <Button
                        size="small"
                        text
                        aria-label={`Добавить «${recipe.title}» в дневник`}
                        disabled={busy}
                        onClick={() => openAddRecipe(recipe)}
                      >
                        <AppIcon name="add" size={14} />
                        <span>В дневник</span>
                      </Button>
                      <Button
                        size="small"
                        text
                        aria-label={`Изменить «${recipe.title}»`}
                        disabled={busy}
                        onClick={() => openRecipe(recipe)}
                      >
                        <AppIcon name="edit" size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>

      <Dialog
        visible={addRecipe != null}
        onHide={() => setAddRecipe(null)}
        header={
          addRecipe
            ? `Добавить «${addRecipe.title}» в дневник`
            : 'Добавить в дневник'
        }
        style={{ width: '460px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-edit">
          <label className="pub-field">
            <span>Приём пищи</span>
            <Dropdown
              value={addMeal}
              options={MEALS}
              onChange={(e) => setAddMeal(e.value)}
              aria-label="Приём пищи для рецепта"
            />
          </label>
          <label className="pub-field">
            <span>Сколько порций съел</span>
            <Dropdown
              value={addPortions}
              options={PORTION_OPTIONS}
              onChange={(e) => setAddPortions(Number(e.value))}
              aria-label="Количество порций рецепта"
            />
          </label>

          {addRecipe &&
            (() => {
              const per = perServing(addRecipe);
              return (
                <div className="nutrition-add-preview">
                  В дневник: {Math.round(per.calories * addPortions)} ккал ·
                  Б {round1(per.proteinG * addPortions)} · Ж{' '}
                  {round1(per.fatG * addPortions)} · У{' '}
                  {round1(per.carbsG * addPortions)}
                </div>
              );
            })()}

          <div className="account-actions">
            <Button disabled={busy} onClick={() => void confirmAddRecipe()}>
              <AppIcon name="check" size={16} />
              <span>Добавить</span>
            </Button>
            <Button text onClick={() => setAddRecipe(null)}>
              <span>Отмена</span>
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={editEntry != null}
        onHide={() => setEditEntry(null)}
        header="Изменить продукт"
        className="nutrition-edit-entry-dialog mobile-compact-dialog"
        style={{ width: '480px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-edit">
          <label className="pub-field">
            <span>Приём пищи</span>
            <Dropdown
              value={editMeal}
              options={MEALS}
              onChange={(e) => setEditMeal(e.value)}
              aria-label="Приём пищи"
            />
          </label>
          <label className="pub-field">
            <span>Продукт</span>
            <InputText
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              aria-label="Продукт"
            />
          </label>
          <div className="nutrition-edit-macros">
            <label className="pub-field">
              <span>Ккал</span>
              <InputText
                value={editKcal}
                onChange={(e) => setEditKcal(e.target.value)}
                inputMode="numeric"
                aria-label="Калории"
              />
            </label>
            <label className="pub-field">
              <span>Белки</span>
              <InputText
                value={editProtein}
                onChange={(e) => setEditProtein(e.target.value)}
                inputMode="decimal"
                aria-label="Белки"
              />
            </label>
            <label className="pub-field">
              <span>Жиры</span>
              <InputText
                value={editFat}
                onChange={(e) => setEditFat(e.target.value)}
                inputMode="decimal"
                aria-label="Жиры"
              />
            </label>
            <label className="pub-field">
              <span>Углеводы</span>
              <InputText
                value={editCarbs}
                onChange={(e) => setEditCarbs(e.target.value)}
                inputMode="decimal"
                aria-label="Углеводы"
              />
            </label>
          </div>

          <div className="account-actions">
            <Button disabled={editBusy} onClick={() => void saveEditedEntry()}>
              <AppIcon name="check" size={16} />
              <span>Сохранить</span>
            </Button>
            <Button text onClick={() => setEditEntry(null)}>
              <span>Отмена</span>
            </Button>
          </div>

          <div className="prep-delete">
            <div className="prep-form-label">Удаление продукта</div>
            <div className="account-hint">
              Сдвинь ползунок до конца — запись удалится из дневника.
            </div>
            <SlideToConfirm
              label="Сдвинь, чтобы удалить"
              busyLabel="Удаляем…"
              busy={editBusy}
              color="#e05a5a"
              onConfirm={deleteEditedEntry}
            />
          </div>
        </div>
      </Dialog>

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

      <Dialog
        visible={recipeOpen}
        onHide={() => setRecipeOpen(false)}
        header={recipeId ? 'Рецепт' : 'Новый рецепт'}
        style={{ width: '680px', maxWidth: '96vw' }}
        modal
      >
        <div className="recipe-editor">
          <div className="recipe-editor-top">
            <label className="pub-field">
              <span>Название</span>
              <InputText
                value={recipeTitle}
                onChange={(e) => setRecipeTitle(e.target.value)}
                placeholder="например Овсянка с бананом"
                aria-label="Название рецепта"
              />
            </label>
            <label className="pub-field">
              <span>Порций в рецепте</span>
              <InputText
                value={recipeServings}
                onChange={(e) => setRecipeServings(e.target.value)}
                inputMode="numeric"
                aria-label="Количество порций"
                className="recipe-servings"
              />
            </label>
          </div>

          <div className="recipe-rows">
            {recipeRows.map((row, index) => (
              <div className="recipe-row" key={index}>
                <InputText
                  value={row.foodName}
                  onChange={(e) =>
                    patchRecipeRow(index, { foodName: e.target.value })
                  }
                  placeholder="Продукт"
                  aria-label={`Продукт ${index + 1}`}
                  className="recipe-row-name"
                />
                <InputText
                  value={row.calories}
                  onChange={(e) =>
                    patchRecipeRow(index, { calories: e.target.value })
                  }
                  placeholder="ккал"
                  aria-label={`Калории продукта ${index + 1}`}
                  inputMode="numeric"
                  className="recipe-row-num"
                />
                <InputText
                  value={row.protein}
                  onChange={(e) =>
                    patchRecipeRow(index, { protein: e.target.value })
                  }
                  placeholder="Б"
                  aria-label={`Белки продукта ${index + 1}`}
                  inputMode="decimal"
                  className="recipe-row-macro"
                />
                <InputText
                  value={row.fat}
                  onChange={(e) =>
                    patchRecipeRow(index, { fat: e.target.value })
                  }
                  placeholder="Ж"
                  aria-label={`Жиры продукта ${index + 1}`}
                  inputMode="decimal"
                  className="recipe-row-macro"
                />
                <InputText
                  value={row.carbs}
                  onChange={(e) =>
                    patchRecipeRow(index, { carbs: e.target.value })
                  }
                  placeholder="У"
                  aria-label={`Углеводы продукта ${index + 1}`}
                  inputMode="decimal"
                  className="recipe-row-macro"
                />
                <InputText
                  value={row.amount}
                  onChange={(e) =>
                    patchRecipeRow(index, { amount: e.target.value })
                  }
                  placeholder="кол-во"
                  aria-label={`Количество продукта ${index + 1}`}
                  inputMode="decimal"
                  className="recipe-row-amount"
                />
                <Dropdown
                  value={row.unit}
                  options={RECIPE_UNITS}
                  onChange={(e) =>
                    patchRecipeRow(index, { unit: e.value as RecipeUnit })
                  }
                  aria-label={`Единица продукта ${index + 1}`}
                  className="recipe-row-unit"
                />
                <Button
                  size="small"
                  text
                  severity="danger"
                  aria-label={`Убрать продукт ${index + 1}`}
                  disabled={recipeRows.length === 1}
                  onClick={() =>
                    setRecipeRows((rows) =>
                      rows.filter((_, i) => i !== index)
                    )
                  }
                >
                  <AppIcon name="close" size={14} />
                </Button>
              </div>
            ))}
          </div>

          <div className="recipe-editor-foot">
            <Button
              size="small"
              text
              onClick={() => setRecipeRows((rows) => [...rows, emptyRecipeRow()])}
            >
              <AppIcon name="add" size={14} />
              <span>Продукт</span>
            </Button>
            {(() => {
              const totals = draftTotals(recipeRows);
              const servings = Math.max(
                1,
                Math.round(Number(recipeServings.replace(',', '.')) || 1)
              );
              return (
                <span className="recipe-general-total">
                  Итого {totals.calories} ккал · Б {totals.proteinG} · Ж{' '}
                  {totals.fatG} · У {totals.carbsG}
                  {servings > 1 && (
                    <>
                      {' '}
                      · на порцию{' '}
                      {Math.round(totals.calories / servings)} ккал
                    </>
                  )}
                </span>
              );
            })()}
          </div>

          <label className="pub-field">
            <span>Заметка (необязательно)</span>
            <InputText
              value={recipeNotes}
              onChange={(e) => setRecipeNotes(e.target.value)}
              placeholder="например варить 15 минут"
              aria-label="Заметка к рецепту"
            />
          </label>

          <div className="account-actions">
            <Button disabled={busy} onClick={() => void saveRecipe()}>
              <AppIcon name="check" size={16} />
              <span>{recipeId ? 'Сохранить' : 'Создать'}</span>
            </Button>
            <Button text onClick={() => setRecipeOpen(false)}>
              Отмена
            </Button>
          </div>

          {recipeId && (
            <div className="prep-delete">
              <div className="prep-form-label">Удаление рецепта</div>
              <div className="account-hint">
                Сдвинь ползунок до конца — рецепт удалится. Записи в
                дневнике, добавленные из него, останутся.
              </div>
              <SlideToConfirm
                label="Сдвинь, чтобы удалить"
                busyLabel="Удаляем…"
                busy={busy}
                color="#e05a5a"
                onConfirm={() => void removeRecipe(recipeId)}
              />
            </div>
          )}
        </div>
      </Dialog>
    </section>
  );
}
