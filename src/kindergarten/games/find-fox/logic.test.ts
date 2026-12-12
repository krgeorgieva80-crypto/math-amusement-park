import { describe, expect, it } from 'vitest'
import {
  SQUIRREL_PHRASES,
  answerSlot,
  gap,
  layoutRow,
  leadPhrase,
  makeTasks,
  newGame,
  plan,
  seeded,
  squirrelReducer,
  squirrelText,
  wrongPhrase,
  yesPhrase,
  type Box,
  type SquirrelTask,
} from './logic'

// полета с различни пропорции: от нисък хоризонтален телефон до висок вертикален
const FIELDS: [number, number][] = [
  [690, 170],
  [800, 200],
  [1000, 420],
  [1240, 480],
  [1860, 640],
  [700, 600],
  [520, 560],
  [360, 470],
  [330, 420],
  [720, 640],
  [300, 560],
]

const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
const dist = (a: Box, b: Box) => Math.hypot(center(a).x - center(b).x, center(a).y - center(b).y)

function allTasks(): SquirrelTask[] {
  const out: SquirrelTask[] = []
  for (let seed = 1; seed < 40; seed++) out.push(...makeTasks(5, seeded(seed)))
  return out
}

describe('„Къде е катеричката?“ — задачи', () => {
  it('3, 4 и 5 задачи; първо с един ориентир, после с двата', () => {
    expect(plan(3).map((p) => `${p.relation}.${p.landmark}.${p.both ? 2 : 1}`)).toEqual(['near.tree.1', 'far.home.1', 'near.home.2'])
    expect(plan(4).length).toBe(4)
    expect(plan(5).length).toBe(5)
    for (const n of [3, 4, 5]) expect(makeTasks(n, seeded(n)).length).toBe(n)
  })

  it('и „близо“, и „далече“; и дървото, и къщичката', () => {
    const t = makeTasks(4, seeded(1))
    expect(new Set(t.map((x) => x.relation))).toEqual(new Set(['near', 'far']))
    expect(new Set(t.map((x) => x.landmark))).toEqual(new Set(['tree', 'home']))
  })

  it('винаги точно две катерички и назованият ориентир е на поляната', () => {
    for (const t of allTasks()) {
      expect(t.row.filter((i) => i.kind === 'squirrel').length).toBe(2)
      expect(t.row.some((i) => i.kind === t.landmark)).toBe(true)
    }
  })

  it('мястото на верния отговор не е три поредни пъти едно и също и се разбърква', () => {
    const seen = new Set<number>()
    for (let seed = 1; seed < 400; seed++) {
      const slots = makeTasks(5, seeded(seed)).map(answerSlot)
      for (const s of slots) seen.add(s)
      for (let i = 2; i < slots.length; i++) expect(slots[i] === slots[i - 1] && slots[i] === slots[i - 2], `seed ${seed}`).toBe(false)
    }
    expect(seen).toEqual(new Set([0, 1]))
  })
})

describe('„Къде е катеричката?“ — подредбата е еднозначна при всякакви пропорции', () => {
  it('всичко е в полето, без застъпване; двете катерички са в един и същ размер', () => {
    for (const [w, h] of FIELDS)
      for (const t of allTasks().slice(0, 30)) {
        const { boxes } = layoutRow(t.row, w, h)
        for (const b of boxes) {
          expect(b.x).toBeGreaterThanOrEqual(-0.5)
          expect(b.y).toBeGreaterThanOrEqual(-0.5)
          expect(b.x + b.w).toBeLessThanOrEqual(w + 0.5)
          expect(b.y + b.h).toBeLessThanOrEqual(h + 0.5)
        }
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(gap(boxes[i], boxes[j]), `${w}×${h}`).toBeGreaterThan(0)
        const sq = boxes.filter((b) => b.kind === 'squirrel')
        expect(sq[0].w).toBeCloseTo(sq[1].w, 6)
        expect(sq[0].h).toBeCloseTo(sq[1].h, 6)
      }
  })

  it('близката катеричка е точно до ориентира, далечната — в другия край (поне 3 пъти по-далече)', () => {
    for (const [w, h] of FIELDS)
      for (const t of allTasks()) {
        const { boxes, axis } = layoutRow(t.row, w, h)
        const L = axis === 'x' ? w : h
        const mark = boxes.find((b) => b.kind === t.landmark)!
        const answer = boxes.find((b) => b.id === t.answer)!
        const wrong = boxes.find((b) => b.kind === 'squirrel' && b.id !== t.answer)!
        const [nearB, farB] = t.relation === 'near' ? [answer, wrong] : [wrong, answer]
        expect(gap(mark, nearB)).toBeLessThanOrEqual(L * 0.03)
        expect(gap(mark, farB)).toBeGreaterThanOrEqual(L * 0.25)
        expect(dist(mark, farB) / dist(mark, nearB), `${w}×${h} ${t.relation} ${t.landmark}`).toBeGreaterThanOrEqual(3)
      }
  })

  it('при два ориентира всяка катеричка е до единия и далече от другия', () => {
    for (const [w, h] of FIELDS)
      for (const t of allTasks().filter((x) => x.row.length === 4)) {
        const { boxes, axis } = layoutRow(t.row, w, h)
        const L = axis === 'x' ? w : h
        for (const sq of boxes.filter((b) => b.kind === 'squirrel')) {
          const gaps = boxes.filter((b) => b.kind !== 'squirrel').map((m) => gap(m, sq)).sort((a, b) => a - b)
          expect(gaps[0]).toBeLessThanOrEqual(L * 0.03)
          expect(gaps[1]).toBeGreaterThanOrEqual(L * 0.25)
        }
      }
  })

  it('широко поле — в ред; тясно (вертикален телефон) — в колона', () => {
    const t = makeTasks(3, seeded(1))[0]
    expect(layoutRow(t.row, 1200, 450).axis).toBe('x')
    expect(layoutRow(t.row, 360, 480).axis).toBe('y')
  })
})

