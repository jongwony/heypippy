// What a waiting prompt asks, and whether a notification may answer it. Decided by code alone.

/** What Claude Code's own check said of the call that waits: `reason` is its sentence on why it asks. */
export type Check = { reason?: string }

export type Question = {
  question: string
  options?: readonly { label: string; description?: string }[]
  multiSelect?: boolean
}

/** Why a prompt can be answered in the session alone. */
export type Why = 'off' | 'long' | 'secret' | 'unseen' | 'target' | 'mode' | 'plan' | 'several' | 'replies' | 'other'

export type Asked =
  /** `erases`: Claude Code marks it as a dangerous removal, of this path. */
  | { kind: 'run'; isCommand: boolean; shown: string; erases?: string }
  /** `isBrief`: the choices' details cannot be shown, whatever the room. */
  | { kind: 'question'; question: Question; isBrief: boolean }
  | { kind: 'session'; why: Why }

/**
 * The most that shows whole: of an alert's message as it is sent, UTF-16 units with its line ends, as iOS cuts a longer
 * one without a mark; of a command, lines.
 */
export const FITS = { units: 240, lines: 8 }

const HANGUL_FILLERS = '\\u115f\\u1160\\u3164\\uffa0'
/** What a person cannot see on the screen, or sees elsewhere than it stands: controls, format and bidi marks, odd blanks, and a long run of blanks. */
const UNSEEN = new RegExp(`[^\\P{C}\\n]|[\\p{Zl}\\p{Zp}\\u2800${HANGUL_FILLERS}]|[^\\P{Zs} ]| {9,}|\\n\\s*\\n\\s*\\n`, 'u')

