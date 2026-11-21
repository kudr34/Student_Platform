import { z } from "zod";

export const assignmentInput = z.object({
  title: z.string().trim().min(1, "Введите название.").max(160),
  description: z.string().trim().min(1, "Введите описание.").max(10000),
  deadline: z.iso.datetime({ local: true, precision: -1 }),
});

export const answerInput = z.object({
  text: z.string().trim().max(10000),
  url: z.string().trim().pipe(z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(2048)])),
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
