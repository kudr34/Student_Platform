import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "./sign-out-button";

const roles = {
  owner: { icon: "✎", name: "Преподаватель" },
  assistant: { icon: "🤝", name: "Ассистент" },
  student: { icon: "🎓", name: "Ученик" },
};

export function Workspace({ name, section, groups, selected, children }: {
  name: string;
  section: "schedule" | "groups" | "help";
  groups?: { id: string; name: string; role: keyof typeof roles }[];
  selected?: string;
  children: ReactNode;
}) {
  return (
    <div className="workspace">
      <aside className="sidebar">
        <nav aria-label="Основное меню">
          <Link href="/" aria-current={section === "schedule" ? "page" : undefined}>Расписание</Link>
          <Link href="/groups" aria-current={section === "groups" && !selected ? "page" : undefined}>Мои группы</Link>
          {groups && (
            <ul className="sidebar-groups">
              {groups.map((group) => (
                <li key={group.id}>
                  <Link href={`/groups/${group.id}`} aria-current={selected === group.id ? "location" : undefined}>
                    <span title={roles[group.role].name} role="img" aria-label={roles[group.role].name}>{roles[group.role].icon}</span>
                    {group.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/help" aria-current={section === "help" ? "page" : undefined}>Справка</Link>
        </nav>
        <div className="sidebar-profile">
          <div className="profile-name"><span aria-hidden="true">👤</span> {name}</div>
          <SignOutButton />
        </div>
      </aside>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
