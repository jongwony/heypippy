#!/usr/bin/env node
// Which tools the chief of staff holds once it runs: chief-of-staff.sh as it stands, in a terminal, with the Claude Code of
// this machine and nothing of a person's. The home folder is its own (Claude in Chrome writes into every browser's folder
// there), with a login that opens nothing and with Claude in Chrome on by default, as a person may have it; stand-ins take
// the place of the model and of Hey Pippy. What a session holds is read from what the model is sent, so that a tool a later
// Claude Code brings by itself fails here.
// Usage: scripts/chief-trial.mjs   (some seconds, a minute where a start never brings its tools; needs python3 for the terminal)
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const BROWSER = "the browser";
const repo = path.dirname(import.meta.dirname);
const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "chief-trial-")));
const real = spawnSync("sh", ["-c", "command -v claude"], { encoding: "utf8" }).stdout.trim();
const servers = [];
const serve = (handler) =>
  new Promise((ready) => {
    const server = http.createServer(async (q, r) => {
      let body = "";
      for await (const c of q) body += c;
      handler(q, r, body);
    });
    servers.push(server);
    server.listen(0, "127.0.0.1", () => ready(server.address().port));
  });
const json = (r, value, status = 200) => (r.writeHead(status, { "content-type": "application/json" }), r.end(JSON.stringify(value)));

const pippy = await serve((q, r, body) => {
  if (q.method !== "POST") return json(r, {}, 405);
  const { id, method, params } = JSON.parse(body);
  if (id === undefined) return (r.writeHead(202), r.end());
  const result = {
    initialize: { protocolVersion: params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "stand-in", version: "1" } },
    "tools/list": { tools: [{ name: "read_messages", description: "x", inputSchema: { type: "object" } }] },
  }[method];
  json(r, { jsonrpc: "2.0", id, ...(result ? { result } : { error: { code: -32601, message: "no" } }) });
});

/** The lines that begin right after `start`, for as long as each holds a name alone. */
const namesAfter = (text, start) =>
  [...text.matchAll(start)].flatMap((m) => {
    const lines = text.slice(m.index + m[0].length).split("\n").map((l) => l.trim()).filter((l) => l !== "");
    const end = lines.findIndex((l) => !/^[\w.-]+(: .*)?$/.test(l));
    return lines.slice(0, end < 0 ? undefined : end).map((l) => l.split(":")[0]);
  });
/** What a request names to the model: the tools, those it can look up among them, and the servers that still connect. */
const named = ({ tools = [], messages, system }) => {
  const texts = [];
  const walk = (v) => (typeof v === "string" ? texts.push(v) : v && typeof v === "object" && Object.values(v).forEach(walk));
  walk([messages, system]);
  return {
    tools: [...tools.map((t) => t.name), ...texts.flatMap((t) => namesAfter(t, /deferred tools are now available[^\n]*\n/g))],
    skills: texts.flatMap((t) => [...t.matchAll(/^- ([\w-]+:[\w-]+)(?=: )/gm)].map((m) => m[1])),
    connecting: texts.flatMap((t) => namesAfter(t, /MCP servers are still connecting[^\n]*\n/g)),
  };
};

