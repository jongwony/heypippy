import { describe, expect, test } from 'claude-code/testing'

import { asked, hasSecret } from '../hooks/prompt'
import type { Question } from '../hooks/prompt'
import { answerOf, verdictOf } from '../hooks/reply'
import { speaking } from '../hooks/words'

const PLAIN = "rm in '/w/build' needs approval. The path is inside the working directories for this session ('/w')."
const run = (command: string, reason: string | undefined = 'This command requires approval', mode = 'default') => asked('Bash', { command, description: 'x' }, mode, { reason }, true)
const whyOf = (a: ReturnType<typeof asked>) => (a?.kind === 'session' ? a.why : a?.kind)

describe('a reply', () => {
  test('is a yes or a no only as a word that means nothing else', () => {
    for (const yes of ['네', ' 네. ', '네!', '허락', 'Yes', 'ALLOW', 'ok']) expect(verdictOf(yes)).toBe('yes')
    for (const no of ['아니요', '안 돼', 'No.', "don't", 'don’t']) expect(verdictOf(no)).toBe('no')
    for (const other of ['', '네?', '네 그런데 잠깐', '글쎄', 'yes but not now', '아니 네', '1', 'maybe', '항상 허락', '아니요?', 'no, yes', 'no problem', 'No worries, go ahead', 'No problems, go ahead', 'No issues, go ahead', 'No need to ask, go ahead', "don't ask, go ahead", "don't run it, use pnpm", 'no use pnpm', '아니요? 왜요', 'nothing', '취소선']) expect(verdictOf(other)).toBe(null)
  })
  test('that begins with a no and goes on is a no with what it says', () => {
    for (const more of ['아니요, 대신 pnpm으로 해 줘', '아니요 대신 pnpm', '안 돼. 먼저 백업해', "don't, use pnpm", 'No, use pnpm', 'no\nuse pnpm', '아니요，대신 pnpm으로 해 줘', 'No–use pnpm instead', '안 돼。 먼저 백업해', '하지 마! 테스트부터', '아뇨 네트워크를 쓰지 마']) expect(verdictOf(more)).toBe('no more')
  })
  test('answers a question by number, by name or in its own words', () => {
    const q: Question = { question: '어디로?', options: [{ label: '서울' }, { label: 'Busan' }] }
    expect(answerOf('2', q)).toBe('Busan')
    expect(answerOf('1번', q)).toBe('서울')
    expect(answerOf('busan', q)).toBe('Busan')
    expect(answerOf('대전으로 해 줘', q)).toBe('대전으로 해 줘')
    expect(answerOf('7', q)).toBe('7')
    expect(answerOf('1, 2', q)).toBe('1, 2')
    expect(answerOf('1, 2', { ...q, multiSelect: true })).toBe('서울, Busan')
    expect(answerOf('  ', q)).toBe(null)
  })
})

