import { describe, expect, it } from 'vitest'
import { buildReport } from '../../core/kgReport'
import { CHICKS, currentStep, makeAdventure, mazeReducer, newGame, restoreGame, seeded, totalSteps, type MazeState } from './logic'
import { carryFrom, conceptOf, mazeDetail } from './report'

const tap = (s: MazeState, target: string, hintsOn = true) => mazeReducer(s, { type: 'tap', target, hintsOn })
const next = (s: MazeState) => mazeReducer(s, { type: 'next' })
function correct(s: MazeState): string {
  const st = currentStep(s)
  if (st.kind === 'chicks-out') return st.out[0]
  if (st.kind === 'door') return st.seq[s.part].target
  return st.target
}
function wrong(s: MazeState): string {
  const st = currentStep(s)
  switch (st.kind) {
    case 'chicks-out':
      return CHICKS.find((c) => !st.out.includes(c))!
    case 'hide':
      return st.target === 'front' ? 'behind' : 'front'
    case 'stone':
      return st.target === 'near' ? 'far' : 'near'
    case 'frog':
      return st.target === 'front' ? 'behind' : 'front'
    case 'door':
      return st.seq[s.part].target === 'up' ? 'down' : 'up'
    default:
      return st.target === 'up' ? 'down' : 'up'
  }
}
/** Изпълнява текущото действие с `errs` грешки и продължава. */
function act(s: MazeState, errs: number, hintsOn = true): MazeState {
  for (let k = 0; k < errs; k++) s = tap(s, wrong(s), hintsOn)
  s = tap(s, correct(s), hintsOn)
  while (s.phase === 'success' || s.phase === 'mission') s = next(s)
  return s
}
const game = (seed = 7) => newGame(makeAdventure(seeded(seed)))
/** Всички действия (с двете части на двустъпковото указание). */
const ACTIONS = 16

