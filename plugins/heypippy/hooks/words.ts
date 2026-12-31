// The words of the alerts.

import { FITS } from './prompt'
import type { Asked, Question, Why } from './prompt'

export type Alert = { title: string; message: string; link?: string; importance?: number }
/** `where`: the project's folder. `inside`: the folder the call runs in, where it is another one. `session`: what tells this session from others of that folder, and when its prompt began to wait. `conversation`: the session's title, where it has one. */
export type Place = { where: string; inside?: string; session: string; conversation?: string }

const WORDS = {
  한국어: {
    run: '이 명령을 실행할까요?',
    allow: '이 일을 허락할까요?',
    erase: '이 삭제를 실행할까요?',
    choose: '골라 주세요',
    session: '세션에서 답해 주세요',
    notTaken: '실행하지 못했습니다',
    yesNo: '"네"라고 답장하면 이번 한 번만 실행하고, "아니요"면 실행하지 않습니다.',
    first: '"네"라고 답장하면 알림으로 한 번 더 묻습니다. "아니요"면 실행하지 않습니다.',
    last: '정말 지우려면 "네"라고 답장하세요. "아니요"면 실행하지 않습니다.',
    other: ' "아니요" 뒤에 적은 말은 Claude에게 전합니다. 다른 답이면 세션에서 계속 기다립니다.',
    erases: (path: string) => `${path} 전체를 지웁니다. 되돌릴 수 없습니다.`,
    eraseTitle: '지우면 되돌릴 수 없습니다',
    one: '번호나 하고 싶은 말을 답장하세요.',
    many: '번호나 하고 싶은 말을 답장하세요. 여럿이면 "1, 3"처럼 씁니다.',
    free: '하고 싶은 말을 답장하세요.',
    brief: '설명은 세션에 있습니다.',
    refused: '"네"를 받았지만 Claude Code가 받아들이지 않았습니다. 세션에서 답해 주세요.',
    inside: '폴더',
    of: '세션',
    background: (where: string) => `${where}: Claude Code가 허락이나 답을 기다리며 보낸 알림.`,
    unreached: (why: string | null) => `삐삐로 알리지 못했습니다: ${why ?? '이 연결은 알림을 보낼 수 없습니다. 삐삐 앱의 설정 → AI 연결에서 켤 수 있습니다.'}`,
    hidden: (name: string) => `Claude Code가 이 플러그인의 삐삐 연결 대신 주소가 같은 다른 항목을 씁니다: ${name}. 질문과 허락은 그 항목으로 울립니다. 보고도 묻지 않고 보내게 하려면 그 항목을 지우세요.`,
    stopped: {
      limit: '사용 한도에 닿아 멈췄습니다.',
      account: '로그인이나 결제를 확인해야 해서 멈췄습니다.',
      error: '오류가 나서 하던 일을 멈췄습니다.',
    },
    ofStop: '한도나 오류로 멈춘 Claude Code 세션.',
    why: {
      off: '명령을 실행하거나 도구를 써도 되는지 묻고 있습니다.',
      long: '길어서 알림에 다 담지 못했습니다.',
      secret: '열쇠처럼 보이는 글이 있어 알림에 싣지 않았습니다.',
      unseen: '눈에 보이지 않는 글자가 있어 알림에서는 답할 수 없습니다.',
      target: '지우는 명령인데, 무엇이 지워지는지 명령만으로는 알 수 없습니다.',
      mode: '계획 모드에서는 세션에서만 허락할 수 있습니다.',
      plan: 'Claude가 세운 계획을 보고 정해 주세요.',
      several: '질문이 여러 개입니다.',
      replies: '이 연결은 답장을 읽을 수 없습니다. 삐삐 앱의 설정 → AI 연결에서 켤 수 있습니다.',
      other: '알림에서는 허락할 수 없는 일입니다.',
    } satisfies Record<Why, string>,
  },
  English: {
    run: 'Run this command?',
    allow: 'Allow this?',
    erase: 'Run this removal?',
    choose: 'Your choice, please',
    session: 'Please answer in the session',
    notTaken: 'It did not run',
    yesNo: 'Reply "yes" to run it this once, "no" to refuse it.',
    first: 'Reply "yes" and one more alert asks you again, "no" to refuse it.',
    last: 'Reply "yes" only if you really want it removed, "no" to refuse it.',
    other: ' Words after "no," go to Claude. Any other reply leaves it waiting in the session.',
    erases: (path: string) => `This removes all of ${path}. It cannot be undone.`,
    eraseTitle: 'This removal cannot be undone',
    one: 'Reply with a number or in your own words.',
    many: 'Reply with a number or in your own words. For several, write "1, 3".',
    free: 'Reply in your own words.',
    brief: 'The session has the details.',
    refused: 'Your "yes" came, but Claude Code did not take it. Please answer in the session.',
    inside: 'Folder',
    of: 'Session',
    background: (where: string) => `${where}: an alert of Claude Code waiting for a permission or an answer.`,
    unreached: (why: string | null) => `Hey Pippy could not tell you: ${why ?? 'this connection may not send alerts. You can allow it in the Hey Pippy app: 설정 → AI 연결 (Settings → AI connections).'}`,
    hidden: (name: string) => `Claude Code uses "${name}", which has the same address, in place of this plugin's connection to Hey Pippy. Questions and permissions ring through it. For reports to go out without asking too, remove "${name}".`,
    stopped: {
      limit: 'It stopped at its usage limit.',
      account: 'It stopped: check its sign-in or your plan.',
      error: 'It was stopped by an error before its work was done.',
    },
    ofStop: 'A Claude Code session that a limit or an error stopped.',
    why: {
      off: 'It asks whether it may run a command or use a tool.',
      long: 'It is too long to show whole in an alert.',
      secret: 'It holds what looks like a key, so the alert does not show it.',
      unseen: 'It holds characters that cannot be seen, so an alert cannot answer it.',
      target: 'It removes something, and the command alone does not say what.',
      mode: 'In plan mode only the session can allow it.',
      plan: 'Claude has a plan for you to look at.',
      several: 'It asks more than one question.',
      replies: 'This connection may not read your replies. You can allow it in the Hey Pippy app: 설정 → AI 연결 (Settings → AI connections).',
      other: 'An alert cannot allow this.',
    } satisfies Record<Why, string>,
  },
} as const

