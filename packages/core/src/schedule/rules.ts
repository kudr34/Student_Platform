import { z } from "zod";
import { deadlineFromLocal } from "../assignments/rules";

const localMinute = z.iso.datetime({ local: true, precision: -1, error: "Выберите день, время начала и окончания занятия." });
const httpsUrl = z.url({ protocol: /^https$/, normalize: true }).max(2048);

export const lessonTimes = z.object({ startsAt: localMinute, endsAt: localMinute });
const timestamp = z.iso.datetime().transform((value) => new Date(value));
export const lessonSnapshot = z.object({ startsAt: timestamp, endsAt: timestamp });
export type LessonSnapshot = z.input<typeof lessonSnapshot>;

const lessonFields = z.object({
  title: z.string("Введите название занятия.").trim().min(1, "Введите название занятия.").max(160, "Сократите название занятия до 160 символов.")
    .refine((value) => !value.includes("\0"), "Удалите недопустимый символ из названия занятия."),
  kind: z.enum(["practice", "lecture"], "Выберите тип занятия."),
  location: z.string("Введите название аудитории или оставьте поле пустым.").trim().max(240, "Сократите название аудитории до 240 символов.")
    .refine((value) => !value.includes("\0"), "Удалите недопустимый символ из названия аудитории."),
  meetingUrl: z.string("Введите HTTPS-ссылку или оставьте поле пустым.").trim()
    .pipe(z.union([z.literal(""), httpsUrl], "Введите корректную HTTPS-ссылку длиной до 2048 символов.")),
});
const hasLocation = (lesson: z.infer<typeof lessonFields>) => Boolean(lesson.location || lesson.meetingUrl);
const locationError = "Укажите аудиторию или HTTPS-ссылку.";
export const lessonDetailsInput = lessonFields.refine(hasLocation, locationError);
export const lessonInput = lessonTimes.extend(lessonFields.shape).refine(hasLocation, locationError);

export function lessonInterval(input: z.infer<typeof lessonTimes>, timezone: string) {
  const startsAt = deadlineFromLocal(input.startsAt, timezone);
  const endsAt = deadlineFromLocal(input.endsAt, timezone);
  return startsAt && endsAt && startsAt < endsAt ? { startsAt, endsAt } : null;
}
