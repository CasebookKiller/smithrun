// src/components/MetricTree.tsx
//
// Интерактивное дерево показателей для пользователей: как факт и план
// превращаются в прогноз времени и оценку готовности к старту.

import { useEffect, useMemo, useRef, useState } from 'react';

import AppIcon from './AppIcon';

const MT_CATS: Record<string, { name: string; stroke: string; fill: string; dot: string }> = {
  fact:    { name: 'факт', stroke: '#7c879f', fill: 'rgba(139,147,167,.13)', dot: '#8b93a7' },
  plan:    { name: 'план', stroke: '#e8a838', fill: 'rgba(232,168,56,.11)', dot: '#e8a838' },
  speed:   { name: 'скорость', stroke: '#6aa9e0', fill: 'rgba(106,169,224,.11)', dot: '#6aa9e0' },
  load:    { name: 'нагрузка', stroke: '#e0705a', fill: 'rgba(224,112,90,.10)', dot: '#e0705a' },
  ready:   { name: 'готовность', stroke: '#8ed08e', fill: 'rgba(142,208,142,.10)', dot: '#8ed08e' },
  param:   { name: 'старт', stroke: '#b078df', fill: 'rgba(176,120,223,.10)', dot: '#b078df' },
  outcome: { name: 'итог', stroke: '#f3c465', fill: 'rgba(232,168,56,.18)', dot: '#f3c465' },
  diag: { name: 'диагностика', stroke: '#58c4b8', fill: 'rgba(88,196,184,.09)', dot: '#58c4b8' },
};
type MtNode = { id: string; col: number; row: number; cat: string; title: string; sub: string; formula?: string; desc: string; outcome?: boolean; diagnostic?: boolean };
const MT_NODES: MtNode[] = [
  // 0 — источники
  { id:'fact_runs', col:0, row:0, cat:'fact', title:'Фактические пробежки', sub:'training_runs: дата, дистанция, GAP-темп, пульс, RPE',
    formula:'training_runs + run_metrics', desc:'Все фактические пробежки за 730 дней. Из них строятся лучшие отрезки, история для готовности, калибровка HRSS и факт для формы.' },
  { id:'fact_efforts', col:0, row:1, cat:'fact', title:'Лучшие отрезки', sub:'best_efforts: 1 / 3 / 5 / 10 / 15 / 21,1 / 25 км',
    formula:'run_metrics.best_efforts', desc:'Лучшие непрерывные усилия внутри пробежек на фиксированных дистанциях. Основа кривой скорости t(D) и якорей критической скорости.' },
  { id:'fact_races', col:0, row:2, cat:'fact', title:'Забеги', sub:'valid_race_results: дистанция и время',
    formula:'valid_race_results', desc:'Реальные старты. Дают якоря с весом ×1,25 и эквиваленты по Ригелю 1,06 на соседних дистанциях, а также материал для бэктеста.' },
  { id:'fact_weather', col:0, row:3, cat:'fact', title:'Погода · простой · болезнь', sub:'weather, days_since_run, illness_until',
    formula:'weatherPenalty ≤ 10%; detraining + illness ≤ 20%', desc:'Поправки: жара, холод, влажность, ветер замедляют результат; простой и болезнь снижают форму. Используются в скорости и итоговом прогнозе.' },
  { id:'long_runs', col:0, row:4, cat:'fact', title:'Длинные пробежки', sub:'≥15 км и ≥25 км, в т.ч. за полгода',
    formula:'training_runs.distance_km ≥ 15 / ≥ 25', desc:'Длинные 15–25 км участвуют в якорях CS с пониженным весом и задают долю CS на длинных. Две ≥25 км включают марафонскую durability.' },
  { id:'fact_load', col:0, row:5, cat:'fact', title:'Дневная нагрузка факта', sub:'fitness_daily: HRSS, CTL, ATL, TSB на сегодня',
    formula:'fitness_daily (последние 21 день)', desc:'Фактическая дневная нагрузка и форма на сегодня. Это стартовая точка симуляции CTL/ATL на будущее и тренд CTL за 4 недели.' },
  { id:'plan_weeks', col:0, row:6, cat:'plan', title:'План модели и сценарий', sub:'недели: объём, длинные, качественные, фазы',
    formula:'planV2.weeks / manual_plans.weeks', desc:'Выбранный план тренировок. Модель строит по нему нагрузку, G₀ и проверяет правки сценария относительно плана модели.' },
  { id:'plan_paces', col:0, row:7, cat:'plan', title:'Темпы будущих тренировок', sub:'лёгкая · длинная · темп · интервалы · горки',
    formula:'resolveScenarioPaces(...)', desc:'Допущение сценария: темпы для расчёта времени будущих тренировок и их нагрузки HRSS. По умолчанию подставляются из формы и цели.' },
  { id:'race_params', col:0, row:8, cat:'param', title:'Старт и цель', sub:'planned_races: дата, дистанция, целевое время',
    formula:'planned_races.date · distance_km · target_time_sec', desc:'Дата старта задаёт горизонт старения и симуляции; дистанция — цель прогноза t(D), цели длинной и объёма; время — оценку соответствия цели.' },
  // 1 — подготовка
  { id:'equiv', col:1, row:0, cat:'fact', title:'Эквивалентные усилия', sub:'Riegel 1,06 · качество k 0,55–1,0 · старт ×1,25',
    formula:'t_экв = t × (D_цель/D)^1,06; вес k = 0,55 + 0,45·quality', desc:'Усилия и старты приводятся к эквивалентам на разных дистанциях. Старты весят 1,25, качественные тренировки — больше лёгких. Погода предварительно нормализует время.' },
  { id:'freshness', col:1, row:1, cat:'fact', title:'Свежесть w', sub:'w = e^(−возраст/τ) × k · τ = 35 / 90 / 220 дн',
    formula:'w = e^(−возраст/τ) × k\nτ = 35 / 90 / 220 дн', desc:'Насколько результат влияет на прогноз. Свежие качественные тренировки и старты весят больше; старые результаты плавно затухают. Три τ дают быструю, среднюю и длинную память.' },
  { id:'cs_anchors', col:1, row:2, cat:'speed', title:'Якоря критической скорости', sub:'лучшие 1/3/5/10/21,1 км по τ=90 + длинные 15–25 км',
    formula:'D = D′ + CS × T  (взвешенная регрессия)', desc:'Берутся лучшие взвешенные усилия на 1, 3, 5, 10 и 21,1 км; для 21,1 км добавляются длинные 15–25 км. Регрессия даёт CS (наклон, м/с) и D′ (запас, м).' },
  { id:'durability', col:1, row:3, cat:'speed', title:'Выносливость', sub:'CS × доля скорости на длинных ≥15 км',
    formula:'доля = Σ e^(−возраст/220)·(v/CS) / Σ e^(−возраст/220)\n0,6 ≤ доля ≤ 1,05 · нужно ≥ 2 длинных', desc:'Показывает, какую долю критической скорости вы реально держите на длинных. Ограничивает марафонский прогноз: не быстрее 42195 / (CS × доля).' },
  { id:'load_calib', col:1, row:4, cat:'load', title:'Калибровка HRSS по факту', sub:'ставка = training_load / часы · лёгкие и качественные',
    formula:'HRSS = время (ч) × интенсивность (HRSS/ч)', desc:'По фактическим тренировкам за 120 дней считаются средние ставки HRSS/ч для лёгкого и качественного бега. Эти ставки назначаются будущим тренировкам плана.' },
  { id:'plan_metrics', col:1, row:5, cat:'plan', title:'Метрики плана', sub:'средний объём · качество/нед · пик длинной · активные недели',
    formula:'scenarioMetrics(weeks)', desc:'Сводка по будущим неделям плана: средний объём, число качественных в неделю, максимальная длинная, регулярность активных недель.' },
  { id:'scenario_delta', col:1, row:6, cat:'plan', title:'Правки сценария к модели', sub:'ΔV объём · ΔQ качество · ΔL длинные',
    formula:'ΔV = V_сцен / V_модели − 1\nΔQ = качество_сцен × paceFactor − качество_модели\nΔL = (L_сцен − L_модели) / (0,8 × D)', desc:'Сравнение будущих недель ручного сценария с планом модели. Ноль — правок нет; правки меняют итоговый вклад G.' },
  { id:'fact_history', col:1, row:7, cat:'fact', title:'Факт для готовности', sub:'за 56–90 дн: самая длинная, объём/нед, дни/нед',
    formula:'summarizeRuns(history, 56) + max distance за 90 дн', desc:'Фактическая база для трёх компонентов готовности: самая длинная пробежка за 90 дней, средний недельный объём и число дней с пробежками за 56 дней.' },
  // 2 — расчёты
  { id:'scales', col:2, row:0, cat:'speed', title:'Шкалы скорости t(D) = A·D^k', sub:'τ 35 / 90 / 220: A и k по взвешенным усилиям',
    formula:'t(D) = A × D^k\nA = exp(a), k = 1,0–1,35', desc:'Для каждой τ-шкалы подгоняется степенная кривая по лучшим усилиям и стартам с весами свежести. Получаются три оценки времени на любой дистанции.' },
  { id:'backtest', col:2, row:1, cat:'fact', title:'Бэктест и веса шкал', sub:'сравнение прогноза с прошлыми стартами',
    formula:'wτ = blend(1/MSE_τ, prior) · нормировка', desc:'Прошлые старты проверяют, какая τ-шкала точнее на практике. Веса шкал смешиваются с априорными; пока данных мало — веса стартовые.' },
  { id:'composite', col:2, row:2, cat:'speed', title:'Композит скорости', sub:'T(D) = Σ wτ·tτ(D) / Σ wτ на дистанции старта',
    formula:'T(D) = Σ wτ·tτ(D) / Σ wτ', desc:'Три шкалы скорости смешиваются с весами бэктеста. Результат — базовая скорость без поправки на выносливость и штрафы формы.' },
  { id:'penalty', col:2, row:3, cat:'fact', title:'Поправки формы', sub:'детренированность + болезнь = penaltyPct',
    formula:'penaltyPct = min(20%, detrainingPct + illnessPct)\nдетрен: 0,5%/день после 14 дн; болезнь: 8%', desc:'Если давно не было пробежек или активна болезнь, итоговое время умножается на 1 + penaltyPct/100.' },
  { id:'daily_loads', col:2, row:4, cat:'load', title:'Дневная нагрузка плана', sub:'HRSS по каждой тренировке плана',
    formula:'load_day = Σ (время_ч × ставка HRSS/ч)', desc:'Будущие тренировки плана переводятся в дневные HRSS с учётом темпа и типа. Эти нагрузки двигают CTL/ATL от сегодняшнего факта к старту.' },
  { id:'ctl', col:2, row:5, cat:'load', title:'CTL — 42 дн', sub:'хроническая нагрузка / запас формы',
    formula:'CTL += (HRSS − CTL) × (1 − e^(−1/42))', desc:'Экспоненциальное сглаживание дневной нагрузки с окном 42 дня. Стартует с фактического CTL на сегодня и симулируется по плану до старта.' },
  { id:'atl', col:2, row:6, cat:'load', title:'ATL — 7 дн', sub:'острая нагрузка / усталость',
    formula:'ATL += (HRSS − ATL) × (1 − e^(−1/7))', desc:'То же сглаживание с окном 7 дней: показывает свежую усталость от последних тренировок.' },
  { id:'tsb', col:2, row:7, cat:'load', title:'TSB = CTL − ATL', sub:'свежесть: минус — усталость, плюс — отдых',
    formula:'TSB = CTL − ATL', desc:'Баланс формы и усталости на каждый день. На старте важно выйти с положительным TSB, не потеряв CTL.' },
  { id:'peak_ctl', col:2, row:8, cat:'load', title:'Пик CTL', sub:'максимум симуляции CTL до старта',
    formula:'peak CTL = max(CTL по дням до старта)', desc:'Максимальный запас формы в цикле подготовки. Входит в проекцию G₀: чем больше рост CTL, тем больше вклад плана.' },
  // 3 — промежуточные итоги
  { id:'current_time', col:3, row:0, cat:'speed', title:'Текущий прогноз t(D)', sub:'композит + поправка на выносливость + штраф формы',
    formula:'t = max(T(D), 42195 / (CS × доля)) × (1 + penalty/100)', desc:'Текущая форма на сегодня. Если композит быстрее, чем позволяет выносливость на марафоне, срабатывает потолок 42195/(CS×доля). Это база для прогноза к старту.' },
  { id:'no_plan', col:3, row:1, cat:'speed', title:'Без плана', sub:'факт стареет к дате старта, новые тренировки не добавляются',
    formula:'формула формы(фактические усилия, возраст на дату старта, D)', desc:'Справочный сценарий: если не тренироваться по плану, старые результаты теряют вес по мере приближения старта и прогноз замедляется.' },
  { id:'plan_proj', col:3, row:2, cat:'plan', title:'Проекция плана G₀', sub:'рост CTL · качество · длинные × ~75% выполнения · потолок',
    formula:'G₀ = 0,72 × (0,22·ΔCTL/CTL + 0,008·Q + 0,006·L) × тренд\nпотолок: 4 / 6 / 8,5 / 12% по объёму и CTL', desc:'Ожидаемый прирост от плана модели: симуляция CTL, фактические качественные и длинные, поправка на тренд CTL за 4 недели. Ожидаемое выполнение ~75% от оптимистичного.' },
  { id:'gain', col:3, row:3, cat:'plan', title:'Итоговый вклад плана G', sub:'G = min(10%, G₀ + ΔV + ΔQ + ΔL)',
    formula:'G = min(10%, G₀ + ΔV + ΔQ + ΔL)', desc:'На сколько процентов план ускоряет прогноз относительно текущей формы. Учитывает базовый вклад плана модели G₀ и правки сценария; ограничен 10%.' },
  { id:'plan_time', col:3, row:4, cat:'plan', title:'Прогноз плана модели', sub:'T = T_факт × (1 − G₀)',
    formula:'T_план = T_факт × (1 − G₀)', desc:'Время на забеге при выполнении плана модели. Сравнивается с текущим прогнозом и без плана.' },
  { id:'scenario_time', col:3, row:5, cat:'speed', title:'Прогноз сценария', sub:'T = T_факт × (1 − G)',
    formula:'T_сценарий = T_факт × (1 − G)', desc:'Итоговое время по ручному сценарию. Любая правка недель меняет ΔV/ΔQ/ΔL, затем G и это время.' },
  { id:'ready_long', col:3, row:6, cat:'ready', title:'Длинная · 30%', sub:'самая длинная за 90 дн / (0,8 × дистанция) × 100',
    formula:'Д = min(100, longestKm / (0,8 × D) × 100)', desc:'Компонент готовности: хватает ли самой длинной фактической пробежки для дистанции старта (цель 80% дистанции).' },
  { id:'ready_vol', col:3, row:7, cat:'ready', title:'Недельный объём · 20%', sub:'средний объём/нед / (1,2 × дистанция) × 100',
    formula:'О = min(100, weeklyKm / (1,2 × D) × 100)', desc:'Компонент готовности: достаточен ли недельный объём относительно дистанции старта. Ориентир — 1,2 × дистанция в неделю.' },
  { id:'ready_reg', col:3, row:8, cat:'ready', title:'Регулярность · 10%', sub:'дней с пробежками в неделю / 4 × 100',
    formula:'Р = min(100, daysPerWeek / 4 × 100)', desc:'Компонент готовности: как регулярно вы бегаете. Целевой ориентир — 4 дня в неделю.' },
  { id:'ready_target', col:3, row:9, cat:'ready', title:'Соответствие цели · 40%', sub:'100 − max(0, T − цель) / цель × 250',
    formula:'Ц = min(100, 100 − max(0, T_прогноз − T_цель) / T_цель × 250)', desc:'Компонент готовности: насколько прогнозируемое время соответствует цели. Если прогноз медленнее цели, балл снижается на 2,5 балла за каждый процент отставания.' },
  // 4 — диагностика (на прогноз не влияет)
  { id:'ramp', col:4, row:0, cat:'diag', diagnostic:true, title:'Ramp CTL', sub:'недельный прирост CTL',
    formula:'ΔCTL/нед = (CTL_кон − CTL_нач) / CTL_нач × 100%', desc:'Диагностический показатель: насколько быстро растёт CTL за неделю. Ориентир ≤ 10%/нед. На прогноз времени и оценку готовности не влияет.' },
  { id:'monotony', col:4, row:1, cat:'diag', diagnostic:true, title:'Монотонность', sub:'средняя нагрузка / разброс за 7 дн',
    formula:'monotony = mean(HRSS 7 дн) / SD(HRSS 7 дн)', desc:'Диагностика разнообразия нагрузки внутри недели. Высокая монотонность (≥ 2,0) — риск однообразной перегрузки. На прогноз и готовность не влияет.' },
  { id:'strain', col:4, row:2, cat:'diag', diagnostic:true, title:'Напряжение (strain)', sub:'нагрузка недели × монотонность',
    formula:'strain = Σ HRSS за 7 дн × monotony', desc:'Диагностика тяжести недели: чем выше, тем больше напряжение. Используется только для предупреждений, не для расчёта времени и готовности.' },
  { id:'intensity', col:4, row:3, cat:'diag', diagnostic:true, title:'Распределение интенсивности', sub:'лёгкие / длинные / качественные',
    formula:'доли по км и HRSS: easy · long · quality + race', desc:'Диагностика баланса: ориентир ~80% объёма в лёгком и длинном, ~20% в качественном и стартах. На прогноз времени и оценку готовности не влияет.' },
  { id:'plan_risk', col:4, row:4, cat:'diag', diagnostic:true, title:'Проверка плана', sub:'предупреждения и риск перегрузки',
    formula:'ramp > 10% · monotony ≥ 2 · рост объёма > 10%', desc:'Сводный диагностический узел: собирает предупреждения о риске перегрузки. Ничего не меняет в прогнозе и готовности — только показывает риски.' },
  // 5 — итоги
  { id:'race_time', col:5, row:2, cat:'outcome', outcome:true, title:'Время на забеге', sub:'прогноз на дату старта по плану / сценарию',
    formula:'T_итог = T_факт × (1 − G)\nсравнение: сейчас · без плана · план модели · сценарий · цель', desc:'Главный результат по времени: базовая форма по факту, вклад плана G и сценарий. Показывает, сколько даёт план и насколько цель близка.' },
  { id:'readiness', col:5, row:7, cat:'outcome', outcome:true, title:'Оценка к старту', sub:'Готовность = (30·Д + 20·О + 10·Р + 40·Ц) / 100',
    formula:'Готовность = Σ (вес × балл) / 100\nД 30% · О 20% · Р 10% · Ц 40%', desc:'Единая оценка готовности к старту: длинная, недельный объём, регулярность и соответствие цели по прогнозу. Сравнивается план модели → сценарий и «без плана».' },
];
const MT_EDGES: Array<[string, string]> = [
  ['fact_runs','long_runs'], ['fact_runs','fact_history'], ['fact_runs','load_calib'], ['fact_runs','penalty'],
  ['fact_efforts','equiv'], ['fact_races','equiv'], ['fact_weather','equiv'], ['fact_weather','penalty'],
  ['fact_efforts','cs_anchors'], ['fact_races','cs_anchors'], ['long_runs','cs_anchors'], ['long_runs','durability'],
  ['equiv','freshness'], ['equiv','scales'], ['freshness','scales'], ['freshness','no_plan'], ['equiv','no_plan'], ['race_params','no_plan'],
  ['cs_anchors','durability'], ['fact_load','load_calib'],
  ['plan_weeks','plan_metrics'], ['plan_weeks','scenario_delta'], ['plan_weeks','daily_loads'], ['plan_paces','daily_loads'], ['load_calib','daily_loads'],
  ['fact_load','ctl'], ['fact_load','atl'], ['daily_loads','ctl'], ['daily_loads','atl'], ['ctl','tsb'], ['atl','tsb'], ['ctl','peak_ctl'],
  ['fact_races','backtest'], ['fact_efforts','backtest'], ['backtest','composite'], ['scales','composite'],
  ['composite','current_time'], ['durability','current_time'], ['penalty','current_time'],
  ['ctl','plan_proj'], ['peak_ctl','plan_proj'], ['plan_metrics','plan_proj'], ['fact_load','plan_proj'],
  ['plan_proj','gain'], ['scenario_delta','gain'],
  ['current_time','plan_time'], ['plan_proj','plan_time'],
  ['current_time','scenario_time'], ['gain','scenario_time'],
  ['fact_history','ready_long'], ['fact_history','ready_vol'], ['fact_history','ready_reg'], ['race_params','ready_long'], ['race_params','ready_vol'], ['race_params','ready_reg'],
  ['scenario_time','ready_target'], ['plan_time','ready_target'], ['race_params','ready_target'],
  ['plan_time','race_time'], ['scenario_time','race_time'], ['no_plan','race_time'],
  ['ready_long','readiness'], ['ready_vol','readiness'], ['ready_reg','readiness'], ['ready_target','readiness'],
  ['ctl','ramp'], ['daily_loads','monotony'], ['daily_loads','strain'], ['monotony','strain'],
  ['plan_weeks','intensity'], ['load_calib','intensity'],
  ['ramp','plan_risk'], ['monotony','plan_risk'], ['strain','plan_risk'], ['intensity','plan_risk'],
];

