import { restoreGame, type MazeState } from './logic'

/**
 * Недовършеното приключение се пази за сесията (без лични данни): ако детето или учителят излезе
 * по невнимание, при връщане зайчето продължава от същата мисия, без да губи звездичките.
 */
const SAVE_KEY = 'kg.maze.progress.v1'
/** След толкова време без игра приключението започва отначало. */
const SAVE_TTL_MS = 3 * 60 * 60 * 1000
interface Saved {
  group: number | string
  s: MazeState
  started: number
  at: number
}
export function loadSaved(group: number | string | null): Saved | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null') as Saved | null
    if (!raw || raw.group !== group || typeof raw.at !== 'number' || Date.now() - raw.at > SAVE_TTL_MS) return null
    const s = restoreGame(raw.s)
    return s ? { ...raw, s, started: typeof raw.started === 'number' ? raw.started : Date.now() } : null
  } catch {
    return null
  }
}
export function storeSaved(v: Saved | null) {
  try {
    if (v) sessionStorage.setItem(SAVE_KEY, JSON.stringify(v))
    else sessionStorage.removeItem(SAVE_KEY)
  } catch {
    /* без сесийно хранилище играта просто започва отначало */
  }
}

/** Има ли незавършено приключение за тази група (за учителския панел: „Продължи“ / „Започни отначало“). */
export function savedMaze(group: number | null): { mission: number } | null {
  const v = loadSaved(group)
  return v ? { mission: v.s.m + 1 } : null
}
