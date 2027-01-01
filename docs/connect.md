# Connecting your AI

[한국어](connect.ko.md)

The address is the same for every AI: `https://mcp.heypippy.com/mcp`

1. Add the address to your AI as a connector (an MCP server). A page opens in your browser.
2. For the AI that is to receive messages, read [What it may do](#what-it-may-do) first. In the Hey Pippy app, under 설정 → AI 연결 → AI 연결하기 (Settings → AI connections → Connect an AI), pick your AI, or "그 밖의 AI" (Another AI) if it is not in the list, and press "승인 화면이 열렸으면 코드 만들기" (Make a code once the approval page is open). Check the name, or enter one where there is none, and press "코드 만들기" (Make a code). The code works once, for 10 minutes.
3. See that the server address on the page in your browser is the one in your AI, type the code there and press "Connect". Never type it into a chat.

**Claude, ChatGPT, Gemini, Claude Code**: step by step in the [guide](https://heypippy.com/en/guide).

**Muse**: the Muse app on a Mac can send you alerts and, if you keep an AI that receives messages, leave messages for it too. The steps are in [Connecting Muse](https://heypippy.com/en/guide#connect-muse).

**An agent you made**: sign in by OAuth with PKCE (S256) and the client ID `heypippy-agent`, no secret, and return to `http://127.0.0.1/callback` on any port.

**Another AI**: it works where the AI can add a connector and signs in by OAuth with CIMD and PKCE (S256). With automatic registration (DCR) alone, only Gemini connects.

## What it may do

You decide in the app, before you make the code.

| Under 설정 → AI 연결 (Settings → AI connections) | It may |
| --- | --- |
| AI 연결하기 (Connect an AI) | leave messages for your AI, and send and read alerts |
| AI 연결하기, with "다른 AI가 남긴 메시지도 읽기" (Read the messages other AIs leave, too) turned on. Up to version 0.4.0 of the app: the row whose name begins with "메시지 받는 AI" (The AI that receives messages) → 메시지 받는 AI 연결 (Connect the AI that receives) | receive those messages, and send and read alerts. One AI at a time |

The switch "알림 보내기·읽기" (send and read alerts) is on at first. Turn it off before you make the code, and the AI still leaves or receives messages but cannot send or read alerts. For an AI other than Claude Code, the switch "다른 AI가 남긴 메시지도 읽기" is not shown while the app's "처음 해 보기" (first steps) leads you to your first AI: tap "그만 보기" (Stop showing) there.

On the page that takes the code you decide whether it may change and cancel the alerts it made, read the replies you write on them, and suggest moments. The first two are on at first and count only where it can send alerts. An AI that may read your replies also reads what the AI that receives messages answers to a message it left. One that you allowed earlier may not do that yet: with version 0.4.0 or later of the app, turn 답장 읽기 (read replies) off and on again on the connection's screen. Suggesting moments is off at first.

To change this later, press the connection under 설정 → AI 연결 and use its switches. Turning off "알림 보내기·읽기" also turns off changing alerts and reading replies; turn those on again yourself. What you switch on works once the AI has loaded its list of tools again. To turn a connection that leaves messages into the one that receives them, end it in Hey Pippy, remove the login of the heypippy connector in the AI, and connect again. If another AI or a key of your own program receives already, end that connection or delete that key first. Ending a connection deletes its suggested moments still on the first screen and the replies it has not received yet.
