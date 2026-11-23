import Link from "next/link";
import { notFound } from "next/navigation";
import { assignmentDetails } from "@student/core/assignments";
import { submissionStatus } from "@student/core/assignments/rules";
import { groupIdSchema } from "@student/core/groups/rules";
import { readFromDatabase } from "../../lib/auth";
import { groupDate, statusLabels } from "../../lib/course-format";
import { requireUser } from "../../lib/session";
import { CourseDisclosure } from "../../ui/course-disclosure";
import { Workspace } from "../../ui/workspace";
import { AnswerForm, EditAssignmentForm, GradeForm } from "../forms";

function SavedAnswer({ answer }: { answer: { answerText: string | null; answerUrl: string | null } }) {
  return (
    <>
      {answer.answerText && <p className="preserve-lines">{answer.answerText}</p>}
      {answer.answerUrl && <p><a href={answer.answerUrl} target="_blank" rel="noreferrer">Открыть ссылку из ответа</a></p>}
    </>
  );
}

export default async function AssignmentPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  if (!groupIdSchema.safeParse(assignmentId).success) notFound();
  const user = await requireUser(`/assignments/${assignmentId}`);

  const details = await readFromDatabase((db) => assignmentDetails(db, user.id, assignmentId));
  if (!details) notFound();
  const { assignment, timezone } = details;
  const status = details.role === "student" ? submissionStatus(assignment.deadlineAt, details.joinedAt, details.answer) : null;
  const canSubmit = status === "pending" || (status === "submitted" && assignment.deadlineAt > new Date());

  return (
    <Workspace name={user.name} section="groups">
      <Link className="back-link" href={`/groups/${assignment.groupId}`}>Назад к группе</Link>
      <section className="course-card">
        <h1>{assignment.title}</h1>
        <p className="preserve-lines">{assignment.description}</p>
        <p>Дедлайн · {groupDate(assignment.deadlineAt, timezone)}</p>
        {details.role === "owner" && <CourseDisclosure kind="edit" label="Редактировать задание">
          <EditAssignmentForm groupId={assignment.groupId} assignmentId={assignment.id}
            content={{ title: assignment.title, description: assignment.description }} />
        </CourseDisclosure>}
      </section>
      {details.role === "owner" && (
        <section className="course-card">
          <h2>Очередь сдач</h2>
          {!details.queue.length && <p>Сдач пока нет.</p>}
          {details.queue.map(({ answer, student }) => (
            <article key={answer.id} id={`submission-${answer.id}`} className="submission">
              <h3>{student}</h3>
              <p>{answer.grade === null ? "Сдано" : `Проверено · ${answer.grade}/5`} · {groupDate(answer.updatedAt, timezone)}</p>
              <SavedAnswer answer={answer} />
              <GradeForm assignmentId={assignment.id} submissionId={answer.id} revision={answer.revision}
                graded={answer.grade !== null} />
            </article>
          ))}
        </section>
      )}
      {details.role === "student" && status && (
        <section className="course-card">
          <h2>Моя сдача</h2>
          <p>{statusLabels[status]}{details.answer?.grade != null && ` · ${details.answer.grade}/5`}</p>
          {!canSubmit && (
            <p>{status === "graded" ? "После оценки ответ изменить нельзя." :
              status === "unassigned" ? "Дедлайн наступил до вашего вступления или в момент вступления." :
              "Срок сдачи истёк."}</p>
          )}
          {status !== "unassigned" && <AnswerForm assignmentId={assignment.id} revision={details.answer?.revision ?? 0}
            text={details.answer?.answerText ?? ""} url={details.answer?.answerUrl ?? ""} canSubmit={canSubmit} />}
          {details.answer && (
            <div className="submission">
              <h3>Сохранённый ответ</h3>
              <p>Время сдачи · {groupDate(details.answer.submittedAt, timezone)}</p>
              <SavedAnswer answer={details.answer} />
            </div>
          )}
        </section>
      )}
    </Workspace>
  );
}
