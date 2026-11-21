"use client";

import { useActionState, useState } from "react";
import { DateTimePicker } from "../ui/date-time-picker";
import { createLessonAction, moveLessonAction } from "./lesson-actions";

export function LessonForm({ groupId, timezone, lesson }: {
  groupId: string;
  timezone: string;
  lesson?: { id: string; startsAt: string; endsAt: string };
}) {
  const [startsAt, setStartsAt] = useState(lesson?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(lesson?.endsAt ?? "");
  const [dateError, setDateError] = useState(false);
  const [message, action, pending] = useActionState(async (previous: string, data: FormData) => {
    if (lesson) return moveLessonAction(groupId, lesson.id, previous, data);
    const result = await createLessonAction(groupId, previous, data);
    if (result === "Занятие добавлено.") {
      setStartsAt("");
      setEndsAt("");
    }
    return result;
  }, "");

  return (
    <form action={action} onSubmit={(event) => {
      if (startsAt && endsAt) return;
      event.preventDefault();
      setDateError(true);
    }}>
      {!lesson && <>
        <label>Название занятия<input name="title" maxLength={160} required /></label>
        <label>Тип занятия<select name="kind"><option value="practice">Практика</option><option value="lecture">Лекция</option></select></label>
        <label>Аудитория<input name="location" maxLength={240} /></label>
        <label>Ссылка на занятие (HTTPS)<input name="meetingUrl" type="url" maxLength={2048} /></label>
      </>}
      <DateTimePicker name="startsAt" label="Время занятия" timezone={timezone} value={startsAt}
        onChange={(value) => { setStartsAt(value); setDateError(false); }}
        end={{ name: "endsAt", value: endsAt, onChange: setEndsAt }} />
      {dateError && <p role="alert">Выберите день, время начала и окончания занятия.</p>}
      {message && <p role="status">{message}</p>}
      <button disabled={pending}>{lesson ? "Сохранить перенос" : "Добавить занятие"}</button>
    </form>
  );
}
