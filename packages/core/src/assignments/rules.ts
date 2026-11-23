import { z } from "zod";

export const assignmentContentInput = z.object({
  title: z.string("Введите название задания.").trim().min(1, "Введите название задания.").max(160, "Сократите название задания до 160 символов.")
    .refine((value) => !value.includes("\0"), "Удалите недопустимый символ из названия задания."),
  description: z.string("Введите описание задания.").trim().min(1, "Введите описание задания.").max(10000, "Сократите описание задания до 10 000 символов.")
    .refine((value) => !value.includes("\0"), "Удалите недопустимый символ из описания задания."),
});

export const assignmentInput = assignmentContentInput.extend({
  deadline: z.iso.datetime({ local: true, precision: -1, error: "Выберите день и время дедлайна." }),
});

export const answerInput = z.object({
  text: z.string("Введите текст ответа или оставьте поле пустым.").trim().max(10000, "Сократите текст ответа до 10 000 символов.")
    .refine((value) => !value.includes("\0"), "Удалите недопустимый символ из текста ответа."),
  url: z.string("Введите HTTPS-ссылку или оставьте поле пустым.").trim().pipe(z.union([
    z.literal(""), z.url({ protocol: /^https$/, normalize: true }).max(2048),
  ], "Введите корректную HTTPS-ссылку длиной до 2048 символов.")),
}).refine((answer) => answer.text || answer.url, "Введите текст или HTTPS-ссылку.");

export const gradeInput = z.enum(["1", "2", "3", "4", "5"]).transform(Number);
export const revisionInput = z.number().int().min(0).max(2147483647);

export function deadlineFromLocal(value: string, timeZone: string) {
  if (!assignmentInput.shape.deadline.safeParse(value).success || value.endsWith("Z")) return null;
  const local = new Date(value + ":00Z").getTime();
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const offsets = new Set([-86400000, 0, 86400000].map((delta) => {
    const sample = local + delta;
    const wall = format.format(sample).replace(" ", "T");
    return new Date(wall + ":00Z").getTime() - sample;
  }));
  const matches = [...offsets].map((offset) => local - offset)
    .filter((instant) => Number.isFinite(instant) && format.format(instant).replace(" ", "T") === value);
  // A clock change can make a local minute missing or ambiguous.
  return matches.length === 1 ? new Date(matches[0]) : null;
}

export function submissionStatus(
  deadline: Date, joined: Date, answer: { grade: number | null } | null, now = new Date(),
): "unassigned" | "submitted" | "graded" | "late" | "pending" {
  if (deadline <= joined) return "unassigned";
  if (answer) return answer.grade === null ? "submitted" : "graded";
  return now >= deadline ? "late" : "pending";
}
