import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "./sign-out-button";

export function Workspace({ name, section, children }: {
  name: string;
  section: "schedule" | "groups" | "help";
  children: ReactNode;
}) {
  return (
    <div className="workspace">
      <header className="workspace-header">
        <div className="workspace-bar">
          <nav aria-label="Основное меню">
            <Link href="/" aria-current={section === "schedule" ? "page" : undefined}>Расписание</Link>
            <Link href="/groups" aria-current={section === "groups" ? "true" : undefined}>Мои группы</Link>
            <Link href="/help" aria-current={section === "help" ? "page" : undefined}>Справка</Link>
          </nav>
          <div className="workspace-profile">
            <span className="profile-name">{name}</span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
