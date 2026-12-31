import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { NOTE } from '../hooks/pippy'

const THEIRS = 'AAAAAAAA-0000-4000-8000-000000000001', MINE = 'bbbbbbbb-0000-4000-8000-000000000002'
const prompted = { of: 'alert', alert: THEIRS, title: 'photos: 이 명령을 실행할까요?', note: `${NOTE} (x)`, reply: 'secret yes' }
const asked = { of: 'alert', alert: MINE, title: 'dinner', note: 'the table', reply: 'by the window' }
const unasked = { of: 'alert_not_asked', alert: MINE, the_alert: { from: 'x', message: NOTE }, reply: 'yes' }

/** Hey Pippy beneath the plugin: it answers a read with `text`, and `did` holds the calls that reached it. */
const world = (on: On, text: string) => {
  const did: string[] = []
  on('mcp.connect', () => ({ value: { isConnected: true, server: 'plugin:heypippy:heypippy' } }) as never)
  on('tool.run', (_, e) => (did.push(e.tool.replace(/.*__/, '')), { result: text, text }) as never)
  return did
}
const run = async ($: Engine, tool: string, args: object = {}, server = 'plugin_heypippy_heypippy') => $.tool.run({ tool: `mcp__${server}__${tool}`, tool_use_id: 'toolu_1', ...args } as never)
const page = (replies: object[], more: object = {}) => `${JSON.stringify({ replies, unopened: [], ...more })}\nsaid of the replies`
/** What the model reads: the blocks in place of the result, or else the result. */
const seen = (r: Awaited<ReturnType<typeof run>>) => ('content' in r && r.content ? r.content.map((c) => ('text' in c ? String(c.text) : '')) : [String(r.text)])

for (const needs of [true, false])
  test(`with what rings by itself switched ${needs ? 'on' : 'off'} a prompt's reply is not shown, and the others beside it are`, { options: { needs } }, async ($, on) => {
    world(on, page([prompted, asked], { next: 'n' }))
    const lines = seen(await run($, 'read_replies'))
    expect(JSON.parse(lines[0]!)).toEqual({ replies: [asked], unopened: [], next: 'n' })
    expect(lines.at(-1)).toBe('said of the replies')
    expect(lines.join()).not.toContain('secret')
    expect(lines.join().toLowerCase()).not.toContain(THEIRS.toLowerCase())
  })

test('alone it leaves an empty page, and nothing is said of its words', async ($, on) => {
  world(on, page([prompted]))
  const lines = seen(await run($, 'read_replies'))
  expect(JSON.parse(lines[0]!).replies).toEqual([])
  expect(lines.length).toBe(2)
})

test('once left out, it is neither marked nor its question ended, also beside one that may be', async ($, on) => {
  const did = world(on, page([prompted, asked]))
  await run($, 'read_replies')
  for (const [tool, args] of [['mark_replies_received', { alerts: [MINE, THEIRS.toLowerCase()] }], ['end_question', { alert: THEIRS }]] as const) expect((await run($, tool, args)).deny).toContain('Nothing was done')
  expect((await run($, 'mark_replies_received', { alerts: [MINE] })).deny).toBe(undefined)
  expect(did).toEqual(['read_replies', 'mark_replies_received'])
})

test('a page without one, and one of another server, stay as they are', async ($, on) => {
  world(on, page([asked, unasked]))
  expect(seen(await run($, 'read_replies'))).toEqual([page([asked, unasked])])
  expect(seen(await run($, 'read_replies', {}, 'mail'))).toEqual([page([asked, unasked])])
})

test('a page that cannot be taken apart is withheld whole', async ($, on) => {
  world(on, `not a page ${NOTE} secret`)
  const { deny } = await run($, 'read_replies')
  expect(deny).toContain('takes it there by itself')
  expect(deny).not.toContain('secret')
})