const SECRETS: readonly RegExp[] = [
  /-----BEGIN/,
  /\b(sk|pk|rk)[-_][\w-]{12}/,
  /\bp[a-z]\d\.[\w-]{8}/,
  /\bgh[a-z]_\w{16}|\bgithub_pat_|\bglpat-|\bxox[a-z]-|\bAKIA[0-9A-Z]{12}|\bAIza[\w-]{20}|\bya29\.|\bnpm_\w{20}/,
  /\beyJ[\w-]{8,}\./,
  /\bbearer\s+[\w+/=.-]{6}/i,
  /:\/\/[^/\s:@]*:[^/\s@]+@/,
  /(^|\s)(-u|--user)[ =]?['"]?[^\s:]+:[^\s]/,
  /\bmysql\w*\s(.*\s)?-p\S/,
  /\b(sshpass|login)\s(.*\s)?-p\s*[^\s-]/,
  /[\w-]*(pass(word|wd|phrase)?|secret|token|api[-_]?key|access[-_]?key|private[-_]?key|credentials?|authorization|cookie)[\w-]*['"]?\s*[=:]\s*['"]?[^\s'"]/i,
  /--?(pass(word|wd|phrase)?|secret|token|api-?key|key|credentials?|cookie)\s+['"]?[^\s'"-]/i,
  /\b[0-9a-f]{32,}\b/i,
]
/** A long word of small letters, capitals and digits, as a key is; a path is read part by part. */
const looksDrawn = (text: string) =>
  text.split(/[^A-Za-z0-9+=_-]+/).some((w) => w.length >= 24 && /[a-z]/.test(w) && /[A-Z]/.test(w) && /\d/.test(w))
export const hasSecret = (text: string): boolean => SECRETS.some((s) => s.test(text)) || looksDrawn(text)

/** Whether the whole alert fits is known only with its words (words.ts). */
const unshowable = (text: string): Why | null =>
  hasSecret(text) ? 'secret'
    : UNSEEN.test(text) ? 'unseen'
    : text.split('\n').length > FITS.lines ? 'long'
    : null

/** A command that may remove something, by its words. */
const REMOVES =
  /(^|[^\w-])(rm|rmdir|unlink|shred|srm|trash|rimraf|rmtree|rmsync|unlinksync|remove-item|del|erase|rd|dd|truncate)(?![\w-])|\bmkfs|\s--?delete\b|\bgit\s(.*\s)?clean\b|\b(kubectl|helm|aws|az|gcloud|gh|docker|podman|terraform|pulumi)\s[^\n|;&]*\b(delete|destroy|prune|remove|uninstall|terminate|rb)\b/i
/** Words that keep what a command removes out of sight: a variable, a pattern, a list from elsewhere. */
const HIDES = /[$`*?[\]{}]|<\(|\b(xargs|eval)\b|\s-(delete|exec|execdir)\b|\bgit\s(.*\s)?clean\b|\b(docker|podman)\s[^\n|;&]*\bprune\b|\b(terraform|pulumi)\s[^\n|;&]*\bdestroy\b/
/** The two ways Claude Code speaks of a removal, as of 2.1.358 (scripts/answer-trial.mjs). Any other sentence is not understood. */
const MARKED = /^Dangerous rm(?:dir)? operation detected: '([^'\n]+)'/
const PLAIN = /\bneeds approval\b|\brequires approval\b|which is a sensitive file|^Commands that change directories/
export const isMarked = (reason = ''): boolean => /dangerous/i.test(reason)

type Fields = Readonly<Record<string, unknown>>
const fields = (input: unknown): Fields => (typeof input === 'object' && input !== null ? (input as Fields) : {})
/** What a shell tool's input may hold beside the command and change nothing of what runs. */
const BESIDE = ['command', 'description', 'timeout', 'run_in_background']

const ofCommand = (input: Fields, command: string, reason: string | undefined): Asked => {
  if (Object.keys(input).some((k) => !BESIDE.includes(k) && input[k])) return { kind: 'session', why: 'other' }
  const why = unshowable(command)
  if (why) return { kind: 'session', why }
  const run = { kind: 'run', isCommand: true, shown: command } as const
  const marked = isMarked(reason)
  if (!marked && !REMOVES.test(command)) return run
  if (HIDES.test(command)) return { kind: 'session', why: 'target' }
  if (!marked) return PLAIN.test(reason ?? '') ? run : { kind: 'session', why: 'target' }
  const erases = MARKED.exec(reason!)?.[1]
  return erases === undefined || HIDES.test(erases) || unshowable(erases) ? { kind: 'session', why: 'target' } : { ...run, erases }
}

const ofQuestions = (questions: unknown): Asked => {
  if (!Array.isArray(questions) || questions.length === 0) return { kind: 'session', why: 'other' }
  if (questions.length > 1) return { kind: 'session', why: 'several' }
  const question = questions[0] as Question
  const labels = [question.question, ...(question.options ?? []).map((o) => o.label)].join('\n')
  const all = [labels, ...(question.options ?? []).map((o) => o.description ?? '')].join('\n')
  if (hasSecret(all)) return { kind: 'session', why: 'secret' }
  const why = unshowable(labels)
  return why ? { kind: 'session', why } : { kind: 'question', question, isBrief: unshowable(all) !== null }
}

/** What the prompt asks; null for one that this plugin leaves alone. `commands`: the person lets a reply allow a command or a tool. */
export const asked = (tool: string, input: unknown, mode: string | undefined, check: Check, commands: boolean): Asked | null => {
  const given = fields(input)
  // A ring about a ring of Hey Pippy's own.
  if (/hey_?pippy/i.test(tool) || (tool === 'Skill' && /hey-?pippy/i.test(String(given.skill)))) return null
  // Only these two modes take a yes to a marked removal from a hook. In the others Claude Code refuses it itself after two minutes.
  if (isMarked(check.reason) && mode !== 'default' && mode !== 'acceptEdits') return null
  if (tool === 'AskUserQuestion') return ofQuestions(given.questions)
  if (tool === 'ExitPlanMode') return { kind: 'session', why: 'plan' }
  // Claude Code takes no yes of a hook in plan mode.
  if (mode === 'plan') return { kind: 'session', why: 'mode' }
  if (!commands) return { kind: 'session', why: 'off' }
  if (typeof given.command === 'string') return ofCommand(given, given.command, check.reason)
  const shown = [tool, ...Object.entries(given).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)].join('\n')
  const why = unshowable(shown)
  return why ? { kind: 'session', why } : { kind: 'run', isCommand: false, shown }
}