export type Language = keyof typeof WORDS
export const languageOf = (option: unknown): Language => (option === 'English' ? 'English' : '한국어')

/** Lines of a command that has several, each marked: none can pass for a word of this alert. */
const marked = (shown: string) => (shown.includes('\n') ? shown.split('\n').map((l) => `│ ${l}`).join('\n') : shown)
const cut = (text: string, most: number) => ([...text].length > most ? `${[...text].slice(0, most - 1).join('')}…` : text)
const TITLE = 40

const choices = ({ options = [] }: Question, isBrief: boolean) =>
  options.map((o, i) => `${i + 1}. ${o.label}${isBrief || !o.description ? '' : `: ${o.description}`}`)

export const speaking = (language: Language, place: Place) => {
  const w = WORDS[language]
  const titled = (title: string) => `${cut(place.where, 30)}: ${title}`
  const body = (...lines: (string | undefined)[]) => [...lines, `${w.of}: ${place.session}`].filter((l) => l !== undefined).join('\n')
  const inside = place.inside === undefined ? undefined : `${w.inside}: ${place.inside}`
  /** The first of these that shows whole, under the title; none where none does. */
  const whole = (title: string, ...messages: string[]): Alert[] => {
    const message = messages.find((m) => m.length <= FITS.units)
    return message === undefined ? [] : [{ title: titled(title), message }]
  }
  return {
    background: w.background(place.where),
    conversation: place.conversation,
    unreached: w.unreached,
    /**
     * The alerts that ask, in their order, each one whole where it is held open: with what any other word does where
     * that fits too. None where one of them would not be whole: then only the session can answer.
     */
    asking: (asked: Exclude<Asked, { kind: 'session' }>): Alert[] => {
      if (asked.kind === 'run') {
        const { erases } = asked
        const told = (reply: string, first?: string) => [reply + w.other, reply].map((r) => body(first, marked(asked.shown), inside, r))
        if (erases === undefined) return whole(asked.isCommand ? w.run : w.allow, ...told(w.yesNo))
        // A removal that Claude Code marks as dangerous is asked twice: in the modes that take this answer nothing else stops it.
        const twice = [...whole(w.erase, ...told(w.first, w.erases(erases))), ...whole(w.eraseTitle, ...told(w.last, w.erases(erases)))]
        return twice.length === 2 ? twice : []
      }
      const { question } = asked
      const isTitle = [...question.question].length <= TITLE && !question.question.includes('\n')
      const said = (isBrief: boolean) =>
        body(
          isTitle ? undefined : question.question,
          ...choices(question, isBrief),
          isBrief ? w.brief : undefined,
          !question.options?.length ? w.free : question.multiSelect ? w.many : w.one,
        )
      return whole(isTitle ? question.question : w.choose, ...(asked.isBrief ? [] : [said(false)]), said(true))
    },
    /** The alert that leads to the session, and takes no reply. */
    telling: (why: Why): Alert => ({ title: titled(w.session), message: body(w.why[why]) }),
    /** After a yes that Claude Code did not take. */
    notTaken: (): Alert => ({ title: titled(w.notTaken), message: body(w.refused) }),
  }
}

export const hidden = (language: Language, name: string): string => WORDS[language].hidden(name)

/** What a session cannot say itself: a limit or an error stopped it. The same words from every session, so that several stopped at once are one alert. */
export const stopping = (language: Language, error: string) => {
  const { stopped, ofStop, unreached } = WORDS[language]
  const why = error === 'rate_limit' ? 'limit' : /^(authentication_failed|oauth_org_not_allowed|account_on_hold|billing_error|cloud_credential_error)$/.test(error) ? 'account' : 'error'
  const alert: Alert = { title: 'Claude Code', message: stopped[why], link: 'https://claude.ai/code', importance: 0.5 }
  return { alert, background: ofStop, unreached }
}