type LayoutKey = 'tree' | 'web' | 'circle';
interface MtPositioned extends MtNode {
  x: number;
  y: number;
  w: number;
  h: number;
}
const MT_LAYOUTS: Record<LayoutKey, {
  w: number;
  h: number;
  nodeW: number;
  nodeH: number;
  titleChars: number;
  subChars: number;
}> = {
  tree: { w: 1620, h: 880, nodeW: 228, nodeH: 66, titleChars: 31, subChars: 37 },
  web: { w: 2080, h: 1960, nodeW: 170, nodeH: 50, titleChars: 22, subChars: 27 },
  circle: { w: 2340, h: 2340, nodeW: 150, nodeH: 46, titleChars: 19, subChars: 23 },
};
const MT_SHORT: Record<string, string> = {
  fact_runs: 'Фактические пробежки', fact_efforts: 'Лучшие отрезки', fact_races: 'Забеги',
  fact_weather: 'Поправки формы', long_runs: 'Длинные', fact_load: 'Нагрузка факта',
  plan_weeks: 'План недель', plan_paces: 'Темпы плана', race_params: 'Старт и цель',
  equiv: 'Эквиваленты усилий', freshness: 'Свежесть w', cs_anchors: 'Якоря CS',
  durability: 'Выносливость', load_calib: 'Калибровка HRSS', plan_metrics: 'Метрики плана',
  scenario_delta: 'Правки сценария', fact_history: 'Факт готовности',
  scales: 'Шкалы t(D)', backtest: 'Бэктест шкал', composite: 'Композит t(D)', penalty: 'Поправки формы',
  daily_loads: 'Нагрузка плана', ctl: 'CTL — 42 дн', atl: 'ATL — 7 дн', tsb: 'TSB = CTL − ATL', peak_ctl: 'Пик CTL',
  current_time: 'Текущий t(D)', no_plan: 'Без плана', plan_proj: 'Проекция плана G₀',
  gain: 'Вклад плана G', plan_time: 'План модели', scenario_time: 'Сценарий',
  ready_long: 'Длинная 30%', ready_vol: 'Объём 20%', ready_reg: 'Регулярность 10%', ready_target: 'Цель 40%',
  race_time: 'Время на забеге', readiness: 'Оценка к старту',
  ramp: 'Ramp CTL', monotony: 'Монотонность', strain: 'Напряжение', intensity: 'Интенсивность', plan_risk: 'Проверка плана',
};
const MT_CORE_IDS = new Set<string>([
  'fact_runs','fact_efforts','long_runs','plan_weeks',
  'freshness','cs_anchors','durability','plan_metrics','fact_history',
  'scales','composite','daily_loads','ctl',
  'current_time','no_plan','plan_proj','gain','plan_time','scenario_time',
  'race_params','ready_long','ready_vol','ready_reg','ready_target',
  'race_time','readiness',
  'ramp','monotony','strain','intensity','plan_risk',
]);