describe('„Къде е катеричката?“ — ход на играта', () => {
  const wrongOf = (t: SquirrelTask) => (t.answer === 'sqA' ? 'sqB' : 'sqA')

  it('верен избор от първия опит', () => {
    const s0 = newGame(makeTasks(4, seeded(5)))
    const s1 = squirrelReducer(s0, { type: 'choose', id: s0.tasks[0].answer, hintsOn: true })
    expect(s1.phase).toBe('success')
    expect(s1.firstTry).toBe(1)
  })

  it('първа грешка — насочване; втора — подсказка (при включени подсказки) и се брои', () => {
    let s = newGame(makeTasks(4, seeded(5)))
    const t = s.tasks[0]
    s = squirrelReducer(s, { type: 'choose', id: wrongOf(t), hintsOn: true })
    expect(s.hint).toBe(false)
    expect(wrongPhrase(1, t, true)).toBe(`squirrel.retry.${t.landmark}`)
    s = squirrelReducer(s, { type: 'choose', id: wrongOf(t), hintsOn: true })
    expect(s.hint).toBe(true)
    expect(wrongPhrase(2, t, true)).toBe(`squirrel.hint.${t.relation}`)
    s = squirrelReducer(s, { type: 'choose', id: t.answer, hintsOn: true })
    expect(s).toMatchObject({ phase: 'success', firstTry: 0, hinted: 1 })
  })

  it('без подсказки: нищо не се откроява и не се брои', () => {
    let s = newGame(makeTasks(4, seeded(5)))
    const t = s.tasks[0]
    for (let i = 0; i < 3; i++) s = squirrelReducer(s, { type: 'choose', id: wrongOf(t), hintsOn: false })
    expect(s.hint).toBe(false)
    expect(wrongPhrase(3, t, false)).toBe(`squirrel.retry.${t.landmark}`)
    s = squirrelReducer(s, { type: 'choose', id: t.answer, hintsOn: false })
    expect(s.hinted).toBe(0)
  })

  it('„Напред“ само след успех; накрая — край', () => {
    let s = newGame(makeTasks(4, seeded(8)))
    expect(squirrelReducer(s, { type: 'next' })).toBe(s)
    for (let i = 0; i < 4; i++) {
      s = squirrelReducer(s, { type: 'choose', id: s.tasks[i].answer, hintsOn: true })
      s = squirrelReducer(s, { type: 'next' })
    }
    expect(s.phase).toBe('done')
    expect(s.firstTry).toBe(4)
  })
})

describe('„Къде е катеричката?“ — фрази', () => {
  it('всяко указание и потвърждение назовава ориентира и отношението', () => {
    for (const t of plan(5)) {
      const lead = squirrelText(leadPhrase(t))
      const yes = squirrelText(yesPhrase(t))
      for (const text of [lead, yes]) {
        expect(text).toMatch(t.relation === 'near' ? /близо/ : /далече/)
        expect(text).toMatch(t.landmark === 'tree' ? /дървото/ : /къщичката/)
      }
    }
    expect(new Set(SQUIRREL_PHRASES.map((p) => p.id)).size).toBe(SQUIRREL_PHRASES.length)
  })
  it('без оценъчни и наказателни думи', () => {
    for (const p of SQUIRREL_PHRASES) expect(p.text).not.toMatch(/грешно|грешка|не е вярно|неправилно|загуби/i)
  })
})
