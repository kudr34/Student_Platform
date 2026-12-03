import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "./sign-out-button";

const sections = [
  { section: "schedule", href: "/", label: "Главная" },
  { section: "groups", href: "/groups", label: "Мои группы" },
  { section: "chats", href: "/chats", label: "Чаты" },
  { section: "progress", href: "/progress", label: "Успеваемость" },
  { section: "help", href: "/help", label: "Справка" },
] as const;

export function Workspace({ name, section, children }: {
  name: string;
  section: (typeof sections)[number]["section"];
  children: ReactNode;
}) {
  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <div className="workspace-bar">
          <Link className="workspace-brand" href="/">Студиум</Link>
          <nav aria-label="Основное меню">
            {sections.map((item) => (
              <Link key={item.section} href={item.href} aria-current={section === item.section ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="workspace-profile">
            <p>Вы вошли как <strong>{name}</strong></p>
            <SignOutButton />
          </div>
        </div>
      </aside>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