const MT_STORY: Array<{
  ids: string[];
  title: string;
  value: string;
  desc: string;
  bubbles?: Array<{ id: string; text: string }>;
}> = [
  { ids:['fact_runs'], title:'1. Новая пробежка в факте', value:'30 км · 5:40/км',
    desc:'Пример: в training_runs добавилась длинная пробежка. Дальше пересчитываются только зависимые показатели.' },
  { ids:['fact_efforts','fact_races','long_runs','fact_weather'], title:'2. Факт: отрезки, длинные и контекст', value:'+ длинная 30 км',
    desc:'Пробежка попадает в лучшие отрезки и длинные; прошлые забеги, погода и простой остаются исходными данными.',
    bubbles:[{ id:'long_runs', text:'длинная 30 км' }, { id:'fact_efforts', text:'новые лучшие отрезки' }] },
  { ids:['equiv','freshness','cs_anchors','durability'], title:'3. Свежесть, CS и выносливость', value:'свежий вес 100%',
    desc:'У новой пробежки возраст 0 дней — максимальный вес w на всех τ. Она влияет на якоря CS и долю CS на длинных.',
    bubbles:[{ id:'freshness', text:'w = 100% на всех τ' }] },
  { ids:['scales','backtest','composite'], title:'4. Шкалы скорости и композит', value:'5:00:00 → 4:59:05',
    desc:'Кривые t(D)=A·D^k пересчитываются по усилиям; три шкалы τ смешиваются с весами бэктеста.',
    bubbles:[{ id:'composite', text:'5:00:00 → 4:59:05' }] },
  { ids:['fact_load','load_calib','penalty'], title:'5. Нагрузка и поправки формы', value:'штраф 0%',
    desc:'Калибровка HRSS и дневная нагрузка обновляются; детренированности и болезни нет.',
    bubbles:[{ id:'penalty', text:'штраф 0%' }] },
  { ids:['plan_weeks','plan_paces','plan_metrics','scenario_delta'], title:'6. План и правки сценария', value:'правок нет',
    desc:'Недели плана, темпы и метрики не меняются: ручных правок относительно плана модели нет.',
    bubbles:[{ id:'scenario_delta', text:'ΔV 0 · ΔQ 0 · ΔL 0' }] },
  { ids:['daily_loads','ctl','atl','tsb','peak_ctl'], title:'7. Нагрузка плана → форма', value:'CTL и TSB к старту',
    desc:'Дневные HRSS плана задают симуляцию CTL/ATL до старта: запас формы, усталость и TSB.',
    bubbles:[{ id:'ctl', text:'CTL и TSB пересчитаны' }] },
  { ids:['plan_proj','gain'], title:'8. Итоговый вклад плана G', value:'пример G = 5%',
    desc:'G₀ от плана модели и правки сценария сходятся в G = min(10%, G₀ + ΔV + ΔQ + ΔL).',
    bubbles:[{ id:'gain', text:'G = 5%' }] },
  { ids:['current_time','no_plan'], title:'9. Текущий прогноз и «без плана»', value:'5:00:00 → 4:56:00',
    desc:'Свежие данные и выносливость меняют текущий прогноз; «без плана» показывает старение факта к старту.',
    bubbles:[{ id:'current_time', text:'5:00:00 → 4:56:00' }] },
  { ids:['plan_time','scenario_time'], title:'10. Прогноз к старту', value:'4:42:00 → 4:38:15',
    desc:'T = T_факт × (1 − G): обновлённый факт умножается на вклад плана.',
    bubbles:[{ id:'scenario_time', text:'4:42:00 → 4:38:15' }] },
  { ids:['fact_history','race_params'], title:'11. База готовности и старт', value:'длинная 28 → 30 км',
    desc:'Для готовности берётся факт за 90/56 дней; дистанция, дата и цель прежние.',
    bubbles:[{ id:'fact_history', text:'длинная 28 → 30 км' }] },
  { ids:['ready_long','ready_vol','ready_reg'], title:'12. Компоненты готовности', value:'Длинная 70 → 75',
    desc:'Самая длинная выросла — растёт компонент «Длинная». Объём и регулярность считаются по факту.',
    bubbles:[{ id:'ready_long', text:'Д 70 → 75' }] },
  { ids:['ready_target'], title:'13. Соответствие цели', value:'цель 80 → 82',
    desc:'Прогноз к старту стал быстрее относительно цели — компонент цели растёт.',
    bubbles:[{ id:'ready_target', text:'цель 80 → 82' }] },
  { ids:['race_time','readiness'], title:'14. Итог: время и готовность', value:'4:38:15 · 82/100',
    desc:'Цепочка дошла до конечных показателей. Значения в примере условные — они показывают направление изменений.',
    bubbles:[{ id:'race_time', text:'4:42:00 → 4:38:15' }, { id:'readiness', text:'80/100 → 82/100' }] },
];

