import { listGroups } from "@student/core/groups";
import { getDb } from "../lib/auth";
import { requireUser } from "../lib/session";
import { Workspace } from "../ui/workspace";
import { CreateGroupForm } from "./create-group-form";

export default async function GroupsPage() {
  const user = await requireUser();
  const groups = await listGroups(getDb(), user.id);

  return (
    <Workspace name={user.name} section="groups" groups={groups}>
      <h1>Мои группы</h1>
      {!groups.length && <p>У вас пока нету групп.</p>}
      <section className="course-card">
        <h2>Новая группа</h2>
        <CreateGroupForm />
      </section>
    </Workspace>
  );
}
