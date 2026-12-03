import Link from "next/link";
import { notFound } from "next/navigation";
import { groupAssignments, groupJournal } from "@student/core/assignments";
import { submissionStatus } from "@student/core/assignments/rules";
import { getGroup, listInvites } from "@student/core/groups";
import { canManageInvites, groupIdSchema, inviteStatus } from "@student/core/groups/rules";
import { groupLessons } from "@student/core/schedule";
import { PublishForm } from "../../assignments/forms";
import { readFromDatabase } from "../../lib/auth";
import { groupDate, statusLabels as submissionLabels, timezoneLabel } from "../../lib/course-format";
import { requireUser } from "../../lib/session";
import { ActionForm } from "../../ui/action-form";
import { CourseDisclosure } from "../../ui/course-disclosure";
import { Workspace } from "../../ui/workspace";
import { revokeInviteAction } from "../actions";
import { InviteForm } from "../invite-form";
import { GroupSchedule } from "../group-schedule";
import { GroupJournal } from "../group-journal";

const statusLabels = { active: "Действует", expired: "Срок истёк", revoked: "Отозвано" };
const roleLabels = { owner: "Владелец", assistant: "Ассистент", student: "Ученик" };

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  if (!groupIdSchema.safeParse(groupId).success) notFound();
  const user = await requireUser(`/groups/${groupId}`);

  const group = await readFromDatabase((db) => getGroup(db, user.id, groupId));
  if (!group) notFound();

  const [invitations, assignments, lessons, journal] = await readFromDatabase((db) => Promise.all([
    canManageInvites(group.role) ? listInvites(db, user.id, groupId) : null,
    groupAssignments(db, user.id, groupId),
    groupLessons(db, user.id, groupId),
    group.role === "owner" ? groupJournal(db, user.id, groupId) : null,
  ]));
  return (
    <Workspace name={user.name} section="groups">
      <header className="group-header">
        <h1>{group.name}</h1>
        <p>Роль: {roleLabels[group.role]}</p>
        <p>Часовой пояс: {timezoneLabel(group.timezone)}</p>
        <nav className="section-links" aria-label="Разделы группы">
          <a className="primary-link" href="#group-schedule">Занятия</a>
          <a className="primary-link" href="#group-assignments">Задания</a>
        </nav>
      </header>
      <GroupSchedule groupId={groupId} timezone={group.timezone} owner={group.role === "owner"} lessons={lessons} />
      <section className="course-card">
        <h2 id="group-assignments">Задания</h2>
        {group.role === "owner" && (
          <CourseDisclosure kind="create" label="Добавить задание">
            <PublishForm groupId={group.id} timezone={group.timezone} />
          </CourseDisclosure>
        )}
        {!assignments.length && <p>Заданий пока нет.</p>}
        {assignments.length > 0 && <ul className="course-list">{assignments.map(({ assignment }) => (
          <li key={assignment.id}>
            <Link href={`/assignments/${assignment.id}`}>
              <span>{assignment.title}<small>{groupDate(assignment.deadlineAt, group.timezone)}</small></span>
            </Link>
          </li>
        ))}</ul>}
      </section>
      {journal && <GroupJournal journal={journal} />}
      {group.role === "student" && <section className="course-card">
        <h2>Мой журнал</h2>
        {!assignments.length ? <p>Записей пока нет.</p> : <table className="journal">
          <thead><tr><th scope="col">Задание</th><th scope="col">Статус</th><th scope="col">Оценка</th></tr></thead>
          <tbody>{assignments.map(({ assignment, joinedAt, answer }) => {
            const status = submissionStatus(assignment.deadlineAt, joinedAt, answer);
            return <tr key={assignment.id}>
              <th scope="row"><Link href={`/assignments/${assignment.id}`}>{assignment.title}</Link></th>
              <td>{submissionLabels[status]}</td><td>{answer?.grade ?? "—"}</td>
            </tr>;
          })}</tbody>
        </table>}
      </section>}
      {invitations && (
        <section className="course-card">
          <h2>Приглашения</h2>
          <p>Ссылка действует 7 дней и подходит для нескольких учеников.</p>
          <InviteForm groupId={groupId} visibleIds={invitations.map(({ id }) => id)} />
          {invitations.length > 0 && (
            <ul>
              {invitations.map((invite) => {
                const status = inviteStatus(invite);
                return (
                  <li key={invite.id}>
                    {statusLabels[status]} · до {groupDate(invite.expiresAt, group.timezone)}
                    {status === "active" && (
                      <ActionForm action={revokeInviteAction.bind(null, groupId, invite.id)} label="Отозвать" returnTo={`/groups/${groupId}`} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </Workspace>
  );
}