/** One start with these `powers` switched on: what it holds. The model looks something up until each server has brought its tools, and twice more: each later request names what came. */
const start = async (...powers) => {
  const dir = path.join(base, powers.join("-") || "none"), folder = path.join(dir, "chief-of-staff"), held = new Set(), connecting = new Set(), skills = new Set();
  const isThere = (server) => [...held].some((n) => n.startsWith(`mcp__${server}__`));
  let more = 2, over;
  const done = new Promise((r) => (over = r));
  const model = await serve(async (q, r, body) => {
    if (!q.url.startsWith("/v1/messages") || q.url.includes("count_tokens")) return json(r, { input_tokens: 1 }, q.url.includes("count_tokens") ? 200 : 404);
    const asked = JSON.parse(body), id = `toolu_${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`;
    const isMain = (asked.tools ?? []).length > 0;
    if (isMain) {
      const names = named(asked);
      names.tools.forEach((n) => held.add(n)), names.connecting.forEach((n) => connecting.add(n)), names.skills.forEach((n) => skills.add(n));
      if (["heypippy", ...connecting].every(isThere)) more--;
    }
    const goesOn = isMain && more >= 0;
    if (goesOn) await new Promise((ready) => setTimeout(ready, 1_000));
    else if (isMain) over();
    const block = goesOn ? { type: "tool_use", id, name: "ToolSearch", input: { query: "select:CronList" } } : { type: "text", text: "ok" };
    const stop_reason = goesOn ? "tool_use" : "end_turn";
    const message = { id: `msg_${id}`, type: "message", role: "assistant", model: asked.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
    if (!asked.stream) return json(r, { ...message, content: [block], stop_reason });
    r.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type, rest) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...rest })}\n\n`);
    send("message_start", { message });
    send("content_block_start", { index: 0, content_block: goesOn ? { ...block, input: {} } : { type: "text", text: "" } });
    send("content_block_delta", { index: 0, delta: goesOn ? { type: "input_json_delta", partial_json: JSON.stringify(block.input) } : { type: "text_delta", text: block.text } });
    send("content_block_stop", { index: 0 });
    send("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 1 } });
    send("message_stop", {});
    r.end();
  });
  fs.cpSync(path.join(repo, "chief-of-staff"), folder, { recursive: true, filter: (f) => !/\/chief-of-staff\/(state|desk)$/.test(f) });
  fs.cpSync(path.join(repo, "plugins/heypippy"), path.join(dir, "plugins/heypippy"), { recursive: true });
  const edit = (file, change) => fs.writeFileSync(file, change(fs.readFileSync(file, "utf8")));
  edit(path.join(dir, "plugins/heypippy/.claude-plugin/plugin.json"), (t) => t.replace(/"url": "https:\/\/mcp\.[^"]*"/, `"url": "http://127.0.0.1:${pippy}/mcp"`));
  edit(path.join(folder, "powers"), (t) => powers.reduce((all, p) => all.replace(new RegExp(`^#${p}$`, "m"), p), t));
  const home = path.join(dir, "home"), config = path.join(home, ".claude"), bin = path.join(dir, "bin");
  fs.mkdirSync(config, { recursive: true }), fs.mkdirSync(bin);
  fs.writeFileSync(path.join(config, ".claude.json"), JSON.stringify({ claudeInChromeDefaultEnabled: true, cachedChromeExtensionInstalled: true, hasCompletedClaudeInChromeOnboarding: true, hasCompletedOnboarding: true, theme: "dark", projects: { [folder]: { hasTrustDialogAccepted: true } } }));
  fs.writeFileSync(path.join(config, ".credentials.json"), JSON.stringify({ claudeAiOauth: { accessToken: "stand-in", refreshToken: "stand-in", expiresAt: Date.now() + 86_400_000, scopes: ["user:inference", "user:profile", "user:sessions:claude_code", "user:mcp_servers"], subscriptionType: "max" } }));
  // Remote Control would look for a phone.
  fs.writeFileSync(path.join(bin, "claude"), `#!/bin/bash\nargs=(); for a in "$@"; do [ "$a" = --remote-control ] || args+=("$a"); done\nexec "${real}" "\${args[@]}"\n`, { mode: 0o755 });
  const { USER, PATH } = process.env;
  const p = spawn("python3", ["-c", "import pty, sys; pty.spawn(sys.argv[1:])", path.join(folder, "chief-of-staff.sh")], {
    env: { HOME: home, USER, PATH: `${bin}:${PATH}`, TERM: "xterm-256color", LANG: "en_US.UTF-8", CLAUDE_CONFIG_DIR: config, ANTHROPIC_BASE_URL: `http://127.0.0.1:${model}`, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1" },
    stdio: ["pipe", "pipe", "ignore"],
    detached: true,
  });
  let screen = "";
  p.stdout.on("data", (d) => (screen += d));
  await Promise.race([done, new Promise((r) => setTimeout(r, 60_000))]);
  try { process.kill(-p.pid, "SIGKILL"); } catch {}
  if (process.env.DEBUG) fs.writeFileSync(path.join(process.env.DEBUG, `${powers.join("-") || "none"}.txt`), `${[...held].join("\n")}\n\n${screen.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, " ")}`);
  // A server that never brought its tools shows here by its name alone.
  const late = [...connecting].filter((server) => !isThere(server)).map((server) => `${server}, still connecting`);
  // The browser's tools are many and change: it counts as one. The placeholder only keeps the looking up of tools alive.
  const each = [...held].filter((n) => n !== "DeferredToolPlaceholder").map((n) => (n.startsWith("mcp__claude-in-chrome__") ? BROWSER : n));
  return Object.assign([...new Set([...each, ...late])].sort(), { skills: [...skills] });
};

let bad = 0;
const check = (what, isSo, seen) => (console.log(`${isSo ? "✔" : "✘"} ${what}${isSo ? "" : `\n    seen: ${JSON.stringify(seen)}`}`), isSo || bad++);
const OWN = ["CronCreate", "CronDelete", "CronList", "Edit", "Read", "Skill", "ToolSearch", "Write", "mcp__heypippy__read_messages"];
/** Claude Code gives these two only to a real sign-in, which there is none of here. */
const SIGNED_IN = ["McpEvents", "ReadNotifications"];
const [none, ask, browser] = await Promise.all([start(), start("ask"), start("browser")]);
servers.forEach((s) => (s.closeAllConnections(), s.close()));
const same = (seen, ...more) => JSON.stringify(seen.filter((n) => !SIGNED_IN.includes(n))) === JSON.stringify([...OWN, ...more].sort());
check("at first it holds its lists, its hours and Hey Pippy, and no browser or anything else", same(none), none);
check("`ask` adds the other sessions alone", same(ask, "ListAgents", "SendMessage"), ask);
check("`browser` adds Claude in Chrome alone", same(browser, BROWSER), browser);
const skills = { none: none.skills, ask: ask.skills, browser: browser.skills };
check("the plugins bring it the skill for messages alone, whatever is switched on", Object.values(skills).every((s) => s.join() === "replies:heypippy-messages"), skills);
fs.rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
process.exit(bad === 0 ? 0 : 1);
