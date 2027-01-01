# Tell your day. It becomes a diary

[한국어](README.ko.md)

```
claude plugin install heypippy-diary --marketplace jongwony/heypippy
```

Then say to Claude Code:

```
Let's write my diary for today.
```

- **It asks about your day**, at most four questions. Or name what it may read: `Write today's diary from notes.md`.
- **It writes only what you told it.** What it does not know, it leaves out.
- **The diary is a file of yours**, one a day, in `~/diary`. Another folder: `/config`, "Diary folder".
- **It suggests at most two moments** worth keeping, once you have said that the entry is right. They do not ring; in the app you keep or pass each. Only a title and a time go to Hey Pippy.

You already keep a diary? `Find moments worth keeping in ~/notes/today.md`

## Let it suggest moments

The diary needs none of this. For the moments, connect Hey Pippy once. Connected already? Then leave the three steps out: in **설정 → AI 연결** (Settings → AI connections), tap the connection and turn on **순간 올리기** (Suggest moments), and start Claude Code again, so that it loads its tools anew.

1. In Claude Code: `/mcp` → heypippy → **Authenticate**. Your browser opens.
2. In the Hey Pippy app: **설정 → AI 연결 → AI 연결하기 → Claude Code** (Settings → AI connections → Connect an AI). Skip the steps that add the address, the plugin has done that, tap **승인 화면이 열렸으면 코드 만들기** (Make a code once the approval page is open), then **코드 만들기** (make a code).
3. Type the code in the browser. **Turn on** "It puts moments under ‘인상 깊은 순간들’ (Memorable moments) on the first screen of Hey Pippy", which is off at first, and press **Connect**.

- The moments wait there for a day. You keep or pass each; one you leave alone goes by itself. To keep one, the app needs your calendar.
- It needs version 0.3.0 of the app or later. Tried with this plugin so far, in the simulator: a moment came up on the first screen and was passed. Keeping one, and an iPhone, have not been tried with it yet.

## Be asked in the evening

Hey Pippy asks once, at 9 pm: "How was your day?" You type a line into the notification, and the next morning it is a diary entry.

1. Connect Hey Pippy as above, and leave "It reads the replies you write on alerts" on in the browser. Connected already? In **설정 → AI 연결** (Settings → AI connections), tap the connection and see that **알림 보내기·읽기** (send and read alerts) and **답장 읽기** (read replies) are on.
2. Say to Claude Code:
   ```
   Add "Skill(heypippy-diary:evening-diary)" to permissions.allow in my user settings.
   ```
3. Start Claude Code again, and say:
   ```
   Ask me about my day every evening.
   ```
   This evening's question is set at once.
4. From then on, say this to Claude Code once a day, in your diary folder, best in the morning:
   ```
   Run the evening diary.
   ```
   It writes the entry from your reply and sets the question of that evening.

**To have it done by itself**, make a daily task in the Claude desktop app that runs on this computer: under **Advanced settings** turn on **Only on this computer** (where the app offers **Local** and **Cloud**, choose **Local**), then pick your diary folder, Daily at 07:00, "Accept edits" as its permission mode, and that sentence as its instructions. A cloud task cannot reach the folder. Press **Run now** once and stay with it. For whatever it asks permission, choose "always allow": a later run that has to ask waits there until you answer. Nobody has tried it with this plugin yet, so see that the entry of the first morning is there.

- **No reply, no entry**, and no second ring. After three evenings without a reply it stops by itself.
- **To stop it, reply "stop".** It is read the next morning. A "stop" written after that morning's run still lets that evening's question ring once; so does a connection that may not change its alerts. Another hour: `/config`, "Evening question". After you choose another diary folder there, ask for the question once more: its record stays in the old one.
- A reply that comes later is read the next morning, and goes into the day it tells of. A clock time in it can become a moment.
- One task is enough: where you let it read your notes or your Bee for good, it looks there for yesterday's moments too. That has not been tried in such a task: the run you watch shows what it asks permission for.
- A day on which it was not run by 9 pm has no question, and what you replied the evening before can be lost: Hey Pippy erases a reply a day after a session of yours first saw it. A task of the desktop app runs while the app is open and the computer is awake; a missed one is made up for at the next start.
- A diary folder whose name holds `"`, `$`, a backtick or `\` is not for this: what the evening question keeps of its evenings would land in a folder of another name.
- Your reply passes through Hey Pippy's server. It is erased there once the morning's run has written the entry, and otherwise a day after a session of yours first read it, or seven days after you wrote it if none did.
- To reply you need version 0.3.0 of the app. A reply typed on an iPhone has been seen to reach Claude Code and be acted on, with the heypippy plugin. This evening question has been tried only with a pretended server and invented evenings.

## From your notes, your Bee or your calendar, by itself

Say once, in your own words, in `/config`:

| | For example |
| --- | --- |
| **What may be read** | `my notes in ~/notes, my Bee, my calendar` |
| **What a moment is to you** | `only what I did with my family` |

Then `Find yesterday's moments`, or a scheduled task of Claude's every evening. With nobody there to ask, it suggests what it is sure of at once; you still keep or pass each in the app.

- **Bee** is a wearable that records your day. Its command has to be there and signed in: `npm install -g @beeai/cli`, `bee login`.
- **It takes only what was plainly you, there, then.** Phone calls, television, plans, work, quarrels and your own health are left out, and one false suggestion counts worse than ten missed. Many days have none.
- **A recording goes to your own Claude and nowhere else.** A helper reads what was said that day and where you stayed, and hands back what kind of occasion each was, with a title and a time, not what was said. Claude Code's own record of the session, on your computer, holds what was read.

Claude reads your diary as it reads any file you name. The [heypippy](../heypippy) plugin comes with it, for the connection. That one also rings when a Claude Code session needs you; if you want the diary alone, switch off "A session tells me when it needs me" in `/config`.
