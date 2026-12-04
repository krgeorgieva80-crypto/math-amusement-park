import { beforeEach, describe, expect, it } from 'vitest'
import { playSummary } from '../screens/playSummary'
import { clearKgResults, loadKgResults, loadKgSettings, saveKgSettings, DEFAULT_KG_SETTINGS } from './kgStorage'

class MemStorage {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}
let local: MemStorage
beforeEach(() => {
  local = new MemStorage()
  ;(globalThis as unknown as { window: unknown }).window = { localStorage: local, sessionStorage: new MemStorage() }
})

const OLD = [
  { id: 'a', date: '2026-11-20T09:00:00.000Z', activity: 'feed-bears', group: 1, mode: 'solo', tasks: 5, firstTry: 4, hinted: 1, durationSec: 120 },
  // запис с подробности от отменената версия — също се чете и брои
  { id: 'b', date: '2026-12-04T07:10:00.000Z', activity: 'bunny-maze', group: 1, mode: 'solo', tasks: 15, firstTry: 8, hinted: 7, durationSec: 50, detail: { v: 1, runId: 'x', items: [] } },
]

describe('стари локални резултати', () => {
  it('старите записи се четат (и с подробности от отменената версия), без да се променят', () => {
    local.setItem('kg.results.v1', JSON.stringify(OLD))
    expect(loadKgResults()).toHaveLength(2)
    expect(local.getItem('kg.results.v1')).toBe(JSON.stringify(OLD))
  })

  it('повреден запис не чупи четенето', () => {
    local.setItem('kg.results.v1', '{не е JSON')
    expect(loadKgResults()).toEqual([])
    local.setItem('kg.results.v1', JSON.stringify([null, 3, OLD[0]]))
    expect(loadKgResults()).toHaveLength(1)
  })

  it('изтриването премахва само старите резултати на детския парк — настройките и училищният парк остават', () => {
    local.setItem('kg.results.v1', JSON.stringify(OLD))
    local.setItem('kg.results.meta.v1', '{"dropped":0}')
    saveKgSettings({ ...DEFAULT_KG_SETTINGS, hintsOn: false })
    local.setItem('map.results.v1', '[{"id":"school"}]')
    local.setItem('map.settings.v1', '{"soundOn":true}')
    clearKgResults()
    expect(loadKgResults()).toEqual([])
    expect(local.getItem('kg.results.meta.v1')).toBeNull()
    expect(loadKgSettings().hintsOn).toBe(false)
    expect(local.getItem('map.results.v1')).toBe('[{"id":"school"}]')
    expect(local.getItem('map.settings.v1')).toBe('{"soundOn":true}')
  })
})

describe('кратко обобщение на текущата игра („За учителя“)', () => {
  it('задачи, от първия опит, подсказки', () => {
    expect(playSummary({ done: null, total: 5, unit: 'задачи', firstTry: 3, hinted: 2, hintsOn: true })).toEqual({ done: '5 задачи', firstTry: '3 от 5', hints: 'при 2 задачи' })
    expect(playSummary({ done: null, total: 5, unit: 'задачи', firstTry: 4, hinted: 1, hintsOn: true }).hints).toBe('при 1 задача')
    expect(playSummary({ done: null, total: 5, unit: 'задачи', firstTry: 5, hinted: 0, hintsOn: true }).hints).toBe('не са били нужни')
    expect(playSummary({ done: null, total: 5, unit: 'задачи', firstTry: 2, hinted: 0, hintsOn: false }).hints).toBe('изключени')
  })

  it('лабиринтът — мисии и стъпки', () => {
    expect(playSummary({ done: '5 от 5 мисии (15 стъпки)', total: 15, unit: 'стъпки', firstTry: 12, hinted: 3, hintsOn: true })).toEqual({ done: '5 от 5 мисии (15 стъпки)', firstTry: '12 от 15', hints: 'при 3 задачи' })
  })
})
