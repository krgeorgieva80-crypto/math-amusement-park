import { beforeEach, describe, expect, it } from 'vitest'
import { addKgResult, clearKgResults, deleteKgResult, findKgRun, kgStorageInfo, loadKgResults, MAX_RESULTS, summarize, type KgDetail, type KgItem, type KgResult } from './kgStorage'
import { buildReport, outcomeOf, reportRuns, suggestionsFor } from './kgReport'

/** Хранилище в паметта (тестовете вървят без браузър). */
class MemStorage {
  m = new Map<string, string>()
  quota = Infinity
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (v.length > this.quota) throw new Error('QuotaExceededError')
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}
let mem: MemStorage
beforeEach(() => {
  mem = new MemStorage()
  ;(globalThis as unknown as { window: unknown }).window = { localStorage: mem, sessionStorage: new MemStorage() }
})

const item = (c: string, done: boolean, wrong: number, help: 0 | 1 | 2, u = 0, s = 0, p?: number): KgItem => ({ c, u, s, ...(p === undefined ? {} : { p }), done, wrong, help })
const detail = (runId: string, items: KgItem[], extra: Partial<KgDetail> = {}): KgDetail => ({
  v: 1,
  runId,
  status: 'done',
  hintsOn: true,
  units: [{ id: 'fork', title: 'Разклонът', total: items.length, done: items.filter((i) => i.done).length }],
  items,
  notReached: [],
  ...extra,
})
const base = { activity: 'bunny-maze', group: 1 as const, mode: 'solo' as const, tasks: 15, firstTry: 10, hinted: 3, durationSec: 300 }

describe('изход на задача', () => {
  it('пет изхода: от първия опит, след нов опит, словесна, визуална, незавършена', () => {
    expect(outcomeOf(item('up', true, 0, 0))).toBe('first')
    expect(outcomeOf(item('up', true, 2, 0))).toBe('retry') // подсказките са изключени
    expect(outcomeOf(item('up', true, 1, 1))).toBe('verbal')
    expect(outcomeOf(item('up', true, 3, 2))).toBe('visual')
    expect(outcomeOf(item('up', false, 1, 1))).toBe('unfinished')
  })
})

describe('хранилище: един запис на приключение', () => {
  it('продължената игра допълва същия запис — без дублиране, с датата на началото', () => {
    addKgResult({ ...base, detail: detail('r1', [item('up', false, 1, 1)], { status: 'unfinished' }) })
    const first = loadKgResults()[0]
    addKgResult({ ...base, detail: detail('r1', [item('up', true, 1, 1), item('down', true, 0, 0)]) })
    const all = loadKgResults()
    expect(all).toHaveLength(1)
    expect(all[0].id).toBe(first.id)
    expect(all[0].date).toBe(first.date)
    expect(all[0].detail!.status).toBe('done')
    expect(all[0].detail!.items).toHaveLength(2)
    expect(findKgRun('r1')?.id).toBe(first.id)
  })

  it('различни приключения — различни записи; най-новото е първо', () => {
    addKgResult({ ...base, detail: detail('a', []) })
    addKgResult({ ...base, detail: detail('b', []) })
    expect(loadKgResults().map((r) => r.detail!.runId)).toEqual(['b', 'a'])
  })

  it('старите записи (без подробности) остават и се четат; обобщението ги брои', () => {
    const old: KgResult[] = [{ id: 'x', date: '2026-11-20T09:00:00.000Z', activity: 'bunny-maze', group: 1, mode: 'solo', tasks: 15, firstTry: 12, hinted: 2, durationSec: 400 }]
    mem.setItem('kg.results.v1', JSON.stringify(old))
    addKgResult({ ...base, detail: detail('n', [item('up', true, 0, 0)]) })
    const all = loadKgResults()
    expect(all).toHaveLength(2)
    expect(all[1]).toEqual(old[0])
    expect(summarize(all)[0]).toMatchObject({ sessions: 2, tasks: 30, firstTry: 22, unfinished: 0 })
    // за педагогическия отчет — само записите с подробности
    expect(reportRuns(all, 'bunny-maze', 1)).toHaveLength(1)
  })

  it('незавършените игри не влизат в сумите на обобщения отчет, а се броят отделно', () => {
    addKgResult({ ...base, detail: detail('u', [item('up', false, 1, 1)], { status: 'unfinished' }) })
    addKgResult({ ...base, detail: detail('d', []) })
    expect(summarize(loadKgResults())[0]).toMatchObject({ sessions: 1, tasks: 15, unfinished: 1 })
  })

  it('повреден запис в хранилището не чупи четенето', () => {
    mem.setItem('kg.results.v1', '{не е JSON')
    expect(loadKgResults()).toEqual([])
    mem.setItem('kg.results.v1', JSON.stringify([null, 5, { ...base, id: 'ok', date: '2026-12-01T10:00:00.000Z' }]))
    expect(loadKgResults().map((r) => r.id)).toEqual(['ok'])
  })

  it('изтриване на един запис и на всички', () => {
    addKgResult({ ...base, detail: detail('a', []) })
    addKgResult({ ...base, detail: detail('b', []) })
    const id = loadKgResults()[0].id
    expect(deleteKgResult(id).map((r) => r.detail!.runId)).toEqual(['a'])
    clearKgResults()
    expect(loadKgResults()).toEqual([])
  })
})

