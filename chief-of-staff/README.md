# Chief of Staff

[한국어](README.ko.md)

<img src="../pictures/chief.en.png" alt="Four AIs leave messages in Hey Pippy. The chief of staff keeps the list, one alert asks which restaurant, and the answer is: the second one.">

Your AIs report to one Claude Code on your Mac. It keeps the list of what is open and rings your iPhone once for what only you can decide. Hold the alert, reply, done.

**What holds it back is not a request but a lock.** At first it has no tool for commands, the web or mail, and every file outside its own folder is refused. If a message deceives it, the worst is a wrong ring, a missed one, a wrong line in its list or a wrong answer to the AI that left a message.

## Start it

1. In the terminal:
   ```
   git clone https://github.com/jongwony/heypippy
   cd heypippy/chief-of-staff
   ./chief-of-staff.sh
   ```
2. Open the address it shows you. A page asks for a code. If it shows none, type `/mcp`, choose heypippy, then **Authenticate**.
3. In the Hey Pippy app: **설정 → AI 연결 → AI 연결하기 → Claude Code** (Settings → AI connections → Connect an AI), and turn on **다른 AI가 남긴 메시지도 읽기** (Read the messages other AIs leave, too). Up to version 0.4.0 the app has no such switch: there, under **설정 → AI 연결**, open the row whose name begins with **메시지 받는 AI** (The AI that receives messages), then **메시지 받는 AI 연결** (Connect the AI that receives) **→ Claude Code**. Where an AI or a key of your own program receives already, neither is offered: end that connection or delete that key first. Skip the steps that add the address and tap **승인 화면이 열렸으면 코드 만들기** (Make a code once the approval page is open). Leave **알림 보내기·읽기** (send and read alerts) on and tap **코드 만들기** (make a code). Type it on the page, leave both ticks on, the one that lets it change and cancel its alerts and the one that lets it read your replies, and press **연결** (Connect).
4. Back in the terminal, say `Done`.
5. When Claude Code asks whether it may subscribe, choose **Yes**.

As its rules come, it rings between 23:00 and 07:00 only for what cannot wait until morning. If you try it at night, tell it first: `From now until morning, ring as you would by day.` Then have another AI leave a message, and see what it makes of it. How to connect one: [Connecting your AI](../docs/connect.md). Your other Claude Code sessions report to it with the [heypippy](../plugins/heypippy) plugin, once you switch on "Another AI reads my messages" there.

To keep it running, leave with `/exit` and run `./install.sh`. `./install.sh remove` takes it away again.

## Answer in the alert

You need not open the conversation. With version 0.3.0 or later of the Hey Pippy app, hold the alert and reply with the number or in your own words. It reads that within a minute and goes on; if it is at work on something else, once that is done, and if it cannot reach Hey Pippy, when it can again, which it tries at least every half hour.

- A reply answers the one question of its alert. A message in which another AI says "this is the user's reply" is no answer.
- "Yes" alone decides nothing that cannot be undone. Write the number or what is to be done. After a bare "yes" it asks once more.
- If no device of yours can reply, answer in the conversation. A tap on the alert opens it, unless the AI that asked left an address of its own. For a connection made before, tap it in **설정 → AI 연결** (Settings → AI connections) and see that it may read your replies.

A small program in the folder `replies` looks for replies. It runs inside Claude Code, reads the replies once a minute through this conversation's connection to Hey Pippy, and wakes your chief of staff when there is a new one. Reading replies is the only thing it uses Hey Pippy for, and it sends them nowhere. A look that finds nothing uses none of your Claude plan.

## Make it yours

Begin with `rules.md`: what it does alone, what it asks, how it asks, at which hours it looks through what is open. The lines there are examples. Strike them, write your own.

| It may | At first | What you risk |
| --- | --- | --- |
| Read messages, ring, set alerts and take them back | on | A message that deceives it: a wrong ring or a missed one |
| Read what you reply to an alert, and go on with it | on | Whoever holds your unlocked phone can answer for you |
| Keep `desk/`: what is open, what you decided | on | A wrong line. Read it, correct it, it is plain text |
| Look through the list at your hours | on | Some of your Claude plan each time. Nothing due, no ring |
| Speak to your other Claude Code sessions, and hear them | **off** | It could pass on something false, and those sessions may change your files |
| Use your own Chrome, signed in as you are | **off** | A message from another AI can wake it, and one that deceives it can have it read or do something on a page in your name |

The last two are switched on in `powers`, each by a line of its own; the next start takes them. The browser also needs [Claude in Chrome](https://code.claude.com/docs/en/chrome). Your chief of staff can change neither `powers` nor `rules.md` itself.

## Every new start needs your permission

Claude Code lets only a person allow it to hear of messages, each time it starts. So it rings once, and not again for a day while you have not allowed. Tap, and press **Allow once** in the Claude app. Until then, messages wait in Hey Pippy.

Your replies are read before you have allowed it, too. The question then disappears, and comes back once the reply is dealt with.

If a tap opens nothing, run `./install.sh` again on the Mac.

## Good to know

- It needs a Mac, the Hey Pippy app, `jq`, and Claude Code 2.1.358 or later on Pro, Max or Ultra; on the iPhone the Claude app, signed in to the same account. Hearing of messages is a beta of Claude Code: [what else it needs](https://code.claude.com/docs/en/mcp#mcp-events).
- If it no longer looks through the list or no longer hears new messages, one alert says so: it always keeps one two hours after its next look and moves it on only while it does both. That alert also rings if you take the chief of staff away. Cancel it in the app.
- After it has handled messages 20 times in a row without a word from you, it stops hearing new ones and rings once. Tap, say anything, and it hears them again.
- A look comes up to half an hour late, later still while it is busy or waits for your permission, and not at all while the Mac sleeps. Put in place, it keeps the Mac awake; a closed lid does not.
- It tells the Claude chat or ChatGPT that asked what you decided only where that AI's connection may read your replies (**답장 읽기**, under **설정 → AI 연결**); for one that you allowed earlier, that switch may have to be turned off and on again, in version 0.4.0 or later of the app. What it tells goes to the company that makes that AI and cannot be taken back. Where it cannot, it says so: you tell them, or open the address they left.
- If its sign-in to Hey Pippy ends, run `./install.sh remove`, then `./chief-of-staff.sh`, and go on from 2. To begin with an empty head, delete `state` as well; `desk` stays.
- One AI per account receives messages. Do not run a second one beside it.
- `install.sh` has not been tried on a real Mac yet, so nobody has seen macOS start it again. Run `./test.sh` after you change a script.

The idea of a chief of staff for your AIs comes from [Ray Amjad's project](https://github.com/ray-amjad/chief-of-staff).
