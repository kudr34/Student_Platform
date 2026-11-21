import Link from "next/link";
import { getInvite } from "@student/core/groups";
import { inviteTokenSchema } from "@student/core/groups/rules";
import { joinGroupAction } from "../../groups/actions";
import { getDb } from "../../lib/auth";
import { currentUser } from "../../lib/session";

const messages = {
  revoked: "Ссылка была отозвана.",
  expired: "Срок действия ссылки истёк.",
  missing: "Приглашение не найдено.",
};

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = inviteTokenSchema.safeParse(token).success
    ? await getInvite(getDb(), token)
    : { status: "missing" } as const;

  if (invite.status !== "active") {
    return (
      <>
        <h1>Приглашение в группу</h1>
        <p>{messages[invite.status]} Попросите преподавателя прислать новую ссылку.</p>
        <Link href="/groups">Мои группы</Link>
      </>
    );
  }

  const user = await currentUser();
  const next = encodeURIComponent(`/invite/${token}`);
  return (
    <>
      <h1>Приглашение в группу</h1>
      <p>Группа «{invite.groupName}»</p>
      {user ? (
        <form action={joinGroupAction.bind(null, token)}>
          <button>Вступить</button>
        </form>
      ) : (
        <>
          <p>Войдите или зарегистрируйтесь, чтобы вступить в группу.</p>
          <p><Link href={`/sign-in?next=${next}`}>Войти</Link></p>
          <p><Link href={`/sign-up?next=${next}`}>Зарегистрироваться</Link></p>
        </>
      )}
    </>
  );
}
