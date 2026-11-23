import assert from "node:assert/strict";
import { test } from "node:test";
import { notFound, redirect } from "next/navigation";
import { runFormAction, sessionExpired } from "../../apps/web/app/lib/form-feedback";
import { runServerAction } from "../../apps/web/app/lib/server-action";
import { ActionSessionExpired } from "../../apps/web/app/lib/session";

test("form errors produce safe feedback while retaining framework navigation", async (t) => {
  const fail = async () => { throw new Error("private data"); };
  const log = t.mock.method(console, "error", () => {});
  assert.match(await runFormAction(fail), /проверьте, применились ли изменения/);
  assert.equal(await runServerAction(fail, "Не удалось сохранить."), "Не удалось сохранить.");
  assert.deepEqual(log.mock.calls[0].arguments, ["A server action failed. Check application configuration and database health."]);
  assert.equal(await runServerAction(async () => { throw new ActionSessionExpired(); }, "error"), sessionExpired);

  const navigate = async () => redirect("/groups");
  const missing = async () => notFound();
  await assert.rejects(runFormAction(navigate), /NEXT_REDIRECT/);
  await assert.rejects(runServerAction(navigate, "error"), /NEXT_REDIRECT/);
  await assert.rejects(runFormAction(missing), /NEXT_HTTP_ERROR_FALLBACK/);
  await assert.rejects(runServerAction(missing, "error"), /NEXT_HTTP_ERROR_FALLBACK/);
});
