#!/bin/bash
# Checks the scripts with a stand-in for Claude Code. It starts no session and touches nothing outside a temporary folder.
set -u
repo="$(cd "$(dirname "$0")/.." && pwd)"
t="$(mktemp -d)" || exit 1; trap 'rm -rf "$t"' EXIT
bad=0; ok() { if eval "$2"; then echo "✔ $1"; else echo "✘ $1"; bad=1; fi; }
mkdir -p "$t/bin" "$t/plugins" "$t/chief-of-staff" "$t/home" || exit 1
cp -R "$repo"/chief-of-staff/* "$t/chief-of-staff/"; rm -rf "$t"/chief-of-staff/{state,desk}; cp -R "$repo/plugins/heypippy" "$t/plugins/"
printf '#!/bin/bash\necho >> "$OUT.n"; printf "%%s\\n" "$@" > "$OUT"; sleep "${LAST:-0}"; exit "${CODE:-0}"\n' > "$t/bin/claude"
printf '#!/bin/bash\nwhile [ "$1" != claude ]; do shift; done; exec "$@"\n' > "$t/bin/caffeinate"
chmod +x "$t"/bin/* || exit 1; export PATH="$t/bin:$PATH" OUT="$t/out" HOME="$t/home"; unset CLAUDE_CONFIG_DIR
cd "$t/chief-of-staff" || exit 1
run() { ./chief-of-staff.sh "$@" 2>"$t/err"; }
called() { grep -q "listening needs their permission" "$OUT"; }
kept="$HOME/.claude/projects/folder" # where Claude Code keeps a conversation
after() { printf '%s' "$1" | sh -c "$(jq -r '.hooks.PostToolUse[0].hooks[0].command' settings.json)"; } # what settings.json runs after a call to McpEvents

run; id="$(cat state/session)"
ok "the first start opens a conversation of its own" 'grep -qx -- --session-id "$OUT" && grep -qx "$id" "$OUT"'
ok "in your own terminal it does not ring for the approval" '! called'
ok "Hey Pippy is the only server, at the address the plugin has" '[ "$(grep mcpServers "$OUT" | jq -r ".mcpServers|to_entries[]|.key+\" \"+.value.url")" = "heypippy $(jq -r .mcpServers.heypippy.url "$repo/plugins/heypippy/.claude-plugin/plugin.json")" ]'
own="McpEvents,ReadNotifications,ToolSearch,Skill,Read,Write,Edit,CronCreate,CronList,CronDelete"
ok "it has no tool for commands, the web or other sessions" 'grep -qx "$own" "$OUT" && ! grep -q "other Claude Code sessions that run" "$OUT"'
ok "nor a browser, whatever Claude Code has on by itself" 'grep -qx -- --no-chrome "$OUT" && ! grep -qx -- --chrome "$OUT"'
ok "it takes its own plugin alone, with the messages skill of heypippy and nothing else of it" '[ "$(grep -x -A1 -- --plugin-dir "$OUT" | grep / | sed "s,.*/,,")" = replies ] && [ "$(ls replies/skills)" = heypippy-messages ] && cmp -s replies/skills/heypippy-messages/SKILL.md "$repo/plugins/heypippy/skills/heypippy-messages/SKILL.md"'
# What it reaches in Claude Code, and in Hey Pippy: reading replies, and nothing that answers a question in the user's place.
reach="$(grep -o '\$\.[a-zA-Z.]*' replies/hooks/register.ts | sort -u | xargs)"
ok "the one that hears of replies reaches nothing else" '[ "$reach" = "\$.clock.after \$.clock.now \$.mcp.call \$.prompt.submit \$.session.info \$.turn.abort" ] && [ "$(grep -c "mcp.call(.heypippy., .read_replies.," replies/hooks/register.ts)" = 1 ] && ! grep -qE "allow.?:|behavior|decision" replies/hooks/register.ts'
ok "it is told its post and the rules" 'grep -q "^# Your post" "$OUT" && grep -q "^# The user.s rules" "$OUT"'
ok "it finds its two lists" '[ -f desk/open.md ] && [ -f desk/decisions.md ]'
ok "what its other sessions say does not reach it, and nothing of its own leaves this computer unasked" 'grep -qx settings.json "$OUT" && jq -e ".crossSessionInbound == \"refuse\" and .isolatePeerMachines == true" settings.json >/dev/null'
sed -i.bak 's/^#ask$/ask/' powers; run; ok "ask switched on adds the other sessions, and nothing else" 'grep -qx "$own,ListAgents,SendMessage" "$OUT" && grep -q "other Claude Code sessions that run" "$OUT"'
ok "and lets their answers in, with every other setting as it was" '[ "$(grep crossSessionInbound "$OUT" | jq -S .)" = "$(jq -S ".crossSessionInbound = \"accept\"" settings.json)" ]'; mv powers.bak powers
sed -i.bak 's/^#browser$/browser/' powers; run; ok "browser switched on adds the browser, and nothing else" 'grep -qx -- --chrome "$OUT" && ! grep -qx -- --no-chrome "$OUT" && grep -qx "$own" "$OUT" && grep -qx settings.json "$OUT"'; mv powers.bak powers
ok "nor for a page to publish, nor a connector of the Claude account" 'jq -e ".enableArtifact == false and .disableClaudeAiConnectors == true" settings.json >/dev/null'
ok "rules.md is read anew at every start" '[ "$(grep -x -A1 -- --system-prompt-snapshot "$OUT" | tail -1)" = off ]'
run; ok "a conversation Claude Code did not keep begins again under the same id" 'grep -qx -- --session-id "$OUT" && grep -qx "$id" "$OUT"'
mkdir -p "$kept" && touch "$kept/$id.jsonl"
run service; ok "one it kept is opened again" 'grep -qx -- --resume "$OUT" && grep -qx "$id" "$OUT"'
ok "in the background it rings for the approval" 'called'
perl -e 'utime time - 7200, time - 7200, "state/called"'; run service; ok "not again while that call is unanswered" '! called'
after '{"tool_input":{}}'; run service; ok "a look at the events is no answer" '! called'
after '{"tool_input":{"event":"message.waiting"}}'; run service; ok "again at the start after you allowed" 'called'
touch -t 202001010000 state/called; run service; ok "again when a call is a day old" 'called'
after '{"tool_input":{"event":"message.waiting"}}'; CODE=1 run service; run service; ok "a start that failed has not called, so the next one does" 'called'
ok "a failed start keeps the conversation" '[ "$(cat state/session)" = "$id" ]'
rm "$kept/$id.jsonl"; run service; ok "a new conversation calls again: the call before leads to the old one" 'called'
ok "it ends with Claude Code's code" 'CODE=3 run; [ $? = 3 ]'
for file in start.md post.md rules.md; do mv "$file" away; : > "$OUT.n"; ok "without $file it does not start" '! run && [ ! -s "$OUT.n" ]'; mv away "$file"; done
if command -v expect >/dev/null; then
  ok "its terminal ends with the command's code" 'expect -f terminal.exp sh -c "exit 3"; [ $? = 3 ]'
  ok "and with a failure when the command was killed" '! expect -f terminal.exp sh -c "kill -TERM \$\$"'