describe('хранилище: ограничение от 500 записа', () => {
  it('при пълна памет най-старият се премахва и това се отбелязва за учителя', () => {
    const many: KgResult[] = Array.from({ length: MAX_RESULTS }, (_, k) => ({ ...base, id: `id${k}`, date: new Date(2026, 0, 1, 0, k).toISOString() }))
    mem.setItem('kg.results.v1', JSON.stringify(many))
    expect(kgStorageInfo()).toMatchObject({ count: 500, dropped: 0 })
    addKgResult({ ...base, detail: detail('new', []) })
    const all = loadKgResults()
    expect(all).toHaveLength(MAX_RESULTS)
    expect(all[0].detail!.runId).toBe('new')
    expect(all.some((r) => r.id === `id${MAX_RESULTS - 1}`)).toBe(false)
    const info = kgStorageInfo()
    expect(info.dropped).toBe(1)
    expect(info.lastDropped).not.toBeNull()
  })

  it('допълване на съществуващо приключение при пълна памет не премахва нищо', () => {
    const many: KgResult[] = Array.from({ length: MAX_RESULTS - 1 }, (_, k) => ({ ...base, id: `id${k}`, date: new Date(2026, 0, 1, 0, k).toISOString() }))
    mem.setItem('kg.results.v1', JSON.stringify(many))
    addKgResult({ ...base, detail: detail('r', [], { status: 'unfinished' }) })
    addKgResult({ ...base, detail: detail('r', []) })
    expect(loadKgResults()).toHaveLength(MAX_RESULTS)
    expect(kgStorageInfo().dropped).toBe(0)
  })

  it('500 пълни подробни записа заемат под 1,5 MB', () => {
    const items = Array.from({ length: 16 }, (_, k) => item(['up', 'down', 'front', 'behind'][k % 4], k % 3 > 0, k % 3, (k % 3) as 0 | 1 | 2, Math.floor(k / 3), k % 3))
    const d = detail('maze-lx3k2q-abcde', items, { units: Array.from({ length: 5 }, () => ({ id: 'stones', title: 'Камъчетата в поточето', total: 4, done: 4 })) })
    const many: KgResult[] = Array.from({ length: MAX_RESULTS }, (_, k) => ({ ...base, id: `lx3k2q${k}-abcde`, date: new Date().toISOString(), updated: new Date().toISOString(), detail: d }))
    expect(JSON.stringify(many).length).toBeLessThan(1.5 * 1024 * 1024)
  })

  it('неуспешен запис (пълно хранилище) се отбелязва', () => {
    mem.quota = 10
    addKgResult({ ...base, detail: detail('q', []) })
    expect(kgStorageInfo().writeFailed).toBe(true)
    mem.quota = Infinity
    addKgResult({ ...base, detail: detail('q2', []) })
    expect(kgStorageInfo().writeFailed).toBe(false)
  })
})

