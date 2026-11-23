export const authNetworkError = "Не удалось связаться с сервером. Проверьте подключение и повторите попытку.";

export function authErrorMessage({ code, status }: { code?: string; status: number }, fallback: string) {
  if (status >= 500) return "Сервис входа временно недоступен. Повторите попытку позже.";
  if (status === 429) return "Слишком много попыток. Подождите немного и попробуйте снова.";

  switch (code) {
    case "INVALID_ORIGIN":
    case "MISSING_OR_NULL_ORIGIN":
    case "CROSS_SITE_NAVIGATION_LOGIN_BLOCKED":
      return "Сервер отклонил запрос с этого адреса. Откройте приложение по настроенному адресу и повторите попытку.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Этот email уже зарегистрирован.";
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "Неверный email или пароль.";
    case "INVALID_EMAIL":
      return "Введите корректный email.";
    case "PASSWORD_TOO_SHORT":
      return "Пароль слишком короткий.";
    case "PASSWORD_TOO_LONG":
      return "Пароль слишком длинный.";
    case "INVALID_AUTH_FIELDS":
    case "VALIDATION_ERROR":
      return "Проверьте данные в форме и повторите попытку.";
    case "FAILED_TO_CREATE_USER":
      return "Сервер не смог создать аккаунт. Повторите попытку позже.";
    case "FAILED_TO_CREATE_SESSION":
      return "Сервер не смог начать сеанс. Повторите попытку позже.";
    default:
      return fallback;
  }
}
