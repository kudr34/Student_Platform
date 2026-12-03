import { requireUser } from "../lib/session";
import { Workspace } from "../ui/workspace";

export default async function ChatsPage() {
  const user = await requireUser("/chats");

  return (
    <Workspace name={user.name} section="chats">
      <h1>Чаты</h1>
      <section className="course-card chat-card" aria-labelledby="chats-heading">
        <h2 id="chats-heading">Ваши чаты</h2>
        <p>Чаты пока недоступны.</p>
      </section>
    </Workspace>
  );
}
