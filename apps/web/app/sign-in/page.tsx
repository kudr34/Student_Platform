import { inviteReturnPath } from "@student/core/groups/rules";
import { AuthForm } from "../ui/auth-form";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="sign-in" returnTo={inviteReturnPath(next)} />;
}