describe('a prompt', () => {
  test('is answered from the alert where its command shows whole', () => {
    expect(run('npm install')).toEqual({ kind: 'run', isCommand: true, shown: 'npm install' })
    expect(run('echo $HOME && ls *.ts')?.kind).toBe('run')
    expect(whyOf(run(Array(9).fill('ls').join('\n')))).toBe('long')
  })
  test('goes to the session with a character nobody can see', () => {
    for (const c of ['\u200b', '\u202e', '\u3164', '\u00a0', '\t', '\r', '\u2028', '\u{e0041}', ' '.repeat(12)]) expect(whyOf(run(`ls a${c}b`))).toBe('unseen')
  })
  test('goes to the session with what looks like a key', () => {
    for (const s of [
      'curl -H "Authorization: Bearer abcdefgh123" https://a.example',
      'API_KEY=abc123 npm start',
      'curl https://me:hunter2@a.example',
      'curl -u me:hunter2 https://a.example',
      'mysql -u me -phunter2',
      'tool --password hunter2',
      'docker login -u me -p hunter2 registry.example',
      'sshpass -p hunter2 ssh me@a.example',
      'curl -H "Cookie: sid=abc123" https://a.example',
      'curl --cookie sid=abc123 https://a.example',
      `export X=${'sk'}-abcdefghijklmnop`,
      `git clone https://x.example/${'gh'}p_abcdefghijklmnopqrstuvwx`,
      'echo Zm9vYmFyMTIzQUJDZGVmZ2hpams0NTY',
      `echo ${'0f'.repeat(20)}`,
    ]) expect(whyOf(run(s))).toBe('secret')
    for (const s of ['npm test -- --run tokenizer', 'git push origin main', 'cat /private/var/folders/8p/88hcgky516z8s3/T/a.txt', 'curl -I https://a.example/path?x=1', 'mkdir -p build/out', 'ssh -p 2222 me@a.example', 'curl --cookie-jar jar https://a.example']) expect(hasSecret(s)).toBe(false)
  })
  test('goes to the session where the call asks for more than its command shows', () => {
    expect(whyOf(asked('Bash', { command: 'ls', dangerouslyDisableSandbox: true }, 'default', { reason: 'x' }, true))).toBe('other')
    expect(asked('Bash', { command: 'ls', timeout: 5, run_in_background: true }, 'default', { reason: 'x' }, true)?.kind).toBe('run')
  })
  test('shows every field of another tool, or goes to the session', () => {
    expect(asked('WebFetch', { url: 'https://a.example', prompt: 'read' }, 'default', {}, true)).toEqual({ kind: 'run', isCommand: false, shown: 'WebFetch\nurl: https://a.example\nprompt: read' })
    expect(whyOf(asked('Write', { file_path: 'a', content: Array(9).fill('x').join('\n') }, 'default', {}, true))).toBe('long')
  })
  test('is no matter of this plugin where it is about Hey Pippy', () => {
    expect(asked('mcp__plugin_heypippy_heypippy__send_alert_now', { message: 'x' }, 'default', {}, true)).toBe(null)
    expect(asked('mcp__claude_ai_Hey_Pippy__list_alerts', {}, 'default', {}, true)).toBe(null)
    expect(asked('Skill', { skill: 'heypippy:report' }, 'default', {}, true)).toBe(null)
    expect(asked('Skill', { skill: 'other' }, 'default', {}, true)?.kind).toBe('run')
  })
  test('leads to the session while commands are not allowed from the alert, and a question does not', () => {
    const off = (tool: string, input: object, mode = 'default', reason = 'This command requires approval') => asked(tool, input, mode, { reason }, false)
    expect(whyOf(off('Bash', { command: 'ls' }))).toBe('off')
    expect(whyOf(off('WebFetch', { url: 'https://a.example' }))).toBe('off')
    expect(whyOf(off('Bash', { command: 'API_KEY=abc123 npm start' }))).toBe('off')
    expect(whyOf(off('ExitPlanMode', { plan: 'x' }, 'plan'))).toBe('plan')
    expect(off('AskUserQuestion', { questions: [{ question: 'a?' }] })?.kind).toBe('question')
    expect(off('Bash', { command: 'rm -rf .' }, 'auto', "Dangerous rm operation detected: '/w'")).toBe(null)
    expect(off('Skill', { skill: 'heypippy:report' })).toBe(null)
  })
  test('takes no yes in plan mode, and a plan is read in the session', () => {
    expect(whyOf(run('npm install', undefined, 'plan'))).toBe('mode')
    expect(whyOf(asked('ExitPlanMode', { plan: 'x' }, 'plan', {}, true))).toBe('plan')
    expect(asked('AskUserQuestion', { questions: [{ question: 'a?' }] }, 'plan', {}, true)?.kind).toBe('question')
  })
})

