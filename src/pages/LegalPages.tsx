// src/pages/LegalPages.tsx
//
// Публичные страницы для ЮKassa и пользователей: тарифы, оферта, реквизиты.
// Данные продавца и цены лежат в src/content/legal.json и используются также
// генератором статических страниц (scripts/prerender.mjs).

import type { ReactNode } from 'react';

import legal from '../content/legal.json';
import AppIcon from '../components/AppIcon';
import BrandLogo from '../components/BrandLogo';
import ChannelLinks from '../components/ChannelLinks';
import { isVkMiniApp } from '../lib/miniApp';
import { useSeo } from '../lib/seo';
import { learnPath, withBase } from '../lib/router';

const seller = legal.seller;
const prices = legal.prices;

const LEGAL_TABS: Array<{
  key: 'tariffs' | 'offer' | 'terms' | 'requisites';
  label: string;
  href: string;
}> = [
  { key: 'tariffs', label: 'Тарифы', href: '/tariffs' },
  { key: 'offer', label: 'Оферта', href: '/offer' },
  { key: 'terms', label: 'Соглашение', href: '/terms' },
  { key: 'requisites', label: 'Реквизиты', href: '/requisites' },
];

function LegalShell({
  children,
  authenticated = false,
  active,
  aboutEnabled = false,
}: {
  children: ReactNode;
  authenticated?: boolean;
  active: 'tariffs' | 'offer' | 'terms' | 'requisites';
  aboutEnabled?: boolean;
}) {
  return (
    <div className="knowledge-page legal-page">
      <header className="landing-header">
        <a className="landing-brand" href={withBase('/')}>
          <BrandLogo label="СмитРан" />
        </a>
        <nav className="landing-nav">
          <a href={withBase('/tariffs')}>Тарифы</a>
          <a href={learnPath(null, 'article')}>Статьи</a>
          <a href={learnPath(null, 'term')}>Энциклопедия</a>
          <a href={withBase('/races')}>Забеги</a>
        </nav>
        <a className="landing-login" href={withBase('/#/')}>
          <AppIcon name={authenticated ? 'arrow_back' : 'login'} size={17} />
          <span>{authenticated ? 'В приложение' : 'Войти'}</span>
        </a>
      </header>
      <main className="knowledge-main">
        <nav className="legal-tabs" aria-label="Документы">
          {LEGAL_TABS.map((tab) => (
            <a
              key={tab.key}
              href={withBase(tab.href)}
              className={`legal-tab${active === tab.key ? ' is-active' : ''}`}
              aria-current={active === tab.key ? 'page' : undefined}
            >
              {tab.label}
            </a>
          ))}
        </nav>
        {children}
      </main>
      <footer className="landing-footer">
        <span>СмитРан · беговой журнал</span>
        <ChannelLinks />
        <a href={withBase('/tariffs')}>Тарифы</a>
        <a href={withBase('/offer')}>Оферта</a>
        <a href={withBase('/terms')}>Соглашение</a>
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

export function TariffsPage({
  authenticated = false,
  telegramLandingEnabled = false,
  proPlansEnabled = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  telegramLandingEnabled?: boolean;
  proPlansEnabled?: boolean;
  aboutEnabled?: boolean;
}) {
  useSeo({
    title: 'Тарифы — СмитРан',
    description:
      'Тарифы СмитРан: бесплатный доступ «Старт», подписка «СмитРан Про» 189 ₽ в месяц или 1 890 ₽ в год и пакет ИИ-действий.',
    path: '/tariffs',
  });

  return (
    <LegalShell
      authenticated={authenticated}
      active="tariffs"
      aboutEnabled={aboutEnabled}
    >
      <article className="knowledge-entry tariffs-page">
        <div className="landing-kicker">Тарифы</div>
        <h1>Тарифы СмитРан</h1>
        <div className="knowledge-meta">
          действуют с {seller.offerDate}
        </div>
        <div className="knowledge-body">
          {!proPlansEnabled && (
            <div className="tariff-notice ui-notice">
              Сейчас идёт ранний доступ: оплата «СмитРан Про» откроется позже.
              Цены и условия ниже — для будущего запуска.
            </div>
          )}
          <p className="knowledge-excerpt">
            Бесплатный дневник, синхронизация с часами и базовый прогноз — для
            всех. «СмитРан Про» добавляет больше планов, ИИ-тренера, глубокую
            аналитику и готовые документы.
          </p>

        <div className="tariff-grid">
          <section className="tariff-card">
            <span className="tariff-eyebrow">Бесплатно</span>
            <h2>Старт</h2>
            <div className="tariff-price">0 ₽</div>
            <p className="tariff-note">Навсегда</p>
            <ul>
              <li>синхронизация с часами и сервисами (Zepp, Intervals, Garmin, COROS, Polar, Suunto);</li>
              <li>дневник, пробежки, базовая сводка;</li>
              <li>базовый прогноз и оценка готовности;</li>
              <li>результаты стартов, база знаний, итоги года;</li>
              <li>карточки пробежек с логотипом.</li>
            </ul>
          </section>

          <section className="tariff-card is-featured">
            <span className="tariff-badge">Подписка</span>
            <h2>СмитРан Про</h2>
            <div className="tariff-price">
              {prices.month} ₽ <small>/ мес</small>
            </div>
            <p className="tariff-note">
              или {prices.year.toLocaleString('ru-RU')} ₽ в год — выгоднее на 2 месяца
            </p>
            <ul>
              <li>снятие лимитов планов, дополнительные старты и промежуточные B/C;</li>
              <li>ИИ-тренер: разбор пробежек и рекомендации ({prices.aiMonthlyActions} действий в месяц);</li>
              <li>глубокая аналитика: усилия, отрезки, пульсовые зоны, GAP, динамика формы;</li>
              <li>PDF-отчёт и беговой дневник;</li>
              <li>карточки без логотипа и личный API/MCP-доступ;</li>
              <li>силовые и питание, ультра-профили и продвинутый план.</li>
            </ul>
          </section>

        </div>

        <h2>Бесплатные планы</h2>
        <ul>
          <li><b>5 км</b> — без ограничений;</li>
          <li><b>1 активный план</b> на полумарафон или марафон;</li>
          <li>если длинного плана нет — <b>до 3 активных планов на 10 км</b>;</li>
          <li>активный план — старт ещё не прошёл, план не удалён; после старта или удаления слот освобождается;</li>
          <li>бесплатный план включает только главный старт, без промежуточных B/C.</li>
        </ul>

        <h2>ИИ-действия</h2>
        <p>
          В подписку «СмитРан Про» входит {prices.aiMonthlyActions} действий
          ИИ в месяц. Дополнительный пакет — {prices.aiPackActions} действий
          за {prices.aiPackPrice} ₽.
        </p>

        <h2>Оплата и продление</h2>
        <p>
          Подписка «СмитРан Про» продлевается автоматически с сохранённой
          карты, если автопродление включено; отменить можно в любой момент в
          личном кабинете до окончания оплаченного периода. Пробный период
          сейчас не проводится.
        </p>
        <p>
          Оплаченный месяц действует по календарю до конца дня: при оплате
          5 января — до 23:59 5 февраля по Москве; год — до конца дня
          5 января следующего года. При включённом автопродлении списание и
          следующий период происходят в то же число следующего месяца (года),
          например каждое 5-е число; если такого числа в месяце нет — в
          последний день месяца.
        </p>
        <p>
          Оплата проходит через сервис ЮKassa банковскими картами, через СБП и
          другими доступными способами. Данные карты вводятся на стороне
          ЮKassa и в «СмитРан» не передаются.
        </p>

        <h2>Чеки НПД</h2>
        <p>
          После успешной оплаты чек формируется в сервисе «Мой налог» (налог
          на профессиональный доход) и направляется на e-mail, указанный в
          аккаунте. Для пробного периода и отменённого удержания 1 ₽ чек не
          создаётся, так как доход не возникает.
        </p>

        <h2>Возврат и отмена подписки</h2>
        <p>
          Отменить автопродление можно в любой момент в Аккаунте — доступ
          сохранится до конца оплаченного периода. Для возврата напишите на{' '}
          <a href={`mailto:${seller.support}`}>{seller.support}</a> с
          указанием аккаунта и даты оплаты.
        </p>
        <p>
          Возврат неиспользованной части оплаченного периода производится
          пропорционально оставшемуся периоду тем же способом, которым была
          произведена оплата (через ЮKassa), в срок до 10 рабочих дней после
          согласования обращения. Если доступ не был предоставлен или не
          работает по вине Исполнителя, возврат производится в полном объёме.
        </p>
        <p>
          После возврата доступ к платным функциям прекращается, если стороны
          не согласовали иное, автопродление отключается, а чек НПД за
          возвращённую оплату отменяется или корректируется.
        </p>

        <h2>Как получить доступ</h2>
        <p>
          Услуга цифровая. После успешной оплаты подписка активируется
          автоматически в личном кабинете на сайте <a href={seller.site}>{seller.site.replace('https://', '')}</a> в течение нескольких минут. Дополнительная доставка не требуется.
        </p>

        <h2>После окончания подписки</h2>
        <p>
          Все созданные планы, пробежки и данные остаются доступными. Новые
          планы сверх бесплатных лимитов не создаются, платные функции
          отключаются; ничего не удаляется.
        </p>

        {telegramLandingEnabled && !isVkMiniApp() && (
          <section id="promo">
            <h2>Акция «Telegram-бонус»</h2>
            <p>
              <b>Организатор акции:</b> {seller.name}, {seller.status}, ИНН{' '}
              {seller.inn}, e-mail: {seller.email}.
            </p>
            <p>
              <b>Бонус:</b> 30 дней подписки «СмитРан Про» без автопродления.
              Бонус не имеет денежного эквивалента и не обменивается на деньги.
            </p>
            <p>
              <b>Условия получения:</b> подписаться на Telegram-канал{' '}
              <a href="https://t.me/smthrun" target="_blank" rel="noreferrer">
                @smthrun
              </a>{' '}
              и запустить Telegram-бота{' '}
              <a href="https://t.me/smthrun_bot" target="_blank" rel="noreferrer">
                @smthrun_bot
              </a>{' '}
              (команда /start), привязать Telegram к аккаунту «СмитРан» и
              нажать «Проверить подписку» в разделе Аккаунта. После
              подтверждения обоих шагов бонус начисляется автоматически.
            </p>
            <p>
              <b>Срок акции:</b> с 21 декабря 2026 г. по 31 декабря 2027 г.
              включительно. Организатор вправе изменить условия или досрочно
              завершить акцию, разместив информацию на этой странице.
            </p>
            <p>
              <b>Ограничения:</b> бонус начисляется один раз на Telegram ID и
              один раз на аккаунт «СмитРан». Если у аккаунта уже есть активная
              подписка «СмитРан Про», бонусные дни продлевают её на 30 дней;
              если подписки нет — открывают доступ на 30 дней без
              автопродления. Бонус сохраняется до окончания срока действия, даже если
              впоследствии отписаться от канала.
            </p>
            <p>
              <b>Порядок получения и вопросы:</b> статус бонуса и шагов
              отображается в Аккаунте в блоке «Telegram-канал и бот». Вопросы
              по акции: {seller.support}.
            </p>
          </section>
        )}

        <h2>Контакты и документы</h2>
        <p>
          Телефон: <a href={`tel:${seller.phone.replace(/[^+\d]/g, '')}`}>{seller.phone}</a> · адрес для корреспонденции: {seller.address}. Поддержка: <a href={`mailto:${seller.support}`}>{seller.support}</a>. Документы: <a href={withBase('/offer')}>публичная оферта</a>, <a href={withBase('/requisites')}>реквизиты</a>, <a href={withBase('/privacy')}>политика конфиденциальности</a>.
        </p>
        </div>
      </article>
    </LegalShell>
  );
}

export function OfferPage({
  authenticated = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  aboutEnabled?: boolean;
}) {
  useSeo({
    title: 'Публичная оферта — СмитРан',
    description:
      'Публичная оферта СмитРан: предмет договора, тарифы и цены, порядок оплаты, момент оказания услуг, возвраты и реквизиты исполнителя.',
    path: '/offer',
  });

  return (
    <LegalShell
      authenticated={authenticated}
      active="offer"
      aboutEnabled={aboutEnabled}
    >
      <article className="knowledge-entry">
        <h1>Публичная оферта</h1>
        <div className="knowledge-meta">
          действует с {seller.offerDate}
        </div>
        <div className="knowledge-body">
          {legal.offer.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              {section.list.length > 0 && (
                <ul>
                  {section.list.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </article>
    </LegalShell>
  );
}

export function TermsPage({
  authenticated = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  aboutEnabled?: boolean;
}) {
  useSeo({
    title: 'Пользовательское соглашение — СмитРан',
    description:
      'Пользовательское соглашение сервиса СмитРан: условия использования, аккаунт, платные функции, пользовательские данные и контакты.',
    path: '/terms',
  });

  return (
    <LegalShell
      authenticated={authenticated}
      active="terms"
      aboutEnabled={aboutEnabled}
    >
      <article className="knowledge-entry">
        <h1>Пользовательское соглашение</h1>
        <div className="knowledge-meta">действует с {seller.offerDate}</div>
        <div className="knowledge-body">
          <p>
            Настоящее соглашение регулирует использование сервиса «СмитРан»
            (далее — Сервис), доступного на сайте{' '}
            <a href={seller.site}>{seller.site}</a> и в мини-приложениях
            Telegram, MAX и ВКонтакте. Исполнитель — {seller.name},{' '}
            {seller.status}, ИНН {seller.inn}.
          </p>
          <h2>1. Принятие условий</h2>
          <p>
            Начиная использовать Сервис, в том числе проходя регистрацию или
            вход через сторонний аккаунт, пользователь подтверждает, что
            ознакомился и согласен с настоящим соглашением, публичной офертой
            и политикой конфиденциальности. Если пользователь не согласен с
            условиями, он не должен использовать Сервис.
          </p>
          <h2>2. Аккаунт</h2>
          <p>
            Пользователь обязуется указывать достоверные данные, обеспечивать
            сохранность пароля и самостоятельно отвечать за действия в своём
            аккаунте. Аккаунт предназначен для личного использования. Удалить
            аккаунт и связанные с ним данные можно в разделе «Аккаунт».
          </p>
          <h2>3. Описание Сервиса</h2>
          <p>
            Сервис предоставляет инструменты для ведения бегового дневника,
            оценки формы, прогноза на дистанции и подготовки плана тренировок.
            Расчёты и рекомендации носят информационный характер и не являются
            медицинской консультацией; решения о тренировках и состоянии
            здоровья пользователь принимает самостоятельно.
          </p>
          <h2>4. Платные функции</h2>
          <p>
            Актуальные тарифы и состав платных функций опубликованы на странице{' '}
            <a href={withBase('/tariffs')}>«Тарифы»</a>. Оплата проходит через
            платёжного партнёра ЮKassa; условия оплаты, продления и возврата
            определены публичной офертой. Доступ к платным функциям
            предоставляется после подтверждения оплаты.
          </p>
          <h2>5. Пользовательские данные и контент</h2>
          <p>
            Пользователь сохраняет права на свои данные и записи. Обработка
            персональных данных осуществляется в соответствии с{' '}
            <a href={withBase('/privacy')}>политикой конфиденциальности</a>.
            Запрещается загружать материалы, нарушающие закон, права третьих
            лиц, содержащие вредоносный код или противоправную информацию.
          </p>
          <h2>6. Запрещённые действия</h2>
          <p>
            Не допускаются попытки обхода ограничений доступа, вмешательства в
            работу Сервиса, массовые автоматизированные запросы, создающие
            чрезмерную нагрузку, а также использование Сервиса для нарушения
            законодательства Российской Федерации.
          </p>
          <h2>7. Ответственность и изменения</h2>
          <p>
            Сервис предоставляется «как есть» в объёме, доступном на текущий
            момент. Исполнитель вправе изменять условия соглашения, публикуя
            новую редакцию на этой странице; продолжение использования Сервиса
            означает согласие с изменениями.
          </p>
          <h2>8. Контакты</h2>
          <p>
            Поддержка:{' '}
            <a href={`mailto:${seller.support}`}>{seller.support}</a> · телефон:{' '}
            <a href={`tel:${seller.phone.replace(/[^+\d]/g, '')}`}>
              {seller.phone}
            </a>{' '}
            · адрес для корреспонденции: {seller.address}. Документы:{' '}
            <a href={withBase('/offer')}>публичная оферта</a>,{' '}
            <a href={withBase('/privacy')}>политика конфиденциальности</a>,{' '}
            <a href={withBase('/requisites')}>реквизиты</a>.
          </p>
        </div>
      </article>
    </LegalShell>
  );
}

export function RequisitesPage({
  authenticated = false,
  aboutEnabled = false,
}: {
  authenticated?: boolean;
  aboutEnabled?: boolean;
}) {
  useSeo({
    title: 'Реквизиты — СмитРан',
    description:
      'Реквизиты исполнителя сервиса СмитРан: Кузнецов Алексей Васильевич, самозанятый, ИНН 771872173102, контакты и описание услуг.',
    path: '/requisites',
  });

  return (
    <LegalShell
      authenticated={authenticated}
      active="requisites"
      aboutEnabled={aboutEnabled}
    >
      <article className="knowledge-entry">
        <h1>Реквизиты</h1>
        <div className="knowledge-meta">
          действуют с {seller.offerDate}
        </div>
        <div className="knowledge-body">
          <h2>Исполнитель</h2>
          <div className="legal-rows">
            {legal.requisites.rows.map((row) => (
              <div className="legal-row" key={row.label}>
                <span>{row.label}</span>
                <b>{row.value}</b>
              </div>
            ))}
          </div>

          <h2>Услуги и тарифы</h2>
          <ul>
            {legal.requisites.services.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>

          <h2>Документы</h2>
          <p>
            <a href={withBase('/offer')}>Публичная оферта</a> · <a href={withBase('/tariffs')}>Тарифы</a> · <a href={withBase('/privacy')}>Политика конфиденциальности</a>
          </p>
          <p>
            Телефон: <a href={`tel:${seller.phone.replace(/[^+\d]/g, '')}`}>{seller.phone}</a> · адрес для корреспонденции: {seller.address}. Поддержка: <a href={`mailto:${seller.support}`}>{seller.support}</a> · юридические вопросы: <a href={`mailto:${seller.email}`}>{seller.email}</a>
          </p>
        </div>
      </article>
    </LegalShell>
  );
}
