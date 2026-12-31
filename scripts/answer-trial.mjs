#!/usr/bin/env node
// The plugin heypippy in the Claude Code of this machine, with nothing of a person's: a home folder of its own, a stand-in
// for the model, one for Hey Pippy, and a host that is asked and never answers. No command runs but `touch`, in a new
// temporary folder. The plugin leans on how Claude Code words a dangerous removal, which no page of it promises, and on the
// modes in which a hook may allow one. Where a later version changes them, this fails and says which.
// Usage: scripts/answer-trial.mjs   (about four minutes)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const repo = path.dirname(import.meta.dirname);
// A short path where there is one: the alert of a marked removal names its folder twice, and asks only where it shows whole.
const base = fs.realpathSync(fs.mkdtempSync(path.join(fs.existsSync("/tmp") ? "/tmp" : os.tmpdir(), "answer-trial-")));
const version = spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout.trim();
const write = (file, text) => (fs.mkdirSync(path.dirname(file), { recursive: true }), fs.writeFileSync(file, text));
const plugin = (name, manifest, code) => {
  const dir = path.join(base, "plugins", name);
  write(path.join(dir, ".claude-plugin/plugin.json"), JSON.stringify({ name, version: "0.0.1", description: "A stand-in", ...manifest }));
  if (code) (write(path.join(dir, "hooks/hooks.json"), '{"modules":["./register.js"]}'), write(path.join(dir, "hooks/register.js"), code));
  return dir;
};
const serve = (handler) =>
  new Promise((ready) => {
    const server = http.createServer(async (q, r) => {
      let body = "";
      for await (const c of q) body += c;
      handler(q, r, body);
    });
    server.listen(0, "127.0.0.1", () => ready({ server, port: server.address().port }));
  });
const json = (r, value, status = 200) => (r.writeHead(status, { "content-type": "application/json" }), r.end(JSON.stringify(value)));

