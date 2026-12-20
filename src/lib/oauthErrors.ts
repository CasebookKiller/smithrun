// src/lib/oauthErrors.ts
//
// Понятные тексты для ошибок OAuth-входа, которые API возвращает
// параметром ?oauth_error=...

export const OAUTH_ERROR_TEXT: Record<string, string> = {
  oauth_denied: 'Вход через внешний сервис отменён.',
  oauth_account_exists:
    'Аккаунт с таким email уже есть. Войди паролем, затем привяжи Яндекс ID в Аккаунте.',
  invite_required:
    'Регистрация пока закрыта: нужен код приглашения. Открой ссылку-приглашение и войди через Яндекс ID, VK ID, Telegram или MAX там.',
  invite_invalid:
    'Приглашение не действует: истекло, отозвано или уже использовано.',
  link_token_invalid:
    'Ссылка привязки устарела. Открой привязку в Аккаунте заново.',
  max_linked_elsewhere:
    'Этот аккаунт MAX уже привязан к другому пользователю.',
  max_not_configured: 'Вход через MAX пока не настроен.',
  max_link_failed: 'Не удалось привязать MAX. Попробуй ещё раз.',
  oauth_not_configured: 'Вход через этот сервис пока не настроен.',
  oauth_method_disabled: 'Вход через этот сервис сейчас отключён.',
  auth_method_disabled: 'Этот способ входа сейчас отключён.',
  oauth_state_invalid: 'Сессия входа истекла. Попробуй ещё раз.',
  oauth_code_missing: 'Сервис не вернул код входа. Попробуй ещё раз.',
  oauth_exchange_failed:
    'Не удалось завершить вход через внешний сервис. Попробуй ещё раз.',
  oauth_linked_elsewhere:
    'Этот аккаунт внешнего сервиса уже привязан к другому пользователю.',
  oauth_register_failed:
    'Не удалось создать аккаунт через внешний сервис. Попробуй ещё раз или зарегистрируйся по коду приглашения.',
  unauthorized: 'Сессия истекла. Войди заново.',
  ticket_invalid: 'Ссылка входа устарела. Попробуй войти ещё раз.',
};

export function oauthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return (
    OAUTH_ERROR_TEXT[code] ??
    'Не удалось войти через внешний сервис. Попробуй ещё раз.'
  );
}
