import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { deleteEstimate } from "../src/delete-estimate.js";

test("deleting an estimate records its project, number and actor", async () => {
  const db = { query: mock.fn(async () => ({ rows: [{ project_id: "project", number: 42 }] })) };
  const audit = mock.fn(async () => {});
  const user = { id: "admin" };
  assert.equal(await deleteEstimate(db, "estimate", user, audit), undefined);
  assert.deepEqual(db.query.mock.calls[0].arguments[1], ["estimate"]);
  assert.deepEqual(audit.mock.calls[0].arguments, [db, {
    projectId: "project", user, action: "Deleted EST-42",
  }]);
});

test("a missing estimate fails without recording a deletion", async () => {
  const audit = mock.fn();
  await assert.rejects(deleteEstimate({ query: async () => ({ rows: [] }) }, "missing", {}, audit),
    { status: 404, message: "Estimate not found" });
  assert.equal(audit.mock.callCount(), 0);
});

test("database and audit failures propagate to the transaction owner", async () => {
  const failure = new Error("Storage unavailable");
  const audit = mock.fn();
  await assert.rejects(deleteEstimate({ query: async () => { throw failure; } }, "id", {}, audit), failure);
  assert.equal(audit.mock.callCount(), 0);
  await assert.rejects(deleteEstimate({ query: async () => ({ rows: [{ project_id: "p", number: 1 }] }) },
    "id", {}, async () => { throw failure; }), failure);
});
