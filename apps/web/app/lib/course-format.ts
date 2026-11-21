export const statusLabels = {
  unassigned: "Не назначено", late: "Просрочено", pending: "Не сдано", submitted: "Сдано", graded: "Проверено",
};

export function timezoneLabel(timeZone: string) {
  return timeZone === "Europe/Moscow" ? "Москва" : timeZone;
}

export function groupDate(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat("ru", { dateStyle: "medium", timeStyle: "short", timeZone }).format(value) + ` (${timezoneLabel(timeZone)})`;
}
