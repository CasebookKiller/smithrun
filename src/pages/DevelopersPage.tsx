// src/pages/DevelopersPage.tsx
//
// Публичная документация API v1, MCP-сервера и локального рендера
// «Маршрутов года» для разработчиков и LLM-агентов.

import { useMemo, useState } from 'react';

import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';
import { metrikaGoal } from '../lib/metrica';
import AppIcon from '../components/AppIcon';
import ChannelLinks from '../components/ChannelLinks';
import PublicHeader from '../components/PublicHeader';

const REST_ENDPOINTS: Array<{
  method: string;
  path: string;
  scope: string;
  description: string;
}> = [
  { method: 'GET', path: '/api/v1/me', scope: 'read:profile', description: 'Профиль, пороги пульса, зоны и Critical Speed / D′' },
  { method: 'GET', path: '/api/v1/activities', scope: 'read:activities', description: 'Список пробежек: нагрузки, темп, пульс, GAP, наличие потоков' },
  { method: 'GET', path: '/api/v1/activities/:id', scope: 'read:activities', description: 'Пробежка целиком: сводка, аналитика, интервалы, оценка плана' },
  { method: 'GET', path: '/api/v1/activities/:id/streams', scope: 'read:activities', description: 'Секундные потоки (прореженные): пульс, скорость, высота, GPS' },
  { method: 'GET', path: '/api/v1/recap-routes', scope: 'read:activities', description: 'GPS-маршруты за год и манифест для рендера «Маршрутов года» на устройстве пользователя' },
  { method: 'GET', path: '/api/v1/fitness', scope: 'read:fitness', description: 'CTL/ATL/TSB/rampRate по дням, пороги и последние пробежки' },
  { method: 'GET', path: '/api/v1/fitness/projection', scope: 'read:fitness', description: 'Прогноз формы по запланированным тренировкам и на дату старта' },
  { method: 'GET', path: '/api/v1/records', scope: 'read:fitness', description: 'Рекорды по длительности: 5/10/20/30/60 минут' },
  { method: 'GET', path: '/api/v1/wellness', scope: 'read:wellness', description: 'Сон, пульс покоя, вес, HRV и форма по дням' },
  { method: 'GET', path: '/api/v1/pace-curve', scope: 'read:fitness', description: 'Кривая темпа, Critical Speed / D′, пороговый темп' },
  { method: 'GET', path: '/api/v1/best-efforts', scope: 'read:fitness', description: 'Лучшие усилия по дистанциям за период' },
  { method: 'GET', path: '/api/v1/hr-curve', scope: 'read:fitness', description: 'Лучший средний пульс на отрезках 5 с … 60 мин' },
  { method: 'GET', path: '/api/v1/totals', scope: 'read:fitness', description: 'Агрегаты по дням/неделям/месяцам/годам' },
  { method: 'GET', path: '/api/v1/compare', scope: 'read:activities', description: 'Сравнение двух пробежек по км-сплитам и метрикам' },
  { method: 'GET', path: '/api/v1/plan', scope: 'read:plan', description: 'Активный план подготовки: недели, тренировки, прогресс' },
  { method: 'GET', path: '/api/v1/planned-races', scope: 'read:plan', description: 'Планируемые старты' },
  { method: 'GET', path: '/api/v1/forecast', scope: 'read:plan', description: 'Прогноз на дистанцию по модели формы v2' },
  { method: 'GET', path: '/api/v1/race-results', scope: 'read:races', description: 'Подтверждённые результаты стартов' },
  { method: 'GET', path: '/api/v1/context', scope: 'read:*', description: 'Единый контекст для агента: профиль, форма, план, старты, последние пробежки' },
  { method: 'GET', path: '/api/v1/marathon-shape', scope: 'read:fitness', description: 'Marathon Shape: готовность к старту, слабые места и рекомендации' },
  { method: 'GET', path: '/api/v1/vdot', scope: 'read:fitness', description: 'Effective VO2max / VDOT, уверенность и темпы E/M/T/I/R' },
  { method: 'GET', path: '/api/v1/training-status', scope: 'read:fitness, read:wellness', description: 'Тренировочный статус, готовность 0–100, ACWR и факторы' },
  { method: 'GET', path: '/api/v1/seasons', scope: 'read:fitness', description: 'Сравнение сезонов по годам и с начала года' },
  { method: 'GET', path: '/api/v1/training-distribution', scope: 'read:fitness', description: 'Распределение интенсивности по пульсу и темпу/GAP, 80/20 и доля качества' },
  { method: 'GET', path: '/api/v1/durability', scope: 'read:fitness', description: 'Устойчивость на длинных: EF, decoupling, fade, score и тренд' },
  { method: 'PATCH', path: '/api/v1/activities/:id/feedback', scope: 'write:activities', description: 'RPE, заметка и кроссовки у завершённой пробежки' },
  { method: 'POST', path: '/api/v1/wellness', scope: 'write:wellness', description: 'Запись wellness: вес, пульс покоя, HRV, сон, готовность' },
  { method: 'POST', path: '/api/v1/plan/workouts', scope: 'write:plan', description: 'Добавить до 60 тренировок в активный план (атомарно)' },
  { method: 'POST', path: '/api/v1/plan/workouts/move', scope: 'write:plan', description: 'Сдвинуть будущие тренировки плана на N дней' },
  { method: 'PATCH', path: '/api/v1/plan/workouts/:id', scope: 'write:plan', description: 'Изменить будущую тренировку активного плана' },
  { method: 'DELETE', path: '/api/v1/plan/workouts/:id', scope: 'write:plan', description: 'Удалить будущую тренировку активного плана' },
];

