import Link from "next/link";
import { upcomingDeadlines } from "@student/core/assignments";
import { listGroups } from "@student/core/groups";
import { monthLessons } from "@student/core/schedule";
import { deadlineFromLocal } from "@student/core/assignments/rules";
import { readFromDatabase } from "./lib/auth";
import { currentUser } from "./lib/session";
import { groupDate, timezoneLabel } from "./lib/course-format";
import { Workspace } from "./ui/workspace";

const calendarZone = "Europe/Moscow";
const calendarDate = new Intl.DateTimeFormat("sv-SE", { timeZone: calendarZone, dateStyle: "short" });
const agendaDate = new Intl.DateTimeFormat("ru", { timeZone: calendarZone, dateStyle: "medium", timeStyle: "short" });
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const lessonLabels = { practice: "Практика", lecture: "Лекция" };

export default async function HomePage() {
  const user = await currentUser();
  if (!user) return (
    <>
      <h1>Учебная платформа</h1>
      <nav className="guest-menu" aria-label="Вход и регистрация">
        <Link className="primary-link" href="/sign-in">Войти</Link>
        <Link className="secondary-link" href="/sign-up">Зарегистрироваться</Link>
      </nav>
    </>
  );

  const today = calendarDate.format(new Date());
  const [year, month] = today.split("-").map(Number);
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const first = new Date(Date.UTC(year, month - 1, 1));
  const midnight = (date: Date) => deadlineFromLocal(date.toISOString().slice(0, 10) + "T00:00", calendarZone)!;
  const days = Array.from({ length: dayCount + 1 }, (_, index) => midnight(new Date(Date.UTC(year, month - 1, index + 1))));
  const [groups, lessons, deadlines] = await readFromDatabase((db) => Promise.all([
    listGroups(db, user.id),
    monthLessons(db, user.id, days[0], days[dayCount]),
    upcomingDeadlines(db, user.id),
  ]));
  const leading = (first.getUTCDay() + 6) % 7;

  return (
    <Workspace name={user.name} section="schedule">
      <h1>Расписание</h1>
      {!groups.length && <p className="page-note">У вас пока нет групп. <Link href="/groups">Перейти к моим группам</Link></p>}
      <div className="schedule-overview">
        <section className="course-card" aria-labelledby="calendar-month">
          <h2 id="calendar-month">{new Intl.DateTimeFormat("ru", { month: "long", year: "numeric", timeZone: "UTC" }).format(first)}</h2>
          <p className="calendar-legend">
            <span className="lesson-practice">Практика</span>
            <span className="lesson-lecture">Лекция</span>
            <small>{timezoneLabel(calendarZone)}</small>
          </p>
          <div className="calendar">
            {weekdays.map((day) => <div key={day} className="weekday">{day}</div>)}
            {Array.from({ length: leading }, (_, index) => <div key={`blank-${index}`} className="calendar-blank" aria-hidden="true" />)}
            {Array.from({ length: dayCount }, (_, index) => {
              const day = index + 1;
              const key = today.slice(0, 8) + String(day).padStart(2, "0");
              return (
                <div className="calendar-day" key={key} aria-current={key === today ? "date" : undefined}>
                  <time dateTime={key}>{day}</time>
                  {lessons.filter(({ lesson }) => lesson.startsAt < days[index + 1] && lesson.endsAt > days[index]).map(({ lesson, group, timezone }) => (
                    <span key={lesson.id} className={`lesson-${lesson.kind}`}
                      title={`${group} · ${groupDate(lesson.startsAt, timezone)} — ${groupDate(lesson.endsAt, timezone)}`}>
                      {lessonLabels[lesson.kind]} · {lesson.title}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="calendar-agenda">
            {!lessons.length ? <p>В этом месяце занятий нет.</p> : (
              <ul className="course-list">{lessons.map(({ lesson, group }) => (
                <li className="agenda-entry" key={lesson.id}>
                  <span className={`lesson-${lesson.kind}`}>{lessonLabels[lesson.kind]}</span>
                  <strong>{lesson.title}</strong>
                  <small>{group} · {agendaDate.formatRange(lesson.startsAt, lesson.endsAt)}</small>
                </li>
              ))}</ul>
            )}
          </div>
        </section>
        <section className="course-card">
          <h2>Ближайшие дедлайны</h2>
          {!deadlines.length ? <p>Ближайших дедлайнов нет.</p> : (
            <ul className="course-list">{deadlines.map((item) => (
              <li key={item.id}>
                <Link href={`/assignments/${item.id}`}>
                  <span>{item.title}<small>{item.group} · {groupDate(item.deadlineAt, item.timezone)}</small></span>
                </Link>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </Workspace>
  );
}
