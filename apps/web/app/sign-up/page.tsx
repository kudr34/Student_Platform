import { inviteReturnPath } from "@student/core/groups/rules";
import { AuthForm } from "../ui/auth-form";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return <AuthForm mode="sign-up" returnTo={inviteReturnPath(next)} />;
}