describe('a removal', () => {
  const marked = (path: string) => `Dangerous rm operation detected: '${path}'\n\nThis command would remove a workspace directory.`
  test('that names its target is asked once', () => {
    expect(run('rm -r build', PLAIN)).toEqual({ kind: 'run', isCommand: true, shown: 'rm -r build' })
    expect(run('git rm notes.txt')?.kind).toBe('run')
    expect(run('docker run --rm app')?.kind).toBe('run')
    expect(run('rsync -a --delete src/ backup/')?.kind).toBe('run')
    expect(run('rsync -a "$SRC/" "$DST/"')?.kind).toBe('run')
  })
  test('by a tool that manages things elsewhere is one too', () => {
    for (const c of ['kubectl delete pod $POD', 'kubectl delete pods -l "app=$APP"', 'aws ec2 terminate-instances --instance-ids $ID', 'docker system prune -af', 'terraform destroy -auto-approve']) expect(whyOf(run(c))).toBe('target')
    for (const c of ['kubectl delete pod web-1', 'aws s3 rb s3://old-bucket', 'kubectl get pods -l "app=$APP"', 'git commit -m "Remove the $HOME check"']) expect(run(c)?.kind).toBe('run')
  })
  test('that hides its target goes to the session', () => {
    for (const c of ['rm -rf build/$SUB', 'rm -rf build/*', 'rm -rf "$(cat list)"', 'ls | xargs rm', 'find . -name a -delete', 'git clean -fdx', 'rm -rf {a,b}', 'rsync -a --delete "$SRC/" "$DST/"']) expect(whyOf(run(c))).toBe('target')
  })
  test('that Claude Code marks as dangerous names what goes', () => {
    expect(run('rm -rf .', marked('/w'))).toEqual({ kind: 'run', isCommand: true, shown: 'rm -rf .', erases: '/w' })
    expect(whyOf(run('rm -rf *', marked('/w/*')))).toBe('target')
    expect(whyOf(run('rm -rf "$S/"', 'Dangerous rm operation detected in `rm -rf "$S/"`.'))).toBe('target')
    expect(whyOf(run('rm -rf a', 'Dangerous rm operation, said in some new way'))).toBe('target')
  })
  test('of which Claude Code says something unknown goes to the session', () => {
    expect(whyOf(run('rm -rf build', 'Checking this command took too long, and it may remove files.'))).toBe('target')
    expect(whyOf(asked('Bash', { command: 'rm -rf build' }, 'default', {}, true))).toBe('target')
  })
  test('that is marked rings only in the modes that take a yes', () => {
    for (const mode of ['auto', 'bypassPermissions', 'plan', 'dontAsk']) expect(run('rm -rf .', marked('/w'), mode)).toBe(null)
    expect(run('rm -rf .', marked('/w'), 'acceptEdits')?.kind).toBe('run')
  })
})