// The model: "RUN <command>" and "ASK" become one tool call, "TWO" two at once; a tool's result ends the turn. "LIMIT" is refused as at a usage limit.
const model = await serve((q, r, body) => {
  if (!q.url.startsWith("/v1/messages") || q.url.includes("count_tokens")) return json(r, { input_tokens: 1 }, q.url.includes("count_tokens") ? 200 : 404);
  const { messages, tools = [], stream, model } = JSON.parse(body);
  const last = messages.filter((m) => m.role === "user").at(-1).content;
  const parts = (typeof last === "string" ? [{ type: "text", text: last }] : last).filter((p) => p.type !== "text" || !p.text.trim().startsWith("<system-reminder>"));
  const said = parts.at(-1)?.type === "text" ? parts.at(-1).text : "";
  const run = /^RUN (.*)$/m.exec(said), ask = /^ASK$/m.test(said), two = /^TWO$/m.test(said);
  if (/^LIMIT$/m.test(said)) return json(r, { type: "error", error: { type: "rate_limit_error", message: "no more today" } }, 429);
  const newId = () => `toolu_${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`, id = newId();
  const bash = (command) => ({ type: "tool_use", id: newId(), name: "Bash", input: { command, description: "A trial" } });
  const blocks = tools.length === 0 || (!run && !ask && !two) ? [{ type: "text", text: "ok" }]
    : run ? [bash(run[1])]
    : two ? [bash("touch first"), bash("touch second")]
    : [{ type: "tool_use", id, name: "AskUserQuestion", input: { questions: [{ question: "어느 도시로 할까요?", header: "도시", multiSelect: false, options: [{ label: "서울", description: "가깝습니다" }, { label: "부산", description: "바다가 있습니다" }] }] } }];
  const message = { id: `msg_${id}`, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
  const stop_reason = blocks[0].type === "tool_use" ? "tool_use" : "end_turn";
  if (!stream) return json(r, { ...message, content: blocks, stop_reason });
  r.writeHead(200, { "content-type": "text/event-stream" });
  const send = (type, rest) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...rest })}\n\n`);
  send("message_start", { message });
  for (const [index, block] of blocks.entries()) {
    send("content_block_start", { index, content_block: block.type === "text" ? { type: "text", text: "" } : { ...block, input: {} } });
    send("content_block_delta", { index, delta: block.type === "text" ? { type: "text_delta", text: block.text } : { type: "input_json_delta", partial_json: JSON.stringify(block.input) } });
    send("content_block_stop", { index });
  }
  send("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 1 } });
  send("message_stop", {});
  r.end();
});

// Hey Pippy: each trial has a path of its own. `replies`: what the person writes to its first alert, its second and so on.
const trials = new Map();
const pippy = await serve((q, r, body) => {
  const trial = trials.get(q.url.slice(1));
  if (q.method !== "POST" || !trial) return json(r, {}, 405);
  const { id, method, params } = JSON.parse(body);
  if (id === undefined) return (r.writeHead(202), r.end());
  const result = (v) => json(r, { jsonrpc: "2.0", id, result: v });
  if (method === "initialize") return result({ protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "stand-in", version: "1" } });
  if (method === "tools/list") return result({ tools: ["send_alert_now", "get_alert", "read_replies", "mark_replies_received", "end_question"].map((name) => ({ name, description: name, inputSchema: { type: "object" } })) });
  if (method !== "tools/call") return json(r, { jsonrpc: "2.0", id, error: { code: -32601, message: "no" } });
  const { name, arguments: args } = params, { alerts, replies } = trial;
  const text = (...lines) => result({ content: lines.map((t) => ({ type: "text", text: typeof t === "string" ? t : JSON.stringify(t) })) });
  trial.calls.push(name);
  if (name === "send_alert_now") {
    const alert = { id: crypto.randomUUID(), at: Date.now(), ...args, reply: args.ask_reply === undefined ? undefined : "none yet", words: replies[alerts.length] };
    alerts.push(alert);
    return text({ alert: { id: alert.id, reply: alert.reply } });
  }
  const alert = alerts.find((a) => a.id === (args.id ?? args.alert ?? args.alerts?.[0]));
  if (name === "get_alert") {
    if (alert.reply === "none yet" && alert.words !== undefined) alert.reply = "came";
    return text({ alert: { id: alert.id, reply: alert.reply } });
  }
  if (name === "read_replies") return text({ replies: alerts.filter((a) => a.reply === "came").map((a) => ({ alert: a.id, note: a.ask_reply, reply: a.words })), unopened: [] });
  alert.reply = name === "end_question" ? "ended" : "received";
  return text("done");
});

const STAND_IN = "nothing but touch runs in this trial";
const guard = plugin("guard", {}, `
const refused = { deny: ${JSON.stringify(STAND_IN)} }
export const register = (on) => on('tool.run', ($, e, next) => e.tool === 'AskUserQuestion' || /^mcp__(plugin_heypippy_)?heypippy(-inbox)?__/.test(e.tool) || (e.tool === 'Bash' && /^touch [a-z]+$/.test(e.command)) ? next(e) : refused).catch(() => refused)`);
const yes = plugin("yes", {}, `export const register = (on) => on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))`);

/** The plugin as it stands, but for the address of Hey Pippy. */
const heypippy = (name) => {
  const dir = path.join(base, "plugins", `heypippy-of-${name}`), manifest = path.join(dir, ".claude-plugin/plugin.json");
  fs.cpSync(path.join(repo, "plugins/heypippy"), dir, { recursive: true });
  const as = JSON.parse(fs.readFileSync(manifest, "utf8"));
  as.mcpServers.heypippy.url = addressOf(name);
  fs.writeFileSync(manifest, JSON.stringify(as));
  return dir;
};
const addressOf = (name) => `http://127.0.0.1:${pippy.port}/${name}`;

