/**
 * Запис за предучилищния модул — отделно от училищния парк (ключове kg.*).
 * Възрастовата група се пази само в текущия раздел на браузъра (sessionStorage).
 * Не се пази история на игрите между занятията и няма лични данни за децата.
 */
import type { AgeGroupId, CoreId } from '../curriculum/types'

const GROUP_KEY = 'kg.group.v1'
const SETTINGS_KEY = 'kg.settings.v1'
/**
 * Резултати от по-стари версии (обобщени, без лични данни). Нови резултати между занятията вече не се събират —
 * обобщението се вижда само за текущата игра (раздел „За учителя“ на финалния екран).
 * Старите записи остават, докато учителят не ги изтрие изрично.
 */
const RESULTS_KEY = 'kg.results.v1'
const RESULTS_META_KEY = 'kg.results.meta.v1'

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

/** Запис от по-стара версия (само за броене и изтриване). */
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
}

function read<T>(store: Storage | undefined, key: string): T | null {
  try {
    const raw = store?.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(store: Storage | undefined, key: string, value: unknown): void {
  try {
    store?.setItem(key, JSON.stringify(value))
  } catch {
    // частен режим или пълно хранилище — играта продължава без запис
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
  const all = read<unknown>(local(), RESULTS_KEY)
  return Array.isArray(all) ? (all.filter((r) => r && typeof r === 'object') as KgResult[]) : []
}

/** Изтрива само старите локални резултати на детския парк (настройките и училищният парк не се засягат). */
export function clearKgResults(): void {
  try {
    local()?.removeItem(RESULTS_KEY)
    local()?.removeItem(RESULTS_META_KEY)
  } catch {
    // нищо
  }
}
