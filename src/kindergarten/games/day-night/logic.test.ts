import { describe, expect, it } from 'vitest'
import {
  ANSWER_OF,
  CLOCK_PHRASES,
  answerSides,
  clockText,
  dayNightReducer,
  leadPhrase,
  makeTasks,
  newGame,
  plan,
  seeded,
  sideOf,
  wrongPhrase,
  yesPhrase,
  type DayNightState,
} from './logic'

const play = (s: DayNightState, ...times: ('day' | 'night')[]) => times.reduce((st, time) => dayNightReducer(st, { type: 'choose', time, hintsOn: true }), s)

describe('„Ден и нощ“ — задачи', () => {
  it('3, 4 и 5 задачи; първо пряко „ден“ и „нощ“', () => {
    expect(plan(3)).toEqual(['day', 'night', 'sleep'])
    expect(plan(4)).toEqual(['day', 'night', 'play', 'sleep'])
    expect(plan(5)).toEqual(['day', 'night', 'play', 'sleep', 'stars'])
    for (const n of [3, 4, 5]) expect(makeTasks(n, seeded(n)).length).toBe(n)
  })

  it('и в двата вида задачи има верен отговор „ден“ и верен отговор „нощ“', () => {
    for (const n of [3, 4, 5]) {
      const answers = new Set(makeTasks(n, seeded(1)).map((t) => t.answer))
      expect(answers).toEqual(new Set(['day', 'night']))
    }
  })

  it('верният отговор е на страната, определена от разбъркването', () => {
    for (let seed = 1; seed < 200; seed++) {
      for (const t of makeTasks(5, seeded(seed))) {
        expect(t.answer).toBe(ANSWER_OF[t.lead])
        expect(sideOf(t, 'day')).not.toBe(sideOf(t, 'night'))
      }
    }
  })

  it('верният отговор никога не е три поредни пъти от една и съща страна', () => {
    for (let seed = 1; seed < 500; seed++) {
      const tasks = makeTasks(5, seeded(seed))
      const sides = tasks.map((t) => sideOf(t, t.answer))
      for (let i = 2; i < sides.length; i++) expect(sides[i] === sides[i - 1] && sides[i] === sides[i - 2], `seed ${seed}`).toBe(false)
    }
    // и при „винаги ляво“ генератор
    expect(answerSides(5, () => 0)).toEqual(['left', 'left', 'right', 'left', 'left'])
  })

  it('мястото наистина се разбърква (и двете страни се срещат)', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed < 50; seed++) for (const t of makeTasks(5, seeded(seed))) seen.add(sideOf(t, t.answer))
    expect(seen).toEqual(new Set(['left', 'right']))
  })
})

describe('„Ден и нощ“ — ход на играта', () => {
  it('верен избор от първия опит', () => {
    const s0 = newGame(makeTasks(3, seeded(3)))
    const s1 = play(s0, s0.tasks[0].answer)
    expect(s1.phase).toBe('success')
    expect(s1.firstTry).toBe(1)
    expect(s1.hinted).toBe(0)
  })

  it('първа грешка: без откроен признак; втора — признакът се откроява (при включени подсказки)', () => {
    const s0 = newGame(makeTasks(3, seeded(3)))
    const wrong = s0.tasks[0].answer === 'day' ? 'night' : 'day'
    const s1 = play(s0, wrong)
    expect(s1.phase).toBe('play')
    expect(s1.hint).toBe(false)
    const s2 = play(s1, wrong)
    expect(s2.hint).toBe(true)
    const s3 = play(s2, s0.tasks[0].answer)
    expect(s3.phase).toBe('success')
    expect(s3.firstTry).toBe(0)
    expect(s3.hinted).toBe(1)
  })

  it('при изключени подсказки признакът не се откроява и не се брои', () => {
    let s = newGame(makeTasks(3, seeded(3)))
    const wrong = s.tasks[0].answer === 'day' ? 'night' : 'day'
    for (let i = 0; i < 4; i++) s = dayNightReducer(s, { type: 'choose', time: wrong, hintsOn: false })
    expect(s.hint).toBe(false)
    expect(wrongPhrase(4, s.tasks[0].answer, false)).toBe('clock.retry')
    s = dayNightReducer(s, { type: 'choose', time: s.tasks[0].answer, hintsOn: false })
    expect(s.hinted).toBe(0)
  })

  it('първата грешка — спокойно насочване; следващите — признакът', () => {
    expect(wrongPhrase(1, 'night', true)).toBe('clock.retry')
    expect(wrongPhrase(2, 'night', true)).toBe('clock.hint.night')
    expect(wrongPhrase(3, 'day', true)).toBe('clock.hint.day')
  })

  it('след успех изборът не променя нищо; „Напред“ води до следващата задача и накрая до края', () => {
    let s = newGame(makeTasks(4, seeded(9)))
    for (let i = 0; i < 4; i++) {
      s = play(s, s.tasks[i].answer)
      expect(play(s, 'day')).toEqual(s)
      s = dayNightReducer(s, { type: 'next' })
    }
    expect(s.phase).toBe('done')
    expect(s.firstTry).toBe(4)
  })

  it('„Напред“ без успех не прескача задачата', () => {
    const s = newGame(makeTasks(3, seeded(1)))
    expect(dayNightReducer(s, { type: 'next' })).toBe(s)
  })
})

describe('„Ден и нощ“ — фрази', () => {
  it('всяко указание и потвърждение има фраза', () => {
    for (const lead of plan(5)) {
      expect(clockText(leadPhrase(lead))).not.toBe('')
      expect(clockText(yesPhrase(lead))).not.toBe('')
    }
    expect(new Set(CLOCK_PHRASES.map((p) => p.id)).size).toBe(CLOCK_PHRASES.length)
  })

  it('потвържденията назовават деня или нощта и признака', () => {
    for (const lead of plan(5)) {
      const text = clockText(yesPhrase(lead))
      expect(text).toMatch(ANSWER_OF[lead] === 'day' ? /ден|Слънцето/ : /нощ/)
      expect(text).toMatch(ANSWER_OF[lead] === 'day' ? /слънце/i : /звезд/)
    }
  })

  it('без оценъчни и наказателни думи', () => {
    for (const p of CLOCK_PHRASES) expect(p.text).not.toMatch(/грешно|грешка|не е вярно|неправилно|загуби/i)
  })
})
