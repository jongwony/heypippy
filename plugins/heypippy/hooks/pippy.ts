// Hey Pippy's tools, called with the person's own connection.

import type { EngineInterface, McpToolResult } from 'claude-code'

import type { Alert } from './words'

/** The server by its key in this plugin's manifest, and by the name Claude Code gives it. */
const KEY = 'heypippy'
const OWN = 'plugin:heypippy:heypippy'
/** The note that comes back with a reply: whoever else reads the replies of this connection leaves it alone. */
export const NOTE = 'The reply answers one waiting Claude Code prompt, and the heypippy plugin handles it by itself. No other session acts on it.'

type Called = { isError: boolean; text: string; json: Record<string, unknown> | null }

const textOf = ({ content }: McpToolResult) => content.flatMap((c) => ('text' in c && typeof c.text === 'string' ? [c.text] : []))
const jsonOf = (texts: string[]): Record<string, unknown> | null => {
  for (const t of texts) {
    try {
      const v: unknown = JSON.parse(t)
      if (typeof v === 'object' && v !== null && !Array.isArray(v)) return v as Record<string, unknown>
    } catch {}
  }
  return null
}

/**
 * Where another entry has the same address, Claude Code hides the plugin's server behind it: Hey Pippy is then called by
 * that one's name. One that is not connected is called all the same, as the call dials it again.
 */
async function call($: EngineInterface, tool: string, args: Record<string, unknown>): Promise<Called> {
  try {
    const found = await $.mcp.connect(KEY)
    const r = await $.mcp.call(found.isConnected ? found.server : OWN, tool, args)
    const texts = textOf(r)
    return { isError: r.isError, text: texts.join('\n'), json: r.isError ? null : jsonOf(texts) }
  } catch (e) {
    return { isError: true, text: `no answer: ${String((e as Error)?.message ?? e)}`, json: null }
  }
}

/** The name of the other entry that Claude Code runs in place of the plugin's own; null where there is none. */
export async function hiddenBehind($: EngineInterface): Promise<string | null> {
  const found = await $.mcp.connect(KEY).catch(() => null)
  return found?.isConnected && found.server !== OWN ? found.server : null
}

/** Whether a tool is Hey Pippy's: by its server's spelling, or by the name under which the session runs this plugin's server. */
export async function isOurs($: EngineInterface, tool: string): Promise<boolean> {
  if (/hey_?pippy/i.test(tool)) return true
  if (!tool.startsWith('mcp__')) return false
  const found = await $.mcp.connect(KEY).catch(() => null)
  return found?.isConnected === true && tool.startsWith(`mcp__${found.server.replace(/[^a-zA-Z0-9_-]/g, '_')}__`)
}

type Shown = { id?: string; reply?: string }
/** What goes with each alert, and what the session says where one could not go out. `conversation`: the session's title. */
export type Saying = { background: string; conversation?: string; unreached: (why: string | null) => string }

let isSaid = false
/** Said in the session once, until an alert goes out again: else a plugin that cannot ring looks like one with nothing to say. */
async function say($: EngineInterface, saying: Saying, text: string) {
  if (isSaid) return
  isSaid = true
  const found = await $.mcp.connect(KEY).catch(() => null)
  // Connected and without the tool: the person lets this connection send no alerts.
  const why = found !== null && !found.isConnected ? found.message : /no connected MCP tool/.test(text) ? null : text.split('\n')[0]!
  $.ui.log(saying.unreached(why))
}

/**
 * Rings once, and gives the alert's id; null where it is not known to have rung. `note`: the alert takes a reply;
 * "no replies", nothing rang, as this connection may not read them. The same call made twice is one alert, so that one
 * without an answer is made once more.
 */
export async function ring($: EngineInterface, alert: Alert, saying: Saying, note?: string): Promise<string | 'no replies' | null> {
  const { background, conversation } = saying
  const args = { ...alert, background, ...(conversation === undefined ? {} : { conversation }), ...(note === undefined ? {} : { ask_reply: note }) }
  let r = await call($, 'send_alert_now', args)
  if (r.isError && /^(no answer|Not confirmed)/.test(r.text)) r = await call($, 'send_alert_now', args)
  if (r.isError && /^Nothing was set by this call: reading the user's replies/.test(r.text)) return 'no replies'
  const id = (r.json?.alert as Shown | undefined)?.id
  if (id === undefined) await say($, saying, r.text)
  else isSaid = false
  return id ?? null
}

/** Where the alert's reply stands: "none yet", "came", "received", "erased"; undefined where that could not be read. */
export async function replyState($: EngineInterface, id: string): Promise<string | undefined> {
  return ((await call($, 'get_alert', { id })).json?.alert as Shown | undefined)?.reply
}

/** The reply to this alert and to no other; null where it is not there to read. */
export async function readReply($: EngineInterface, id: string): Promise<string | null> {
  let next: string | undefined
  for (let page = 0; page < 20; page++) {
    const { json } = await call($, 'read_replies', next === undefined ? {} : { next })
    const replies = (json?.replies ?? []) as { alert?: string; reply?: string }[]
    const mine = replies.find((r) => r.alert === id)
    if (mine) return typeof mine.reply === 'string' ? mine.reply : null
    if (typeof json?.next !== 'string') return null
    next = json.next
  }
  return null
}

/** Whether Hey Pippy says that this call marked the reply received: then no other reader of the connection has it. */
export async function markReceived($: EngineInterface, id: string): Promise<boolean> {
  return !(await call($, 'mark_replies_received', { alerts: [id] })).isError
}

/** No reply is taken after this. One that came first is read away: its prompt is over. */
export async function endQuestion($: EngineInterface, id: string): Promise<void> {
  const { text } = await call($, 'end_question', { alert: id })
  if (/read_replies/.test(text) && (await readReply($, id)) !== null) await markReceived($, id)
}
