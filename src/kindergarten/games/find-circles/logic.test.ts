import { describe, expect, it } from 'vitest'
import { KINDS, SHAPES_PHRASES, makeTasks, newGame, plan, seeded, shapesReducer, shapesText, targetsOf, wrongPhrases, type ShapesState } from './logic'

const tap = (s: ShapesState, id: string, hintsOn = true) => shapesReducer(s, { type: 'tap', id, hintsOn })

describe('„Кръг, квадрат, триъгълник“ — задачи', () => {
  it('3, 4 и 5 задачи; първите три — по веднъж всеки вид', () => {
    expect(plan(3).map((p) => p.target)).toEqual(['circle', 'square', 'triangle'])
    expect(plan(4).map((p) => p.target)).toEqual(['circle', 'square', 'triangle', 'circle'])
    expect(plan(5).map((p) => p.target)).toEqual(['circle', 'square', 'triangle', 'circle', 'square'])
    for (const n of [3, 4, 5]) expect(makeTasks(n, seeded(n)).length).toBe(n)
  })

  it('6–8 фигури, от които 2–3 търсени; и двата други вида присъстват', () => {
    for (let seed = 1; seed < 300; seed++)
      for (const t of makeTasks(5, seeded(seed))) {
        expect(t.shapes.length).toBeGreaterThanOrEqual(6)
        expect(t.shapes.length).toBeLessThanOrEqual(8)
        const n = targetsOf(t).length
        expect(n).toBeGreaterThanOrEqual(2)
        expect(n).toBeLessThanOrEqual(3)
        for (const k of KINDS) expect(t.shapes.some((s) => s.kind === k)).toBe(true)
        expect(new Set(t.shapes.map((s) => s.id)).size).toBe(t.shapes.length)
      }
  })

  it('цветът не подсказва: търсените са в различни цветове и всеки се среща и при друга фигура', () => {
    for (let seed = 1; seed < 300; seed++)
      for (const t of makeTasks(5, seeded(seed))) {
        const targets = targetsOf(t)
        expect(new Set(targets.map((s) => s.color)).size).toBe(targets.length)
        for (const s of targets) expect(t.shapes.some((o) => o.kind !== t.target && o.color === s.color), `seed ${seed}`).toBe(true)
      }
  })

  it('големината не подсказва: и търсените, и останалите са в поне две големини', () => {
    for (let seed = 1; seed < 300; seed++)
      for (const t of makeTasks(5, seeded(seed))) {
        expect(new Set(targetsOf(t).map((s) => s.size)).size).toBeGreaterThanOrEqual(2)
        expect(new Set(t.shapes.filter((s) => s.kind !== t.target).map((s) => s.size)).size).toBeGreaterThanOrEqual(2)
      }
  })

  it('мястото на търсените фигури се разбърква', () => {
    const firstPos = new Set<number>()
    for (let seed = 1; seed < 60; seed++) {
      const t = makeTasks(3, seeded(seed))[0]
      firstPos.add(t.shapes.findIndex((s) => s.kind === t.target))
    }
    expect(firstPos.size).toBeGreaterThan(3)
  })

  it('отместването в клетката е в границите −1…1', () => {
    for (const t of makeTasks(5, seeded(7))) for (const s of t.shapes) for (const v of [s.dx, s.dy]) expect(Math.abs(v)).toBeLessThanOrEqual(1)
  })
})

describe('„Кръг, квадрат, триъгълник“ — ход на играта', () => {
  const start = () => newGame(makeTasks(4, seeded(11)))

  it('задачата завършва едва когато са открити ВСИЧКИ търсени фигури', () => {
    let s = start()
    const targets = targetsOf(s.tasks[0])
    for (const [i, x] of targets.entries()) {
      s = tap(s, x.id)
      expect(s.phase).toBe(i === targets.length - 1 ? 'success' : 'play')
    }
    expect(s.firstTry).toBe(1)
    // повторно докосване на открита фигура не променя нищо
    const s2 = start()
    const once = tap(s2, targets[0].id)
    expect(tap(once, targets[0].id)).toBe(once)
  })

  it('първа грешка — назоваване, без откроени фигури; втора — подсказка (при включени подсказки)', () => {
    let s = start()
    const t = s.tasks[0]
    const others = t.shapes.filter((x) => x.kind !== t.target)
    s = tap(s, others[0].id)
    expect(s.named).toBe(others[0].id)
    expect(s.hint).toBe(false)
    expect(wrongPhrases(1, others[0].kind, t.target, true)).toEqual([`shapes.is.${others[0].kind}`, `shapes.seek.${t.target}`])
    s = tap(s, others[1].id)
    expect(s.hint).toBe(true)
    expect(wrongPhrases(2, others[1].kind, t.target, true)).toEqual([`shapes.is.${others[1].kind}`, `shapes.hint.${t.target}`])
    for (const x of targetsOf(t)) s = tap(s, x.id)
    expect(s.phase).toBe('success')
    expect(s.firstTry).toBe(0)
    expect(s.hinted).toBe(1)
  })

  it('при изключени подсказки нищо не се откроява и не се брои подсказка', () => {
    let s = start()
    const t = s.tasks[0]
    for (const o of t.shapes.filter((x) => x.kind !== t.target)) s = tap(s, o.id, false)
    expect(s.hint).toBe(false)
    expect(wrongPhrases(5, 'square', t.target, false)[1]).toBe(`shapes.seek.${t.target}`)
    for (const x of targetsOf(t)) s = tap(s, x.id, false)
    expect(s.hinted).toBe(0)
  })

  it('„Напред“ само след успех; накрая — край', () => {
    let s = start()
    expect(shapesReducer(s, { type: 'next' })).toBe(s)
    for (let i = 0; i < 4; i++) {
      for (const x of targetsOf(s.tasks[i])) s = tap(s, x.id)
      s = shapesReducer(s, { type: 'next' })
    }
    expect(s.phase).toBe('done')
    expect(s.firstTry).toBe(4)
  })
})

describe('„Кръг, квадрат, триъгълник“ — фрази', () => {
  it('фразите за всеки вид фигура съществуват и са уникални', () => {
    for (const k of KINDS) for (const p of ['find', 'found', 'is', 'seek', 'hint', 'all']) expect(shapesText(`shapes.${p}.${k}`), `${p}.${k}`).not.toBe('')
    expect(new Set(SHAPES_PHRASES.map((p) => p.id)).size).toBe(SHAPES_PHRASES.length)
  })
  it('без оценъчни и наказателни думи', () => {
    for (const p of SHAPES_PHRASES) expect(p.text).not.toMatch(/грешно|грешка|не е вярно|неправилно|загуби/i)
  })
})
