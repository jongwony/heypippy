// One prompt that waits: a minute at the desk, a ring, the reply.

import type { EngineInterface } from 'claude-code'

import type { Asked } from './prompt'
import { endQuestion, markReceived, NOTE, readReply, replyState, ring } from './pippy'
import { answerOf, verdictOf } from './reply'
import type { Alert, Place, speaking } from './words'

const SECOND = 1_000
const MINUTE = 60 * SECOND
/** How long a prompt waits at the desk before it rings. */
const DESK = MINUTE
/** How long a reply is waited for; it is asked for every 5 seconds at first, then every 20. */
const REPLY = 120 * MINUTE
const SOON = 10 * MINUTE
/** By when a call that was allowed has begun. */
export const TAKEN = 15 * SECOND

/** `over`: the prompt was answered, here or at the desk, or its turn ended. `ran`: its call has begun. */
export type Waiting = { over: boolean; ran: boolean; ended: Promise<void>; end: () => void }
export type Decision = { behavior: 'allow'; updatedInput?: Record<string, unknown> } | { behavior: 'deny'; message: string }
export type Speaking = ReturnType<typeof speaking>

export const waiting = (): Waiting => {
  let resolve!: () => void
  const w: Waiting = {
    over: false,
    ran: false,
    ended: new Promise<void>((r) => (resolve = r)),
    end: () => {
      w.over = true
      resolve()
    },
  }
  return w
}

/** So long, or until the prompt is over. A clock that no longer waits ends it. */
async function pause($: EngineInterface, ms: number, w: Waiting) {
  const stop = new AbortController()
  await Promise.race([$.clock.sleep(ms, { signal: stop.signal }).catch(w.end), w.ended])
  stop.abort()
}

/** Rings and waits for the reply to that alert; null where none came that counts. */
async function reply($: EngineInterface, w: Waiting, say: Speaking, alert: Alert): Promise<string | null> {
  const rung = await ring($, alert, say, `${NOTE} (${crypto.randomUUID()})`)
  if (rung === 'no replies' && !w.over) await ring($, say.telling('replies'), say)
  if (rung === null || rung === 'no replies') return null
  const rang = await $.clock.now()
  for (;;) {
    const waited = (await $.clock.now()) - rang
    if (w.over || waited > REPLY) {
      await endQuestion($, rung)
      return null
    }
    await pause($, waited < SOON ? 5 * SECOND : 20 * SECOND, w)
    if (w.over) continue
    const state = await replyState($, rung)
    if (state === 'received' || state === 'erased') return null
    const words = state === 'came' ? await readReply($, rung) : null
    if (words === null) continue
    // A reply counts only as this call marked it: one not marked is looked at again, and one marked elsewhere is not there to read.
    if (await markReceived($, rung)) return words
  }
}

/** The person's answer from their phone; null where the prompt is left as it stands. `isTold`: whether a report of this turn has called them already. */
export async function answer($: EngineInterface, w: Waiting, say: Speaking, what: Asked, input: unknown, isTold: () => boolean): Promise<Decision | null> {
  await pause($, DESK, w)
  if (w.over || isTold()) return null
  const asks = what.kind === 'session' ? [] : say.asking(what)
  if (asks.length === 0) {
    await ring($, say.telling(what.kind === 'session' ? what.why : 'long'), say)
    return null
  }
  for (const alert of asks) {
    const words = await reply($, w, say, alert)
    if (words === null || w.over) return null
    if (what.kind === 'question') {
      const text = answerOf(words, what.question)
      return text === null ? null : { behavior: 'allow', updatedInput: { ...(input as object), answers: { [what.question.question]: text } } }
    }
    const verdict = verdictOf(words)
    if (verdict === null) return null
    if (verdict === 'no more') return { behavior: 'deny', message: `The user refused this from their phone and wrote: ${JSON.stringify(words.trim())}. Do not run it as it was; go on by what they wrote.` }
    if (verdict === 'no') return { behavior: 'deny', message: 'The user answered no to this from their phone. Do not try it another way.' }
  }
  return { behavior: 'allow' }
}

/** `named`: the session's title, where it has one. */
export async function placed($: EngineInterface, cwd: string, named: string | undefined): Promise<Place> {
  const root = await $.session.root(), time = new Date(await $.clock.now())
  const tree = /^(.*)\/\.claude\/worktrees\/([^/]+)$/.exec(root)
  const last = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
  const clean = (text: string) => text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')
  const session = named ?? (await $.session.id()).slice(0, 4)
  return {
    where: clean(tree ? `${last(tree[1]!)} (${tree[2]})` : last(root)),
    conversation: named,
    ...(cwd === root ? {} : { inside: clean(cwd.startsWith(`${root}/`) ? cwd.slice(root.length + 1) : cwd) }),
    session: `${clean([...session].slice(0, 30).join(''))} · ${[time.getHours(), time.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':')}`,
  }
}

/** A hook's own time is short, and stands still while a call of the hook's is under way: this one is, until it is let go. */
export function hold($: EngineInterface): (() => void) {
  let isHeld = true, sleeping: { return: (v: never) => unknown } | undefined
  const sleep = async () => {
    while (isHeld) {
      const child = $.process.spawn({ argv: ['sleep', '600'] })
      sleeping = child
      let piece = await child.next()
      while (!piece.done) piece = await child.next()
      // One that did not sleep to its end is not started over and over.
      if (piece.value.code !== 0) return
    }
  }
  void sleep().catch(() => {})
  return () => {
    isHeld = false
    void sleeping?.return(undefined as never)
  }
}
