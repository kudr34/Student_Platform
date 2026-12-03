import Link from "next/link";
import { calendarDeadlines, overdueDeadlines, upcomingDeadlines } from "@student/core/assignments";
import { monthLessons } from "@student/core/schedule";
import { readFromDatabase } from "./lib/auth";
import { currentUser } from "./lib/session";
import { groupDate } from "./lib/course-format";
import { Workspace } from "./ui/workspace";

const zone = "Europe/Moscow";
const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short" });
const shortDate = new Intl.DateTimeFormat("ru", { timeZone: zone, day: "numeric", month: "long" });
const dayLabel = new Intl.DateTimeFormat("ru", { timeZone: zone, day: "numeric", month: "long", weekday: "long" });
const clock = new Intl.DateTimeFormat("ru", { timeZone: zone, timeStyle: "short" });
const lessonRange = new Intl.DateTimeFormat("ru", { timeZone: zone, dateStyle: "medium", timeStyle: "short" });
const monthName = new Intl.DateTimeFormat("ru", { timeZone: "UTC", month: "long" });
const relativeDay = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const lessonLabels = { practice: "Практика", lecture: "Лекция" };

function monthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

function isCalendarMonth(value: string | string[] | undefined): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    value.slice(0, 4) >= "1001" && value.slice(0, 4) <= "9998";
}

