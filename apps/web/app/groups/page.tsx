import Link from "next/link";
import { listGroups } from "@student/core/groups";
import { readFromDatabase } from "../lib/auth";
import { requireUser } from "../lib/session";
import { Workspace } from "../ui/workspace";
import { CreateGroupForm } from "./create-group-form";

const roles = { owner: "Преподаватель", assistant: "Ассистент", student: "Ученик" };

export default async function GroupsPage() {
  const user = await requireUser("/groups");
  const groups = await readFromDatabase((db) => listGroups(db, user.id));

  return (
    <Workspace name={user.name} section="groups">
      <h1>Мои группы</h1>
      <section className="course-card">
        <h2>Список групп</h2>
        {!groups.length ? <p>У вас пока нет групп.</p> : (
          <ul className="course-list group-list">{groups.map((group) => (
            <li key={group.id}>
              <Link href={`/groups/${group.id}`}>
                <span>{group.name}<small>Статус: {roles[group.role]}</small></span>
                <span className="primary-link group-open">Открыть</span>
              </Link>
            </li>
          ))}</ul>
        )}
      </section>
      <section className="course-card">
        <h2>Новая группа</h2>
        <CreateGroupForm />
      </section>
    </Workspace>
  );
}
