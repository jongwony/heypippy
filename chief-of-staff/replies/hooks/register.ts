// Looks every minute whether the user has replied to an alert, and wakes the conversation when one has. It asks Hey Pippy,
// by the connection of the conversation, and not the model; it reads replies there and does nothing else. The event
// reply.waiting would do the same, but the user would have to allow a second subscription at every start.

import type { EngineInterface, Register } from 'claude-code'

const MINUTE = 60_000
/** After a look that failed the pause doubles, up to this. */
const LONGEST = 30 * MINUTE
/** A reply that still waits this long after the conversation was told of it is told again. */
const AGAIN = 60 * MINUTE
/** What the conversation is told. Not what the user wrote: only read_replies says that. */
const WAITS = 'A reply of the user waits in Hey Pippy. Read it with read_replies and handle it by your post.'
const ANEW = 'It came while the user had not yet allowed the subscription, and that call was taken back: the user refused nothing. Subscribe again once you have handled the reply, unless the subscription stands by now.'

/** When the conversation was last told of each reply, by its alert. */
const told = new Map<string, number>()
/** The replies for which the question for the subscription was taken back: once for each. */
const cleared = new Set<string>()
/** It was taken back, and the conversation has not been told so. */
let isTakenBack = false
/** The turn of the conversation that runs now. */
let turn: string | undefined
/** The tool that the user was asked to allow in it. */
let asked: string | undefined

/** The alerts whose reply waits. */
async function waiting($: EngineInterface): Promise<string[]> {
  const alerts: string[] = []
  let next: string | undefined
  do {
    const { isError, content } = await $.mcp.call('heypippy', 'read_replies', next === undefined ? {} : { next })
    const first = content[0]
    if (isError || first === undefined || !('text' in first)) throw new Error('the replies were not read')
    const page = JSON.parse(String(first.text)) as { replies: { alert: string }[]; next?: string }
    alerts.push(...page.replies.map((r) => r.alert))
    next = page.next
  } while (next !== undefined)
  return alerts
}

/**
 * Whether the conversation can be told now: `idle`, no turn of its own running, or `held` at the question that allows the
 * subscription. Until the user answers that one nothing else goes on there, and a reply must not wait for it. Any other
 * question stays for the user.
 */
async function standing($: EngineInterface): Promise<'idle' | 'held' | null> {
  const { state } = await $.session.info()
  if (state?.status === 'waiting') return state.waitingFor === 'permission prompt' && asked === 'McpEvents' && turn !== undefined ? 'held' : null
  return turn === undefined || state?.status === 'idle' ? 'idle' : null
}

async function look($: EngineInterface) {
  if ((await standing($)) === null) return
  const at = await $.clock.now()
  const fresh = (await waiting($)).filter((alert) => (told.get(alert) ?? 0) <= at - AGAIN)
  if (fresh.length === 0) return
  // Read again: the user may have answered meanwhile.
  const now = await standing($)
  if (now === 'held' && fresh.some((alert) => !cleared.has(alert))) {
    await $.turn.abort({ turnId: turn! })
    for (const alert of fresh) cleared.add(alert)
    isTakenBack = true
  } else if (now !== 'idle') return
  const { drop } = await $.prompt.submit({ text: isTakenBack ? `${WAITS} ${ANEW}` : WAITS })
  if (drop !== undefined) throw new Error(drop)
  isTakenBack = false
  for (const alert of fresh) told.set(alert, at)
}

function lookIn($: EngineInterface, pause: number) {
  $.clock.after(pause, async () => {
    const isDone = await look($).then(() => true, () => false)
    lookIn($, isDone ? MINUTE : Math.min(2 * pause, LONGEST))
  })
}

export const register: Register = (on) => {
  on('session.start', ($, e, next) => {
    lookIn($, MINUTE)
    return next(e)
  })
  on('turn.start', (_, e, next) => {
    if (e.agentId === undefined) [turn, asked] = [e.turnId, undefined]
    return next(e)
  })
  on('turn.complete', (_, e, next) => {
    if (e.turnId === turn) turn = undefined
    return next(e)
  })
  on('classic.PermissionRequest', (_, e, next) => {
    asked = e.tool_name
    return next(e)
  })
}
