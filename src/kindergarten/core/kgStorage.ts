/**
 * Запис за предучилищния модул — отделно от училищния парк (ключове kg.*).
 * Възрастовата група се пази само в текущия раздел на браузъра (sessionStorage).
 * Резултатите са обобщени по дейност, без лични данни за децата.
 */
import type { AgeGroupId, CoreId } from '../curriculum/types'

const GROUP_KEY = 'kg.group.v1'
const SETTINGS_KEY = 'kg.settings.v1'
const RESULTS_KEY = 'kg.results.v1'
/** Сведения за хранилището на резултатите (колко стари записа са премахнати автоматично и кога). */
const RESULTS_META_KEY = 'kg.results.meta.v1'
/**
 * Най-много записи на устройството. Подробният запис на една игра е около 1–2 KB,
 * така че 500 записа заемат под 1 MB (браузърите дават около 5 MB на сайт).
 */
export const MAX_RESULTS = 500
/** От толкова записа нататък учителският панел предупреждава, че паметта за отчети се пълни. */
export const WARN_RESULTS = 450

export type WorkMode = 'solo' | 'group'

export interface KgSettings {
  /** Звукови ефекти в приказния парк. */
  soundOn: boolean
  /** Гласови инструкции (само записани файлове). */
  voiceOn: boolean
  /** Визуални подсказки след опит. */
  hintsOn: boolean
  /** Самостоятелна работа или групова работа (интерактивен дисплей). */
  workMode: WorkMode
  /** Брой задачи по игра (идентификатор на дейност → брой). */
  taskCounts: Record<string, number>
  /** Игра за занятието, избрана от учителя (показва се като „Днешна игра“ на картата). */
  lesson: { core: CoreId; activityId: string } | null
}

export const DEFAULT_KG_SETTINGS: KgSettings = {
  soundOn: true,
  voiceOn: true,
  hintsOn: true,
  workMode: 'solo',
  taskCounts: {},
  lesson: null,
}

export interface KgResult {
  id: string
  /** ISO дата и час */
  date: string
  activity: string
  group: AgeGroupId
  mode: WorkMode
  tasks: number
  /** Задачи, решени от първия опит. */
  firstTry: number
  /** Задачи, при които е показана визуална подсказка. */
  hinted: number
  durationSec: number
  /** Подробен педагогически запис (по задачи и понятия). Липсва в по-старите записи. */
  detail?: KgDetail
  /** ISO дата и час на последното допълване (при продължена игра). */
  updated?: string
}

/**
 * Как е изпълнена една задача (или една част от двустъпково указание).
 * Изходът се извежда от done / wrong / help — вж. `outcomeOf` в kgReport.ts.
 */
export interface KgItem {
  /** Понятие от общия регистър (curriculum/concepts.ts). */
  c: string
  /** Номер на частта от играта (мисия, кръг…) — индекс в `units`. */
  u: number
  /** Номер на задачата в частта. */
  s: number
  /** Част от двустъпково указание (0 или 1); липсва при обикновена задача. */
  p?: number
  /** Изпълнена ли е (вярно избрано). Незавършена — започната, но играта е прекъсната преди верния отговор. */
  done: boolean
  /** Грешни опити. */
  wrong: number
  /** Най-високата помощ, която детето е получило: 0 — никаква; 1 — словесна подсказка; 2 — визуална (мястото светва). */
  help: 0 | 1 | 2
}

export interface KgUnit {
  id: string
  title: string
  /** Задачи в частта (двустъпковото указание е една задача). */
  total: number
  /** Изпълнени задачи. */
  done: number
}

export interface KgDetail {
  v: 1
  /** Едно приключение = един запис: при продължаване записът се допълва, не се създава нов. */
  runId: string
  status: 'done' | 'unfinished'
  /** Подсказките в играта бяха включени (при последното допълване). */
  hintsOn: boolean
  units: KgUnit[]
  /** Достигнатите задачи — изпълнени и започнати. */
  items: KgItem[]
  /** Задачи, до които детето не е стигнало (не се броят за грешки). */
  notReached: { c: string; u: number; s: number; p?: number }[]
  /** Колко пъти играта е насочила меко след колебание (не е подсказка — само за сведение). */
  nudges?: number
}

export interface KgStorageInfo {
  count: number
  /** Общо премахнати автоматично най-стари записи (след като паметта е пълна). */
  dropped: number
  lastDropped: string | null
  /** Последният запис не можа да се запази (пълно хранилище или частен режим). */
  writeFailed: boolean
}

