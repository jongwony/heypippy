import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { NOTE } from '../hooks/pippy'

const THEIRS = 'AAAAAAAA-0000-4000-8000-000000000001', MINE = 'bbbbbbbb-0000-4000-8000-000000000002'
const prompted = { of: 'alert', alert: THEIRS, title: 'photos: 이 명령을 실행할까요?', note: `${NOTE} (x)`, reply: 'secret yes' }
const asked = { of: 'alert', alert: MINE, title: 'dinner', note: 'the table', reply: 'by the window' }
const COMMANDS = { options: { commands: true } }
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

test('one that this session was never shown is neither marked nor ended: a prompt may wait for it', async ($, on) => {
  const did = world(on, page([]))
  for (const [tool, args] of [['mark_replies_received', { alerts: [THEIRS] }], ['end_question', { alert: THEIRS }]] as const) expect((await run($, tool, args)).deny).toContain('Nothing was done')
  expect((await run($, 'end_question', { alert: THEIRS }, 'mail')).deny).toBe(undefined)
  expect(did).toEqual(['end_question'])
})

test('the question of an alert that Claude asked with here is ended', async ($, on) => {
  const did = world(on, `${JSON.stringify({ alert: { id: MINE.toUpperCase(), reply: 'none yet' } })}\nsaid of the alert`)
  await run($, 'send_alert_now', { title: 'dinner', message: 'which table?', ask_reply: 'the table' })
  expect((await run($, 'end_question', { alert: MINE })).deny).toBe(undefined)
  expect(did).toEqual(['send_alert_now', 'end_question'])
})

const heard = { ...asked, note: 'For the session that reads messages: dinner' }
for (const [what, replies] of [['to its own question', [asked, heard]], ['to an alert that did not ask', [unasked]]] as const)
  test(`with commands from the alert off, a reply ${what} comes to the session that listens with the word that it runs nothing`, async ($, on) => {
    world(on, page([...replies]))
    expect((await run($, 'read_replies')).context?.join()).toContain('run no command')
  })
for (const [name, options, replies] of [['on', { commands: true }, [heard, unasked]], ['off, and a reply that another skill asked for, as for a diary', {}, [asked]], ['off, and no reply shown', {}, [prompted]]] as const)
  test(`commands from the alert ${name}: nothing is added to the page`, { options }, async ($, on) => {
    world(on, page([...replies]))
    expect((await run($, 'read_replies')).context).toBe(undefined)
  })

test('a page without one, and one of another server, stay as they are', COMMANDS, async ($, on) => {
  world(on, page([asked, unasked]))
  expect(seen(await run($, 'read_replies'))).toEqual([page([asked, unasked])])
  expect(seen(await run($, 'read_replies', {}, 'mail'))).toEqual([page([asked, unasked])])
})

test('a page that cannot be taken apart, as one too long that Claude Code put into a file, is withheld whole', async ($, on) => {
  world(on, '<persisted-output>the page stands in a file: secret</persisted-output>')
  const { deny } = await run($, 'read_replies')
  expect(deny).toContain('Nothing is shown')
  expect(deny).not.toContain('secret')
})
