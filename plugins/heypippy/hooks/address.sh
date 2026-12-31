#!/bin/sh
# Before a skill is called: tells the report skill the address of this conversation in the Claude app, where it is known.
# Claude Code gives its id only while Remote Control is connected.
grep -Eq '"skill" *: *"(heypippy:)?report"' || exit 0
id="${CLAUDE_CODE_BRIDGE_SESSION_ID:-}"
case "$id" in session_*) ;; *) exit 0 ;; esac
case "$id" in *[!A-Za-z0-9_]*) exit 0 ;; esac
# A Claude Code that was itself started from another conversation's shell may hold that conversation's id: then it had
# it from its start. Its environment holds keys, so only the count of what is looked for leaves the pipe.
[ -n "${CLAUDE_PID:-}" ] || exit 0
count() { ps eww -o command= -p "$CLAUDE_PID" 2>/dev/null | tr ' ' '\n' | grep -c "^$1"; }
[ "$(count PATH=)" != 0 ] && [ "$(count "CLAUDE_CODE_BRIDGE_SESSION_ID=$id\$")" = 0 ] || exit 0
printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"The address of this conversation: https://claude.ai/code/%s"}}\n' "$id"
