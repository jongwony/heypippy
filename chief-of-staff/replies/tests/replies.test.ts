import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const LOOK = 60_000

/** Hey Pippy and Claude Code beneath the module. `write`: the user replies to an alert. */
const world = (on: On) => {
  const clock = mock.clock(on, { now: 1_800_000_000_000 })
  const w = { clock, waits: [] as string[], page: 20, fails: false, status: 'idle', waitingFor: undefined as string | undefined, did: [] as string[], refuses: false, keeps: false, called: [] as string[] }
  on('mcp.call', (_, e) => {
    const { server, tool, args = {} } = e as unknown as { server: string; tool: string; args?: { next?: string } }
    w.called.push(`${server} ${tool}`)
    if (w.fails) return { value: { content: [{ type: 'text' as const, text: 'Hey Pippy did not answer.' }], isError: true } }
    const from = Number(args.next ?? 0), more = from + w.page < w.waits.length
    const text = JSON.stringify({ replies: w.waits.slice(from, from + w.page).map((alert) => ({ alert, reply: 'secret words' })), unopened: [], ...(more ? { next: String(from + w.page) } : {}) })
    return { value: { content: [{ type: 'text' as const, text }], isError: false } }
  })
  on('session.info', () => ({ value: { state: { status: w.status, ...(w.waitingFor ? { waitingFor: w.waitingFor } : {}) } } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('turn.start', (_, e) => ({ turnId: e.turnId }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('turn.abort', (_, e) => {
    if (w.keeps) throw new Error('not the running turn')
    w.did.push(`took back ${(e as { turnId: string }).turnId}`)
    return { value: undefined } as never
  })
  on('classic.PermissionRequest', () => ({}))
  on('prompt.submit', (_, e) => {
    if (w.refuses) return { drop: 'a Stop stands' }
    w.did.push(e.text)
    return { text: e.text }
  })
  return w
}
const start = async ($: Engine) => void (await $.session.start({ cwd: '/w', surface: null } as never))
/** The session stands at a question of Claude Code's: may this tool run? */
const held = async ($: Engine, w: ReturnType<typeof world>, tool: string, turnId = 'turn-1') => {
  await $.turn.start({ turnId } as never)
  const answer = await $.classic.PermissionRequest({ tool_name: tool, tool_input: { event: 'message.waiting' }, permission_mode: 'auto', cwd: '/w' } as never)
  Object.assign(w, { status: 'waiting', waitingFor: 'permission prompt' })
  return answer
}

test('a reply wakes the idle conversation once, within one look, and its words are not in what wakes it', async ($, on) => {
  const w = world(on)
  await start($)
  await w.clock.advance(LOOK)
  expect(w.did).toEqual([])
  w.waits = ['a']
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(1)
  expect(w.did[0]!.includes('read_replies')).toBe(true)
  expect(w.did[0]!.includes('secret words')).toBe(false)
  await w.clock.advance(10 * LOOK)
  expect(w.did.length).toBe(1)
  w.waits = ['a', 'b']
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(2)
})

test('one that stands on a later page is found', async ($, on) => {
  const w = world(on)
  await start($)
  w.page = 1
  w.waits = ['a']
  await w.clock.advance(LOOK)
  w.waits = ['a', 'b', 'c']
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(2)
})

test('while a turn runs it waits, and tells at the first look after it', async ($, on) => {
  const w = world(on)
  await start($)
  await $.turn.start({ turnId: 'turn-1' } as never)
  Object.assign(w, { status: 'busy', waits: ['a'] })
  await w.clock.advance(5 * LOOK)
  expect(w.did).toEqual([])
  // Claude Code may go on calling the session busy, for what runs behind it.
  await $.turn.complete({ turnId: 'turn-1', reason: 'answer' } as never)
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(1)
})

test('a reply that still waits an hour after the telling is told once more', async ($, on) => {
  const w = world(on)
  await start($)
  w.waits = ['a']
  await w.clock.advance(60 * LOOK)
  expect(w.did.length).toBe(1)
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(2)
})

test('the question for the subscription is taken back for a reply, and never answered', async ($, on) => {
  const w = world(on)
  await start($)
  const answer = await held($, w, 'McpEvents')
  expect(answer.decision).toBe(undefined)
  await w.clock.advance(5 * LOOK)
  expect(w.did).toEqual([])
  w.waits = ['a']
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(2)
  expect(w.did[0]).toBe('took back turn-1')
  expect(w.did[1]!.includes('Subscribe again')).toBe(true)
})

test('where the telling fails after the question was taken back, the next look still says to subscribe again', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'McpEvents')
  Object.assign(w, { waits: ['a'], refuses: true })
  await w.clock.advance(LOOK)
  expect(w.did).toEqual(['took back turn-1'])
  Object.assign(w, { status: 'idle', waitingFor: undefined, refuses: false })
  await w.clock.advance(2 * LOOK)
  expect(w.did.length).toBe(2)
  expect(w.did[1]!.includes('Subscribe again')).toBe(true)
})

test('a question for anything else stays for the user', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'SendMessage')
  w.waits = ['a']
  await w.clock.advance(5 * LOOK)
  expect(w.did).toEqual([])
})

test('the question is taken back once for a reply, and stands when it is asked again', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'McpEvents')
  Object.assign(w, { waits: ['a'], refuses: true })
  await w.clock.advance(LOOK)
  w.refuses = false
  await w.clock.advance(20 * LOOK)
  expect(w.did).toEqual(['took back turn-1'])
})

test('a question that could not be taken back is taken back at the next look', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'McpEvents')
  Object.assign(w, { waits: ['a'], keeps: true })
  await w.clock.advance(LOOK)
  w.keeps = false
  await w.clock.advance(2 * LOOK)
  expect(w.did[0]).toBe('took back turn-1')
})

test('a question in a later turn is not taken for the subscription\'s of an earlier one', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'McpEvents')
  await $.turn.complete({ turnId: 'turn-1', reason: 'answer' } as never)
  await $.turn.start({ turnId: 'turn-2' } as never)
  w.waits = ['a']
  await w.clock.advance(5 * LOOK)
  expect(w.did).toEqual([])
})

test('a look that fails tells nothing and makes the next one later; one that succeeds goes back to a minute', async ($, on) => {
  const w = world(on)
  await start($)
  Object.assign(w, { waits: ['a'], fails: true })
  await w.clock.advance(60 * LOOK)
  expect(w.did).toEqual([])
  // At minutes 1, 3, 7, 15 and 31; the next one at 61.
  expect(w.called.length).toBe(5)
  w.fails = false
  await w.clock.advance(LOOK)
  expect(w.did.length).toBe(1)
  await w.clock.advance(3 * LOOK)
  expect(w.called.length).toBe(9)
})

test('it calls read_replies of Hey Pippy and no other tool, whatever happens', async ($, on) => {
  const w = world(on)
  await start($)
  await held($, w, 'McpEvents')
  w.waits = ['a']
  await w.clock.advance(2 * LOOK)
  Object.assign(w, { status: 'idle', waitingFor: undefined, waits: ['a', 'b'], page: 1 })
  await w.clock.advance(5 * LOOK)
  Object.assign(w, { fails: true })
  await w.clock.advance(5 * LOOK)
  expect([...new Set(w.called)]).toEqual(['heypippy read_replies'])
})
