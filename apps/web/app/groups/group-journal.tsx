import Link from "next/link";
import type { groupJournal } from "@student/core/assignments";
import { statusLabels } from "../lib/course-format";

export function GroupJournal({ journal }: { journal: NonNullable<Awaited<ReturnType<typeof groupJournal>>> }) {
  return (
    <section className="course-card">
      <h2>Журнал группы</h2>
      {!journal.rows.length || !journal.tasks.length ? <p>Здесь появятся ученики и опубликованные задания.</p> : (
        <div className="journal-scroll" role="region" aria-label="Таблица журнала группы" tabIndex={0}>
          <table className="journal">
            <thead><tr>
              <th scope="col">Ученик</th>
              {journal.tasks.map((task) => <th scope="col" key={task.id}>
                <Link href={`/assignments/${task.id}`}>{task.title}</Link>
              </th>)}
              <th scope="col">Долги</th>
            </tr></thead>
            <tbody>{journal.rows.map((row) => <tr key={row.id}>
              <th scope="row">{row.name}</th>
              {row.cells.map(({ taskId, answer, status }) => {
                const label = answer?.grade == null ? statusLabels[status] : `${statusLabels[status]} · ${answer.grade}/5`;
                return (
                  <td key={taskId}>{answer
                    ? <a href={`/assignments/${taskId}#submission-${answer.id}`}>{label}</a>
                    : label}</td>
                );
              })}
              <td>{row.debts}</td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
