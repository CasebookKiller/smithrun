// src/components/NutritionShopping.tsx
//
// Список покупок на неделю: собирается из меню, галочки хранятся
// локально по неделе. Отдельная под-вкладка «Покупки».

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';

import { api, type MenuSlot, type NutritionRecipe } from '../api';
import AppIcon from './AppIcon';

function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function weekStartOf(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  const weekday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - weekday);
  return date.toISOString().slice(0, 10);
}

function weekLabel(start: string): string {
  const end = addDays(start, 6);
  const from = new Date(`${start}T12:00:00`);
  const to = new Date(`${end}T12:00:00`);
  const sameMonth = from.getMonth() === to.getMonth();
  return `${from.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: sameMonth ? undefined : 'long',
  })} — ${to.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`;
}

const UNIT_LABEL: Record<string, string> = { g: 'г', ml: 'мл', pcs: 'шт' };

interface ShoppingRow {
  key: string;
  name: string;
  text: string;
}

interface Props {
  recipes: NutritionRecipe[];
}

export default function NutritionShopping({ recipes }: Props) {
  const [weekStart, setWeekStart] = useState(() => weekStartOf(isoToday()));
  const [slots, setSlots] = useState<MenuSlot[]>([]);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const recipeById = useMemo(() => {
    const map = new Map<string, NutritionRecipe>();
    for (const recipe of recipes) map.set(recipe.id, recipe);
    return map;
  }, [recipes]);

  const load = useCallback(async () => {
    try {
      const res = await api.nutritionMenu(weekStart);
      setSlots(res.slots);
    } catch {
      setError('Не удалось загрузить меню');
    }
  }, [weekStart]);

  useEffect(() => {
    void load();
  }, [load]);

  // Галочки — по неделе, в localStorage.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`smithrun_shopping_${weekStart}`);
      setChecked(
        new Set(raw ? (JSON.parse(raw) as string[]) : [])
      );
    } catch {
      setChecked(new Set());
    }
  }, [weekStart]);

  const rows = useMemo<ShoppingRow[]>(() => {
    const portions = new Map<string, number>();
    const amounts = new Map<string, { amount: number; unit: string }>();
    for (const slot of slots) {
      const recipe = recipeById.get(slot.recipeId);
      if (!recipe) continue;
      const factor = slot.portions / Math.max(1, recipe.servings);
      for (const item of recipe.items) {
        const name = item.foodName.trim();
        if (!name) continue;
        if (item.amount != null && item.unit) {
          const key = `${name}|${item.unit}`;
          const prev = amounts.get(key);
          amounts.set(key, {
            amount: (prev?.amount ?? 0) + item.amount * factor,
            unit: item.unit,
          });
        } else {
          portions.set(name, (portions.get(name) ?? 0) + factor);
        }
      }
    }
    const list: ShoppingRow[] = [
      ...[...amounts.entries()].map(([key, value]) => ({
        key,
        name: key.split('|')[0],
        text: `${Math.round(value.amount * 10) / 10} ${
          UNIT_LABEL[value.unit] ?? value.unit
        }`,
      })),
      ...[...portions.entries()].map(([name, value]) => ({
        key: `portion|${name}`,
        name,
        text:
          value === 1 ? '1 порция' : `${Math.round(value * 10) / 10} порций`,
      })),
    ];
    return list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [slots, recipeById]);

  const toggle = (key: string) => {
    const next = new Set(checked);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setChecked(next);
    try {
      localStorage.setItem(
        `smithrun_shopping_${weekStart}`,
        JSON.stringify([...next])
      );
    } catch {
      /* private mode — просто не запоминаем */
    }
  };

  const done = rows.filter((row) => checked.has(row.key)).length;

  return (
    <div className="nutrition-shopping-page">
      <div className="nutrition-shopping-head">
        <b>Покупки на неделю</b>
        <div className="nutrition-menu-week">
          <Button
            size="small"
            text
            aria-label="Предыдущая неделя"
            onClick={() => setWeekStart(addDays(weekStart, -7))}
          >
            <AppIcon name="chevron_left" size={18} />
          </Button>
          <span>{weekLabel(weekStart)}</span>
          <Button
            size="small"
            text
            aria-label="Следующая неделя"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
          >
            <AppIcon name="chevron_right" size={18} />
          </Button>
        </div>
      </div>

      {error && <div className="timeline-error">{error}</div>}

      {rows.length === 0 ? (
        <div className="account-hint">
          На эту неделю меню пустое. Заполни его во вкладке «Меню» —
          список покупок соберётся сам.
        </div>
      ) : (
        <>
          <div className="nutrition-shopping-progress">
            Куплено {done} из {rows.length}
          </div>
          <ul className="nutrition-shopping-list">
            {rows.map((row) => {
              const isDone = checked.has(row.key);
              return (
                <li key={row.key}>
                  <label
                    className={`nutrition-shopping-item${
                      isDone ? ' is-done' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => toggle(row.key)}
                    />
                    <span className="nutrition-shopping-name">{row.name}</span>
                    <span className="nutrition-shopping-amount">
                      {row.text}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