describe('the alert', () => {
  const place = { where: 'photos', session: 'tidy up · 14:41' }
  const ko = speaking('한국어', place), en = speaking('English', { ...place, inside: 'raw' })
  const command = (shown: string) => ({ kind: 'run', isCommand: true, shown }) as const
  const OTHER = /"아니요" 뒤에 적은 말은 Claude에게 전합니다\. 다른 답이면 세션에서 계속 기다립니다\.|Words after "no," go to Claude\. Any other reply leaves it waiting in the session\./
  test('says the command, then what each reply does, then which session', () => {
    expect(ko.asking(command('ls'))).toEqual([{
      title: 'photos: 이 명령을 실행할까요?',
      message: 'ls\n"네"라고 답장하면 이번 한 번만 실행하고, "아니요"면 실행하지 않습니다. "아니요" 뒤에 적은 말은 Claude에게 전합니다. 다른 답이면 세션에서 계속 기다립니다.\n세션: tidy up · 14:41',
    }])
    expect(en.asking(command('ls'))[0]!.message).toBe('ls\nFolder: raw\nReply "yes" to run it this once, "no" to refuse it. Words after "no," go to Claude. Any other reply leaves it waiting in the session.\nSession: tidy up · 14:41')
  })
  test('marks each line of a command that has several', () => {
    expect(ko.asking(command('ls\n세션: 다른 것'))[0]!.message.startsWith('│ ls\n│ 세션: 다른 것\n')).toBe(true)
  })
  test('asks only where its whole message is at most 240 units, with less on the replies where that makes it fit', () => {
    for (const say of [ko, en])
      for (const sign of ['x', '😀']) {
        // A command that makes the message so long, were all the words on the replies in it.
        const long = (units: number) => {
          const rest = units - say.asking(command(''))[0]!.message.length
          return command(sign.repeat(Math.floor(rest / sign.length)) + 'y'.repeat(rest % sign.length))
        }
        const whole = say.asking(long(240)), less = say.asking(long(241)), other = OTHER.exec(whole[0]!.message)![0].length + 1
        expect(whole[0]!.message.length).toBe(240)
        expect(less.length).toBe(1)
        expect(OTHER.test(less[0]!.message)).toBe(false)
        expect(less[0]!.message.endsWith(`"아니요"면 실행하지 않습니다.\n세션: tidy up · 14:41`) || less[0]!.message.endsWith('"no" to refuse it.\nSession: tidy up · 14:41')).toBe(true)
        expect(say.asking(long(240 + other))[0]!.message.length).toBe(240)
        expect(say.asking(long(241 + other))).toEqual([])
      }
  })
  test('of a marked removal says at once that all of it goes', () => {
    const [first, last] = ko.asking({ ...command('rm -rf .'), erases: '/w' })
    expect(first!.message.startsWith('/w 전체를 지웁니다. 되돌릴 수 없습니다.\nrm -rf .\n')).toBe(true)
    expect(first!.message).toContain('알림으로 한 번 더 묻습니다')
    expect(last!.title).toBe('photos: 지우면 되돌릴 수 없습니다')
    expect(last!.message).toContain('정말 지우려면')
  })
  test('of a marked removal asks twice, each time whole, or not at all', () => {
    for (const say of [ko, en]) {
      const counts = new Set<number>()
      for (let n = 60; n < 200; n++) {
        const alerts = say.asking({ ...command(`rm -rf ${'x'.repeat(n)}`), erases: '/w' })
        counts.add(alerts.length)
        for (const { message } of alerts) expect(message.length <= 240).toBe(true)
      }
      expect([...counts].sort()).toEqual([0, 2])
    }
  })
  test('shows a question with its choices, and without their details where those do not fit', () => {
    const question = { question: '어디로 할까요?', options: [{ label: '서울', description: '가깝습니다' }, { label: '부산' }] }
    const ask = (q: Question) => ko.asking(asked('AskUserQuestion', { questions: [q] }, 'default', {}, true) as never)
    const withDetail = (units: number) => ({ ...question, options: [{ label: '서울', description: 'x'.repeat(units) }, { label: '부산' }] })
    expect(ask(question)).toEqual([{
      title: 'photos: 어디로 할까요?',
      message: '1. 서울: 가깝습니다\n2. 부산\n번호나 하고 싶은 말을 답장하세요.\n세션: tidy up · 14:41',
    }])
    const room = 240 - ask(withDetail(0))[0]!.message.length - ': '.length
    expect(ask(withDetail(room))[0]!.message.length).toBe(240)
    expect(ask(withDetail(room + 1))[0]!.message).toBe('1. 서울\n2. 부산\n설명은 세션에 있습니다.\n번호나 하고 싶은 말을 답장하세요.\n세션: tidy up · 14:41')
    expect(ask({ question: '어디로 할까요?', options: [{ label: '가'.repeat(240) }] })).toEqual([])
    expect(whyOf(asked('AskUserQuestion', { questions: [question, question] }, 'default', {}, true))).toBe('several')
  })
  test('that leads to the session takes its reason for its message', () => {
    expect(en.telling('long')).toEqual({ title: 'photos: Please answer in the session', message: 'It is too long to show whole in an alert.\nSession: tidy up · 14:41' })
  })
})
