import { unstable_rethrow } from "next/navigation";

export const sessionExpired = "Сеанс завершился. Войдите снова, чтобы продолжить.";
export const linkForFile = "Чтобы сдать файл, вставьте HTTPS-ссылку на него.";
export const answerSaved = "Ответ сохранён.";
export const inviteCreationUnknown = "Не удалось подтвердить создание приглашения. Проверьте список. Если появилось приглашение без доступного адреса, отзовите его и создайте новое.";

export async function runFormAction<Result>(run: () => Promise<Result>, failure = "Не удалось получить ответ от сервера. Перед повтором проверьте, применились ли изменения.") {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    return failure;
  }
}