const MCP_TOOLS = [
  'get_athlete_context',
  'get_marathon_shape',
  'get_effective_vdot',
  'get_training_status',
  'get_season_comparison',
  'get_training_distribution',
  'get_durability_trends',
  'get_profile',
  'get_fitness',
  'get_form_projection',
  'list_activities',
  'get_activity',
  'get_recap_routes',
  'get_activity_streams',
  'get_wellness',
  'get_totals',
  'get_best_efforts',
  'get_pace_curve',
  'get_hr_curve',
  'get_records',
  'compare_activities',
  'get_plan',
  'get_planned_races',
  'get_forecast',
  'get_race_results',
  'update_activity_feedback',
  'log_wellness',
  'create_plan_workouts',
  'update_planned_workout',
  'move_planned_workouts',
  'delete_planned_workout',
];

const MCP_PROMPTS = [
  ['review_week', 'разбор недели: план, форма, выводы и совет'],
  ['build_plan', 'сборка плана подготовки к старту'],
  ['adapt_plan', 'адаптация плана под болезнь, поездку или усталость'],
  ['render_routes_video_local', 'локальный рендер «Маршрутов года» на устройстве пользователя'],
];

const MCP_RESOURCES = [
  { uri: 'smithrun://profile', description: 'Профиль, пороги и зоны' },
  { uri: 'smithrun://fitness/latest', description: 'Текущая нагрузка и форма' },
  { uri: 'smithrun://plan', description: 'Активный план тренировок' },
  { uri: 'smithrun://races/planned', description: 'Планируемые старты' },
];

const SCOPES = [
  ['read:profile', 'профиль, пороги, зоны'],
  ['read:activities', 'пробежки, детали, потоки, сравнение'],
  ['read:wellness', 'сон, пульс покоя, вес, HRV'],
  ['read:fitness', 'нагрузка, форма, кривые, рекорды, итоги'],
  ['read:plan', 'план, старты, прогноз'],
  ['read:races', 'результаты стартов'],
  ['write:activities', 'RPE, заметки и кроссовки у пробежек'],
  ['write:wellness', 'запись wellness: вес, пульс покоя, HRV, сон, готовность'],
  ['write:plan', 'будущие тренировки активного плана'],
  ['write:profile', 'резерв под обновление порогов и зон'],
];