describe('лабиринтът в педагогическия отчет', () => {
  it('всяко действие има понятие от регистъра; двустъпковото указание — две части', () => {
    const s = game()
    expect(totalSteps(s.missions)).toBe(15)
    const d = mazeDetail(s, true, 'r')
    expect(d.items).toEqual([])
    expect(d.notReached).toHaveLength(ACTIONS)
    expect(new Set(d.notReached.map((n) => n.c))).toEqual(new Set(d.notReached.map((n) => n.c).filter((c) => ['up', 'down', 'front', 'behind', 'on', 'out', 'near', 'far'].includes(c))))
    expect(d.notReached.filter((n) => n.p !== undefined).map((n) => n.p)).toEqual([0, 1])
    expect(conceptOf({ kind: 'chicks-out', out: ['c1', 'c2'] }, 0)).toBe('out')
  })

  it('цяло приключение: изходите и грешните опити съвпадат с играта', () => {
    let s = game()
    // мисия 1: 0, 1, 2 грешки; останалите — без грешки, освен последното действие (3 грешки)
    const plan = [0, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]
    for (const e of plan) s = act(s, e)
    expect(s.phase).toBe('done')
    const d = mazeDetail(s, true, 'r')
    expect(d.status).toBe('done')
    expect(d.items).toHaveLength(ACTIONS)
    expect(d.notReached).toEqual([])
    expect(d.units.every((u) => u.done === u.total)).toBe(true)
    const rep = buildReport([{ id: 'x', date: '2026-12-04T10:00:00.000Z', activity: 'bunny-maze', group: 1, mode: 'solo', tasks: 15, firstTry: s.firstTry, hinted: s.hinted, durationSec: 1, detail: d }])!
    expect(rep.total.tasks).toBe(ACTIONS)
    expect(rep.total.counts).toEqual({ first: 13, retry: 0, verbal: 1, visual: 2, unfinished: 0 })
    expect(rep.total.wrong).toBe(6)
  })

  it('изключени подсказки: самостоятелно след нов опит, грешните опити се пазят', () => {
    let s = game()
    s = act(s, 2, false)
    s = act(s, 0, false)
    const d = mazeDetail(s, false, 'r')
    expect(d.items[0]).toMatchObject({ done: true, wrong: 2, help: 0 })
    expect(d.items[1]).toMatchObject({ done: true, wrong: 0, help: 0 })
    const rep = buildReport([{ id: 'x', date: '2026-12-04T10:00:00.000Z', activity: 'bunny-maze', group: 1, mode: 'solo', tasks: 15, firstTry: 0, hinted: 0, durationSec: 1, detail: d }])!
    expect(rep.total.counts.retry).toBe(1)
    expect(rep.total.wrong).toBe(2)
    expect(rep.hints).toBe('off')
  })

  it('прекъсване: започнатата задача е незавършена, недостигнатите не са грешки', () => {
    let s = game()
    s = act(s, 0)
    s = tap(s, wrong(s))
    s = tap(s, wrong(s)) // две грешки — визуалната подсказка вече е показана
    const d = mazeDetail(s, true, 'r')
    expect(d.status).toBe('unfinished')
    expect(d.items).toHaveLength(2)
    expect(d.items[1]).toMatchObject({ done: false, wrong: 2, help: 2 })
    expect(d.notReached).toHaveLength(ACTIONS - 2)
    // текущата задача без нито един опит — недостигната, не „започната“
    const d2 = mazeDetail(act(game(), 0), true, 'r')
    expect(d2.items).toHaveLength(1)
    expect(d2.notReached).toHaveLength(ACTIONS - 1)
  })

  it('двустъпковото указание, прекъснато след първата част: първата е изпълнена, втората — отделно', () => {
    let s = game()
    for (let k = 0; k < 14; k++) s = act(s, 0)
    expect(currentStep(s).kind).toBe('door')
    expect(s.part).toBe(0)
    s = tap(s, correct(s)) // първата част
    s = tap(s, wrong(s)) // грешка във втората
    const d = mazeDetail(s, true, 'r')
    const door = d.items.filter((i) => i.u === 4 && i.s === 2)
    expect(door).toEqual([expect.objectContaining({ p: 0, done: true, wrong: 0 }), expect.objectContaining({ p: 1, done: false, wrong: 1, help: 1 })])
  })

  it('продължаване на прекъсната игра: грешките отпреди се пазят, записът не се удвоява', () => {
    let s = game()
    s = act(s, 0)
    s = tap(s, wrong(s)) // грешка, после детето излиза
    const before = mazeDetail(s, true, 'run1')
    const restored = restoreGame(JSON.parse(JSON.stringify(s)))!
    expect(restored.tries).toBe(0) // играта започва подсказките отначало
    const carry = carryFrom(before, restored)
    expect(carry!.items).toHaveLength(1)
    // веднага след продължаване: незавършената задача е същата (не изчезва, не се удвоява)
    const now = mazeDetail(restored, true, 'run1', carry)
    expect(now.items).toEqual(before.items)
    // детето греши още веднъж и изпълнява: общо 2 грешки, помощта — най-високата показана
    let r = tap(restored, wrong(restored))
    r = tap(r, correct(r))
    const after = mazeDetail(r, true, 'run1', carry)
    expect(after.items).toHaveLength(2)
    expect(after.items[1]).toMatchObject({ done: true, wrong: 2, help: 1 })
    // при следващите стъпки пренесеното не се добавя втори път
    while (r.phase !== 'play') r = next(r)
    r = act(r, 0)
    const later = mazeDetail(r, true, 'run1', carry)
    expect(later.items[1]).toMatchObject({ wrong: 2 })
    expect(later.items).toHaveLength(3)
  })

  it('продължаване на прекъснато двустъпково указание: изпълнената първа част не се губи', () => {
    let s = game()
    for (let k = 0; k < 14; k++) s = act(s, 0)
    s = tap(s, correct(s))
    s = tap(s, wrong(s))
    const before = mazeDetail(s, true, 'r')
    const restored = restoreGame(JSON.parse(JSON.stringify(s)))!
    expect(restored.part).toBe(0) // играта започва указанието отначало
    const now = mazeDetail(restored, true, 'r', carryFrom(before, restored))
    expect(now.items.filter((i) => i.u === 4 && i.s === 2)).toEqual(before.items.filter((i) => i.u === 4 && i.s === 2))
  })

  it('мекото насочване се брои отделно (и след продължаване)', () => {
    const s = act(game(), 0)
    const d = mazeDetail(s, true, 'r', undefined, 2)
    expect(d.nudges).toBe(2)
    expect(mazeDetail(s, true, 'r', carryFrom(d, s), 1).nudges).toBe(3)
  })
})