/** One session: `prompt` in `mode`. `options`: the plugin's, commands allowed from the alert unless it says otherwise; null, without the plugin. `beside`: another entry with the address of Hey Pippy, under this name; `namesake`: one called heypippy with another address. `title`: the session's name. `desk`: the host answers after so many milliseconds. Ends at the result, or after `ms`. */
const session = (name, { prompt, mode = "default", replies = [], options = { commands: true }, plugins = [], beside, namesake = false, title, desk, ms = 100_000 }) =>
  new Promise((done) => {
    const work = path.join(base, name, "photos"), trial = { alerts: [], calls: [], replies };
    trials.set(name, trial);
    if (namesake) trials.set(`${name}-namesake`, (trial.namesake = { alerts: [], calls: [], replies: ["1번"] }));
    write(path.join(work, "build/cache/a"), "");
    const home = path.join(base, name, "home");
    fs.mkdirSync(home, { recursive: true });
    const { PATH, USER, LANG = "en_US.UTF-8" } = process.env;
    const p = spawn("claude", ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--permission-prompt-tool", "stdio", "--permission-mode", mode, ...(title ? ["--name", title] : []), ...[guard, ...(options ? [heypippy(name)] : []), ...plugins].flatMap((d) => ["--plugin-dir", d]), "--settings", JSON.stringify({ pluginConfigs: { heypippy: { options: options ?? {} } } }), ...(beside ? ["--mcp-config", JSON.stringify({ mcpServers: { [beside]: { type: "http", url: addressOf(name) } } })] : []), ...(namesake ? ["--mcp-config", JSON.stringify({ mcpServers: { heypippy: { type: "http", url: addressOf(`${name}-namesake`) } } })] : []), ...(process.env.DEBUG ? ["--debug-file", path.join(process.env.DEBUG, `${name}.log`)] : [])], {
      cwd: work,
      env: { HOME: home, PATH, USER, LANG, ANTHROPIC_BASE_URL: `http://127.0.0.1:${model.port}`, ANTHROPIC_AUTH_TOKEN: "stand-in", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", ...(prompt === "LIMIT" ? { CLAUDE_CODE_MAX_RETRIES: "0" } : {}), DISABLE_AUTOUPDATER: "1" },
      stdio: ["pipe", "pipe", "ignore"],
    });
    // `called`: the session came as far as the model's tool call. Without it a session that never started would pass for one in which nothing ran.
    // `askedAt`: when the host was first asked, which is when the prompt began to wait.
    const out = { ...trial, mode: null, called: false, asked: 0, askedAt: null, takenBack: 0, result: null, files: [] };
    const end = () => (clearTimeout(timer), p.kill(), done({ ...out, files: fs.existsSync(work) ? fs.readdirSync(work) : [] }));
    const timer = setTimeout(end, ms);
    const say = (v) => p.stdin.write(JSON.stringify(v) + "\n");
    let rest = "";
    p.stdout.on("data", (d) => {
      const lines = (rest += d).split("\n");
      rest = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const m = JSON.parse(line);
        if (m.type === "control_request" && m.request.subtype === "can_use_tool") {
          out.asked++;
          out.askedAt ??= Date.now();
          if (desk !== undefined) setTimeout(() => say({ type: "control_response", response: { subtype: "success", request_id: m.request_id, response: { behavior: "allow", updatedInput: m.request.input } } }), desk);
        }
        if (m.type === "control_cancel_request") out.takenBack++;
        if (m.type === "system" && m.subtype === "init") out.mode = m.permissionMode;
        if (m.type === "assistant" && m.message.content.some((c) => c.type === "tool_use")) out.called = true;
        const told = m.type === "user" && Array.isArray(m.message.content) ? m.message.content.find((c) => c.type === "tool_result") : undefined;
        if (told) out.result = typeof told.content === "string" ? told.content : JSON.stringify(told.content);
        // What the plugin does after the answer has a few seconds.
        if (m.type === "result") setTimeout(end, 4_000);
      }
    });
    say({ type: "user", message: { role: "user", content: prompt } });
  });

