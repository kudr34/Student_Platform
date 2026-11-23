import { deadlineFromLocal } from "@student/core/assignments/rules";

export const statusLabels = {
  unassigned: "Не назначено", late: "Просрочено", pending: "Не сдано", submitted: "Сдано", graded: "Проверено",
};

export function timezoneLabel(timeZone: string) {
  return timeZone === "Europe/Moscow" ? "Москва" : timeZone;
}

export function groupDate(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("ru", { dateStyle: "medium", timeStyle: "short", timeZone }).format(value) + ` (${timezoneLabel(timeZone)})`;
}

export function futureCourseTime(value: string, timeZone: string, now = new Date()) {
  const instant = deadlineFromLocal(value, timeZone);
  if (!instant) return "invalid";
  return instant > now ? instant : "past";
}
