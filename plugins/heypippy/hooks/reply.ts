// What a reply says. Words that mean yes, and only alone; words that mean no, also with more behind them; nothing for any other.

import type { Question } from './prompt'

const YES = new Set(['네', '넵', '넹', '예', '응', 'ㅇㅇ', 'ㅇㅋ', '오케이', '허락', '허락해', '허락해요', '허락합니다', '허용', '허용해', '승인', '승인합니다', '실행', '실행해', '실행해줘', '실행해 줘', 'yes', 'y', 'yep', 'yeah', 'ok', 'okay', 'allow', 'approve', 'approved', 'run it', 'go ahead'])
const NO = new Set(['아니요', '아니오', '아뇨', '아니', 'ㄴㄴ', '안돼', '안 돼', '안돼요', '안 돼요', '안됩니다', '안 됩니다', '하지마', '하지 마', '하지마세요', '하지 마세요', '거절', '거절합니다', '거부', '취소', '그만', 'no', 'n', 'nope', 'deny', 'denied', "don't", 'do not', 'stop', 'cancel'])

/** Without what changes no word: blanks around it, capitals, a full stop or an exclamation mark at its end. A question mark stays, and is no yes. */
const plain = (reply: string) => reply.normalize('NFC').trim().toLowerCase().replace(/[\s.!~。．！]+$/u, '').replace(/\s+/g, ' ').replace(/’/g, "'")

/** A no, what parts it from the words behind it, and those words. A mark is a comma, a stop or a dash, of either width. */
const BEGINS_WITH_NO = new RegExp(`^(${[...NO].sort((a, b) => b.length - a.length).join('|')})([\\s,.!;:~…，、。．！；：\\p{Pd}]+)(\\S.*)$`, 'u')
/** These open sentences that refuse nothing as well, "no problem" or "don't worry": they refuse with more behind them only where a mark or a line end parts the two. */
const OPENS_OTHERS = new Set(['no', 'n', "don't", 'do not', '아니'])

/** `no more`: a no that goes on, as in "no, use the other one". A yes that goes on is none, and neither is a no with a yes behind it. */
export const verdictOf = (reply: string): 'yes' | 'no' | 'no more' | null => {
  const words = plain(reply)
  if (YES.has(words)) return 'yes'
  if (NO.has(words)) return 'no'
  const [, no, between, more] = BEGINS_WITH_NO.exec(plain(reply.trim().replace(/\s*\n\s*/g, ', '))) ?? []
  if (no === undefined || YES.has(more!) || (OPENS_OTHERS.has(no) && between!.trim() === '')) return null
  return 'no more'
}

/** The answer a reply gives to a question: the choice whose number or name it is, otherwise its own words; null for an empty one. */
export const answerOf = (reply: string, { options = [], multiSelect = false }: Question): string | null => {
  const words = reply.trim()
  if (words === '') return null
  const numbered = /^\d+(?:번)?(?:[\s,]+\d+(?:번)?)*$/.test(words) ? words.split(/[\s,]+/).map((n) => options[parseInt(n, 10) - 1]?.label) : []
  if (numbered.length > 0 && numbered.every((l) => l !== undefined) && (multiSelect || numbered.length === 1)) return [...new Set(numbered)].join(', ')
  return options.find((o) => plain(o.label) === plain(words))?.label ?? words
}
