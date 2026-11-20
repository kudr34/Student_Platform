import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "../lib/auth";
import { SignOutButton } from "../ui/sign-out-button";

export default async function GroupsPage() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  return (
    <>
      <h1>Мои группы</h1>
      <p>Вы вошли как {session.user.name} ({session.user.email}).</p>
      <SignOutButton />
    </>
  );
}
