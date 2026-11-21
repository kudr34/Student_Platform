import Link from "next/link";
import { upcomingDeadlines } from "@student/core/assignments";
import { listGroups } from "@student/core/groups";
import { monthLessons } from "@student/core/schedule";
import { deadlineFromLocal } from "@student/core/assignments/rules";
import { getDb } from "./lib/auth";
import { currentUser } from "./lib/session";
import { groupDate, timezoneLabel } from "./lib/course-format";
import { Workspace } from "./ui/workspace";

const calendarZone = "Europe/Moscow";
const calendarDate = new Intl.DateTimeFormat("sv-SE", { timeZone: calendarZone, dateStyle: "short" });
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const lessonLabels = { practice: "Практика", lecture: "Лекция" };

export default async function HomePage() {
  const user = await currentUser();
  if (!user) return (
    <nav className="guest-menu" aria-label="Вход и регистрация">
      <Link href="/sign-in">Войти</Link>
      <Link href="/sign-up">Зарегистрироваться</Link>
    </nav>
  );

  const today = calendarDate.format(new Date());
  const [year, month] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const next = new Date(Date.UTC(year, month, 1));
  const midnight = (date: Date) => deadlineFromLocal(date.toISOString().slice(0, 10) + "T00:00", calendarZone)!;
  const db = getDb();
  const [groups, lessons, deadlines] = await Promise.all([
    listGroups(db, user.id),
    monthLessons(db, user.id, midnight(first), midnight(next)),
    upcomingDeadlines(db, user.id),
  ]);
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;

  return (
    <Workspace name={user.name} section="schedule">
      <h1>Расписание</h1>
      {!groups.length && <p>У вас пока нету групп.</p>}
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
                {lessons.filter(({ lesson }) => calendarDate.format(lesson.startsAt) === key).map(({ lesson, group, timezone }) => (
                  <span key={lesson.id} className={`lesson-${lesson.kind}`}
                    title={`${group} · ${groupDate(lesson.startsAt, timezone)}`}>
                    {lessonLabels[lesson.kind]} · {lesson.title}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </section>
      <section className="course-card">
        <h2>Ближайшие дедлайны</h2>
        {!deadlines.length ? <p>Ближайших дедлайнов нет.</p> : (
          <ul className="course-list">{deadlines.map((item) => (
            <li key={item.id}>
              <Link href={`/assignments/${item.id}`}>{item.title}</Link>
              <small>{item.group} · {groupDate(item.deadlineAt, item.timezone)}</small>
            </li>
          ))}</ul>
        )}
      </section>
    </Workspace>
  );
}