function read<T>(store: Storage | undefined, key: string): T | null {
  try {
    const raw = store?.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(store: Storage | undefined, key: string, value: unknown): boolean {
  try {
    if (!store) return false
    store.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // частен режим или пълно хранилище — играта продължава без запис
    return false
  }
}

const session = () => (typeof window === 'undefined' ? undefined : window.sessionStorage)
const local = () => (typeof window === 'undefined' ? undefined : window.localStorage)

export function loadGroup(): AgeGroupId | null {
  const g = read<number>(session(), GROUP_KEY)
  return g === 1 || g === 2 || g === 3 || g === 4 ? g : null
}

export function saveGroup(group: AgeGroupId): void {
  write(session(), GROUP_KEY, group)
}

export function loadKgSettings(): KgSettings {
  const saved = read<Partial<KgSettings>>(local(), SETTINGS_KEY)
  return { ...DEFAULT_KG_SETTINGS, ...saved, taskCounts: { ...DEFAULT_KG_SETTINGS.taskCounts, ...(saved?.taskCounts ?? {}) } }
}

export function saveKgSettings(s: KgSettings): void {
  write(local(), SETTINGS_KEY, s)
}

export function loadKgResults(): KgResult[] {
  const all = read<KgResult[]>(local(), RESULTS_KEY)
  return Array.isArray(all) ? all.filter((r) => r && typeof r === 'object' && typeof r.activity === 'string') : []
}

let lastWriteFailed = false

interface ResultsMeta {
  dropped: number
  lastDropped: string | null
}
function loadMeta(): ResultsMeta {
  const m = read<Partial<ResultsMeta>>(local(), RESULTS_META_KEY)
  return { dropped: typeof m?.dropped === 'number' ? m.dropped : 0, lastDropped: typeof m?.lastDropped === 'string' ? m.lastDropped : null }
}

export function kgStorageInfo(results: KgResult[] = loadKgResults()): KgStorageInfo {
  const m = loadMeta()
  return { count: results.length, dropped: m.dropped, lastDropped: m.lastDropped, writeFailed: lastWriteFailed }
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

/** Записва списъка; ако паметта е пълна — премахва най-старите и отбелязва колко (учителят вижда това в панела). */
function store(all: KgResult[]): KgResult[] {
  let kept = all
  if (all.length > MAX_RESULTS) {
    kept = all.slice(0, MAX_RESULTS)
    const m = loadMeta()
    write(local(), RESULTS_META_KEY, { dropped: m.dropped + (all.length - MAX_RESULTS), lastDropped: new Date().toISOString() })
  }
  lastWriteFailed = !write(local(), RESULTS_KEY, kept)
  return kept
}

/**
 * Добавя резултат. Ако има подробен запис със същия номер на приключението (продължена игра),
 * допълва съществуващия запис на мястото му — без дублиране; датата на началото се запазва.
 */
export function addKgResult(r: Omit<KgResult, 'id' | 'date'>): KgResult[] {
  const all = loadKgResults()
  const runId = r.detail?.runId
  const at = runId ? all.findIndex((x) => x.detail?.runId === runId) : -1
  if (at >= 0) {
    const prev = all[at]
    const next = [...all]
    next[at] = { ...prev, ...r, id: prev.id, date: prev.date, updated: new Date().toISOString() }
    return store(next)
  }
  return store([{ ...r, id: newId(), date: new Date().toISOString() }, ...all])
}

/** Подробният запис на приключение (за продължаване на прекъсната игра). */
export function findKgRun(runId: string): KgResult | undefined {
  return loadKgResults().find((x) => x.detail?.runId === runId)
}

export function deleteKgResult(id: string): KgResult[] {
  return store(loadKgResults().filter((r) => r.id !== id))
}

export function clearKgResults(): void {
  try {
    local()?.removeItem(RESULTS_KEY)
    local()?.removeItem(RESULTS_META_KEY)
  } catch {
    // нищо
  }
}

/** Обобщение по дейност и група за учителския отчет (завършени игри; незавършените — само като брой). */
export function summarize(results: KgResult[]) {
  const map = new Map<string, { activity: string; group: AgeGroupId; sessions: number; tasks: number; firstTry: number; hinted: number; groupSessions: number; unfinished: number }>()
  for (const r of results) {
    const k = `${r.activity}|${r.group}`
    const e = map.get(k) ?? { activity: r.activity, group: r.group, sessions: 0, tasks: 0, firstTry: 0, hinted: 0, groupSessions: 0, unfinished: 0 }
    map.set(k, e)
    // незавършените игри не влизат в сумите (те са за завършени игри) — броят се отделно
    if (r.detail?.status === 'unfinished') {
      e.unfinished++
      continue
    }
    e.sessions++
    e.tasks += r.tasks
    e.firstTry += r.firstTry
    e.hinted += r.hinted
    if (r.mode === 'group') e.groupSessions++
  }
  return [...map.values()].sort((a, b) => a.group - b.group || a.activity.localeCompare(b.activity))
}
