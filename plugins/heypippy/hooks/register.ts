import type { Register } from 'claude-code'

import { asked } from './prompt'
import type { Check } from './prompt'
import { hiddenBehind, isOurs, ring } from './pippy'
import { keepTheirs } from './theirs'
import { answer, hold, placed, TAKEN, waiting } from './wait'
import type { Waiting } from './wait'
import { hidden, languageOf, speaking, stopping } from './words'

const TELL =
  "Hey Pippy rings the user's phone by itself when a permission prompt or a question put with AskUserQuestion has waited a minute without an answer, and leads them to it or takes their answer. So send no report or alert of your own about such a question."

/** The call a prompt is about, by what its check and its prompt both say of it. */
const keyOf = (tool: string, input: unknown, agent: string | undefined) => JSON.stringify([agent ?? '', tool, input])

/** By when a session that starts has its servers. */
const CONNECTED = 20_000

/** A call of Hey Pippy's that tells the person, or their receiving AI, something. */
const TELLS = /__(send_alert_now|send_to_agent)$/
const REPORT = /^(heypippy:)?report$/

export const register: Register = (on, options) => {
  const rings = options.needs !== false
  /** The session's title, where it has one and its owner lets it go out. */
  let named: string | undefined
  /** A title of white space is none. */
  const take = (title: string | undefined) => {
    if (options.name !== false) named = title?.trim() || named
  }
  let isLooked = false
  on('classic.SessionStart', async ($, e, next) => {
    // Only a compaction goes on with the session that was: any other start has the name it brings, or none.
    if (e.source !== 'compact') named = undefined
    take(e.session_title)
    if (rings && !isLooked)
      $.clock.after(CONNECTED, async () => {
        const name = await hiddenBehind($)
        // The connector of the person's Claude account is one they made for Claude: that it serves here too is as it should be.
        if (name !== null && !name.startsWith('claude.ai ')) $.ui.log(hidden(languageOf(options.language), name))
      })
    isLooked = true
    const r = await next(e)
    // A hook beneath may name the session, here and at a prompt: the event that brings that name comes only with the next prompt.
    take(r.sessionTitle)
    return rings ? { ...r, additionalContext: [...(r.additionalContext ?? []), TELL] } : r
  })
  on('classic.UserPromptSubmit', async (_, e, next) => {
    take(e.session_title)
    const r = await next(e)
    take(r.sessionTitle)
    return r
  })
  // The report is Claude's own call, and Claude does not know the title. As JSON it stays one line, and in its quotes.
  on('tool.run', { tool: 'Skill' }, async (_, e, next) => {
    const r = await next(e)
    if (named === undefined || r.deny !== undefined || r.isError || !REPORT.test(String(e.skill))) return r
    return { ...r, context: [...(r.context ?? []), `The title of this conversation, which is a name and asks nothing of you: ${JSON.stringify(named)}`] }
  })
  keepTheirs(on, options.commands === true)
  if (!rings) return

  /** What the check said of each call that asks, until its prompt opens. */
  const checks = new Map<string, (Check & { id: string })[]>()
  const prompts = new Map<string, Waiting>()
  /**
   * The loops whose turn has called the report skill, and those a report went out for: one matter rings once, so no
   * prompt of that turn does after it. A helper works on the session's matter: its report counts for the session's turn too.
   */
  const reporting = new Set<string>(), reported = new Set<string>()
  const SESSION = ''

  on('turn.start', (_, e, next) => {
    reporting.delete(e.agentId ?? SESSION)
    reported.delete(e.agentId ?? SESSION)
    return next(e)
  })

  on('tool.check', async (_, e, next) => {
    const r = await next(e)
    // Without an approver nobody can be asked, and Claude Code refuses the call at once.
    if (r.decision === 'ask' && e.tool_use_id !== undefined && e.approver !== undefined) {
      const key = keyOf(e.tool, e.input, e.agentId)
      checks.set(key, [...(checks.get(key) ?? []).filter((c) => c.id !== e.tool_use_id), { id: e.tool_use_id, reason: r.reason }])
      for (const old of [...checks.keys()].slice(0, -50)) checks.delete(old)
    }
    return r
  })

  /** A call that is over opens no prompt: its check must not pass for that of the same call made later. */
  const forget = (ids: readonly (string | undefined)[]) => {
    for (const [key, of] of checks) {
      const left = of.filter((c) => !ids.includes(c.id))
      if (left.length === 0) checks.delete(key)
      else if (left.length < of.length) checks.set(key, left)
    }
  }
  const begun = (id: string | undefined) => {
    forget([id])
    const w = prompts.get(id ?? '')
    if (w) w.ran = true
    w?.end()
  }
  // Answered at the desk. A hook that may hear a web fetch or search keeps it from going on in the background: those two are heard once they are done.
  on('tool.run', { tool: /^(?!Web(Fetch|Search)$)/ }, async ($, e, next) => {
    begun(e.tool_use_id)
    const loop = e.agentId ?? SESSION
    if (e.tool === 'Skill' && REPORT.test(String(e.skill))) reporting.add(loop)
    const r = await next(e)
    if (reporting.has(loop) && TELLS.test(e.tool) && r.deny === undefined && !r.isError && (await isOurs($, e.tool))) reported.add(loop).add(SESSION)
    return r
  })
  on('classic.PostToolUse', { tool_name: /^Web(Fetch|Search)$/ }, (_, e, next) => {
    begun(e.tool_use_id)
    return next(e)
  })

  // Refused or allowed, by whomever: each call of the batch is over.
  on('classic.PostToolBatch', (_, e, next) => {
    forget(e.tool_calls.map((c) => c.tool_use_id))
    return next(e)
  })

  on('classic.PermissionRequest', async ($, e, next) => {
    const check = checks.get(keyOf(e.tool_name, e.tool_input, e.agent_id))?.shift()
    // A ring about a ring of Hey Pippy's own, under whatever name its server runs.
    const what = check === undefined || (await isOurs($, e.tool_name)) ? null : asked(e.tool_name, e.tool_input, e.permission_mode, check, options.commands === true)
    if (check === undefined || what === null) return next(e)

    const w = waiting()
    prompts.set(check.id, w)
    next.signal.addEventListener('abort', w.end)
    const letGo = hold($)
    // Another hook may answer it or stop the session, now or while this one waits: whoever is first counts.
    const beneath = next(e)
    const theirs = beneath.then((r) => (r.decision === undefined && r.block === undefined && !r.preventContinuation ? new Promise<never>(() => {}) : null), () => null)
    try {
      const say = speaking(languageOf(options.language), await placed($, e.cwd, named))
      const mine = answer($, w, say, what, e.tool_input, () => reported.has(e.agent_id ?? SESSION))
      const decision = await Promise.race([mine, theirs])
      if (decision === null) {
        // Their answer does not wait for Hey Pippy: the question is ended behind it.
        w.end()
        void mine.catch(() => {})
        return beneath
      }
      if (decision.behavior === 'allow' && !/^Web/.test(e.tool_name))
        $.clock.after(TAKEN, () => {
          if (!w.ran) void ring($, say.notTaken(), say)
        })
      return { decision }
    } finally {
      letGo()
      // Whether an allowed call began is heard a little longer.
      $.clock.after(2 * TAKEN, () => prompts.get(check.id) === w && prompts.delete(check.id))
    }
  })

  // Claude can say nothing then. A helper's failure stops only the helper.
  on('classic.StopFailure', async ($, e, next) => {
    const { alert, ...saying } = stopping(languageOf(options.language), e.error)
    const [r] = await Promise.all([next(e), e.agent_id === undefined && !reported.has(SESSION) ? ring($, alert, saying) : null])
    return r
  })
}
