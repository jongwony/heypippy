---
name: evening-diary
description: Ask the user about their day by one alert of Hey Pippy (삐삐) in the evening, and write their diary from the line they reply in that notification. Use when their daily task runs the evening diary, and when they want to be asked about their day in the evening, at another hour, or no more.
allowed-tools: Bash("${CLAUDE_SKILL_DIR}/evening.sh" *), Bash(date *), mcp__plugin_heypippy_heypippy__read_replies, mcp__plugin_heypippy_heypippy__mark_replies_received, mcp__plugin_heypippy_heypippy__schedule_alert, mcp__plugin_heypippy_heypippy__cancel_alert, mcp__plugin_heypippy_heypippy__get_alert, mcp__plugin_heypippy_heypippy__list_alerts, mcp__plugin_heypippy_heypippy__suggest_moments, mcp__claude_ai_Hey_Pippy__read_replies, mcp__claude_ai_Hey_Pippy__mark_replies_received, mcp__claude_ai_Hey_Pippy__schedule_alert, mcp__claude_ai_Hey_Pippy__cancel_alert, mcp__claude_ai_Hey_Pippy__get_alert, mcp__claude_ai_Hey_Pippy__list_alerts, mcp__claude_ai_Hey_Pippy__suggest_moments
---

# The evening question

This runs once a day, in the morning, at the user's word or by a task of theirs. It writes what they replied last evening, and sets the one question of this evening. Take it that nobody is there to answer in such a run.

`evening` below is this command, with its first word in place of the dots; it keeps the record and decides when to ask:

`"${CLAUDE_SKILL_DIR}/evening.sh" "${user_config.folder}" …`

Each call of it is a Bash call of its own, written out just so. Joined to another command or put into a variable it would wait for a permission, and nobody is there to give one. The same holds for whatever else you look at: use Read and Glob, in the folder of the diary and in what the user has set to be read, and nowhere else. What the command does stands here, so its file need not be opened.

## The daily run

Do both parts, in this order.

### 1. What they replied

`read_replies`, to its last page. Yours are those whose `note` is `diary <day>`; leave any other unmarked. For each of yours:

1. Read what the reply is. More than one can hold.
   - **They want to be asked no more** ("그만", "stop"): stop, as below.
   - **They tell of a day**, if only in a word of how it was ("busy", "ok"): it is material for the `write-diary` skill, as what the user told, with nobody there to ask. It is the day of the note, unless their words name another. Of two days, each goes into its own day's file.
   - **It tells nothing of a day** ("not today", "later"): there is no entry.
   - **They ask for something else** (to send, buy, delete or remind): it is not done here and is no part of the entry. Say in your answer that it was asked and not done.
2. Write the entry by `write-diary`. The file may hold it already, from a run that ended early or from another reply: add only what it does not say yet.
3. The moments of the entry's day, as `write-diary` leads on to them; yesterday's wait for the paragraph below where it holds. The offset of a day that is not today is what `evening offset <day>` prints; ask no other command for it.
4. Whatever the reply was: `evening answered` with the day of its note, and only then `mark_replies_received` for that alert. An entry that could not be written: neither of the two. Give the reply's words in your answer, so that they are not lost, and tell of it in no other way: no alert, no message.

No reply: no entry, and no word of it to the user. What they have set to be read for good (${user_config.sources}), where that is more than what they name each time, goes through the `find-moments` skill for yesterday once, after the replies, whether they replied or not, together with yesterday's entry as one day.

### 2. This evening's question

1. `evening tonight ${user_config.evening}`. It says `none`: set no question, and go no other way to ask.
2. `schedule_alert` with exactly the values it printed, each as it is.
3. The answer leaves open whether the alert is set: the same call once more, and no more.
4. The alert is not set, by the answer or for want of the tool: `evening unasked <day>` for today, and say why. Ask in no other way, and set it in no other words.
   - None of their devices can take a reply: `cancel_alert` it as well. Replying needs a newer Hey Pippy app.
   - `schedule_alert` takes no `ask_reply`, or `read_replies` is missing: the user turns on 답장 읽기 (read replies) for this connection in the Hey Pippy app, under 설정 → AI 연결, and starts Claude Code again.

## To stop

`evening stop`, which prints the title of its questions. Then `list_alerts`: `cancel_alert` each alert of that title that shows a `reply` and is still to ring. Where one stays, or `cancel_alert` is not among your tools, say that it rings once more unless the user removes it in the Hey Pippy app.

## When the user speaks with you

- **They want the question**: `evening begin ko` where they write Korean, otherwise `evening begin en`, then part 2 for this evening. The evenings after it need `Run the evening diary.` said once a day, in the folder of the diary: tell them that they can say it to you each morning, or make it a task that runs every day at 07:00. Set that task up where you have a tool for tasks that stay after this conversation, and otherwise tell them how, in the Claude desktop app. They run it once by hand and allow for good what it asks. A task of theirs that looks for the moments of each day is no longer needed beside it: say so.
- **Another hour**: it is "Evening question" in `/config`. This evening's, where it is set already, stays.
- **No more**: stop, as above, and their daily task can go.
