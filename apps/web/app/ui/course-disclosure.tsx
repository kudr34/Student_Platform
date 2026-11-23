import type { ReactNode } from "react";

export function CourseDisclosure({ label, kind, children }: {
  label: string;
  kind: "create" | "edit" | "reschedule";
  children: ReactNode;
}) {
  return (
    <details className={`course-disclosure course-disclosure-${kind}`}>
      <summary>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {kind === "create" && <path d="M12 5v14M5 12h14" />}
          {kind === "edit" && <path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />}
          {kind === "reschedule" && <path d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />}
        </svg>
        {label}
      </summary>
      <div className="course-form-panel">{children}</div>
    </details>
  );
}
