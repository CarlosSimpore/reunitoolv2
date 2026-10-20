import test from "node:test";
import assert from "node:assert/strict";
import {
  createDemoSession,
  demoSessionReducer,
} from "../src/components/public/demo-session-model";

test("demo: validation requires saving amendments before the version can be locked", () => {
  const initial = createDemoSession();
  const draft = demoSessionReducer(initial, {
    type: "edit",
    text: "Une décision amendée et relue.",
  });
  const rejected = demoSessionReducer(draft, { type: "validate" });
  assert.equal(rejected.validated, false);
  assert.match(rejected.error || "", /enregistr/i);
  const saved = demoSessionReducer(draft, { type: "save" });
  assert.equal(saved.version, 2);
  assert.equal(saved.savedText, draft.draftText);
  const validated = demoSessionReducer(saved, { type: "validate" });
  assert.equal(validated.validated, true);
  assert.equal(validated.version, 2);
});

test("demo: validated document cannot be silently edited or validated twice", () => {
  const locked = demoSessionReducer(createDemoSession(), { type: "validate" });
  const changed = demoSessionReducer(locked, {
    type: "edit",
    text: "Contenu différent",
  });
  assert.equal(changed.savedText, locked.savedText);
  assert.equal(changed.draftText, locked.draftText);
  assert.equal(
    demoSessionReducer(locked, { type: "validate" }).history.length,
    locked.history.length,
  );
});

test("demo: empty amendments are rejected without changing the saved document", () => {
  const initial = createDemoSession();
  const state = demoSessionReducer(initial, { type: "edit", text: "  " });
  const rejected = demoSessionReducer(state, { type: "save" });
  assert.equal(rejected.savedText, initial.savedText);
  assert.equal(rejected.version, 1);
  assert.ok(rejected.error);
});

test("demo: task assignment and status changes preserve the other task and document", () => {
  const initial = createDemoSession();
  const changed = demoSessionReducer(initial, {
    type: "task",
    id: "note",
    update: {
      owner: "Direction des études",
      status: "done",
      due: "2026-10-30",
    },
  });
  assert.equal(changed.tasks[0].status, "done");
  assert.equal(changed.tasks[0].owner, "Direction des études");
  assert.deepEqual(changed.tasks[1], initial.tasks[1]);
  assert.equal(initial.tasks[0].status, "todo");
  assert.equal(changed.savedText, initial.savedText);
  assert.equal(
    demoSessionReducer(changed, { type: "reset" }).tasks[0].status,
    "todo",
  );
});
