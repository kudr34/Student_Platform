"use client";

import type { AssignmentContent } from "@student/core/assignments";
import { useActionState, useState } from "react";
import { answerSaved, linkForFile, runFormAction } from "../lib/form-feedback";
import { ActionFeedback } from "../ui/action-feedback";
import { DateTimePicker } from "../ui/date-time-picker";
import { editAssignmentAction, gradeAction, publishAction, submitAction } from "./actions";

export function PublishForm({ groupId, timezone }: { groupId: string; timezone: string }) {
  const [feedback, action, pending] = useActionState((previous: string, data: FormData) =>
    runFormAction(() => publishAction(groupId, previous, data)), "");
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
      <ActionFeedback message={feedback} returnTo={`/groups/${groupId}`} />
      <div className="course-actions">
        <button disabled={pending}>{review ? "Опубликовать" : "Проверить перед публикацией"}</button>
        {review && <button type="button" disabled={pending} onClick={() => setReview(false)}>Исправить</button>}
      </div>
    </form>
  );
}

const assignmentSaved = "Изменения задания сохранены.";

export function EditAssignmentForm({ groupId, assignmentId, content }: {
  groupId: string; assignmentId: string; content: AssignmentContent;
}) {
  const [expected, setExpected] = useState(content);
  const [draft, setDraft] = useState(content);
  const [message, action, pending] = useActionState(async (_previous: string, data: FormData) => {
    const result = await runFormAction(() => editAssignmentAction(groupId, assignmentId, expected, data));
    if (typeof result === "string") return result;
    setExpected(result);
    setDraft(result);
    return assignmentSaved;
  }, "");

  return (
    <form action={action}>
      <label>Название<input name="title" maxLength={160} required readOnly={pending}
        value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      <label>Описание<textarea name="description" maxLength={10000} required readOnly={pending}
        value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
      <ActionFeedback message={message} status={message === assignmentSaved} returnTo={`/assignments/${assignmentId}`} />
      <button disabled={pending}>{pending ? "Сохраняем…" : "Сохранить изменения"}</button>
    </form>
  );
}

export function AnswerForm({ assignmentId, revision, text, url, canSubmit }: {
  assignmentId: string; revision: number; text: string; url: string; canSubmit: boolean;
}) {
  const changedAnswer = "Ответ изменился. Сравните черновик с сохранённым ответом, прежде чем продолжить.";
  const [draftText, setDraftText] = useState(text);
  const [draftUrl, setDraftUrl] = useState(url);
  const [draftRevision, setDraftRevision] = useState(revision);
  const [fileError, setFileError] = useState(false);
  const changed = draftRevision !== revision;
  const [feedback, action, pending] = useActionState(async (previous: string, data: FormData) => {
    if (changed) return changedAnswer;
    setFileError(false);
    const result = await runFormAction(() => submitAction(assignmentId, draftRevision, previous, data));
    if (result === answerSaved) setDraftRevision(draftRevision + 1);
    return result;
  }, "");

  if (!canSubmit && !feedback && draftText === text && draftUrl === url) return null;

  return (
    <form action={action} onDragOver={(event) => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    }} onDrop={(event) => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      setFileError(true);
    }}>
      <label>Текст ответа<textarea name="text" maxLength={10000} readOnly={!canSubmit || pending}
        value={draftText} onChange={(event) => { setDraftText(event.target.value); setFileError(false); }} /></label>
      <label>HTTPS-ссылка<input name="url" type="url" maxLength={2048} readOnly={!canSubmit || pending}
        value={draftUrl} onChange={(event) => { setDraftUrl(event.target.value); setFileError(false); }} /></label>
      {canSubmit && <small>Для файла вставьте HTTPS-ссылку с доступом для преподавателя.</small>}
      <ActionFeedback message={fileError ? linkForFile : changed && canSubmit ? changedAnswer : feedback}
        returnTo={`/assignments/${assignmentId}`} status={!fileError && !changed && feedback === answerSaved} />
      {canSubmit && changed && <button type="button" disabled={pending} onClick={() => setDraftRevision(revision)}>
        Применить черновик к актуальной версии
      </button>}
      {canSubmit && <button disabled={pending || changed}>{revision ? "Сохранить изменения" : "Сдать работу"}</button>}
    </form>
  );
}

export function GradeForm({ assignmentId, submissionId, revision, graded }: {
  assignmentId: string; submissionId: string; revision: number; graded: boolean;
}) {
  const [selection, setSelection] = useState({ grade: "", revision });
  const grade = selection.revision === revision ? selection.grade : "";
  const [feedback, action, pending] = useActionState((previous: string, data: FormData) =>
    runFormAction(() => gradeAction(assignmentId, submissionId, selection.revision, previous, data)), "");
  if (graded) return <ActionFeedback message={feedback} returnTo={`/assignments/${assignmentId}`} />;
  return (
    <form action={action}>
      <label>Оценка<select name="grade" value={grade} disabled={pending}
        onChange={(event) => setSelection({ grade: event.target.value, revision })} required>
        <option value="" disabled>Выберите оценку</option>
        {[1, 2, 3, 4, 5].map((grade) => <option key={grade} value={grade}>{grade}</option>)}
      </select></label>
      <ActionFeedback message={feedback} returnTo={`/assignments/${assignmentId}`} />
      <button disabled={pending}>Выставить оценку</button>
    </form>
  );
}
