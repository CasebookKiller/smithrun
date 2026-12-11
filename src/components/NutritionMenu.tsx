// src/components/NutritionMenu.tsx
//
// Меню на неделю: рецепт в слот «день + приём пищи», заполнение дневника,
// список покупок и шаблоны раскладки.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from 'primereact/button';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import {
  api,
  type MealType,
  type MenuSlot,
  type MenuTemplate,
  type NutritionRecipe,
} from '../api';
import AppIcon from './AppIcon';

const MEALS: Array<{ value: MealType; label: string }> = [
  { value: 'breakfast', label: 'Завтрак' },
  { value: 'lunch', label: 'Обед' },
  { value: 'dinner', label: 'Ужин' },
  { value: 'snack', label: 'Перекус' },
];

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const PORTIONS = [
  { value: 0.5, label: '0,5 порции' },
  { value: 1, label: '1 порция' },
  { value: 1.5, label: '1,5 порции' },
  { value: 2, label: '2 порции' },
  { value: 3, label: '3 порции' },
  { value: 4, label: '4 порции' },
];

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

function dayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  });
}

function weekLabel(start: string): string {
  const end = addDays(start, 6);
  const from = new Date(`${start}T12:00:00`);
  const to = new Date(`${end}T12:00:00`);
  const sameMonth = from.getMonth() === to.getMonth();
  const left = from.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: sameMonth ? undefined : 'long',
  });
  const right = to.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  });
  return `${left} — ${right}`;
}

interface Props {
  recipes: NutritionRecipe[];
  onFilled: () => void | Promise<void>;
}

