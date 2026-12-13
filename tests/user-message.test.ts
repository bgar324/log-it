import assert from "node:assert/strict";
import test from "node:test";
import { dashboardLoadError, userMessage } from "../lib/user-message";

test("unknown server and browser errors never appear in user copy", () => {
  for (const error of ["Invalid request origin.", "Each split day must be an object.", new Error("Failed to fetch"), new SyntaxError("Unexpected token <"), null]) {
    assert.equal(userMessage(error, dashboardLoadError("workouts")), "Couldn’t load History.");
  }
});

test("actionable field validation and session instructions survive error handling", () => {
  assert.equal(userMessage(new Error("Current password is incorrect."), "Fallback"), "Current password is incorrect.");
  assert.equal(userMessage("Sign in required.", "Fallback"), "Sign in again to continue.");
  assert.equal(userMessage("Enter a valid BMR value.", "Fallback"), "Enter a valid daily calorie goal.");
});
