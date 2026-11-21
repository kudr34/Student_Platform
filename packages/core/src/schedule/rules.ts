import { z } from "zod";
import { deadlineFromLocal } from "../assignments/rules";

const localMinute = z.iso.datetime({ local: true, precision: -1 });
const httpsUrl = z.url({ protocol: /^https$/ }).max(2048);

export const lessonTimes = z.object({ startsAt: localMinute, endsAt: localMinute });

export const lessonInput = lessonTimes.extend({
  title: z.string().trim().min(1).max(160),
  kind: z.enum(["practice", "lecture"]),
  location: z.string().trim().max(240),
  meetingUrl: z.string().trim().pipe(z.union([z.literal(""), httpsUrl])),
}).refine((lesson) => lesson.location || lesson.meetingUrl);

export function lessonInterval(input: z.infer<typeof lessonTimes>, timezone: string) {
  const startsAt = deadlineFromLocal(input.startsAt, timezone);
  const endsAt = deadlineFromLocal(input.endsAt, timezone);
  return startsAt && endsAt && startsAt < endsAt ? { startsAt, endsAt } : null;
}
