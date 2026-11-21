import type { groupLessons } from "@student/core/schedule";
import { groupDate } from "../lib/course-format";
import { cancelLessonAction } from "./lesson-actions";
import { LessonForm } from "./lesson-form";

export function GroupSchedule({ groupId, timezone, owner, lessons }: {
  groupId: string;
  timezone: string;
  owner: boolean;
  lessons: Awaited<ReturnType<typeof groupLessons>>;
}) {
  const inputDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });

  return (
    <section className="course-card">
      <h2>Расписание группы</h2>
      {!lessons.length && <p>Занятий пока нет.</p>}
      {lessons.map((lesson) => (
        <article className="submission" key={lesson.id}>
          <h3>{lesson.title}</h3>
          <p><span className={`lesson-${lesson.kind}`}>{lesson.kind === "lecture" ? "Лекция" : "Практика"}</span>
            {lesson.cancelledAt && <strong> · Отменено</strong>}</p>
          <p>{groupDate(lesson.startsAt, timezone)} — {groupDate(lesson.endsAt, timezone)}</p>
          {lesson.location && <p>Аудитория · {lesson.location}</p>}
          {lesson.meetingUrl && <p><a href={lesson.meetingUrl} rel="noreferrer" target="_blank">Ссылка на занятие</a></p>}
          {owner && !lesson.cancelledAt && <>
            <details>
              <summary>Перенести занятие</summary>
              <LessonForm groupId={groupId} timezone={timezone} lesson={{
                id: lesson.id,
                startsAt: inputDate.format(lesson.startsAt).replace(" ", "T"),
                endsAt: inputDate.format(lesson.endsAt).replace(" ", "T"),
              }} />
            </details>
            <form action={cancelLessonAction.bind(null, groupId, lesson.id)}>
              <button>Отменить занятие</button>
            </form>
          </>}
        </article>
      ))}
      {owner && <details className="creation-disclosure">
        <summary><span className="disclosure-icon" aria-hidden="true" />Новое занятие</summary>
        <LessonForm groupId={groupId} timezone={timezone} />
      </details>}
    </section>
  );
}