function calendarDayStart(utc: Date, key: string) {
  // Find the first instant of the local date even when a clock change skips midnight.
  let before = utc.getTime() - 43_200_000;
  let after = utc.getTime() + 43_200_000;
  while (after - before > 1) {
    const midpoint = Math.floor((before + after) / 2);
    if (localDate.format(midpoint) < key) before = midpoint;
    else after = midpoint;
  }
  return new Date(after);
}

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  const user = await currentUser();
  if (!user) return (
    <>
      <h1>Студиум</h1>
      <p>Учебная платформа</p>
      <nav className="guest-menu" aria-label="Вход и регистрация">
        <Link className="primary-link" href="/sign-in">Войти</Link>
        <Link className="secondary-link" href="/sign-up">Зарегистрироваться</Link>
      </nav>
    </>
  );

  const now = new Date();
  const today = localDate.format(now);
  const { month: requestedMonth } = await searchParams;
  const month = isCalendarMonth(requestedMonth) ? requestedMonth : today.slice(0, 7);
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const leading = (first.getUTCDay() + 6) % 7;
  const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const gridDays = Math.ceil((leading + dayCount) / 7) * 7;
  const dates = Array.from({ length: gridDays + 1 }, (_, index) => {
    const utc = new Date(Date.UTC(year, monthNumber - 1, index + 1 - leading));
    const key = utc.toISOString().slice(0, 10);
    return { key, day: utc.getUTCDate(), start: calendarDayStart(utc, key) };
  });

  const [lessons, deadlines, overdue, upcoming] = await readFromDatabase((db) => Promise.all([
    monthLessons(db, user.id, dates[0].start, dates[gridDays].start),
    calendarDeadlines(db, user.id, dates[0].start, dates[gridDays].start),
    overdueDeadlines(db, user.id, now),
    upcomingDeadlines(db, user.id, now),
  ]));

  const calendar = dates.slice(0, gridDays).map(({ key, day, start }, index) => {
    const end = dates[index + 1].start;
    return {
      key,
      day,
      start,
      outside: !key.startsWith(month),
      lessons: lessons.filter(({ lesson }) => lesson.startsAt < end && lesson.endsAt > start),
      deadlines: deadlines.filter(({ deadlineAt }) => deadlineAt >= start && deadlineAt < end),
    };
  });

  const agenda = calendar.filter((day) => !day.outside && (day.lessons.length || day.deadlines.length));
  const nearest = [...overdue.toReversed(), ...upcoming];

  return (
    <Workspace name={user.name} section="schedule">
      <header className="page-heading">
        <h1>Расписание</h1>
        <nav className="calendar-period" aria-label="Выбор месяца">
          {[-1, 0, 1].map((offset) => {
            if (!offset) return <span id="calendar-month" key={offset}>{monthName.format(first)} {year}</span>;
            const target = monthKey(new Date(Date.UTC(year, monthNumber - 1 + offset, 1)));
            const label = offset < 0 ? "Предыдущий месяц" : "Следующий месяц";
            const arrow = offset < 0 ? "‹" : "›";
            return isCalendarMonth(target)
              ? <Link key={offset} href={{ pathname: "/", query: { month: target } }} aria-label={label} scroll={false}>{arrow}</Link>
              : <span className="calendar-period-unavailable" key={offset} aria-disabled="true" aria-label={label}>{arrow}</span>;
          })}
        </nav>
      </header>

      <section className="course-card calendar-card" aria-labelledby="calendar-month">
        <div className="calendar-legend">
          <span className="badge lesson-event">Занятие</span>
          <span className="badge deadline-event">Дедлайн задания</span>
          <small>Время по Москве</small>
        </div>

        <div className="calendar">
          <div className="calendar-weekdays">{weekdays.map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid">
            {calendar.map(({ key, day, outside, start, lessons, deadlines }) => (
              <div className={outside ? "calendar-day calendar-day-outside" : "calendar-day"} key={key}>
                <time dateTime={key} aria-current={key === today ? "date" : undefined} aria-label={dayLabel.format(start)}>{day}</time>
                {lessons.map(({ lesson, group, timezone }) => (
                  <span key={lesson.id} className="calendar-event lesson-event"
                    title={`${lessonLabels[lesson.kind]} · ${group} · ${groupDate(lesson.startsAt, timezone)} — ${groupDate(lesson.endsAt, timezone)}`}>
                    <span>{lesson.title}</span>
                    <time dateTime={lesson.startsAt.toISOString()}>{lesson.startsAt < start ? "Продолжение" : clock.format(lesson.startsAt)}</time>
                  </span>
                ))}
                {deadlines.map(({ id, title, deadlineAt }) => (
                  <Link key={id} className="calendar-event deadline-event" href={`/assignments/${id}`}
                    title={`${title} · ${clock.format(deadlineAt)}`}>{title}</Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="calendar-agenda">
          {!agenda.length && <p>В этом месяце нет занятий и дедлайнов.</p>}
          {agenda.map(({ key, start, lessons, deadlines }) => (
            <section key={key} className="agenda-day">
              <h2><time dateTime={key}>{dayLabel.format(start)}</time></h2>
              <ul className="course-list">
                {lessons.map(({ lesson, group }) => (
                  <li key={lesson.id} className="agenda-entry">
                    <span className="badge lesson-event">{lessonLabels[lesson.kind]}</span>
                    <strong>{lesson.title}</strong>
                    <small>{group} · {lessonRange.formatRange(lesson.startsAt, lesson.endsAt)}</small>
                  </li>
                ))}
                {deadlines.map(({ id, title, group, deadlineAt }) => (
                  <li key={id}>
                    <Link href={`/assignments/${id}`}>
                      <span>
                        <span className="badge deadline-event">Дедлайн</span>
                        <strong>{title}</strong>
                        <small>{group} · {clock.format(deadlineAt)}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section className="course-card" aria-labelledby="nearest-deadlines">
        <h2 id="nearest-deadlines">Ближайшие дедлайны</h2>
        {!nearest.length ? <p>Ближайших дедлайнов нет.</p> : (
          <ul className="course-list deadline-list">
            {nearest.map(({ id, title, group, deadlineAt, timezone }) => {
              const late = deadlineAt <= now;
              const days = (Date.parse(localDate.format(deadlineAt)) - Date.parse(today)) / 86_400_000;
              return (
                <li key={id}>
                  <Link href={`/assignments/${id}`}>
                    <span>{title}<small>{group}</small></span>
                    <time dateTime={deadlineAt.toISOString()} title={groupDate(deadlineAt, timezone)}>{shortDate.format(deadlineAt)}</time>
                    <span className={`badge ${late ? "late-badge" : days <= 3 ? "deadline-event" : "neutral-badge"}`}>
                      {late ? "Просрочено" : relativeDay.format(days, "day")}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Workspace>
  );
}
