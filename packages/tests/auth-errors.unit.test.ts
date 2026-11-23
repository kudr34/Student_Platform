import assert from "node:assert/strict";
import { test } from "node:test";
import { authErrorMessage } from "../../apps/web/app/lib/auth-errors";

test("authentication errors identify the address, rate limit, and server availability failures", () => {
  const fallback = "Сервер отклонил запрос.";
  assert.match(authErrorMessage({ status: 403, code: "INVALID_ORIGIN" }, fallback), /настроенному адресу/);
  assert.match(authErrorMessage({ status: 429 }, fallback), /Слишком много попыток/);
  assert.match(authErrorMessage({ status: 503 }, fallback), /временно недоступен/);
  assert.equal(authErrorMessage({ status: 400, code: "unrecognized" }, fallback), fallback);
});
