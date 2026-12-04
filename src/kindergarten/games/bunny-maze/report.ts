/**
 * „Зайчето в лабиринта“ → педагогически отчет. Превежда дневника на играта (`MazeState.log`) в общия
 * подробен запис (`KgDetail`): по една позиция за всяко действие с понятието му. Логиката на играта не се променя.
 *
 * Понятие на всяко действие:
 *   разклонът — горе / долу; катеричката — отпред / отзад / на; пиленцата — вън, после горе / долу;
 *   поточето — близо / далече и отпред / отзад (жабчетата); вратата — горе / долу (двустъпковото указание — всяка част отделно).
 */
import type { KgDetail, KgItem } from '../../core/kgStorage'
import { MISSION_TITLE, type MazeState, type Step } from './logic'

export function conceptOf(step: Step, part: number): string {
  switch (step.kind) {
    case 'fork':
    case 'chicks-up':
      return step.target
    case 'hide':
    case 'frog':
      return step.target
    case 'chicks-out':
      return 'out'
    case 'stone':
      return step.target
    case 'door':
      return step.seq[part].target
  }
}

const parts = (st: Step) => (st.kind === 'door' ? st.seq.length : 1)

/** Сведения от вече записания запис на приключението, когато прекъсната игра продължи. */
export interface MazeCarry {
  /** Записаните позиции от стъпката, на която играта е прекъсната. */
  items: KgItem[]
  nudges: number
}

/**
 * Подробният запис на приключението в момента.
 * - Изпълнено действие — от дневника (грешки и най-високата помощ).
 * - Текущото действие с поне един опит — „започнато, незавършено“ (помощта — каквато вече е показана).
 * - Действие без нито един опит — „недостигнато“: не е грешка.
 * - При продължена игра грешките отпреди прекъсването се добавят към същото действие (`carry`).
 */
export function mazeDetail(s: MazeState, hintsOn: boolean, runId: string, carry?: MazeCarry, nudges = 0): KgDetail {
  const key = (m: number, i: number, p: number) => `${m}.${i}.${p}`
  const entries = new Map<string, KgItem>()
  for (const e of s.log ?? []) {
    const st = s.missions[e.m]?.steps[e.i]
    if (!st) continue
    entries.set(key(e.m, e.i, e.part), { c: conceptOf(st, e.part), u: e.m, s: e.i, ...(st.kind === 'door' && st.seq.length > 1 ? { p: e.part } : {}), done: true, wrong: e.wrong, help: e.help })
  }
  if (s.phase === 'play' && s.tries > 0) {
    const st = s.missions[s.m].steps[s.i]
    const k = key(s.m, s.i, s.part)
    if (!entries.has(k))
      entries.set(k, {
        c: conceptOf(st, s.part),
        u: s.m,
        s: s.i,
        ...(st.kind === 'door' && st.seq.length > 1 ? { p: s.part } : {}),
        done: false,
        wrong: s.tries,
        help: !hintsOn ? 0 : s.tries >= 2 ? 2 : 1,
      })
  }
  for (const ci of carry?.items ?? []) {
    const k = key(ci.u, ci.s, ci.p ?? 0)
    const e = entries.get(k)
    if (ci.done) {
      if (!e) entries.set(k, ci)
    } else if (e) {
      entries.set(k, { ...e, wrong: e.wrong + ci.wrong, help: Math.max(e.help, ci.help) as 0 | 1 | 2 })
    } else entries.set(k, ci)
  }
  const items: KgItem[] = []
  const notReached: KgDetail['notReached'] = []
  const units = s.missions.map((ms, m) => {
    let done = 0
    ms.steps.forEach((st, i) => {
      let all = true
      for (let p = 0; p < parts(st); p++) {
        const e = entries.get(key(m, i, p))
        if (e) items.push(e)
        else notReached.push({ c: conceptOf(st, p), u: m, s: i, ...(parts(st) > 1 ? { p } : {}) })
        if (!e?.done) all = false
      }
      if (all) done++
    })
    return { id: ms.id, title: MISSION_TITLE[ms.id], total: ms.steps.length, done }
  })
  return { v: 1, runId, status: s.phase === 'done' ? 'done' : 'unfinished', hintsOn, units, items, notReached, nudges: (carry?.nudges ?? 0) + nudges }
}

/** Позициите от записа, които трябва да се пренесат при продължаване (стъпката, на която играта е прекъсната). */
export function carryFrom(detail: KgDetail | undefined, s: MazeState): MazeCarry | undefined {
  if (!detail) return undefined
  return { items: detail.items.filter((it) => it.u === s.m && it.s === s.i), nudges: detail.nudges ?? 0 }
}
