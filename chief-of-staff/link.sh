#!/bin/sh
# Before an alert is made: where it has no link, a tap on it opens this conversation in the Claude app.
# Claude Code gives the conversation's id only while Remote Control is connected.
jq -c --arg id "${CLAUDE_CODE_BRIDGE_SESSION_ID:-}" '
  if $id == "" or .tool_input.link then empty
  else {hookSpecificOutput: {hookEventName: "PreToolUse",
    updatedInput: (.tool_input + {link: "https://claude.ai/code/\($id)"})}} end'
