"use client";

import { useId, useRef, useState } from "react";
import { deadlineFromLocal } from "@student/core/assignments/rules";
import { futureCourseTime, timezoneLabel } from "../lib/course-format";

const monthLabel = new Intl.DateTimeFormat("ru", { month: "long", year: "numeric", timeZone: "UTC" });
const dayLabel = new Intl.DateTimeFormat("ru", { dateStyle: "long", timeZone: "UTC" });
const dateTimeLabel = new Intl.DateTimeFormat("ru", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const dayOffsets: Record<string, number | undefined> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export function DateTimePicker({ name, label, timezone, value, onChange, readOnly, disabled, end }: {
  name: string;
  label: string;
  timezone: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  disabled?: boolean;
  end?: { name: string; value: string; onChange: (value: string) => void };
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const timeInput = useRef<HTMLInputElement>(null);
  const [month, setMonth] = useState(new Date(Date.UTC(2000, 0, 1)));
  const [earliestDay, setEarliestDay] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [endDay, setEndDay] = useState("");
  const [error, setError] = useState("");

  function open() {
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, dateStyle: "short" }).format(new Date());
    setEarliestDay(today);
    const savedDay = value.slice(0, 10);
    setMonth(new Date(`${(savedDay >= today ? savedDay : today).slice(0, 7)}-01T00:00:00Z`));
    setDay("");
    setTime(value.slice(11, 16));
    setEndTime(end?.value.slice(11, 16) ?? "");
    const savedEndDay = end?.value.slice(0, 10) ?? "";
    setEndDay(savedEndDay === value.slice(0, 10) ? "" : savedEndDay);
    setError("");
    dialog.current?.showModal();
    requestAnimationFrame(() => {
      const days = dialog.current?.querySelector(".date-days");
      (days?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:enabled')
        ?? days?.querySelector<HTMLButtonElement>("button:enabled"))?.focus();
    });
  }

  function chooseDay(date: string) {
    setDay(date);
    setError("");
    requestAnimationFrame(() => timeInput.current?.focus());
  }

  function confirm() {
    if (!day || !time || (end && !endTime)) return;
    const start = `${day}T${time}`;
    const startsAt = futureCourseTime(start, timezone);
    if (startsAt === "invalid" || startsAt === "past") {
      setError(startsAt === "past"
        ? "Выберите время позже текущего времени в часовом поясе группы."
        : "Укажите однозначное местное время в часовом поясе группы.");
      return;
    }
    const finish = `${endDay || day}T${endTime}`;
    if (end) {
      const endsAt = deadlineFromLocal(finish, timezone);
      if (!endsAt || endsAt <= startsAt) {
        setError("Укажите однозначное время окончания. Окончание должно быть позже начала.");
        return;
      }
    }
    onChange(start);
    end?.onChange(finish);
    dialog.current?.close();
  }

  function changeMonth(offset: number) {
    setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, 1)));
  }

  const leading = (month.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const labelText = `${label} (${timezoneLabel(timezone)})`;
  const formatted = value ? dateTimeLabel.format(new Date(value + "Z")) : "";
  const summary = end?.value ? `${formatted} — ${dateTimeLabel.format(new Date(end.value + "Z"))}` : formatted;

  return (
    <div className="date-time-picker">
      <input type="hidden" name={name} value={value} />
      {end && <input type="hidden" name={end.name} value={end.value} />}
      <span id={id}>{labelText}</span>
      {readOnly ? <output aria-labelledby={id}>{formatted}</output> : (
        <button type="button" className="date-trigger" aria-haspopup="dialog" disabled={disabled}
          aria-labelledby={`${id} ${id}-value`} onClick={open}>
          <span id={`${id}-value`}>{summary || "Выбрать день и время"}</span>
        </button>
      )}
      <dialog className="date-dialog" ref={dialog} aria-labelledby={`${id}-title`}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
            event.preventDefault();
            confirm();
          }
        }}>
        <h3 id={`${id}-title`}>{labelText}</h3>
        {day ? (
          <>
            <p>{dayLabel.format(new Date(day))}</p>
            <p>Шаг 2 из 2 · Время</p>
            <label>{end ? "Время начала" : "Время"}
              <input type="time" ref={timeInput} value={time}
                onChange={(event) => { setTime(event.target.value); setError(""); }} />
            </label>
            {end && <>
              <label>Время окончания<input type="time" value={endTime}
                onChange={(event) => { setEndTime(event.target.value); setError(""); }} /></label>
              <details open={endDay ? true : undefined}>
                <summary>Окончание в другой день</summary>
                <label>Дата окончания<input type="date" min={day} value={endDay}
                  onChange={(event) => { setEndDay(event.target.value); setError(""); }} /></label>
              </details>
            </>}
            {error && <p role="alert">{error}</p>}
          </>
        ) : (
          <>
            <p>Шаг 1 из 2 · День</p>
            <div className="date-month">
              <button type="button" aria-label="Предыдущий месяц"
                disabled={month.toISOString().slice(0, 7) <= earliestDay.slice(0, 7)} onClick={() => changeMonth(-1)}>‹</button>
              <strong aria-live="polite">{monthLabel.format(month)}</strong>
              <button type="button" aria-label="Следующий месяц" onClick={() => changeMonth(1)}>›</button>
            </div>
            <div className="date-days" onKeyDown={(event) => {
              const offset = dayOffsets[event.key];
              if (!offset || !(event.target instanceof HTMLButtonElement)) return;
              event.preventDefault();
              const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
              buttons[buttons.indexOf(event.target) + offset]?.focus();
            }}>
              {weekdays.map((weekday) => <span key={weekday} aria-hidden="true">{weekday}</span>)}
              {Array.from({ length: leading }, (_, index) => <span key={index} aria-hidden="true" />)}
              {Array.from({ length: count }, (_, index) => {
                const date = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), index + 1));
                const key = date.toISOString().slice(0, 10);
                return <button type="button" key={key} aria-label={dayLabel.format(date)} disabled={key < earliestDay}
                  aria-pressed={key === value.slice(0, 10)} onClick={() => chooseDay(key)}>{index + 1}</button>;
              })}
            </div>
          </>
        )}
        <div className="course-actions date-actions">
          {day && <>
            <button type="button" className="date-secondary" onClick={() => {
              setDay("");
              setError("");
              requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(".date-days button:enabled")?.focus());
            }}>Изменить день</button>
            <button type="button" disabled={!time || (!!end && !endTime)} onClick={confirm}>Выбрать</button>
          </>}
          <button type="button" className="date-secondary" onClick={() => dialog.current?.close()}>Закрыть</button>
        </div>
      </dialog>
    </div>
  );
}