function computePositions(
  layoutKey: LayoutKey,
  nodes: MtNode[],
  compact: boolean
): Map<string, MtPositioned> {
  const cfg = MT_LAYOUTS[layoutKey];
  const W = cfg.nodeW;
  const H = cfg.nodeH;
  const pos = new Map<string, MtPositioned>();
  if (layoutKey === 'tree') {
    const X0 = 20, Y0 = 78, COL = 270, ROW = 78;
    for (const col of [0, 1, 2, 3, 4, 5]) {
      const group = nodes.filter((n) => n.col === col).sort((a, b) => a.row - b.row);
      group.forEach((n, index) => {
        const row = compact ? index : n.row;
        pos.set(n.id, {
          ...n,
          x: X0 + n.col * COL,
          y: Y0 + Math.max(0, row) * ROW,
          w: W,
          h: H,
        });
      });
    }
  } else if (layoutKey === 'web') {
    const cx = cfg.w / 2, cy = cfg.h / 2;
    const radii: Record<number, number> = { 5: 0, 4: 290, 3: 440, 2: 600, 1: 760, 0: 920 };
    const outcomes = nodes.filter((n) => n.col === 5).sort((a, b) => a.row - b.row);
    outcomes.forEach((n, i) => {
      pos.set(n.id, {
        ...n,
        x: i === 0 ? cx - W - 12 : cx + 12,
        y: cy - H / 2,
        w: W,
        h: H,
      });
    });
    for (const col of [4, 3, 2, 1, 0]) {
      const group = nodes.filter((n) => n.col === col).sort((a, b) => a.row - b.row);
      const radius = radii[col];
      const offset = ({ 4: 0.1, 3: 0.22, 2: 0.1, 1: 0, 0: 0.3 } as Record<number, number>)[col] ?? 0;
      group.forEach((n, i) => {
        const angle = -Math.PI / 2 + offset + (i / Math.max(1, group.length)) * Math.PI * 2;
        pos.set(n.id, {
          ...n,
          x: cx + radius * Math.cos(angle) - W / 2,
          y: cy + radius * Math.sin(angle) - H / 2,
          w: W,
          h: H,
        });
      });
    }
  } else {
    const cx = cfg.w / 2, cy = cfg.h / 2;
    const radius = 1060;
    const ordered = [...nodes].sort((a, b) => a.col - b.col || a.row - b.row);
    ordered.forEach((n, i) => {
      const angle = -Math.PI / 2 + (i / ordered.length) * Math.PI * 2;
      pos.set(n.id, {
        ...n,
        x: cx + radius * Math.cos(angle) - W / 2,
        y: cy + radius * Math.sin(angle) - H / 2,
        w: W,
        h: H,
      });
    });
  }
  return pos;
}
function mtBorderPoint(node: MtPositioned, toward: MtPositioned) {
  const ax = node.x + node.w / 2, ay = node.y + node.h / 2;
  const bx = toward.x + toward.w / 2, by = toward.y + toward.h / 2;
  const dx = bx - ax, dy = by - ay;
  if (!dx && !dy) return { x: ax, y: ay };
  const tx = dx ? (node.w / 2) / Math.abs(dx) : Infinity;
  const ty = dy ? (node.h / 2) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty) * 0.97;
  return { x: ax + dx * t, y: ay + dy * t };
}
function mtEdgePath(
  layoutKey: LayoutKey,
  a: MtPositioned,
  b: MtPositioned,
  center: { x: number; y: number } | null
) {
  const s = mtBorderPoint(a, b);
  const e = mtBorderPoint(b, a);
  if (layoutKey === 'tree') {
    const dx = Math.max(44, Math.abs(e.x - s.x) * 0.46);
    return `M${s.x.toFixed(1)},${s.y.toFixed(1)} C${(s.x + dx).toFixed(1)},${s.y.toFixed(1)} ${(e.x - dx).toFixed(1)},${e.y.toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`;
  }
  const mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
  const pull = layoutKey === 'circle' ? 0.48 : 0.16;
  const cx = center ? mx + (center.x - mx) * pull : mx;
  const cy = center ? my + (center.y - my) * pull : my;
  return `M${s.x.toFixed(1)},${s.y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${e.x.toFixed(1)},${e.y.toFixed(1)}`;
}
function mtWrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars) { line = next; continue; }
    if (line) lines.push(line);
    line = word;
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines) {
    const joined = lines.join(' ');
    if (joined.length < String(text || '').length) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] =
        (last.length > maxChars - 1 ? last.slice(0, maxChars - 1) : last) + '…';
    }
  }
  return lines;
}