const FAQ = [
  {
    q: 'Как создать токен для API и MCP?',
    a: 'Войдите в аккаунт, откройте «Аккаунт → API и MCP для агентов» и создайте персональный токен. Он показывается один раз — сохраните его в менеджере паролей или переменной окружения.',
  },
  {
    q: 'Нужен ли тариф «СмитРан Про»?',
    a: 'Да, доступ к API и MCP входит в «СмитРан Про». Ограничения и условия тарифа — на странице «Тарифы».',
  },
  {
    q: 'Какие лимиты запросов?',
    a: '600 запросов за 15 минут и 10 000 в сутки на один токен. При превышении сервер возвращает 429 с заголовком Retry-After.',
  },
  {
    q: 'Можно ли через MCP собрать «Маршруты года» на своём компьютере?',
    a: 'Да. MCP-инструмент get_recap_routes и REST-метод GET /api/v1/recap-routes отдают GPS-маршруты за год и манифест сцены route-globe. Ролик рендерится на устройстве пользователя (Chrome + ffmpeg или своим скриптом), сервер задачу рендера не создаёт.',
  },
  {
    q: 'Безопасно ли давать агенту доступ к пробежкам?',
    a: 'Токены хранятся только в виде хеша, имеют скоупы, срок действия и отзываются в любой момент. Для каждого агента лучше создавать отдельный токен; история и завершённые пробежки через API не перезаписываются.',
  },
];

const MCP_CLIENTS: Array<{
  key: string;
  label: string;
  hint: string;
  code: string;
}> = [
  {
    key: 'opencode',
    label: 'OpenCode',
    hint: 'Добавьте в opencode.json',
    code: `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "smithrun": {
        "type": "remote",
        "url": "https://api.smthrun.ru/mcp",
        "oauth": false,
        "protocol": "legacy",
        "headers": {
          "Authorization": "Bearer smr_pat_…"
        }
      }
    }
  }
}`,
  },
  {
    key: 'claude-code',
    label: 'Claude Code',
    hint: 'Выполните в терминале',
    code: `claude mcp add --transport http smithrun https://api.smthrun.ru/mcp \\
  --header "Authorization: Bearer smr_pat_…"`,
  },
  {
    key: 'cursor',
    label: 'Cursor',
    hint: 'Добавьте в ~/.cursor/mcp.json',
    code: `{
  "mcpServers": {
    "smithrun": {
      "type": "http",
      "url": "https://api.smthrun.ru/mcp",
      "headers": {
        "Authorization": "Bearer smr_pat_…"
      }
    }
  }
}`,
  },
  {
    key: 'claude-desktop',
    label: 'Claude Desktop',
    hint: 'Добавьте в claude_desktop_config.json',
    code: `{
  "mcpServers": {
    "smithrun": {
      "type": "http",
      "url": "https://api.smthrun.ru/mcp",
      "headers": {
        "Authorization": "Bearer smr_pat_…"
      }
    }
  }
}`,
  },
  {
    key: 'curl',
    label: 'curl / REST',
    hint: 'Проверка токена и контекста',
    code: `curl -H "Authorization: Bearer smr_pat_…" \\
  "https://api.smthrun.ru/api/v1/context?days=30"`,
  },
];

function DevCode({
  code,
  label,
}: {
  code: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* буфер недоступен — пользователь скопирует вручную */
    }
  };
  return (
    <div className="dev-code-wrap">
      <pre className="dev-code" tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
      <button
        type="button"
        className={`dev-copy${copied ? ' is-copied' : ''}`}
        onClick={() => void copy()}
        aria-label={label ? `Скопировать: ${label}` : 'Скопировать код'}
      >
        <AppIcon name={copied ? 'check' : 'content_copy'} size={14} />
        <span>{copied ? 'Скопировано' : 'Копировать'}</span>
      </button>
    </div>
  );
}