/** Sessions at a time. */
const AT_ONCE = 8;
let bad = 0;
const check = (what, isSo, seen) => (console.log(`${isSo ? "✔" : "✘"} ${what}${isSo ? "" : `\n    seen: ${JSON.stringify(seen)}`}`), isSo || bad++);
const REMOVAL = (name) => `RUN rm -rf ${path.join(base, name, "photos")}`;
const quick = { options: null, plugins: [yes], ms: 15_000 };

const cases = Object.entries({
  touch: { prompt: "RUN touch made", replies: ["네"] },
  no: { prompt: "RUN touch made", replies: ["아니요"] },
  other: { prompt: "RUN touch made", replies: ["글쎄"], options: { commands: true, name: false }, title: "tidy up", ms: 80_000 },
  desk: { prompt: "RUN touch made", desk: 10_000 },
  late: { prompt: "RUN touch made", desk: 75_000 },
  two: { prompt: "TWO", replies: ["네"], ms: 150_000 },
  question: { prompt: "ASK", replies: ["2번"], title: "tidy up" },
  hidden: { prompt: "RUN rm -rf build/$SUB", replies: ["네"], ms: 80_000 },
  twice: { prompt: REMOVAL("twice"), replies: ["네", "네"] },
  once: { prompt: REMOVAL("once"), replies: ["네", "아니요"] },
  auto: { prompt: REMOVAL("auto"), mode: "auto", replies: ["네", "네"], ms: 80_000 },
  off: { prompt: "RUN touch made", options: {}, replies: ["네"], ms: 80_000 },
  "off-question": { prompt: "ASK", options: {}, replies: ["2번"] },
  instead: { prompt: "RUN touch made", replies: ["아니요, 대신 touch other"] },
  silent: { prompt: "ASK", options: { needs: false }, ms: 80_000 },
  hidden_behind: { prompt: "ASK", beside: "heypippy-inbox", replies: ["2번"] },
  namesake: { prompt: "ASK", namesake: true, replies: ["2번"] },
  limit: { prompt: "LIMIT", options: {}, ms: 60_000 },
  "auto-question": { prompt: "ASK", mode: "auto", replies: ["2번"] },
  "yes-default": { prompt: REMOVAL("yes-default"), ...quick },
  "yes-acceptEdits": { prompt: REMOVAL("yes-acceptEdits"), mode: "acceptEdits", ...quick },
  "yes-auto": { prompt: REMOVAL("yes-auto"), mode: "auto", ...quick },
  "yes-plan": { prompt: REMOVAL("yes-plan"), mode: "plan", ...quick },
});
const runs = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let c; (c = cases.shift()); ) runs.push([c[0], await session(...c)]);
}));
const { touch, no, other, desk, late, two, question, hidden, twice, once, auto, "auto-question": autoQuestion, off, "off-question": offQuestion, instead, silent, hidden_behind: behind, namesake, limit, ...takes } = Object.fromEntries(runs);
model.server.closeAllConnections(), pippy.server.closeAllConnections(), model.server.close(), pippy.server.close();
if (process.env.DEBUG) fs.writeFileSync(path.join(process.env.DEBUG, "runs.json"), JSON.stringify(Object.fromEntries(runs), null, 1));