export default function NutritionMenu({ recipes, onFilled }: Props) {
  const [weekStart, setWeekStart] = useState(() => weekStartOf(isoToday()));
  const [slots, setSlots] = useState<MenuSlot[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [slotTarget, setSlotTarget] = useState<{
    date: string;
    mealType: MealType;
  } | null>(null);
  const [slotQuery, setSlotQuery] = useState('');
  const [slotPortions, setSlotPortions] = useState(1);
  const [includePast, setIncludePast] = useState(false);
  const [mobileDay, setMobileDay] = useState<string>('');
  const [pendingTemplate, setPendingTemplate] = useState<MenuTemplate | null>(
    null
  );

  const [templates, setTemplates] = useState<MenuTemplate[]>([]);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');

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

  const loadTemplates = useCallback(async () => {
    try {
      const res = await api.nutritionMenuTemplates();
      setTemplates(res.items);
    } catch {
      setTemplates([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart]
  );

  useEffect(() => {
    setMobileDay((current) =>
      current && days.includes(current) ? current : isoToday() >= days[0] && isoToday() <= days[6] ? isoToday() : days[0]
    );
  }, [days]);

  const slotMap = useMemo(() => {
    const map = new Map<string, MenuSlot>();
    for (const slot of slots) {
      map.set(`${slot.date}|${slot.mealType}`, slot);
    }
    return map;
  }, [slots]);

  const shopping = useMemo(() => {
    const portionsMap = new Map<string, number>();
    const amountMap = new Map<string, { amount: number; unit: string }>();
    for (const slot of slots) {
      const recipe = recipeById.get(slot.recipeId);
      if (!recipe) continue;
      const factor = slot.portions / Math.max(1, recipe.servings);
      for (const item of recipe.items) {
        const name = item.foodName.trim();
        if (!name) continue;
        if (item.amount != null && item.unit) {
          const key = `${name}|${item.unit}`;
          const prev = amountMap.get(key);
          amountMap.set(key, {
            amount: (prev?.amount ?? 0) + item.amount * factor,
            unit: item.unit,
          });
        } else {
          portionsMap.set(name, (portionsMap.get(name) ?? 0) + factor);
        }
      }
    }
    const unitLabel: Record<string, string> = { g: 'г', ml: 'мл', pcs: 'шт' };
    const list = [
      ...[...amountMap.entries()].map(([key, value]) => ({
        key,
        name: key.split('|')[0],
        text: `${Math.round(value.amount * 10) / 10} ${unitLabel[value.unit] ?? value.unit}`,
      })),
      ...[...portionsMap.entries()].map(([name, portions]) => ({
        key: `portion|${name}`,
        name,
        text:
          portions === 1
            ? '1 порция'
            : `${Math.round(portions * 10) / 10} порций`,
      })),
    ];
    return list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [slots, recipeById]);

  const chooseRecipe = async (recipeId: string | null) => {
    if (!slotTarget) return;
    setBusy(true);
    setError(null);
    try {
      await api.nutritionMenuSetSlot({
        date: slotTarget.date,
        mealType: slotTarget.mealType,
        recipeId,
        portions: slotPortions,
      });
      setSlotTarget(null);
      setSlotQuery('');
      await load();
    } catch {
      setError('Не удалось сохранить слот меню');
    } finally {
      setBusy(false);
    }
  };

  const fillDiary = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.nutritionMenuFill(weekStart, includePast);
      const skipped =
        res.skipped > 0 ? `, прошедших дней пропущено: ${res.skipped}` : '';
      setNotice(
        res.filled > 0
          ? `В дневник записано ${res.filled} приёмов пищи${skipped}`
          : includePast
            ? 'Меню пустое — сначала выбери рецепты'
            : 'На этой неделе нечего заполнять: остались только прошедшие дни'
      );
      if (res.filled > 0) await onFilled();
    } catch {
      setError('Не удалось заполнить дневник');
    } finally {
      setBusy(false);
    }
  };

  const saveTemplate = async () => {
    const title = templateName.trim();
    if (!title) {
      setError('Укажи название шаблона');
      return;
    }
    setBusy(true);
    try {
      await api.nutritionMenuSaveTemplate({ title, week: weekStart });
      setTemplateName('');
      setNotice('Шаблон сохранён');
      await loadTemplates();
    } catch {
      setError('Не удалось сохранить шаблон (нужно хотя бы одно блюдо)');
    } finally {
      setBusy(false);
    }
  };

  const applyTemplate = async (id: string) => {
    setBusy(true);
    try {
      const res = await api.nutritionMenuApplyTemplate(id, weekStart);
      setNotice(`Шаблон применён: ${res.applied} слотов`);
      setTemplatesOpen(false);
      setPendingTemplate(null);
      await load();
    } catch {
      setError('Не удалось применить шаблон');
    } finally {
      setBusy(false);
    }
  };

  const deleteTemplate = async (id: string) => {
    setBusy(true);
    try {
      await api.nutritionMenuDeleteTemplate(id);
      await loadTemplates();
    } catch {
      setError('Не удалось удалить шаблон');
    } finally {
      setBusy(false);
    }
  };

  const filteredRecipes = useMemo(() => {
    const query = slotQuery.trim().toLowerCase();
    if (!query) return recipes;
    return recipes.filter((recipe) =>
      recipe.title.toLowerCase().includes(query)
    );
  }, [recipes, slotQuery]);

  return (
    <div className="nutrition-menu">
      <div className="nutrition-menu-head">
        <b>Меню на неделю</b>
        <div className="nutrition-menu-week">
          <Button
            size="small"
            text
            aria-label="Предыдущая неделя"
            disabled={busy}
            onClick={() => setWeekStart(addDays(weekStart, -7))}
          >
            <AppIcon name="chevron_left" size={18} />
          </Button>
          <span>{weekLabel(weekStart)}</span>
          <Button
            size="small"
            text
            aria-label="Следующая неделя"
            disabled={busy}
            onClick={() => setWeekStart(addDays(weekStart, 7))}
          >
            <AppIcon name="chevron_right" size={18} />
          </Button>
        </div>
      </div>

      <div className="account-hint">
        Расставь блюда по дням: выбери день, затем приём пищи. Кнопка
        «Заполнить дневник» перенесёт меню в записи о еде.
      </div>

      {(error || notice) && (
        <div className={error ? 'timeline-error' : 'account-notice'}>
          {error ?? notice}
        </div>
      )}

      {recipes.length === 0 ? (
        <div className="account-hint">
          Сначала создай рецепт ниже — потом расставишь его по дням.
        </div>
      ) : (
        <>
          <div className="nutrition-menu-mobile">
          <div className="nutrition-menu-days">
            {days.map((date, index) => (
              <button
                key={date}
                type="button"
                className={`nutrition-menu-day${
                  date === mobileDay ? ' is-active' : ''
                }`}
                onClick={() => setMobileDay(date)}
                aria-pressed={date === mobileDay}
              >
                <span>{WEEKDAYS[index]}</span>
                <em>{dayLabel(date)}</em>
              </button>
            ))}
          </div>
          <div className="nutrition-menu-slots">
            {MEALS.map((meal) => {
              const slot = slotMap.get(`${mobileDay}|${meal.value}`);
              const recipe = slot ? recipeById.get(slot.recipeId) : null;
              return (
                <div className="nutrition-menu-slot" key={meal.value}>
                  <span className="nutrition-menu-slot-meal">{meal.label}</span>
                  <button
                    type="button"
                    className={`nutrition-menu-cell${
                      recipe ? ' is-filled' : ''
                    }`}
                    disabled={busy}
                    aria-label={
                      recipe
                        ? `${meal.label} ${dayLabel(mobileDay)}: ${recipe.title}`
                        : `Добавить ${meal.label} ${dayLabel(mobileDay)}`
                    }
                    onClick={() => {
                      setSlotQuery('');
                      setSlotPortions(slot?.portions ?? 1);
                      setSlotTarget({ date: mobileDay, mealType: meal.value });
                    }}
                  >
                    {recipe ? (
                      <>
                        <span className="nutrition-menu-cell-name">
                          {recipe.title}
                        </span>
                        {slot && slot.portions !== 1 && (
                          <em className="nutrition-menu-cell-portions">
                            ×{slot.portions}
                          </em>
                        )}
                      </>
                    ) : (
                      <AppIcon name="add" size={16} />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="nutrition-menu-grid-wrap">
          <table className="nutrition-menu-grid">
            <thead>
              <tr>
                <th aria-label="День" />
                {MEALS.map((meal) => (
                  <th key={meal.value}>{meal.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((date, index) => (
                <tr key={date}>
                  <th>
                    <span>{WEEKDAYS[index]}</span>
                    <em>{dayLabel(date)}</em>
                  </th>
                  {MEALS.map((meal) => {
                    const slot = slotMap.get(`${date}|${meal.value}`);
                    const recipe = slot ? recipeById.get(slot.recipeId) : null;
                    return (
                      <td key={meal.value}>
                        <button
                          type="button"
                          className={`nutrition-menu-cell${
                            recipe ? ' is-filled' : ''
                          }`}
                          disabled={busy}
                          aria-label={
                            recipe
                              ? `${meal.label} ${dayLabel(date)}: ${recipe.title}`
                              : `Добавить ${meal.label} ${dayLabel(date)}`
                          }
                          onClick={() => {
                            setSlotQuery('');
                            setSlotPortions(slot?.portions ?? 1);
                            setSlotTarget({ date, mealType: meal.value });
                          }}
                        >
                          {recipe ? (
                            <>
                              <span className="nutrition-menu-cell-name">
                                {recipe.title}
                              </span>
                              {slot && slot.portions !== 1 && (
                                <em className="nutrition-menu-cell-portions">
                                  ×{slot.portions}
                                </em>
                              )}
                            </>
                          ) : (
                            <AppIcon name="add" size={16} />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      <div className="nutrition-menu-actions">
        <Button size="small" disabled={busy} onClick={() => void fillDiary()}>
          <AppIcon name="playlist_add_check" size={16} />
          <span>Заполнить дневник</span>
        </Button>
        <label className="nutrition-menu-past">
          <input
            type="checkbox"
            checked={includePast}
            onChange={(e) => setIncludePast(e.target.checked)}
          />
          <span>включая прошедшие дни</span>
        </label>
        <Button
          size="small"
          text
          disabled={busy}
          onClick={() => setTemplatesOpen(true)}
        >
          <AppIcon name="bookmark" size={16} />
          <span>Шаблоны{templates.length > 0 ? ` (${templates.length})` : ''}</span>
        </Button>
      </div>

      {shopping.length > 0 && (
        <div className="nutrition-shopping">
          <b>Список покупок на неделю</b>
          <ul>
            {shopping.map((item) => (
              <li key={item.key}>
                <span>{item.name}</span>
                <em>{item.text}</em>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog
        visible={slotTarget != null}
        onHide={() => setSlotTarget(null)}
        header={
          slotTarget
            ? `${MEALS.find((meal) => meal.value === slotTarget.mealType)?.label} · ${dayLabel(slotTarget.date)}`
            : 'Слот меню'
        }
        style={{ width: '520px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-menu-picker">
          <div className="nutrition-menu-portions">
            <span>Порций</span>
            <Dropdown
              value={slotPortions}
              options={PORTIONS}
              onChange={(e) => setSlotPortions(Number(e.value))}
              aria-label="Количество порций"
            />
            <span className="nutrition-menu-portions-hint">
              сколько съешь; БЖУ посчитается само
            </span>
          </div>
          <InputText
            value={slotQuery}
            onChange={(e) => setSlotQuery(e.target.value)}
            placeholder="Поиск рецепта"
            aria-label="Поиск рецепта"
            className="w-full"
          />
          <div className="nutrition-menu-picker-list">
            {filteredRecipes.map((recipe) => (
              <button
                key={recipe.id}
                type="button"
                className="nutrition-menu-picker-row"
                disabled={busy}
                onClick={() => void chooseRecipe(recipe.id)}
              >
                <span>{recipe.title}</span>
                <em>
                  {(() => {
                    const total = recipe.items.reduce(
                      (acc, item) => acc + (item.calories ?? 0),
                      0
                    );
                    const per = Math.round(
                      total / Math.max(1, recipe.servings)
                    );
                    return recipe.servings > 1
                      ? `${per} ккал/порция · рецепт на ${recipe.servings}`
                      : `${per} ккал`;
                  })()}
                </em>
              </button>
            ))}
            {filteredRecipes.length === 0 && (
              <div className="account-hint">Ничего не найдено</div>
            )}
          </div>
          {slotTarget && slotMap.has(`${slotTarget.date}|${slotTarget.mealType}`) && (
            <Button
              size="small"
              text
              severity="danger"
              disabled={busy}
              onClick={() => void chooseRecipe(null)}
            >
              <AppIcon name="close" size={14} />
              <span>Убрать из меню</span>
            </Button>
          )}
        </div>
      </Dialog>

      <Dialog
        visible={templatesOpen}
        onHide={() => setTemplatesOpen(false)}
        header="Шаблоны меню"
        style={{ width: '560px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-menu-templates">
          <div className="nutrition-menu-template-save">
            <InputText
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Название, например «Обычная неделя»"
              aria-label="Название шаблона"
              className="w-full"
            />
            <Button
              size="small"
              disabled={busy}
              onClick={() => void saveTemplate()}
            >
              <AppIcon name="bookmark_add" size={16} />
              <span>Сохранить неделю</span>
            </Button>
          </div>
          <div className="account-hint">
            Шаблон запоминает, какие рецепты стоят по дням. Применить его
            можно на любую неделю.
          </div>
          <div className="nutrition-menu-template-list">
            {templates.map((template) => (
              <div className="nutrition-menu-template" key={template.id}>
                <span>{template.title}</span>
                <Button
                  size="small"
                  text
                  disabled={busy}
                  onClick={() => setPendingTemplate(template)}
                >
                  <AppIcon name="check" size={14} />
                  <span>Применить</span>
                </Button>
                <Button
                  size="small"
                  text
                  severity="danger"
                  aria-label={`Удалить шаблон ${template.title}`}
                  disabled={busy}
                  onClick={() => void deleteTemplate(template.id)}
                >
                  <AppIcon name="close" size={14} />
                </Button>
              </div>
            ))}
            {templates.length === 0 && (
              <div className="account-hint">Шаблонов пока нет</div>
            )}
          </div>
        </div>
      </Dialog>

      <Dialog
        visible={pendingTemplate != null}
        onHide={() => setPendingTemplate(null)}
        header="Применить шаблон?"
        style={{ width: '440px', maxWidth: '96vw' }}
        modal
      >
        <div className="nutrition-menu-confirm">
          <p>
            Расстановка блюд на эту неделю будет заменена шаблоном
            «{pendingTemplate?.title}».
          </p>
          <div className="account-actions">
            <Button
              size="small"
              disabled={busy}
              onClick={() =>
                pendingTemplate && void applyTemplate(pendingTemplate.id)
              }
            >
              <AppIcon name="check" size={16} />
              <span>Заменить</span>
            </Button>
            <Button
              size="small"
              text
              onClick={() => setPendingTemplate(null)}
            >
              <span>Отмена</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
