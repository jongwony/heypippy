import { test } from "node:test";
import assert from "node:assert/strict";

import { BOT, TARGETS, TRIAL, run } from "./watch.mjs";

const HEALTH = TARGETS[0].url, HOME = TARGETS[2].url;
const json = (status, body) => ({ status, json: async () => body });
const well = { [HEALTH]: json(200, { ok: true, faults: [] }) };

/** A pull request in memory and a server whose answers `at` sets by address; `healed` is set in as the run waits. */
const world = () => {
  const w = { at: { ...well }, healed: null, waits: 0, all: [], failOn: null, locked: true, mailed: [] };
  /** What was told: every comment of the watch but the one that keeps its state. */
  Object.defineProperty(w, "comments", { get: () => w.all.filter((c) => c.user.login === BOT && !c.body.includes("<!-- watch")).map((c) => c.body) });
  const told = (tells, trial) =>
    run({
      tells,
      mail: (lines) => w.mailed.push(lines.join(" ")),
      trial,
      owner: "someone",
      thread: 10,
      fetch: async (url) => {
        const a = w.at[url] ?? json(200, {});
        if (a === "lost") throw new Error("no route");
        return a;
      },
      pause: async () => {
        w.waits++;
        if (w.healed) w.at = w.healed;
      },
      github: async (method, path, b) => {
        if (w.failOn === method) throw new Error(`GitHub ${method}: 502`);
        if (path === "/issues/10/lock") return (w.locked = method === "PUT"), null;
        assert.ok(method === "GET" || !w.locked, "GitHub takes no word where the lock is closed");
        if (method === "PATCH") return Object.assign(w.all.find((c) => path === `/issues/comments/${c.id}`), b);
        assert.equal(path.split("?")[0], "/issues/10/comments");
        if (method === "GET") return w.all.slice(0, 100);
        return w.all.push({ id: w.all.length + 1, user: { login: BOT }, ...b }), w.all.at(-1);
      },
    });
  /** The two workflows one after the other. */
  w.go = async (trial) => [...(await told("fault", trial)), ...(trial ? [] : await told("end"))];
  w.told = told;
  return w;
};

test("a server that is well leaves the one comment that keeps the state, however often it is asked", async () => {
  const w = world();
  for (let i = 0; i < 3; i++) assert.deepEqual(await w.go(), []);
  assert.deepEqual([w.all.length, w.comments.length, w.waits], [1, 0, 0]);
});

test("a fault is told once in words, stays silent while it lasts, and its end is told once", async () => {
  const w = world();
  w.at[HEALTH] = json(503, { ok: false, faults: ["paused", "late"] });
  await w.go();
  w.at[HEALTH] = json(503, { ok: false, faults: ["paused"] });
  await w.go();
  assert.deepEqual(w.comments, ["@someone\n\n알림 서버: 고장. 알림 발송이 멈춤, 깨워야 할 계정이 밀림."]);
  w.at = { ...well };
  await w.go();
  await w.go();
  assert.equal(w.comments.length, 2);
  assert.match(w.comments[1], /알림 서버: 다시 정상입니다/);
  assert.deepEqual(w.mailed, ["알림 서버: 고장. 알림 발송이 멈춤, 깨워야 할 계정이 밀림.", "알림 서버: 다시 정상입니다."]);
});

test("a trial tells a fault that says it is none, and the next run its end", async () => {
  const w = world();
  w.at[TRIAL.url] = json(404, {});
  await w.go(true);
  await w.go();
  await w.go();
  assert.deepEqual(w.comments.map((c) => c.split("\n\n")[1]), ["시험(진짜 고장이 아닙니다): 고장. 답이 404.", "시험(진짜 고장이 아닙니다): 다시 정상입니다."]);
});

test("the workflow of faults tells no end, the one of ends tells no fault and asks nothing while none stands", async () => {
  const w = world();
  w.at[HEALTH] = "lost";
  assert.deepEqual(await w.told("end"), []);
  assert.deepEqual([w.all.length, w.waits], [0, 0]);
  assert.deepEqual(await w.told("fault"), ["알림 서버: 고장. 답이 없음."]);
  w.at = { ...well };
  assert.deepEqual(await w.told("fault"), []);
  w.at[HOME] = json(500, {});
  assert.deepEqual(await w.told("end"), ["알림 서버: 다시 정상입니다."]);
  assert.deepEqual(await w.told("fault"), ["홈페이지: 고장. 답이 500."]);
});

test("what is well again at the second look is not told", async () => {
  const w = world();
  w.at[HEALTH] = "lost";
  w.healed = { ...well };
  assert.deepEqual(await w.go(), []);
  assert.deepEqual([w.waits, w.comments.length], [1, 0]);
});

test("a fault of the home page hides none of the alert server that comes later", async () => {
  const w = world();
  w.at[HOME] = json(500, {});
  await w.go();
  w.at[HEALTH] = "lost";
  await w.go();
  w.at[HOME] = json(200, {});
  await w.go();
  assert.deepEqual(w.comments.map((c) => c.split("\n\n")[1]), ["홈페이지: 고장. 답이 500.", "알림 서버: 고장. 답이 없음.", "홈페이지: 다시 정상입니다."]);
});

test("an answer that is no JSON, or a fault this watch does not know, is told by its status", async () => {
  for (const body of [{ faults: ["later"] }, null]) {
    const w = world();
    w.at[HEALTH] = json(503, body);
    await w.go();
    assert.match(w.comments[0], /답이 503\.$/);
  }
});

test("a run that dies before it kept what it told tells it again, and one that could not tell keeps nothing", async () => {
  const w = world();
  await w.go();
  w.at[HEALTH] = "lost";
  w.failOn = "PATCH";
  await assert.rejects(w.go());
  assert.equal(w.mailed.length, 1, "what could not be kept is mailed all the same");
  w.failOn = "POST";
  await assert.rejects(w.go());
  assert.ok(w.locked, "a run that failed closes the lock again");
  w.failOn = null;
  await w.go();
  await w.go();
  assert.equal(w.comments.length, 2);
  assert.ok(w.locked);
});

test("a comment of somebody else that looks like the state is not read, and the state is found under a hundred words told since", async () => {
  const w = world();
  w.all.push({ id: 1, user: { login: "someone-else" }, body: '<!-- watch {"알림 서버":"x"} -->' });
  w.at[HEALTH] = "lost";
  await w.go();
  assert.equal(w.comments.length, 1);
  for (let i = 0; i < 120; i++) w.all.push({ id: 100 + i, user: { login: BOT }, body: "told" });
  const before = w.all.length;
  await w.go();
  assert.equal(w.all.length, before);
  assert.equal(w.all[0].body, '<!-- watch {"알림 서버":"x"} -->');
});
