import assert from "node:assert/strict";
import { test } from "node:test";
import { signInSchema, signUpSchema } from "@student/core/auth/validation";

const valid = { name: "Анна", email: "anna@example.com", password: "password123" };

test("registration trims the name and normalizes the email", () => {
  assert.deepEqual(signUpSchema.parse({ ...valid, name: " Анна ", email: " ANNA@example.com " }), valid);
});

test("registration rejects a blank name and malformed email", () => {
  assert.equal(signUpSchema.safeParse({ ...valid, name: "  " }).success, false);
  assert.equal(signUpSchema.safeParse({ ...valid, name: "Ан\0на" }).success, false);
  assert.equal(signUpSchema.safeParse({ ...valid, email: "anna" }).success, false);
});

test("registration enforces password boundaries and preserves whitespace", () => {
  assert.equal(signUpSchema.safeParse({ ...valid, password: "x".repeat(7) }).success, false);
  assert.equal(signUpSchema.safeParse({ ...valid, password: "x".repeat(8) }).success, true);
  assert.equal(signUpSchema.safeParse({ ...valid, password: "x".repeat(128) }).success, true);
  assert.equal(signUpSchema.safeParse({ ...valid, password: "x".repeat(129) }).success, false);
  assert.equal(signUpSchema.parse({ ...valid, password: " secret " }).password, " secret ");
});

test("sign-in requires a valid email and a nonempty password", () => {
  assert.deepEqual(signInSchema.parse(valid), { email: valid.email, password: valid.password });
  assert.equal(signInSchema.safeParse({ ...valid, email: "anna" }).success, false);
  assert.equal(signInSchema.safeParse({ ...valid, password: "" }).success, false);
  assert.equal(signInSchema.safeParse({ ...valid, password: "x".repeat(129) }).success, false);
});