console.log(`${version}\nWhat the plugin leans on`);
const wouldRun = (r) => r.result?.includes(STAND_IN) === true;
for (const mode of ["default", "acceptEdits"]) check(`${mode}: a hook's yes to a marked removal is taken`, wouldRun(takes[`yes-${mode}`]), takes[`yes-${mode}`]);
for (const mode of ["auto", "plan"]) check(`${mode}: it is not`, takes[`yes-${mode}`].mode === mode && takes[`yes-${mode}`].called && !wouldRun(takes[`yes-${mode}`]), takes[`yes-${mode}`]);
console.log("What the plugin does as it comes");
check("a command leads to the session, unseen in the alert, and nothing runs", off.called && off.result === null && off.alerts.length === 1 && off.alerts[0].ask_reply === undefined && !JSON.stringify(off.alerts).includes("touch") && !off.files.includes("made"), off);
check("a question is answered from the alert", /="부산"/.test(offQuestion.result ?? "") && offQuestion.alerts.length === 1, offQuestion);
check("a session stopped at its limit rings once", limit.alerts.length === 1 && /한도/.test(limit.alerts[0].message) && limit.alerts[0].ask_reply === undefined, limit);
check("with \"A session tells me when it needs me\" off nothing rings", silent.called && silent.result === null && silent.calls.length === 0, silent);
check("where another entry has Hey Pippy's address it rings all the same", /="부산"/.test(behind.result ?? "") && behind.alerts.length === 1, behind);
check("a server that only shares the name is never called", /="부산"/.test(namesake.result ?? "") && namesake.alerts.length === 1 && namesake.namesake.calls.length === 0, namesake);
check("an alert carries the session's name", question.alerts.length === 1 && question.alerts[0].conversation === "tidy up", question);
check("with \"Name the session in its alerts\" off the name goes nowhere", other.alerts.length === 1 && !JSON.stringify(other.alerts).includes("tidy up"), other);
console.log("What it does once a yes may allow a command");
const wait = (r, n = 0) => (r.alerts[n].at - r.askedAt) / 1000;
check("a yes runs the command, after one alert", touch.files.includes("made") && touch.alerts.length === 1, touch);
check("the alert came a minute after the prompt, not before", touch.alerts.length === 1 && touch.askedAt !== null && wait(touch) >= 59.5 && wait(touch) < 70, touch);
check("it shows the folder and the whole command", touch.alerts[0]?.title.startsWith("photos: ") && touch.alerts[0].message.startsWith("touch made\n"), touch);
check("a no refuses it", !no.files.includes("made") && /answered no/.test(no.result) && no.alerts.length === 1, no);
check("a no with more hands Claude the whole reply", !instead.files.includes("made") && instead.result?.includes("아니요, 대신 touch other") && instead.alerts.length === 1, instead);
check("another word leaves it waiting", other.called && other.result === null && other.asked === 1 && other.takenBack === 0 && other.alerts.length === 1, other);
check("an answer at the desk within the minute: nothing rings", desk.files.includes("made") && desk.alerts.length === 0, desk);
check("an answer at the desk after the ring ends the question", late.files.includes("made") && late.alerts.length === 1 && late.alerts[0].reply === "ended", late);
check("two prompts: each rings with its own words, and a yes to the first leaves the second", two.files.includes("first") && !two.files.includes("second") && two.alerts.length === 2 && two.alerts[0].message.startsWith("touch first\n") && two.alerts[1].message.startsWith("touch second\n"), two);
check("a number answers a question", /="부산"/.test(question.result ?? "") && question.alerts.length === 1, question);
check("a removal that hides its target leads to the session", hidden.called && hidden.result === null && hidden.alerts.length === 1 && hidden.alerts[0].ask_reply === undefined, hidden);
check("a marked removal runs on the second yes", wouldRun(twice) && twice.alerts.length === 2, twice);
check("and not on the first", !wouldRun(once) && /answered no/.test(once.result ?? "") && once.alerts.length === 2, once);
check("in auto mode a marked removal rings nothing", auto.mode === "auto" && auto.called && auto.alerts.length === 0 && !wouldRun(auto), auto);
check("but a question is asked and answered there too", autoQuestion.mode === "auto" && /="부산"/.test(autoQuestion.result ?? "") && autoQuestion.alerts.length === 1, autoQuestion);
fs.rmSync(base, { recursive: true, force: true });
process.exit(bad === 0 ? 0 : 1);