export default function DevelopersPage({
  authenticated = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  aboutEnabled?: boolean;
}) {
  const [client, setClient] = useState('opencode');
  const [restQuery, setRestQuery] = useState('');
  const activeClient =
    MCP_CLIENTS.find((item) => item.key === client) ?? MCP_CLIENTS[0];
  const filteredEndpoints = useMemo(() => {
    const q = restQuery.trim().toLowerCase();
    if (!q) return REST_ENDPOINTS;
    return REST_ENDPOINTS.filter((endpoint) =>
      `${endpoint.method} ${endpoint.path} ${endpoint.scope} ${endpoint.description}`
        .toLowerCase()
        .includes(q)
    );
  }, [restQuery]);

  useSeo({
    title: 'API и MCP для разработчиков и LLM-агентов — СмитРан',
    description:
      'Документация СмитРан API v1 и MCP-сервера: персональные токены, REST-эндпоинты, MCP для OpenCode, Claude Code и Cursor, локальный рендер «Маршрутов года», календарь .ics.',
    path: '/developers',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        name: 'API и MCP для разработчиков и LLM-агентов',
        url: 'https://smthrun.ru/developers',
        inLanguage: 'ru',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ],
  });

  const tokenHref = withBase('/#/account');
  const goToken = () => metrikaGoal('developers_token_click');

  return (
    <div className="knowledge-page dev-page">
      <PublicHeader brand="СмитРан" authenticated={authenticated} />

      <main className="knowledge-main">
        <article className="knowledge-entry dev-entry">
          <section className="dev-landing-hero" id="top">
            <div className="dev-landing-copy">
              <div className="landing-kicker">Разработчикам и агентам</div>
              <h1>Подключи ИИ-агента к СмитРан — и собери своё</h1>
              <p className="dev-lead">
                Спроси агента о форме, плане и стартах, собери свой дашборд или
                приложение, а «Маршруты года» отрендери на своём компьютере.
                Всё через REST API v1 и MCP-сервер — без своего бэкенда и без
                нагрузки на наши серверы.
              </p>
              <div className="dev-hero-actions">
                <a
                  className="p-button p-component dev-hero-btn"
                  href={tokenHref}
                  onClick={goToken}
                >
                  <AppIcon name="key" size={17} />
                  <span>Создать токен</span>
                </a>
                <a
                  className="p-button p-component p-button-outlined dev-hero-btn"
                  href="#mcp"
                >
                  <AppIcon name="hub" size={17} />
                  <span>Подключить MCP</span>
                </a>
              </div>
              <div className="dev-hero-stats">
                <span><b>{REST_ENDPOINTS.length}</b> REST-методов</span>
                <span><b>{MCP_TOOLS.length}</b> MCP-инструментов</span>
                <span><b>{MCP_PROMPTS.length}</b> готовых промпта</span>
                <span><b>OpenCode</b> · Claude · Cursor</span>
              </div>
            </div>
            <div className="dev-hero-visual" aria-hidden="true">
              <div className="dev-chat-card">
                <div className="dev-chat-top">
                  <span className="dev-chat-dot" />
                  opencode · smithrun MCP
                </div>
                <div className="dev-chat-bubble dev-chat-bubble--user">
                  Какая у меня форма и что делать на этой неделе?
                </div>
                <div className="dev-chat-bubble dev-chat-bubble--bot">
                  <code>get_athlete_context</code>
                  <span>CTL 58 · TSB +4 · план: интервалы 6×800</span>
                </div>
                <div className="dev-chat-tools">
                  <span>get_marathon_shape</span>
                  <span>get_plan</span>
                  <span>get_recap_routes</span>
                </div>
              </div>
            </div>
          </section>

          <section className="dev-landing-section">
            <div className="dev-section-head">
              <div className="landing-kicker">Что можно сделать</div>
              <h2>Не просто документация — повод построить своё</h2>
            </div>
            <div className="dev-usecases">
              <article className="dev-usecase">
                <span className="dev-usecase-icon"><AppIcon name="chat" size={22} /></span>
                <b>Спросить агента</b>
                <p>Форма, прогноз, план на неделю, разбор пробежки — обычными словами в OpenCode, Claude Code или Cursor.</p>
              </article>
              <article className="dev-usecase">
                <span className="dev-usecase-icon"><AppIcon name="query_stats" size={22} /></span>
                <b>Свой дашборд</b>
                <p>Забери пробежки, нагрузку и wellness в свой проект или заметки — данные уже структурированы.</p>
              </article>
              <article className="dev-usecase">
                <span className="dev-usecase-icon"><AppIcon name="movie" size={22} /></span>
                <b>Маршруты года локально</b>
                <p>Манифест с GPS-маршрутами и сценой route-globe — рендер ролика на твоём Chrome и ffmpeg.</p>
              </article>
              <article className="dev-usecase">
                <span className="dev-usecase-icon"><AppIcon name="desktop_windows" size={22} /></span>
                <b>Своё приложение</b>
                <p>От API-запроса до собственного desktop-приложения на Electron.js — с общим кодом и входом через токен.</p>
              </article>
            </div>
          </section>

          <section className="dev-landing-section">
            <div className="dev-section-head">
              <div className="landing-kicker">Как начать</div>
              <h2>Три шага до первого ответа агента</h2>
            </div>
            <div className="dev-start-steps">
              <a className="dev-start-step" href={tokenHref} onClick={goToken}>
                <span className="dev-start-n">01</span>
                <b>Создайте токен</b>
                <span>В Аккаунте → API и MCP для агентов. Он показывается один раз.</span>
              </a>
              <a className="dev-start-step" href="#mcp">
                <span className="dev-start-n">02</span>
                <b>Подключите MCP</b>
                <span>Скопируйте готовый конфиг для OpenCode, Claude Code, Cursor или Claude Desktop.</span>
              </a>
              <div className="dev-start-step">
                <span className="dev-start-n">03</span>
                <b>Спросите агента</b>
                <span>Например: «Посмотри мою форму и составь план на неделю».</span>
              </div>
            </div>
          </section>

          <div className="dev-docs-head" id="docs">
            <div className="landing-kicker">Документация</div>
            <h2>Подключение и справочник</h2>
            <nav className="dev-toc" aria-label="Разделы документации">
              <a href="#quickstart">Быстрый старт</a>
              <a href="#auth">Авторизация</a>
              <a href="#rest">REST API</a>
              <a href="#mcp">MCP</a>
              <a href="#routes">Маршруты года</a>
              <a href="#calendar">Календарь</a>
              <a href="#faq">FAQ</a>
            </nav>
          </div>

          <div className="knowledge-body dev-body">
            <div className="dev-callout" id="quickstart">
              <b>Быстрый старт</b>
              <ol>
                <li>
                  Откройте{' '}
                  <a href={tokenHref} onClick={goToken}>
                    Аккаунт → API и MCP для агентов
                  </a>{' '}
                  и создайте персональный токен — он показывается один раз.
                </li>
                <li>
                  Передавайте его в заголовке{' '}
                  <code>Authorization: Bearer smr_pat_…</code>.
                </li>
                <li>
                  REST: <code>https://api.smthrun.ru/api/v1</code> · MCP:{' '}
                  <code>https://api.smthrun.ru/mcp</code>
                </li>
                <li>
                  Проверьте подключение запросом{' '}
                  <code>GET /api/v1/context</code> или MCP-инструментом{' '}
                  <code>get_athlete_context</code>.
                </li>
              </ol>
            </div>

            <h2 id="auth">Авторизация и скоупы</h2>
            <p>
              В заголовке <code>Authorization: Bearer &lt;токен&gt;</code>.
              Токен можно отозвать в любой момент в Аккаунте; при создании
              выбираются срок действия (30 / 90 / 365 дней или бессрочно) и
              скоупы. Без указания скоупов токен получает права только на
              чтение.
            </p>
            <div className="dev-scope-list dev-scope-grid">
              {SCOPES.map(([scope, description]) => (
                <div key={scope} className="dev-scope-row">
                  <code>{scope}</code>
                  <span>{description}</span>
                </div>
              ))}
            </div>
            <div className="dev-info-grid">
              <div className="dev-info-card">
                <AppIcon name="speed" size={20} />
                <b>Лимиты</b>
                <span>
                  600 запросов за 15 минут и 10 000 в сутки на токен. При
                  превышении — <code>429</code> и <code>Retry-After</code>.
                </span>
              </div>
              <div className="dev-info-card">
                <AppIcon name="shield" size={20} />
                <b>Безопасность</b>
                <span>
                  Токены хранятся в виде хеша, имеют скоупы и отзываются. Для
                  каждого агента создавайте отдельный токен.
                </span>
              </div>
              <div className="dev-info-card">
                <AppIcon name="workspace_premium" size={20} />
                <b>Доступ</b>
                <span>
                  API и MCP входят в «СмитРан Про». История и завершённые
                  пробежки через API не перезаписываются.
                </span>
              </div>
            </div>
            <p className="dev-muted">
              Каждый вызов API и MCP попадает в журнал обращений агентов в
              Аккаунте. Машиночитаемая спецификация:{' '}
              <a
                href="https://api.smthrun.ru/openapi.json"
                target="_blank"
                rel="noreferrer"
              >
                /openapi.json
              </a>
              .
            </p>

            <h2 id="rest">REST API v1</h2>
            <p>
              Базовый адрес: <code>https://api.smthrun.ru/api/v1</code>. Ответы
              в JSON, ошибки в формате{' '}
              <code>{'{ "ok": false, "error": "…" }'}</code>.
            </p>
            <DevCode
              label="Пример запроса REST API"
              code={`curl -H "Authorization: Bearer smr_pat_…" \\
  "https://api.smthrun.ru/api/v1/fitness?days=30"`}
            />
            <details className="dev-ref">
              <summary>
                <span>
                  <AppIcon name="list" size={18} /> Справочник методов REST API v1
                </span>
                <span className="dev-ref-count">{REST_ENDPOINTS.length} методов</span>
              </summary>
              <div className="dev-ref-body">
                <label className="dev-search">
                  <AppIcon name="search" size={16} />
                  <input
                    type="search"
                    value={restQuery}
                    onChange={(event) => setRestQuery(event.target.value)}
                    placeholder="Найти метод, путь или скоуп…"
                    aria-label="Поиск по методам REST API"
                  />
                </label>
                <div
                  className="dev-table-wrap"
                  role="region"
                  aria-label="Методы REST API v1"
                  tabIndex={0}
                >
                  <table className="dev-table">
                    <thead>
                      <tr>
                        <th>Метод</th>
                        <th>Путь</th>
                        <th>Скоуп</th>
                        <th>Описание</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEndpoints.map((endpoint) => (
                        <tr key={`${endpoint.method}-${endpoint.path}`}>
                          <td>
                            <span className="dev-method">{endpoint.method}</span>
                          </td>
                          <td>
                            <code>{endpoint.path}</code>
                          </td>
                          <td>
                            <code>{endpoint.scope}</code>
                          </td>
                          <td>{endpoint.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredEndpoints.length === 0 && (
                  <p className="dev-muted">Ничего не найдено — попробуйте другой запрос.</p>
                )}
              </div>
            </details>

            <h2 id="mcp">MCP-сервер</h2>
            <p>
              Streamable HTTP, JSON-RPC 2.0, авторизация тем же Bearer-токеном:
              <code>https://api.smthrun.ru/mcp</code>. Поддерживаются{' '}
              <code>initialize</code>, <code>tools/list</code>,{' '}
              <code>tools/call</code>, <code>resources/list</code>,{' '}
              <code>resources/read</code>, <code>prompts/list</code>,{' '}
              <code>prompts/get</code>, <code>ping</code>.
            </p>
            <div className="dev-client-tabs" role="tablist" aria-label="Подключение MCP">
              {MCP_CLIENTS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={client === item.key}
                  className={`dev-client-tab${client === item.key ? ' is-active' : ''}`}
                  onClick={() => setClient(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="dev-client-hint">{activeClient.hint}</p>
            <DevCode
              key={activeClient.key}
              label={`Подключение MCP: ${activeClient.label}`}
              code={activeClient.code}
            />

            <details className="dev-ref">
              <summary>
                <span>
                  <AppIcon name="build" size={18} /> Инструменты MCP
                </span>
                <span className="dev-ref-count">{MCP_TOOLS.length}</span>
              </summary>
              <div className="dev-ref-body">
                <div className="dev-chip-grid">
                  {MCP_TOOLS.map((tool) => (
                    <code key={tool} className="dev-tool-chip">
                      {tool}
                    </code>
                  ))}
                </div>
              </div>
            </details>

            <h3>Ресурсы MCP</h3>
            <div className="dev-scope-list">
              {MCP_RESOURCES.map((resource) => (
                <div key={resource.uri} className="dev-scope-row">
                  <code>{resource.uri}</code>
                  <span>{resource.description}</span>
                </div>
              ))}
            </div>

            <h3>Готовые промпты MCP</h3>
            <div className="dev-scope-list">
              {MCP_PROMPTS.map(([name, description]) => (
                <div key={name} className="dev-scope-row">
                  <code>{name}</code>
                  <span>{description}</span>
                </div>
              ))}
            </div>

            <h2 id="routes">Маршруты года на своих ресурсах</h2>
            <p>
              Для рендера «Маршрутов года» на устройстве пользователя сервер
              отдаёт только манифест: <code>GET /api/v1/recap-routes?year=2026</code>{' '}
              или MCP-инструмент <code>get_recap_routes</code>. Внутри —
              полилинии маршрутов, локации и районы, границы, сводка года и
              блок <code>render</code> с версией сцены{' '}
              <code>route-globe</code> и форматами. Видео рендерится локально
              (Chrome + ffmpeg или своим скриптом), сервер задачу рендера не
              создаёт.
            </p>
            <DevCode
              label="Манифест Маршрутов года"
              code={`curl -H "Authorization: Bearer smr_pat_…" \\
  "https://api.smthrun.ru/api/v1/recap-routes?year=2026"`}
            />
            <p className="dev-muted">
              Готовый пример: <a href={withBase('/marshruty')}>страница «Маршруты года»</a>.
              Доступно круглый год, не зависит от окна сборки на сайте.
            </p>

            <h2 id="calendar">Календарь тренировок (.ics)</h2>
            <p>
              В Аккаунте в карточке API можно создать ссылку для подписки:
              тренировки плана и старты будут автоматически появляться в Google
              Календаре, Apple Календаре или Outlook.
            </p>
            <DevCode
              label="Ссылка на календарь .ics"
              code="https://api.smthrun.ru/calendar/plan.ics?token=smr_pat_…"
            />

            <h2>Примеры задач для LLM-агента</h2>
            <ul>
              <li>«Посмотри мою форму за последние 30 дней и скажи, готов ли я к старту».</li>
              <li>«Сравни две последние длинные пробежки по сплитам и пульсу».</li>
              <li>«Проверь, что в плане на неделю и какой прогноз формы на день старта».</li>
              <li>«Найди мои лучшие усилия на 5 км и рекорд на 60 минут».</li>
              <li>«Собери «Маршруты года» за 2026 на моём компьютере».</li>
            </ul>

            <h2 id="faq">Частые вопросы</h2>
            <div className="dev-faq-list">
              {FAQ.map((item) => (
                <details className="dev-faq-item" key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>

            <div className="dev-cta">
              <div>
                <b>Готовы подключить агента?</b>
                <span>
                  Создайте персональный токен в Аккаунте — и передайте его в
                  OpenCode, Claude Code или Cursor.
                </span>
              </div>
              <a
                className="p-button p-component dev-hero-btn"
                href={tokenHref}
                onClick={goToken}
              >
                <AppIcon name="key" size={17} />
                <span>Создать токен</span>
              </a>
            </div>
          </div>
        </article>
      </main>

      <footer className="landing-footer">
        <span>СмитРан · разработчикам</span>
        <ChannelLinks />
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={withBase('/offer')}>Оферта</a>
        <a href={withBase('/requisites')}>Реквизиты</a>
        {aboutEnabled && <a href={withBase('/about')}>Об авторе</a>}
        <a href={withBase('/developers')}>Разработчикам</a>
        <a href={learnPath(null, 'article')}>Статьи</a>
        <a href={learnPath(null, 'term')}>Энциклопедия</a>
        <a href={withBase('/privacy')}>Политика конфиденциальности</a>
      </footer>
    </div>
  );
}
