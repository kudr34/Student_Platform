import Link from "next/link";
import { notFound } from "next/navigation";
import { groupAssignments, groupJournal } from "@student/core/assignments";
import { submissionStatus } from "@student/core/assignments/rules";
import { getGroup, listGroups, listInvites } from "@student/core/groups";
import { canManageInvites, groupIdSchema, inviteStatus } from "@student/core/groups/rules";
import { groupLessons } from "@student/core/schedule";
import { PublishForm } from "../../assignments/forms";
import { getDb } from "../../lib/auth";
import { groupDate, statusLabels as submissionLabels, timezoneLabel } from "../../lib/course-format";
import { requireUser } from "../../lib/session";
import { Workspace } from "../../ui/workspace";
import { revokeInviteAction } from "../actions";
import { InviteForm } from "../invite-form";
import { GroupSchedule } from "../group-schedule";
import { GroupJournal } from "../group-journal";

const statusLabels = { active: "Действует", expired: "Срок истёк", revoked: "Отозвано" };

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const user = await requireUser();
  if (!groupIdSchema.safeParse(groupId).success) notFound();

  const db = getDb();
  const group = await getGroup(db, user.id, groupId);
  if (!group) notFound();

  const [invitations, groups, assignments, lessons, journal] = await Promise.all([
    canManageInvites(group.role) ? listInvites(db, user.id, groupId) : null,
    listGroups(db, user.id),
    groupAssignments(db, user.id, groupId),
    groupLessons(db, user.id, groupId),
    group.role === "owner" ? groupJournal(db, user.id, groupId) : null,
  ]);
  return (
    <Workspace name={user.name} section="groups" selected={group.id} groups={groups}>
      <h1>{group.name}</h1>
      <p>Роль · {group.role === "owner" ? "Владелец" : "Ученик"}</p>
      <p>Часовой пояс · {timezoneLabel(group.timezone)}</p>
      <GroupSchedule groupId={groupId} timezone={group.timezone} owner={group.role === "owner"} lessons={lessons} />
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
                      <form action={revokeInviteAction.bind(null, groupId, invite.id)}>
                        <button>Отозвать</button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <section className="course-card">
        <h2>Задания</h2>
        {!assignments.length && <p>Заданий пока нет.</p>}
        {assignments.length > 0 && <ul className="course-list">{assignments.map(({ assignment }) => (
          <li key={assignment.id}>
            <Link href={`/assignments/${assignment.id}`}>{assignment.title}</Link>
            <small>{groupDate(assignment.deadlineAt, group.timezone)}</small>
          </li>
        ))}</ul>}
        {group.role === "owner" && <details className="creation-disclosure">
          <summary><span className="disclosure-icon" aria-hidden="true" />Новое задание</summary>
          <PublishForm groupId={group.id} timezone={group.timezone} />
        </details>}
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
    </Workspace>
  );
}