export default function MetricTree({
  focusNode = null,
}: {
  focusNode?: string | null;
}) {
  const [layout, setLayout] = useState<LayoutKey>('tree');
  const [compactMode, setCompactMode] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [story, setStory] = useState<{
    active: boolean;
    playing: boolean;
    step: number;
    revealed: string[];
  }>({ active: false, playing: false, step: -1, revealed: [] });
  const viewportRef = useRef<HTMLDivElement>(null);

  const cfg = MT_LAYOUTS[layout];
  const visibleNodes = useMemo(
    () => (compactMode ? MT_NODES.filter((n) => MT_CORE_IDS.has(n.id)) : MT_NODES),
    [compactMode]
  );
  const visibleEdges = useMemo(
    () => {
      const ids = new Set(visibleNodes.map((n) => n.id));
      return MT_EDGES.filter(([from, to]) => ids.has(from) && ids.has(to));
    },
    [visibleNodes]
  );
  const positions = useMemo(
    () => computePositions(layout, visibleNodes, compactMode),
    [layout, visibleNodes, compactMode]
  );
  const treeViewHeight =
    layout === 'tree'
      ? Math.max(
          690,
          ...[...positions.values()].map((node) => Math.ceil(node.y + node.h + 28))
        )
      : cfg.h;
  const { incoming, outgoing } = useMemo(() => {
    const inc = new Map<string, string[]>();
    const out = new Map<string, string[]>();
    visibleNodes.forEach((n) => { inc.set(n.id, []); out.set(n.id, []); });
    visibleEdges.forEach(([from, to]) => {
      inc.get(to)?.push(from);
      out.get(from)?.push(to);
    });
    return { incoming: inc, outgoing: out };
  }, [visibleNodes, visibleEdges]);
  const related = useMemo(() => {
    const set = new Set<string>();
    if (!selected) return set;
    set.add(selected);
    const walk = (start: string, map: Map<string, string[]>) => {
      const queue = [start];
      while (queue.length) {
        const cur = queue.shift() as string;
        for (const next of map.get(cur) ?? []) {
          if (!set.has(next)) { set.add(next); queue.push(next); }
        }
      }
    };
    walk(selected, incoming);
    walk(selected, outgoing);
    return set;
  }, [selected, incoming, outgoing]);

  const fitZoom = (key: LayoutKey, force = false) => {
    const v = viewportRef.current;
    if (!v) return;
    const base = MT_LAYOUTS[key].w;
    const next = Math.max(0.22, Math.min(1.2, Math.round(((v.clientWidth - 28) / base) * 100) / 100));
    if (force || v.clientWidth > 0) setZoom(next);
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
    const l = params.get('layout');
    if (l === 'tree' || l === 'web' || l === 'circle') setLayout(l);
    const n = params.get('node');
    if (n && MT_NODES.some((x) => x.id === n)) setSelected(n);
  }, []);
  useEffect(() => {
    if (focusNode && MT_NODES.some((x) => x.id === focusNode)) {
      setSelected(focusNode);
    }
  }, [focusNode]);
  useEffect(() => {
    fitZoom(layout, true);
    const onResize = () => fitZoom(layout, true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);
  useEffect(() => {
    if (!story.active || !story.playing) return;
    const timer = window.setTimeout(() => {
      setStory((prev) => {
        if (!prev.active || !prev.playing) return prev;
        if (prev.step + 1 >= MT_STORY.length) return { ...prev, playing: false };
        const next = prev.step + 1;
        return {
          ...prev,
          step: next,
          revealed: Array.from(new Set([...prev.revealed, ...MT_STORY[next].ids])),
        };
      });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [story.active, story.playing, story.step]);
  useEffect(() => {
    if (!story.active) return;
    const step = MT_STORY[story.step];
    const id = step?.ids[0];
    if (!id) return;
    const node = positions.get(id);
    const v = viewportRef.current;
    if (!node || !v) return;
    const left = node.x * zoom;
    const top = node.y * zoom;
    const right = (node.x + node.w) * zoom;
    const bottom = (node.y + node.h) * zoom;
    const margin = 70;
    const inX = left >= v.scrollLeft + margin && right <= v.scrollLeft + v.clientWidth - margin;
    const inY = top >= v.scrollTop + margin && bottom <= v.scrollTop + v.clientHeight - margin;
    if (inX && inY) return;
    v.scrollTo({
      left: Math.max(0, (node.x + node.w / 2) * zoom - v.clientWidth / 2),
      top: Math.max(0, (node.y + node.h / 2) * zoom - v.clientHeight / 2),
      behavior: 'smooth',
    });
  }, [story.active, story.step, positions, zoom]);

  const stopStory = () => {
    setStory({ active: false, playing: false, step: -1, revealed: [] });
  };
  const startStory = () => {
    setSelected(null);
    setCompactMode(false);
    setStory({
      active: true,
      playing: true,
      step: 0,
      revealed: [...MT_STORY[0].ids],
    });
  };
  const toggleStory = () => {
    if (!story.active || (story.step >= MT_STORY.length - 1 && !story.playing)) {
      startStory();
      return;
    }
    setStory((prev) => ({ ...prev, playing: !prev.playing }));
  };
  const changeLayout = (next: LayoutKey) => {
    if (story.active) stopStory();
    setLayout(next);
  };
  const changeMode = (nextCompact: boolean) => {
    if (story.active) stopStory();
    setCompactMode(nextCompact);
    if (selected && nextCompact && !MT_CORE_IDS.has(selected)) setSelected(null);
  };
  const selectNode = (id: string | null) => {
    if (story.active) stopStory();
    setSelected(id);
  };

  const storyStep = story.active ? MT_STORY[story.step] : null;
  const detailNode = (() => {
    const id = storyStep ? storyStep.ids[0] : selected;
    return id ? positions.get(id) ?? null : null;
  })();
  const storyBubbles = (() => {
    if (!storyStep) return [];
    const bubbles = storyStep.bubbles ?? [{ id: storyStep.ids[0], text: storyStep.value }];
    return bubbles
      .map((bubble) => {
        const node = positions.get(bubble.id);
        if (!node) return null;
        let text = bubble.text;
        if (text.length > 52) text = `${text.slice(0, 51)}…`;
        const width = Math.min(380, Math.max(84, text.length * 6.25 + 24));
        let x = node.x + node.w / 2 - width / 2;
        x = Math.max(8, Math.min(cfg.w - width - 8, x));
        let y = node.y - 38;
        if (y < 6) y = node.y + node.h + 10;
        return { key: `${bubble.id}-${text}`, x, y, width, text };
      })
      .filter((item): item is { key: string; x: number; y: number; width: number; text: string } => Boolean(item));
  })();
  const center =
    layout === 'tree'
      ? null
      : { x: cfg.w / 2, y: cfg.h / 2 };
  const revealedSet = new Set(story.revealed);

  return (
    <section className="prep-panel mt-panel">
      <div className="prep-panel-head mt-head">
        <div>
          <span className="account-title">
            <AppIcon name="science" size={20} /> Дерево показателей
          </span>
          <div className="account-hint" style={{ marginTop: '0.3rem' }}>
            Как фактические пробежки и план превращаются в прогноз времени и
            оценку готовности к старту. Клик по узлу — формула, входы и выходы;
            кнопка «Пример» показывает пошаговое движение показателей.
          </div>
        </div>
        <div className="mt-tools">
          <div className="mt-layouts mt-mode-switch" role="group" aria-label="Подробность дерева">
            <button
              type="button"
              className={`mt-btn${compactMode ? ' is-active' : ''}`}
              onClick={() => changeMode(true)}
            >
              Кратко
            </button>
            <button
              type="button"
              className={`mt-btn${!compactMode ? ' is-active' : ''}`}
              onClick={() => changeMode(false)}
            >
              Все связи
            </button>
          </div>
          <div className="mt-layouts" role="group" aria-label="Раскладка дерева">
            {(
              [
                ['tree', 'Дерево'],
                ['web', 'Паутина'],
                ['circle', 'Круг'],
              ] as Array<[LayoutKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`mt-btn${layout === key ? ' is-active' : ''}`}
                onClick={() => changeLayout(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="mt-btn"
            onClick={() => selectNode('race_time')}
          >
            К времени
          </button>
          <button
            type="button"
            className="mt-btn"
            onClick={() => selectNode('readiness')}
          >
            К готовности
          </button>
          <button
            type="button"
            className="mt-btn mt-story-btn"
            onClick={toggleStory}
          >
            {!story.active
              ? '▶ Пример: добавилась пробежка'
              : story.playing
                ? '⏸ Пауза'
                : story.step >= MT_STORY.length - 1
                  ? '↻ Ещё раз'
                  : '▶ Продолжить'}
          </button>
          <button
            type="button"
            className="mt-btn"
            onClick={() => {
              stopStory();
              setSelected(null);
              fitZoom(layout, true);
            }}
          >
            Всё дерево
          </button>
          <button
            type="button"
            className="mt-btn"
            aria-label="Уменьшить"
            onClick={() => setZoom((z) => Math.max(0.22, Math.round((z - 0.1) * 100) / 100))}
          >
            −
          </button>
          <span className="mt-zoom-label">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="mt-btn"
            aria-label="Увеличить"
            onClick={() => setZoom((z) => Math.min(1.8, Math.round((z + 0.1) * 100) / 100))}
          >
            +
          </button>
        </div>
      </div>
      <div className="prep-panel-body">
        <div className="mt-legend">
          <span><i style={{ background: '#8b93a7' }} /> факт</span>
          <span><i style={{ background: '#e8a838' }} /> план</span>
          <span><i style={{ background: '#6aa9e0' }} /> скорость и прогноз</span>
          <span><i style={{ background: '#e0705a' }} /> нагрузка и форма</span>
          <span><i style={{ background: '#8ed08e' }} /> готовность</span>
          <span><i style={{ background: '#b078df' }} /> параметры старта</span>
          <span><i style={{ background: '#58c4b8', border: '1px dashed #58c4b8' }} /> диагностика · не влияет на прогноз</span>
        </div>
        {storyStep && (
          <div className="mt-story">
            <div className="mt-story-bar">
              <span className="mt-story-count">
                Пример · шаг {story.step + 1} / {MT_STORY.length}
              </span>
              <b>{storyStep.title}</b>
              <span className="mt-story-value">{storyStep.value}</span>
              <button type="button" className="mt-btn" onClick={stopStory}>
                Остановить
              </button>
            </div>
            <div className="mt-story-progress">
              <i
                style={{
                  width: `${Math.round(
                    ((story.step + 1) / MT_STORY.length) * 100
                  )}%`,
                }}
              />
            </div>
            <div className="mt-story-desc">{storyStep.desc}</div>
          </div>
        )}
        <div className="mt-viewport" ref={viewportRef}>
          <div
            className="mt-canvas"
            style={{ width: Math.round(cfg.w * zoom) }}
          >
            <svg
              className={layout === 'tree' ? undefined : 'mt-compact'}
              viewBox={`0 0 ${cfg.w} ${treeViewHeight}`}
              role="img"
              aria-label="Дерево показателей: от данных до времени и готовности"
              onClick={() => selectNode(null)}
            >
              <defs>
                {Object.entries(MT_CATS).map(([key, cat]) => (
                  <marker
                    key={key}
                    id={`mt-arrow-${key}`}
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill={cat.dot} />
                  </marker>
                ))}
              </defs>
              {layout === 'tree' && (
                <g>
                  {['1 · Данные', '2 · Подготовка', '3 · Расчёты', '4 · Промежуточные итоги', '5 · Диагностика', '6 · Итоги'].map(
                    (label, index) => (
                      <g key={label}>
                        <text
                          className="mt-stage-label"
                          x={20 + index * 270 + 114}
                          y="36"
                          textAnchor="middle"
                        >
                          {label}
                        </text>
                        {index > 0 && (
                          <line
                            x1={20 + index * 270 - 21}
                            x2={20 + index * 270 - 21}
                            y1="48"
                            y2={treeViewHeight - 30}
                            stroke="rgba(255,255,255,.055)"
                            strokeDasharray="3 6"
                          />
                        )}
                      </g>
                    )
                  )}
                </g>
              )}
              {layout === 'web' && center && (
                <g>
                  {[290, 440, 600, 760, 920].map((r) => (
                    <circle
                      key={r}
                      cx={center.x}
                      cy={center.y}
                      r={r}
                      fill="none"
                      stroke="rgba(255,255,255,.045)"
                      strokeDasharray="4 6"
                    />
                  ))}
                </g>
              )}
              {layout === 'circle' && center && (
                <g>
                  <circle cx={center.x} cy={center.y} r={1060} fill="none" stroke="rgba(255,255,255,.06)" />
                  <circle cx={center.x} cy={center.y} r={583} fill="none" stroke="rgba(255,255,255,.025)" strokeDasharray="3 7" />
                  <circle cx={center.x} cy={center.y} r={233} fill="none" stroke="rgba(255,255,255,.02)" strokeDasharray="3 7" />
                </g>
              )}
              <g>
                {visibleEdges.map(([from, to]) => {
                  const a = positions.get(from);
                  const b = positions.get(to);
                  if (!a || !b) return null;
                  const d = mtEdgePath(layout, a, b, center);
                  const color = MT_CATS[a.cat]?.dot ?? '#8b93a7';
                  const inPath = story.active
                    ? revealedSet.has(from) && revealedSet.has(to)
                    : selected
                      ? related.has(from) && related.has(to)
                      : true;
                  const dim = story.active
                    ? !(revealedSet.has(from) && revealedSet.has(to))
                    : selected
                      ? !(related.has(from) && related.has(to))
                      : false;
                  return (
                    <path
                      key={`${from}-${to}`}
                      className={`mt-edge${inPath && (story.active || selected) ? ' is-path' : ''}${dim ? ' is-dim' : ''}`}
                      d={d}
                      stroke={color}
                      markerEnd={`url(#mt-arrow-${a.cat})`}
                    >
                      <title>{a.title} → {b.title}</title>
                    </path>
                  );
                })}
              </g>
              <g>
                {visibleNodes.map((n) => {
                  const node = positions.get(n.id);
                  if (!node) return null;
                  const cat = MT_CATS[n.cat] ?? MT_CATS.fact;
                  const titleText =
                    layout === 'tree' ? n.title : MT_SHORT[n.id] ?? n.title;
                  const title = mtWrap(titleText, cfg.titleChars, 1)[0] ?? titleText;
                  const formulaRaw =
                    n.formula && n.formula.trim() && n.formula.trim() !== '—'
                      ? n.formula.split('\n')[0].trim()
                      : '';
                  const formulaLine = formulaRaw
                    ? mtWrap(formulaRaw, cfg.subChars, 1)[0] ?? formulaRaw
                    : '';
                  const descRight = mtWrap(
                    n.diagnostic ? 'диагностика · на прогноз не влияет' : n.sub,
                    cfg.subChars,
                    formulaLine ? 1 : 2
                  );
                  const subLines = formulaLine
                    ? [formulaLine, descRight[0] ?? '']
                    : descRight;
                  const isActive = storyStep
                    ? storyStep.ids.includes(n.id)
                    : selected === n.id;
                  const isDim = story.active
                    ? !revealedSet.has(n.id)
                    : selected
                      ? !related.has(n.id)
                      : false;
                  const titleY = Math.round(cfg.nodeH * 0.33);
                  const sub1Y = Math.round(cfg.nodeH * 0.6);
                  const sub2Y = cfg.nodeH - 11;
                  return (
                    <g
                      key={n.id}
                      className={`mt-node${n.outcome ? ' is-outcome' : ''}${
                        n.diagnostic ? ' is-diagnostic' : ''
                      }${
                        isActive && story.active ? ' is-story-active' : ''
                      }${isActive && !story.active ? ' is-selected' : ''}${
                        isDim ? ' is-dim' : ''
                      }`}
                      transform={`translate(${node.x.toFixed(1)},${node.y.toFixed(1)})`}
                      role="button"
                      tabIndex={0}
                      aria-label={n.title}
                      onClick={(event) => {
                        event.stopPropagation();
                        selectNode(n.id);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          selectNode(n.id);
                        }
                      }}
                    >
                      <title>
                        {n.title} — {formulaRaw || n.sub}
                        {formulaRaw ? ` — ${n.sub}` : ''}
                      </title>
                      <rect
                        className="mt-box"
                        width={node.w}
                        height={node.h}
                        rx={layout === 'tree' ? 12 : 10}
                        fill={cat.fill}
                        stroke={cat.stroke}
                      />
                      <rect x="0" y="8" width="3" height={node.h - 16} rx="2" fill={cat.dot} />
                      <text className="mt-node-title" x="12" y={titleY}>
                        {title}
                      </text>
                      <text
                        className={`mt-node-sub${formulaLine ? ' mt-node-formula' : ''}`}
                        x="12"
                        y={sub1Y}
                      >
                        {subLines[0] ?? ''}
                      </text>
                      <text className="mt-node-sub" x="12" y={sub2Y}>
                        {subLines[1] ?? ''}
                      </text>
                    </g>
                  );
                })}
              </g>
              {storyBubbles.length > 0 && (
                <g>
                  {storyBubbles.map((bubble) => (
                    <g
                      key={bubble.key}
                      className="mt-bubble"
                      transform={`translate(${bubble.x.toFixed(1)},${bubble.y.toFixed(1)})`}
                    >
                      <rect
                        width={bubble.width}
                        height="28"
                        rx="14"
                        fill="#e8a838"
                        stroke="rgba(20,22,27,.35)"
                      />
                      <text
                        x={bubble.width / 2}
                        y="18.5"
                        textAnchor="middle"
                        fontSize="11.5"
                        fontWeight="700"
                        fill="#151008"
                      >
                        {bubble.text}
                      </text>
                    </g>
                  ))}
                </g>
              )}
            </svg>
          </div>
        </div>
        {detailNode ? (
          <div className="mt-detail">
            <div className="mt-detail-head">
              <span
                className="mt-cat-badge"
                style={{
                  background:
                    (MT_CATS[detailNode.cat] ?? MT_CATS.fact).dot,
                }}
              >
                {(MT_CATS[detailNode.cat] ?? MT_CATS.fact).name}
              </span>
              <h3>{detailNode.title}</h3>
              {detailNode.diagnostic && (
                <span className="mt-diag-badge">
                  диагностика · не влияет на прогноз
                </span>
              )}
              {storyStep && (
                <span className="mt-story-value">{storyStep.value}</span>
              )}
            </div>
            <div className="mt-detail-sub">
              {storyStep ? storyStep.desc : detailNode.sub}
            </div>
            {detailNode.formula && (
              <div className="mt-detail-formula">{detailNode.formula}</div>
            )}
            <div className="mt-detail-desc">{detailNode.desc}</div>
            {!storyStep && (
              <div className="mt-detail-links">
                <div>
                  <b>Из чего считается</b>
                  <ul>
                    {(incoming.get(detailNode.id) ?? []).map((id) => {
                      const node = positions.get(id);
                      return node ? (
                        <li key={id}>
                          <button type="button" onClick={() => selectNode(id)}>
                            ← {node.title}
                          </button>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
                <div>
                  <b>Что из этого считается</b>
                  <ul>
                    {(outgoing.get(detailNode.id) ?? []).map((id) => {
                      const node = positions.get(id);
                      return node ? (
                        <li key={id}>
                          <button type="button" onClick={() => selectNode(id)}>
                            {node.title} →
                          </button>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-detail">
            <div className="mt-detail-empty">
              Нажмите на любой узел дерева, чтобы увидеть его формулу, откуда
              берутся данные и какие показатели из него считаются. Кнопки
              «К времени» и «К готовности» подсвечивают весь путь к итогу.
              Режим «Кратко» показывает ключевые шаги, «Все связи» — полную
              схему. Значения в примере условные; ваши актуальные числа — в
              плане и прогнозе.
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
