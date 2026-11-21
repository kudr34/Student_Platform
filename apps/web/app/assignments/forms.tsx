"use client";

import { useActionState, useState } from "react";
import { DateTimePicker } from "../ui/date-time-picker";
import { gradeAction, publishAction, submitAction } from "./actions";

export function PublishForm({ groupId, timezone }: { groupId: string; timezone: string }) {
  const [feedback, action, pending] = useActionState(publishAction.bind(null, groupId), "");
  const [review, setReview] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [dateError, setDateError] = useState(false);

  return (
    <form action={action} onSubmit={(event) => {
      if (review) return;
      event.preventDefault();
      if (!deadline) {
        setDateError(true);
        return;
      }
      setReview(true);
    }}>
      <label>Название<input name="title" maxLength={160} required readOnly={review}
        value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Описание<textarea name="description" maxLength={10000} required readOnly={review}
        value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <DateTimePicker name="deadline" label="Дедлайн" timezone={timezone} value={deadline} readOnly={review}
        onChange={(value) => { setDeadline(value); setDateError(false); }} />
      {dateError && <p role="alert">Выберите день и время дедлайна.</p>}
      {review && <p role="status">Проверьте описание и дедлайн. После публикации задание сразу появится у группы.</p>}
      {feedback && <p role="alert">{feedback}</p>}
      <div className="course-actions">
        <button disabled={pending}>{review ? "Опубликовать" : "Проверить перед публикацией"}</button>
        {review && <button type="button" disabled={pending} onClick={() => setReview(false)}>Исправить</button>}
      </div>
    </form>
  );
}

export function AnswerForm({ assignmentId, revision, text, url, canSubmit }: {
  assignmentId: string; revision: number; text: string; url: string; canSubmit: boolean;
}) {
  const [feedback, action, pending] = useActionState(submitAction.bind(null, assignmentId, revision), "");
  const [draftText, setDraftText] = useState(text);
  const [draftUrl, setDraftUrl] = useState(url);

  if (!canSubmit && !feedback && draftText === text && draftUrl === url) return null;

  return (
    <form action={action}>
      <label>Текст ответа<textarea name="text" maxLength={10000} readOnly={!canSubmit}
        value={draftText} onChange={(event) => setDraftText(event.target.value)} /></label>
      <label>HTTPS-ссылка<input name="url" type="url" maxLength={2048} readOnly={!canSubmit}
        value={draftUrl} onChange={(event) => setDraftUrl(event.target.value)} /></label>
      {feedback && <p role="status">{feedback}</p>}
      {canSubmit && <button disabled={pending}>{revision ? "Сохранить изменения" : "Сдать работу"}</button>}
    </form>
  );
}

export function GradeForm({ assignmentId, submissionId, revision, graded }: {
  assignmentId: string; submissionId: string; revision: number; graded: boolean;
}) {
  const [feedback, action, pending] = useActionState(gradeAction.bind(null, assignmentId, submissionId, revision), "");
  if (graded) return feedback ? <p role="alert">{feedback}</p> : null;
  return (
    <form action={action}>
      <label>Оценка<select name="grade" defaultValue="" required>
        <option value="" disabled>Выберите оценку</option>
        {[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>{grade}</option>)}
      </select></label>
      {feedback && <p role="alert">{feedback}</p>}
      <button disabled={pending}>Выставить оценку</button>
    </form>
  );
}