fi
LAST=3 run & sleep 1; run; ok "a second one does not start" 'grep -q "already running" "$t/err"'; wait
: > "$OUT.n"; LAST=2 run & LAST=2 run; wait; ok "nor when both start in the same moment" '[ "$(grep -c "" "$OUT.n")" = 1 ]'
echo 99999999 > state/pid; : > "$OUT.n"; run; ok "one that died does not bar the next" '[ -s "$OUT.n" ]'
link() { printf '%s' "$1" | CLAUDE_CODE_BRIDGE_SESSION_ID="$2" ./link.sh; }
ok "an alert without a link leads to the conversation" '[ "$(link "{\"tool_input\":{\"title\":\"a\"}}" session_x | jq -c .hookSpecificOutput.updatedInput)" = "{\"title\":\"a\",\"link\":\"https://claude.ai/code/session_x\"}" ]'
ok "an alert with a link keeps it" '[ -z "$(link "{\"tool_input\":{\"link\":\"https://example.com\"}}" session_x)" ]'
ok "without Remote Control nothing is added" '[ -z "$(link "{\"tool_input\":{}}" "")" ]'
# macOS's own tools for the background are missing elsewhere, and a stand-in takes launchctl's place here.
if command -v plutil >/dev/null; then
  printf '#!/bin/bash\necho "$@" >> "%s"\n' "$t/launchctl" > "$t/bin/launchctl"; chmod +x "$t/bin/launchctl"
  job="$t/mac/Library/LaunchAgents/com.heypippy.chief-of-staff.plist"
  install() { HOME="$t/mac" ./install.sh "$@" >/dev/null 2>&1; }
  rm -f state/session
  ok "it is not put in place before the first start, and one that runs is left alone" '! install && [ ! -e "$job" ] && [ ! -e "$t/launchctl" ]'
  echo x > state/session
  ok "nor with a word it does not know" '! install away && [ ! -e "$t/launchctl" ]'
  touch state/called
  ok "put in place, macOS starts the service and starts it again, and that start calls" 'install && [ ! -e state/called ] && [ "$(plutil -convert json -o - "$job" | jq -c "[.ProgramArguments[1], .RunAtLoad, .KeepAlive]")" = "[\"service\",true,true]" ] && grep -q "^bootstrap" "$t/launchctl"'
  ok "taken away, nothing is left" 'install remove && [ ! -e "$job" ]'
fi
desk() { printf '{"tool_input":{"file_path":"%s"}}' "$1" | ./only-desk.sh | jq -r .hookSpecificOutput.permissionDecision; }
ok "a file in desk/ is its own" '[ -z "$(desk "$PWD/desk/open.md")" ]'
for file in "$PWD/rules.md" "$PWD/powers" "$PWD/desk/../powers" "$PWD/desk" "desk/open.md" "/etc/hosts" ""; do ok "refused: ${file:-no name at all}" '[ "$(desk "$file")" = deny ]'; done
exit "$bad"
