# It calls you, and you answer from the alert

[한국어](README.ko.md)

It needs Claude Code 2.1.358 or later and version 0.3.0 or later of the Hey Pippy app. If you sign in to Claude Code with a Team or Enterprise plan, or your organization manages this computer, only a part works: Claude still reports that it is stuck or done, but questions, permissions and stops do not ring, and nothing is answered from an alert. That is from Claude Code's documentation: it was not tried with these plans.

You gave Claude Code some work and left. When it needs you, Hey Pippy rings once. Hold the alert, reply, and the work goes on.

1. In the terminal:
   ```
   claude plugin install heypippy --marketplace jongwony/heypippy
   ```
2. In Claude Code: `/mcp` → heypippy → **Authenticate**. Your browser opens.
3. In the Hey Pippy app: **설정 → AI 연결 → AI 연결하기 → Claude Code** (Settings → AI connections → Connect an AI). Skip the steps that add the address, the plugin has done that, and tap **승인 화면이 열렸으면 코드 만들기** (Make a code once the approval page is open). Leave **알림 보내기·읽기** (send and read alerts) on, tap **코드 만들기** (make a code), type the code in the browser, leave the reading of your replies on, and press **연결** (Connect).
4. Say to Claude Code, so that it need not ask you while you are away:
   ```
   Add "Skill(heypippy:report)" to permissions.allow in my user settings.
   ```
5. Start Claude Code again, and try it. Then lock your phone and wait a minute:
   ```
   Ask me with AskUserQuestion which of two cities I like better.
   ```

**Is Hey Pippy a connector of your Claude account already?** Then you can leave 2 and 3 out: as long as the plugin is not signed in, it uses that connection. In the app, under **설정 → AI 연결** (Settings → AI connections), see that this connection may send alerts and read your replies. VS Code and `claude -p` use the connector even when the plugin is signed in.

## When it rings

- **A question** that nobody answered for a minute. Reply with the number, or in your own words. Several questions asked at once are answered in the session, and the alert says so.
- **A permission** that nobody gave for a minute. The alert leads to the session, where you allow it or not. [You can also allow it from the alert](#allow-commands-from-the-alert).
- **Stuck, or something for you to decide.** Claude says which work it is, what you have to do and by when. This is for a background session, or when you said that you are leaving.
- **Done**, if you asked to be told: `I'm leaving now. Count the files in this folder, and tell me when you are done.`
- **Stopped by a limit or an error.** It does not say which session it was.

One matter rings once. After Claude has reported, no question or permission of the same turn rings: it waits in the session.

## Allow commands from the alert

Switch on "Allow commands from the alert" in `/config`; it is off at first. The alert then shows the whole command, or the tool and what it is given, and your reply decides:

| You reply | Then |
| --- | --- |
| A yes alone: `yes`, `ok`, `allow`, `go ahead` | It runs this once, on this computer. There is no "always" |
| A no alone: `no`, `stop`, `cancel` | It does not run |
| A no, a comma and more: `no, use pnpm` | It does not run, and Claude reads what you wrote |
| Anything else, also `yes, but …` | Nothing is decided. It waits in the session |

Some things are still for the session alone. The alert says so for a command too long to show whole (about 150 characters, 8 lines), one with characters that cannot be seen or with what looks like a key, a removal that does not name what goes, such as `rm -rf build/*`, a plan, and any permission in plan mode.

**A removal that Claude Code itself calls dangerous**, such as a whole project folder, is asked twice, and runs only on the second "yes". In auto, plan and bypass mode nothing rings for it: Claude Code refuses it by itself after two minutes.

## What you can switch

In `/config`:

| | At first | |
| --- | --- | --- |
| A session tells me when it needs me | on | Off, nothing here rings by itself. Reports still go to an AI that reads your messages |
| Allow commands from the alert | off | As above |
| Ring for finished work too | off | Also when you did not ask to be told |
| Another AI reads my messages | off | Reports go to that AI, and it decides what rings. For one such as the [Chief of Staff](../../chief-of-staff) |
| Name the session in its alerts | on | The app shows which session an alert comes from. Off, the name is not sent |
| Language of the alerts | 한국어 | For what Claude Code itself sends. You can reply in Korean or English |

## Read what your other AIs left

One session can stay open, read what your other AIs leave in Hey Pippy, and ring only for what you must see. Hold such an alert and reply: it reads that as it comes and goes on, or passes your answer to the AI that asked for it. While "Allow commands from the alert" is off, it is told to run no command and change no file on a reply. If it should also keep a list of what is open, take the [Chief of Staff](../../chief-of-staff) instead. One AI per account receives messages.

1. If the plugin is signed in: `/mcp` → heypippy → **Clear authentication**. Then start Claude Code so:
   ```
   CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS=1 CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=0 claude
   ```
2. `/mcp` → heypippy → **Authenticate**.
3. In the app: **설정 → AI 연결 → AI 연결하기 → Claude Code**, and turn on **다른 AI가 남긴 메시지도 읽기** (Read the messages other AIs leave, too). Up to version 0.4.0 the app has no such switch: there, under **설정 → AI 연결**, open the row whose name begins with **메시지 받는 AI** (The AI that receives messages), then **메시지 받는 AI 연결** (Connect the AI that receives) **→ Claude Code**. Where an AI or a key of your own program receives already, neither is offered: end that connection or delete that key first. Go on as in 3 above, with the alerts and your replies left on. If the plugin was signed in before, end that connection in **설정 → AI 연결**.
4. Say `Subscribe to my Hey Pippy messages and handle each one by the skill.` and choose **Yes** when it asks.

All of the above goes on with this connection, in your other sessions too. What you reply to a prompt of theirs goes to that prompt alone: this session is not shown it. Only the reports they send over it ring at once instead of going to an AI.

Connect the AIs that leave messages under **AI 연결하기** (Connect an AI). With **알림 보내기·읽기** off, one can leave messages but not ring you itself.

- Closing Claude Code, moving it to the background or `/clear` ends the listening: start Claude Code again with the line in 1, then say 4. Messages wait in Hey Pippy meanwhile.
- After it has handled messages and replies 20 times in a row without a word from you here, it stops listening and rings once to say so. Say anything, and it listens again.
- Hearing of messages is a beta of Claude Code, for Pro, Max and Ultra: [what else it needs, and the start on Windows](https://code.claude.com/docs/en/mcp#mcp-events).

## Good to know

- No internet, no ring. The same goes when the sign-in has ended, the connection may not send alerts, or 20 alerts rang within an hour. The session says so once, and the prompt waits there as always.
- In auto mode Claude Code decides on most commands itself, so mostly questions ring. To be asked about commands, start with `claude --permission-mode default`.
- One reply answers the one prompt of its alert, for two hours. If you answered at your desk first, it does nothing, and the app says that the question has changed. The alert stays on the lock screen.
- It looks for keys by their shape and can miss one. Where a command must not show on a lock screen, leave commands off.
- Whoever holds your unlocked phone can answer for you.
- Whether to report is Claude's judgment: it can miss one.
- A stop by a limit or an error rings while you sit in front of it, too. Several sessions stopped by the same cause within ten minutes ring once.
- A session you closed, a Mac that sleeps and a Claude Code that crashed tell you nothing, and take no reply. `claude -p` asks nobody.
- It was tried on a Mac alone.
