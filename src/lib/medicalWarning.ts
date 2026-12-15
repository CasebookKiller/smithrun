// src/lib/medicalWarning.ts
//
// Версия и текст медицинского предупреждения. Версию держим синхронно
// с backend (src/medicalWarning.ts): при изменении текста увеличиваем.

export const MEDICAL_WARNING_VERSION = '2026-12-15-v1';

export const MEDICAL_WARNING_TEXT =
  'Тренировочные нагрузки и длинные дистанции связаны с риском для здоровья. Перед началом подготовки, особенно к стартам длиннее 10 км, сверяйтесь с медицинскими показателями и при необходимости проконсультируйтесь с врачом. Приложение не является медицинской рекомендацией и не заменяет обследование.';

export function formatMedicalAck(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
