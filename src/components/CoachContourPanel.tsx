// src/components/CoachContourPanel.tsx
//
// Заготовка вкладки «Тренеры» в ЛК владельца. Сам контур включается
// свитчером «Тренерский контур» в разделе «Эксперименты».

import AppIcon from './AppIcon';

const STAGES = [
  {
    title: '1. Доступы и связи',
    text: 'Бегун создаёт приглашение/токен с правом «просмотр» или «просмотр + правка плана». Тренер принимает его, бегун может отозвать доступ или добавить второго тренера.',
  },
  {
    title: '2. Кабинет тренера',
    text: 'Список бегунов, карточка бегуна: форма, нагрузка, прогноз, план и пробежки. Отдельный режим для аккаунта тренера.',
  },
  {
    title: '3. План под контролем тренера',
    text: 'Тренер может пересобрать план по данным бегуна или вручную править каждый день: тип тренировки, дата, км/время, описание, добавить или перенести день.',
  },
  {
    title: '4. Рекомендации',
    text: 'Комментарии и рекомендации тренера к тренировкам и плану, уведомления бегуну, история изменений.',
  },
];

export default function CoachContourPanel() {
  return (
    <>
      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="group" size={20} /> Тренерский контур
          </span>
          <span className="survey-state">заготовка</span>
        </div>
        <div className="account-hint">
          Раздел появился после включения свитчера «Тренерский контур» в
          «Экспериментах». Сейчас здесь каркас: доступы, кабинет тренера и
          редактирование плана будем собирать постепенно. Пока контур не
          включён в приложении, пользовательские разделы тренеров скрыты.
        </div>
      </section>

      <section className="account-card">
        <div className="account-card-head">
          <span className="account-title">
            <AppIcon name="map" size={20} /> План развития
          </span>
        </div>
        {STAGES.map((stage) => (
          <div className="account-row" key={stage.title}>
            <div
              className="owner-user-main"
              style={{ alignItems: 'flex-start' }}
            >
              <div className="owner-user-text">
                <span className="owner-user-name">{stage.title}</span>
                <span className="owner-user-meta">{stage.text}</span>
              </div>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