describe('отчет по понятия', () => {
  const r = (id: string, items: KgItem[], extra: Partial<KgDetail> = {}, mode: 'solo' | 'group' = 'solo'): KgResult => ({ ...base, mode, id, date: `2026-12-0${id.length}T10:00:00.000Z`, detail: detail(id, items, extra) })

  it('брои всеки изход по понятие; грешните опити се пазят и при изключени подсказки', () => {
    const rep = buildReport([
      r('a', [item('up', true, 0, 0), item('up', true, 1, 1), item('down', true, 2, 2), item('down', false, 1, 1), item('front', true, 2, 0)], { hintsOn: true, notReached: [{ c: 'behind', u: 4, s: 2 }] }),
    ])!
    const up = rep.basic.find((x) => x.concept.id === 'up')!
    expect(up).toMatchObject({ tasks: 2, wrong: 1 })
    expect(up.counts).toMatchObject({ first: 1, verbal: 1 })
    const down = rep.basic.find((x) => x.concept.id === 'down')!
    expect(down.counts).toMatchObject({ visual: 1, unfinished: 1, first: 0 })
    expect(down.wrong).toBe(3)
    const front = rep.basic.find((x) => x.concept.id === 'front')!
    expect(front.counts.retry).toBe(1)
    expect(front.wrong).toBe(2)
    // недостигнатата задача не е грешка и не е „задача“ в реда
    const behind = rep.basic.find((x) => x.concept.id === 'behind')!
    expect(behind).toMatchObject({ tasks: 0, notReached: 1, wrong: 0 })
    expect(rep.total).toMatchObject({ tasks: 5, wrong: 6, notReached: 1 })
  })

  it('основни и допълнителни понятия за първа група; липсващите — отделно', () => {
    const rep = buildReport([r('a', [item('up', true, 0, 0), item('near', true, 0, 0)])])!
    expect(rep.basic.map((x) => x.concept.id)).toEqual(['up'])
    expect(rep.extra.map((x) => x.concept.id)).toEqual(['near'])
    expect(rep.absent.map((c) => c.id)).toEqual(['down', 'front', 'behind', 'on', 'out', 'far'])
  })

  it('двустъпковото указание — всяка част е отделна задача', () => {
    const rep = buildReport([r('a', [item('up', true, 0, 0, 4, 2, 0), item('down', true, 1, 1, 4, 2, 1)])])!
    expect(rep.total.tasks).toBe(2)
    expect(rep.basic.find((x) => x.concept.id === 'down')!.counts.verbal).toBe(1)
  })

  it('наблюдението е описателно и не представя помощта като самостоятелно изпълнение', () => {
    const rep = buildReport([r('a', [item('up', true, 0, 0), item('up', true, 1, 1), item('up', true, 2, 2)])])!
    const obs = rep.basic[0].observation
    expect(obs).toBe('1 от 3 — самостоятелно от първия опит; 1 — след словесна подсказка; 1 — след визуална подсказка.')
    expect(obs).not.toMatch(/усвоил|изостава|проблем|нарушение|диагноз/i)
  })

  it('обобщение за период: няколко игри; групова игра се отбелязва', () => {
    const rep = buildReport([r('a', [item('up', true, 0, 0)]), r('bb', [item('up', true, 1, 1)], { status: 'unfinished' }, 'group')])!
    expect(rep.runs).toHaveLength(2)
    expect(rep.mode).toBe('mixed')
    expect(rep.finished).toBe(1)
    expect(rep.unfinished).toBe(1)
    expect(rep.units).toBeNull()
    expect(buildReport([r('c', [], {}, 'group')])!.mode).toBe('group')
  })

  it('мисиите при една игра: завършени, прекъснати, недостигнати', () => {
    const d = detail('a', [item('up', true, 0, 0, 0, 0), item('front', false, 1, 1, 1, 0)], {
      status: 'unfinished',
      units: [
        { id: 'fork', title: 'Разклонът', total: 1, done: 1 },
        { id: 'hide', title: 'Съкровищата на катеричката', total: 3, done: 0 },
        { id: 'chicks', title: 'Пиленцата у дома', total: 2, done: 0 },
      ],
      notReached: [{ c: 'out', u: 2, s: 0 }],
    })
    const rep = buildReport([{ ...base, id: 'a', date: '2026-12-03T10:00:00.000Z', detail: d }])!
    expect(rep.units!.map((u) => u.status)).toEqual(['done', 'unfinished', 'not-started'])
    expect(rep.units![2].concepts).toEqual(['вън'])
  })

  it('без подробни записи — няма отчет', () => {
    expect(buildReport([{ ...base, id: 'o', date: '2026-11-01T10:00:00.000Z' }])).toBeNull()
  })
})

describe('предложения', () => {
  it('по понятията с помощ или повече опити; основните — първи; най-много три теми', () => {
    const rep = buildReport([
      {
        ...base,
        id: 'a',
        date: '2026-12-03T10:00:00.000Z',
        detail: detail('a', [item('far', true, 1, 1), item('behind', true, 1, 1), item('down', true, 2, 2), item('on', false, 1, 1), item('out', true, 1, 1), item('up', true, 0, 0)]),
      },
    ])!
    expect(rep.suggestions.map((s) => s.title)).toEqual(['Горе и долу', 'Отпред и отзад', 'На'])
    expect(rep.suggestions[0].reason).toContain('долу')
    expect(rep.general).toMatch(/ежедневни/)
  })

  it('без затруднения — само общото предложение', () => {
    const s = suggestionsFor([])
    expect(s.suggestions).toEqual([])
    expect(s.general).toBeNull()
    const rep = buildReport([{ ...base, id: 'a', date: '2026-12-03T10:00:00.000Z', detail: detail('a', [item('up', true, 0, 0)]) }])!
    expect(rep.suggestions).toEqual([])
    expect(rep.general).not.toBeNull()
  })

  it('текстовете на предложенията не съдържат диагнози или категорични оценки', () => {
    const rep = buildReport([{ ...base, id: 'a', date: '2026-12-03T10:00:00.000Z', detail: detail('a', ['up', 'down', 'front', 'behind', 'on', 'out', 'near', 'far'].map((c) => item(c, true, 2, 2))) }])!
    const text = JSON.stringify([rep.suggestions, rep.general])
    expect(text).not.toMatch(/диагноз|нарушен|изостав|не може|слаб|лош/i)
  })
})
