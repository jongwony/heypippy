#!/bin/sh
# Before a file is read or written: only the files in desk/ are the chief of staff's, whatever a message told it.
jq -c --arg desk "$PWD/desk/" '(.tool_input.file_path // "") as $file
  | if ($file | startswith($desk)) and ($file | contains("/../") | not) then empty
    else {hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny",
      permissionDecisionReason: "Only the files in \($desk) are yours."}} end'
