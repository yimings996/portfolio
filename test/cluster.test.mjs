import test from "node:test";
import assert from "node:assert/strict";
import { initialCluster, step } from "../dist/cluster.mjs";

test("an offline follower catches up without electing another leader", () => {
  const start = initialCluster();
  const elected = step(start, "fail");
  assert.notEqual(elected.leader, start.leader);
  assert.equal(elected.term, 2);
  const written = step(elected, "write");
  assert.deepEqual(written.logs, [3, 2, 3]);
  const restored = step(written, "restore");
  assert.deepEqual(restored.logs, [3, 3, 3]);
  assert.equal(restored.leader, elected.leader);
  assert.equal(restored.term, elected.term);
});

test("losing a majority blocks writes until recovery", () => {
  const lost = ["write", "fail", "write", "fail"].reduce(step, initialCluster());
  assert.equal(lost.leader, null);
  assert.equal(lost.committed, 4);
  const original = structuredClone(lost);
  assert.deepEqual(step(lost, "write"), original);
  const recovered = step(lost, "restore");
  assert.equal(recovered.term, 3);
  assert.deepEqual(step(recovered, "write").logs, [5, 5, 5]);
  assert.deepEqual(step(recovered, "reset"), initialCluster());
});

test("a leader always has a majority and a current log across action sequences", () => {
  function check(state, depth) {
    const majority = state.online.filter(Boolean).length >= 2;
    assert.equal(state.leader !== null, majority);
    if (majority) {
      assert.ok(state.online[state.leader]);
      assert.equal(state.logs[state.leader], state.committed);
    }
    assert.ok(state.logs.filter((n) => n === state.committed).length >= 2);
    if (depth > 0)
      for (const action of ["write", "fail", "restore"]) check(step(state, action), depth - 1);
  }
  check(initialCluster(), 7);
});
