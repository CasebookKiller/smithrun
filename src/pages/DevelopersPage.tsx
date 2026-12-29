// src/pages/DevelopersPage.tsx
//
// Публичная документация собственного API v1, MCP-сервера и календаря .ics
// для разработчиков и LLM-агентов.

import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';
import BrandLogo from '../components/BrandLogo';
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

export default function DevelopersPage({
  authenticated = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  aboutEnabled?: boolean;
}) {
  useSeo({
    title: 'API и MCP для разработчиков и LLM-агентов — СмитРан',
    description:
      'Документация СмитРан API v1 и MCP-сервера: персональные токены, REST-эндпоинты, инструменты для LLM-агентов, календарь .ics и примеры запросов.',
    path: '/developers',
  });

  return (
    <div className="knowledge-page dev-page">
      <PublicHeader brand="СмитРан" authenticated={authenticated} />

      <main className="knowledge-main">
        <article className="knowledge-entry dev-entry">
          <div className="landing-kicker">Разработчикам</div>
          <h1>API и MCP для агентов</h1>
          <p className="dev-lead">
            СмитРан отдаёт ваши тренировочные данные через собственный REST API
            v1 и MCP-сервер. Доступ — по персональному токену (Personal Access
            Token) и через тариф «СмитРан Про». Агент может читать аналитику,
            записывать RPE/заметки, wellness и планировать только будущие
            тренировки — история и завершённые пробежки не переписываются.
          </p>

          <div className="knowledge-body dev-body">
          <div className="dev-callout">
            <b>Быстрый старт</b>
            <ol>
              <li>
                Откройте <a href={withBase('/#/account')}>Аккаунт → API и MCP для агентов</a>.
              </li>
              <li>Создайте персональный токен — он показывается один раз.</li>
              <li>
                Передавайте его в заголовке{' '}
                <code>Authorization: Bearer smr_pat_…</code>.
              </li>
              <li>
                REST: <code>https://api.smthrun.ru/api/v1</code> · MCP:{' '}
                <code>https://api.smthrun.ru/mcp</code>
              </li>
            </ol>
          </div>

          <h2>Авторизация и скоупы</h2>
          <p>
            В заголовке <code>Authorization: Bearer &lt;токен&gt;</code>.
            Токен можно отозвать в любой момент в Аккаунте. При создании
            выбирается срок действия (30 / 90 / 365 дней или бессрочно) и
            права доступа. Для API и MCP используются следующие скоупы:
          </p>
          <div className="dev-scope-list">
            {SCOPES.map(([scope, description]) => (
              <div key={scope} className="dev-scope-row">
                <code>{scope}</code>
                <span>{description}</span>
              </div>
            ))}
          </div>
          <p className="dev-muted">
            Без указания скоупов при создании токен получает все права на
            чтение. Каждый вызов API и MCP попадает в журнал обращений
            агентов в Аккаунте. Лимиты: 600 запросов за 15 минут и 10 000 в
            сутки на токен; при превышении — ответ <code>429</code> с
            заголовком <code>Retry-After</code>. Машиночитаемая спецификация
            OpenAPI:{' '}
            <a href="https://api.smthrun.ru/openapi.json" target="_blank" rel="noreferrer">
              /openapi.json
            </a>
            .
          </p>

          <h2>REST API v1</h2>
          <p>
            Базовый адрес: <code>https://api.smthrun.ru/api/v1</code>. Ответы в
            JSON, ошибки в формате <code>{'{ "ok": false, "error": "…" }'}</code>.
          </p>
          <pre className="dev-code" tabIndex={0}><code>{`curl -H "Authorization: Bearer smr_pat_…" \\\n  "https://api.smthrun.ru/api/v1/fitness?days=30"`}</code></pre>
          <div className="dev-table-wrap" role="region" aria-label="Методы REST API v1" tabIndex={0}>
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
                {REST_ENDPOINTS.map((endpoint) => (
                  <tr key={`${endpoint.method}-${endpoint.path}`}>
                    <td><span className="dev-method">{endpoint.method}</span></td>
                    <td><code>{endpoint.path}</code></td>
                    <td><code>{endpoint.scope}</code></td>
                    <td>{endpoint.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 id="routes">Маршруты года на своих ресурсах</h2>
          <p>
            Для рендера «Маршрутов года» на устройстве пользователя сервер
            отдаёт только манифест: <code>GET /api/v1/recap-routes?year=2026</code>{' '}
            или MCP-tool <code>get_recap_routes</code>. Внутри — полилинии
            маршрутов, локации и районы, границы, сводка года и блок{' '}
            <code>render</code> с версией сцены <code>route-globe</code> и
            форматами. Видео рендерится локально (Chrome + ffmpeg или своим
            скриптом), сервер задачи рендера не создаёт.
          </p>
          <pre className="dev-code" tabIndex={0}><code>{`curl -H "Authorization: Bearer smr_pat_…" \\\n  "https://api.smthrun.ru/api/v1/recap-routes?year=2026"`}</code></pre>

          <h2>MCP-сервер</h2>
          <p>
            Streamable HTTP, JSON-RPC 2.0, авторизация тем же Bearer-токеном.
            Поддерживаются <code>initialize</code>, <code>tools/list</code>,{' '}
            <code>tools/call</code>, <code>resources/list</code>,{' '}
            <code>resources/read</code>, <code>prompts/list</code>,{' '}
            <code>prompts/get</code>, <code>ping</code>.
          </p>
          <pre className="dev-code" tabIndex={0}><code>{`{
  "mcpServers": {
    "smithrun": {
      "type": "http",
      "url": "https://api.smthrun.ru/mcp",
      "headers": {
        "Authorization": "Bearer smr_pat_…"
      }
    }
  }
}`}</code></pre>

          <h3>OpenCode и CLI-агенты</h3>
          <p>
            Добавьте MCP-сервер в конфиг OpenCode (<code>opencode.json</code>):
          </p>
          <pre className="dev-code" tabIndex={0}><code>{`{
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
}`}</code></pre>

          <h3>Инструменты MCP</h3>
          <div className="dev-chip-grid">
            {MCP_TOOLS.map((tool) => (
              <code key={tool} className="dev-tool-chip">{tool}</code>
            ))}
          </div>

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

          <h2>Календарь тренировок (.ics)</h2>
          <p>
            В Аккаунте в карточке API можно создать ссылку для подписки:
            тренировки плана и старты будут автоматически появляться в Google
            Календаре, Apple Календаре или Outlook.
          </p>
          <pre className="dev-code" tabIndex={0}><code>{`https://api.smthrun.ru/calendar/plan.ics?token=smr_pat_…`}</code></pre>

          <h2>Примеры задач для LLM-агента</h2>
          <ul>
            <li>«Посмотри мою форму за последние 30 дней и скажи, готов ли я к старту».</li>
            <li>«Сравни две последние длинные пробежки по сплитам и пульсу».</li>
            <li>«Проверь, что в плане на неделю и какой прогноз формы на день старта».</li>
            <li>«Найди мои лучшие усилия на 5 км и рекорд на 60 минут».</li>
          </ul>

          <h2>Безопасность</h2>
          <p>
            Токены хранятся только в виде хеша, имеют скоупы и отзыв. Не
            публикуйте токен в открытых чатах и репозиториях; для каждого
            агента создавайте отдельный токен. Доступ к API и MCP — часть
            тарифа «СмитРан Про».
          </p>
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
