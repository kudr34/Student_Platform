import type { groupLessons } from "@student/core/schedule";
import { groupDate } from "../lib/course-format";
import { CourseDisclosure } from "../ui/course-disclosure";
import { ActionForm } from "../ui/action-form";
import { cancelLessonAction } from "./lesson-actions";
import { EditLessonForm, LessonForm } from "./lesson-form";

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
      <h2 id="group-schedule">Расписание группы</h2>
      {owner && (
        <CourseDisclosure kind="create" label="Добавить занятие">
          <LessonForm groupId={groupId} timezone={timezone} />
        </CourseDisclosure>
      )}
      {!lessons.length && <p>Занятий пока нет.</p>}
      {lessons.map((lesson) => {
        const expected = { startsAt: lesson.startsAt.toISOString(), endsAt: lesson.endsAt.toISOString() };
        return (
          <article className="submission" key={lesson.id}>
            <h3>{lesson.title}</h3>
            <p><span className={`lesson-${lesson.kind}`}>{lesson.kind === "lecture" ? "Лекция" : "Практика"}</span>
              {lesson.cancelledAt && <strong> · Отменено</strong>}</p>
            <p>{groupDate(lesson.startsAt, timezone)} — {groupDate(lesson.endsAt, timezone)}</p>
            {lesson.location && <p>Аудитория · {lesson.location}</p>}
            {lesson.meetingUrl && <p><a href={lesson.meetingUrl} rel="noreferrer" target="_blank">Ссылка на занятие</a></p>}
            {owner && <CourseDisclosure kind="edit" label="Редактировать занятие">
              <EditLessonForm groupId={groupId} lessonId={lesson.id} details={{
                title: lesson.title, kind: lesson.kind, location: lesson.location, meetingUrl: lesson.meetingUrl,
              }} />
            </CourseDisclosure>}
            {owner && !lesson.cancelledAt && <>
              <CourseDisclosure kind="reschedule" label="Перенести занятие">
                <LessonForm groupId={groupId} timezone={timezone} lesson={{
                  id: lesson.id,
                  expected,
                  startsAt: inputDate.format(lesson.startsAt).replace(" ", "T"),
                  endsAt: inputDate.format(lesson.endsAt).replace(" ", "T"),
                }} />
              </CourseDisclosure>
              <ActionForm action={cancelLessonAction.bind(null, groupId, lesson.id, expected)} label="Отменить занятие"
                confirmation={`Отменить занятие «${lesson.title}»?`} returnTo={`/groups/${groupId}`} />
            </>}
          </article>
        );
      })}
    </section>
  );
}
