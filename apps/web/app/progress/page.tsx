import Link from "next/link";
import { studentProgress } from "@student/core/assignments";
import { readFromDatabase } from "../lib/auth";
import { requireUser } from "../lib/session";
import { Workspace } from "../ui/workspace";

type ProgressRow = {
  name: string;
  assigned: number;
  submitted: number;
  grades: { id: string; title: string; grade: number }[];
};

function resultTone(count: number, total: number) {
  if (!total) return "result-neutral";
  return count === total ? "result-complete" : "result-pending";
}

export default async function ProgressPage() {
  const user = await requireUser("/progress");
  const assignments = await readFromDatabase((db) => studentProgress(db, user.id));
  const groups = new Map<string, ProgressRow>();

  for (const { groupId, groupName, assignmentId, assignmentTitle, answerId, grade } of assignments) {
    const row = groups.get(groupId) ?? { name: groupName, assigned: 0, submitted: 0, grades: [] };
    if (assignmentId) row.assigned++;
    if (answerId) row.submitted++;
    if (assignmentId && assignmentTitle !== null && grade !== null) {
      row.grades.push({ id: assignmentId, title: assignmentTitle, grade });
    }
    groups.set(groupId, row);
  }

  return (
    <Workspace name={user.name} section="progress">
      <h1 id="progress-heading">Успеваемость</h1>
      <section className="course-card">
        {!groups.size ? <p>Здесь появятся задания и оценки из групп, в которых вы учитесь.</p> : (
          <div className="journal-scroll" role="region" aria-labelledby="progress-heading" tabIndex={0}>
            <table className="journal progress-table" aria-labelledby="progress-heading">
              <thead>
                <tr>
                  <th scope="col">Группа</th>
                  <th scope="col">Назначено заданий</th>
                  <th scope="col">Сдано работ</th>
                  <th scope="col">Проверено работ</th>
                  <th scope="col">Оценки</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(groups, ([id, row]) => (
                  <tr key={id}>
                    <th scope="row"><Link href={`/groups/${id}`}>{row.name}</Link></th>
                    <td className="result-neutral">{row.assigned}</td>
                    <td className={resultTone(row.submitted, row.assigned)}>
                      {row.submitted}/{row.assigned}
                    </td>
                    <td className={resultTone(row.grades.length, row.submitted)}>
                      {row.grades.length}/{row.submitted}
                    </td>
                    <td className="result-neutral">
                      {row.grades.length ? (
                        <ul className="progress-grades">
                          {row.grades.map(({ id, title, grade }) => (
                            <li key={id}><Link href={`/assignments/${id}`} aria-label={`Оценка ${grade}: ${title}`}>{grade}</Link></li>
                          ))}
                        </ul>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Workspace>
  );
}
