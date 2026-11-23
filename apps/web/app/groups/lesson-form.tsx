"use client";

import { useActionState, useState } from "react";
import type { LessonDetails } from "@student/core/schedule";
import type { LessonSnapshot } from "@student/core/schedule/rules";
import { runFormAction } from "../lib/form-feedback";
import { ActionFeedback } from "../ui/action-feedback";
import { DateTimePicker } from "../ui/date-time-picker";
import { createLessonAction, editLessonAction, moveLessonAction } from "./lesson-actions";

const blankLesson = { title: "", kind: "practice", location: "", meetingUrl: "" };
const changedLesson = "Время занятия изменилось. Сверьте расписание перед применением черновика.";

function LessonFields({ draft, onChange, pending }: {
  draft: typeof blankLesson;
  onChange: (draft: typeof blankLesson) => void;
  pending: boolean;
}) {
  return (
    <>
      <label>Название занятия<input name="title" maxLength={160} required readOnly={pending} value={draft.title}
        onChange={(event) => onChange({ ...draft, title: event.target.value })} /></label>
      <label>Тип занятия<select name="kind" disabled={pending} value={draft.kind} onChange={(event) => onChange({ ...draft, kind: event.target.value })}>
        <option value="practice">Практика</option><option value="lecture">Лекция</option>
      </select></label>
      <label>Аудитория<input name="location" maxLength={240} readOnly={pending} value={draft.location}
        onChange={(event) => onChange({ ...draft, location: event.target.value })} /></label>
      <label>Ссылка на занятие (HTTPS)<input name="meetingUrl" type="url" maxLength={2048} readOnly={pending} value={draft.meetingUrl}
        onChange={(event) => onChange({ ...draft, meetingUrl: event.target.value })} /></label>
    </>
  );
}

const lessonSaved = "Изменения занятия сохранены.";

export function EditLessonForm({ groupId, lessonId, details }: {
  groupId: string; lessonId: string; details: LessonDetails;
}) {
  const [expected, setExpected] = useState(details);
  const [draft, setDraft] = useState<typeof blankLesson>({ ...details, location: details.location ?? "", meetingUrl: details.meetingUrl ?? "" });
  const [message, action, pending] = useActionState(async (_previous: string, data: FormData) => {
    const result = await runFormAction(() => editLessonAction(groupId, lessonId, expected, data));
    if (typeof result === "string") return result;
    setExpected(result);
    setDraft({ ...result, location: result.location ?? "", meetingUrl: result.meetingUrl ?? "" });
    return lessonSaved;
  }, "");

  return (
    <form action={action}>
      <LessonFields draft={draft} onChange={setDraft} pending={pending} />
      <ActionFeedback message={message} status={message === lessonSaved} returnTo={`/groups/${groupId}`} />
      <button disabled={pending}>{pending ? "Сохраняем…" : "Сохранить изменения"}</button>
    </form>
  );
}

export function LessonForm({ groupId, timezone, lesson }: {
  groupId: string;
  timezone: string;
  lesson?: { id: string; startsAt: string; endsAt: string; expected: LessonSnapshot };
}) {
  const [startsAt, setStartsAt] = useState(lesson?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(lesson?.endsAt ?? "");
  const [dateError, setDateError] = useState(false);
  const [draft, setDraft] = useState(blankLesson);
  const [expected, setExpected] = useState(lesson?.expected);
  const changed = !!lesson && (expected?.startsAt !== lesson.expected.startsAt || expected?.endsAt !== lesson.expected.endsAt);
  const [message, action, pending] = useActionState(async (previous: string, data: FormData) => {
    if (lesson) {
      if (changed || !expected) return changedLesson;
      const result = await runFormAction(() => moveLessonAction(groupId, lesson.id, expected, data));
      if (typeof result === "string") return result;
      setExpected(result);
      return "Занятие перенесено.";
    }
    const result = await runFormAction(() => createLessonAction(groupId, previous, data));
    if (result === "Занятие добавлено.") {
      setStartsAt("");
      setEndsAt("");
      setDraft(blankLesson);
    }
    return result;
  }, "");

  return (
    <form action={action} onSubmit={(event) => {
      if (startsAt && endsAt) return;
      event.preventDefault();
      setDateError(true);
    }}>
      {!lesson && <LessonFields draft={draft} onChange={setDraft} pending={pending} />}
      <DateTimePicker name="startsAt" label="Время занятия" timezone={timezone} value={startsAt} disabled={pending}
        onChange={(value) => { setStartsAt(value); setDateError(false); }}
        end={{ name: "endsAt", value: endsAt, onChange: setEndsAt }} />
      {dateError && <p role="alert">Выберите день, время начала и окончания занятия.</p>}
      <ActionFeedback message={changed ? changedLesson : message} returnTo={`/groups/${groupId}`}
        status={!changed && (message === "Занятие добавлено." || message === "Занятие перенесено.")} />
      {lesson && changed && <button type="button" disabled={pending} onClick={() => setExpected(lesson.expected)}>Применить черновик к актуальному занятию</button>}
      <button disabled={pending || changed}>{lesson ? "Сохранить перенос" : "Добавить занятие"}</button>
    </form>
  );
}
