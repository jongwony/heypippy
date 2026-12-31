// The replies to a prompt that waits in some session: this plugin takes them there by itself. A session that reads the
// replies of the same connection is not shown them, and cannot mark them received or end their question.

import type { On } from 'claude-code'

import { isOurs, NOTE } from './pippy'

const WITHHELD = 'The user also replied to a prompt that waits in a Claude Code session. That reply is left out here: the heypippy plugin takes it there by itself.'
const REFUSED = 'Nothing was done: one of these alerts asks for a prompt that waits in a Claude Code session, and the heypippy plugin takes the reply there by itself. Leave that alert out.'

export function keepTheirs(on: On) {
  const theirs = new Set<string>()
  on('tool.run', { tool: /^mcp__.*__(read_replies|mark_replies_received|end_question)$/ }, async ($, e, next) => {
    // A plugin's own call, this one's for a prompt among them, passes: only what Claude reads and marks is held back.
    if (next.origin.pluginId !== undefined) return next(e)
    const { alert, alerts } = e as { alert?: unknown; alerts?: unknown }
    if ([alert, ...(Array.isArray(alerts) ? alerts : [])].some((id) => theirs.has(String(id).toLowerCase()))) return { deny: REFUSED }
    const r = await next(e)
    if (!e.tool.endsWith('__read_replies') || r.deny !== undefined || r.isError || !r.text?.includes(NOTE) || !(await isOurs($, e.tool))) return r
    // The replies stand in the first line, what Hey Pippy says of them in those after it.
    const [first = '', ...said] = r.text.split('\n')
    try {
      const page = JSON.parse(first) as { replies: { alert: string; note?: string }[] }
      const isTheirs = ({ note }: { note?: string }) => note?.startsWith(NOTE) === true
      const replies = page.replies.filter((reply) => !isTheirs(reply))
      if (replies.length === page.replies.length) return r
      for (const reply of page.replies.filter(isTheirs)) theirs.add(reply.alert.toLowerCase())
      const lines = [JSON.stringify({ ...page, replies }), WITHHELD, ...(replies.length === 0 ? [] : said)]
      return { ...r, content: lines.map((text) => ({ type: 'text' as const, text })) }
    } catch {
      return { deny: WITHHELD }
    }
  })
}
