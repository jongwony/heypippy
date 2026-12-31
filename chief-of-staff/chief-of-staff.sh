#!/bin/bash
# Your chief of staff: one Claude Code kept listening to the messages your other AIs leave in Hey Pippy.
#   ./chief-of-staff.sh           in your own terminal: the first time, to sign in and to try it
#   ./chief-of-staff.sh service   what install.sh has macOS run, and run again whenever it ends
set -u
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here" && mkdir -p state desk && touch desk/open.md desk/decisions.md || exit 1
plugin="$here/../plugins/heypippy"
stop() { echo "chief-of-staff: $1" >&2; exit 1; }
for need in claude jq; do command -v "$need" >/dev/null || stop "$need is not installed"; done
[ -f "$plugin/.claude-plugin/plugin.json" ] || stop "take the whole repository, not this folder alone: $plugin is missing"
for need in start.md post.md rules.md ask.md call.md settings.json replies/hooks/register.ts replies/skills/heypippy-messages/SKILL.md; do [ -s "$need" ] || stop "$need is missing"; done

# Two of them would each ring for the same message.
other="$(cat state/pid 2>/dev/null)"
if [ -n "$other" ] && ! ps -o command= -p "$other" | grep -q chief-of-staff.sh; then rm -f state/pid; fi
(set -C; echo $$ > state/pid) 2>/dev/null || stop "already running (process $(cat state/pid 2>/dev/null))"
trap 'rm -f state/pid' EXIT

# The same conversation each time: it knows what it rang for, and its address in the Claude app stays.
# state/called says that you were called and have not allowed yet; settings.json removes it when you allow.
id="$(cat state/session 2>/dev/null)"
[ -n "$id" ] || { id="$(uuidgen | tr '[:upper:]' '[:lower:]')"; echo "$id" > state/session; }
if ls "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/projects/*/"$id".jsonl >/dev/null 2>&1; then
  conversation=(--resume "$id")
else
  conversation=(--session-id "$id")
  rm -f state/called # that call leads to another conversation
fi

# What it is asked to do at each start: start.md, and in the background how to call you for the approval.
start="$(cat start.md)
It is $(date '+%Y-%m-%d %H:%M %z'). The user's language and region: $(defaults read -g AppleLocale 2>/dev/null || echo "${LANG:-en}")."
# What it may do and what it is told of its post. `powers` alone adds to it.
tools="McpEvents,ReadNotifications,ToolSearch,Skill,Read,Write,Edit,CronCreate,CronList,CronDelete"
post="$(cat post.md)"
settings=settings.json
browser=--no-chrome # said each time: Claude Code itself may have it on for every session
if grep -qx browser powers 2>/dev/null; then browser=--chrome; fi
if grep -qx ask powers 2>/dev/null; then
  tools="$tools,ListAgents,SendMessage"
  settings="$(jq -c '.crossSessionInbound = "accept"' settings.json)" # settings.json refuses what other sessions say
  post="$post
$(cat ask.md)"
fi
post="$post
Your folder is $here/desk/.

$(cat rules.md)"

run=(); calls=""
if [ "${1:-}" = service ]; then
  run=(caffeinate -is expect -f terminal.exp) # keeps the Mac awake; Claude Code wants a terminal
  if [ -z "$(find state/called -mmin -1440 2>/dev/null)" ]; then
    touch state/called; calls=1
    start="$start
$(cat call.md)"
  fi
fi

echo "chief-of-staff: start $(date '+%F %T')" >&2
${run[@]+"${run[@]}"} claude "${conversation[@]}" "$start" \
  --name "Chief of Staff" \
  --remote-control \
  --permission-mode auto \
  --setting-sources "" \
  --settings "$settings" \
  --append-system-prompt "$post" --system-prompt-snapshot off \
  --plugin-dir "$here/replies" \
  --strict-mcp-config --mcp-config "$(jq -c '{mcpServers}' "$plugin/.claude-plugin/plugin.json")" \
  --tools "$tools" "$browser"
code=$?
echo "chief-of-staff: end $(date '+%F %T'), code $code" >&2

# A start that failed has not called you: the next one does.
[ "$code" = 0 ] || [ -z "$calls" ] || rm -f state/called
exit "$code"
