// The watch outside the server: asks its public addresses and tells the owner once as one stops answering well and
// once as it is well again. GitHub mails its owner a run that failed: the name of the workflow is the mail's subject,
// the names of the jobs its text. So two workflows run this, one for each word, and each ends red when it tells:
// ../workflows/watch.yml a fault, ../workflows/watch-end.yml its end. It writes the same into the pull request that
// brought it here, for this repository takes no issues: what was told last stands in its first comment there, which it
// edits. That pull request is locked, for others, and GitHub refuses the watch there too: it opens the lock for as long
// as it writes.
import { appendFileSync } from "node:fs";

/** What each address has to answer: a status, and for /v1/health what its faults mean. */
export const TARGETS = [
  { name: "알림 서버", url: "https://api.heypippy.com/v1/health", status: 200, faults: { store: "데이터베이스가 답하지 않음", minute: "매분 점검이 끝나지 않음", paused: "알림 발송이 멈춤", late: "깨워야 할 계정이 밀림", missed: "최근 알림이 아무에게도 닿지 않음" } },
  { name: "AI 연결 서버", url: "https://mcp.heypippy.com/.well-known/oauth-authorization-server", status: 200 },
  { name: "홈페이지", url: "https://heypippy.com/", status: 200 },
  // The watch with a better clock than GitHub's, which mails by itself: here it is asked whether it still goes.
  { name: "2분마다 도는 감시", url: "https://watch.heypippy.com/", status: 200, faults: { look: "10분 넘게 확인하지 않음", mail: "메일을 보내지 못함", store: "기억한 것을 읽지 못함" } },
];

/** An address that is wrong on purpose: a run by hand with `trial` on tells it as a fault, and the next run without it as mended. */
export const TRIAL = { name: "시험(진짜 고장이 아닙니다)", url: "https://heypippy.com/watch-trial", status: 200 };

const STATE = /<!-- watch (\{.*?\}) -->/;

/** Null where the target answers well, else what is wrong in a few words. It never throws. */
export const ask = async (target, fetch, word) => {
  try {
    const r = await fetch(target.url + (target === TARGETS[0] && word ? `?watch=${word}` : ""), { signal: AbortSignal.timeout(20_000), redirect: "manual" });
    if (r.status === target.status) return null;
    const faults = target.faults ? await r.json().then((b) => b?.faults, () => null) : null;
    const words = Array.isArray(faults) ? faults.map((f) => target.faults[f]).filter(Boolean) : [];
    return words.length > 0 ? words.join(", ") : `답이 ${r.status}`;
  } catch {
    return "답이 없음";
  }
};

/** What is wrong with each target that answers badly twice, `pause` apart. */
export const look = async ({ fetch, pause, word, trial = false }) => {
  const targets = trial ? [...TARGETS, TRIAL] : TARGETS;
  const first = await Promise.all(targets.map((t) => ask(t, fetch, word)));
  if (first.every((w) => w === null)) return {};
  await pause();
  const again = await Promise.all(targets.map((t, i) => (first[i] === null ? null : ask(t, fetch, word))));
  return Object.fromEntries(targets.flatMap((t, i) => (again[i] === null ? [] : [[t.name, again[i]]])));
};

/** What a run tells on the way from `was` to `is`, both by target name, and what it then keeps. A fault that only changed its words is not told again. */
const TELLS = {
  fault: (was, is) => ({ lines: Object.keys(is).filter((n) => !(n in was)).map((n) => `${n}: 고장. ${is[n]}.`), state: { ...is, ...was } }),
  end: (was, is) => ({ lines: Object.keys(was).filter((n) => !(n in is)).map((n) => `${n}: 다시 정상입니다.`), state: Object.fromEntries(Object.entries(was).filter(([n]) => n in is)) }),
};

const kept = (state) =>
  `GitHub가 10분마다 삐삐 서버를 바깥에서 확인합니다. GitHub가 바쁘면 늦거나 건너뜁니다. 고장이 나면 한 번, 나으면 한 번 여기에 글을 답니다. 이 글은 지우거나 고치지 마세요.\n\n<!-- watch ${JSON.stringify(state)} -->`;

/** Who writes the comments: the state is taken from nobody else's. */
export const BOT = "github-actions[bot]";

/** One run, which `tells` a "fault" or an "end". `github(method, path, body)` calls the repository's REST API and gives its JSON; `thread` is the pull request's number; `owner` is named in each comment; `word` marks the visit for the server; `mail(lines)` has the lines mailed. */
export const run = async ({ tells, fetch, pause, github, thread, owner, word, trial, mail }) => {
  // The oldest come first, so the one that keeps the state is on the first page however many follow.
  const writes = async (work) => {
    await github("DELETE", `/issues/${thread}/lock`);
    try {
      return await work();
    } finally {
      await github("PUT", `/issues/${thread}/lock`);
    }
  };
  const comments = await github("GET", `/issues/${thread}/comments?per_page=100`);
  const own = comments.find((c) => c.user?.login === BOT && STATE.test(c.body ?? "")) ?? (tells === "end" ? null : await writes(() => github("POST", `/issues/${thread}/comments`, { body: kept({}) })));
  const was = own ? JSON.parse(STATE.exec(own.body)[1]) : {};
  if (tells === "end" && Object.keys(was).length === 0) return [];
  const { lines, state } = TELLS[tells](was, await look({ fetch, pause, word, trial }));
  if (lines.length === 0) return [];
  return writes(async () => {
    // The mail first: a run that dies before it kept the change tells it twice, never not at all.
    mail(lines);
    await github("POST", `/issues/${thread}/comments`, { body: `@${owner}\n\n${lines.join("\n\n")}` });
    await github("PATCH", `/issues/comments/${own.id}`, { body: kept(state) });
    return lines;
  });
};

if (process.argv[1] === import.meta.filename) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_REPOSITORY_OWNER, WATCH_WORD, WATCH_THREAD, WATCH_TRIAL, WATCH_TELLS, GITHUB_OUTPUT } = process.env;
  const github = async (method, path, b) => {
    const r = await globalThis.fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}${path}`, {
      method,
      headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: "application/vnd.github+json" },
      ...(b === undefined ? {} : { body: JSON.stringify(b) }),
    });
    if (!r.ok) throw new Error(`GitHub ${method} ${path.split("?")[0]}: ${r.status}`);
    return r.status === 204 ? null : r.json();
  };
  const told = await run({ tells: WATCH_TELLS, fetch: globalThis.fetch, pause: () => new Promise((r) => setTimeout(r, 150_000)), github, thread: WATCH_THREAD, owner: GITHUB_REPOSITORY_OWNER, word: WATCH_WORD, trial: WATCH_TRIAL === "true", mail: (lines) => appendFileSync(GITHUB_OUTPUT, `told=${lines.join(" ")}\n`) });
  console.log(told.length === 0 ? "nothing changed" : told.join("\n"));
}
