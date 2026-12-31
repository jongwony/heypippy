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
