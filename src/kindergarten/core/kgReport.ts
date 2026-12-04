/**
 * Педагогически отчет — общ за всички атракции и групи (чист TypeScript, без React).
 * Чете подробните записи (`KgResult.detail`) от съществуващото хранилище и ги събира по понятие.
 * Не пази нищо само — няма отделна система за резултати.
 *
 * Пет изхода за всяка достигната задача (при двустъпково указание — за всяка част):
 *   first      — самостоятелно, от първия опит (без грешка);
 *   retry      — самостоятелно, след нов опит (имало е грешка, но подсказка не е показана — подсказките са изключени);
 *   verbal     — след словесна подсказка (ниво 1);
 *   visual     — след визуална подсказка (ниво 2 — мястото светва);
 *   unfinished — започната, но играта е прекъсната преди верния отговор.
 * Задачите, до които детето не е стигнало, не са грешки — те се изброяват отделно.
 * Изпълнението след подсказка показва, че детето може с подкрепа — не се отчита като самостоятелно.
 */
import { CONCEPTS, conceptById, GENERAL_SUGGESTIONS, isBasic, SUGGESTIONS, type Concept } from '../curriculum/concepts'
import type { AgeGroupId, CoreId } from '../curriculum/types'
import type { KgItem, KgResult, KgUnit, WorkMode } from './kgStorage'

export type Outcome = 'first' | 'retry' | 'verbal' | 'visual' | 'unfinished'
export const OUTCOMES: Outcome[] = ['first', 'retry', 'verbal', 'visual', 'unfinished']

export const OUTCOME_LABEL: Record<Outcome, string> = {
  first: 'самостоятелно, от първия опит',
  retry: 'самостоятелно, след нов опит',
  verbal: 'след словесна подсказка',
  visual: 'след визуална подсказка',
  unfinished: 'започната, незавършена',
}

export function outcomeOf(it: Pick<KgItem, 'done' | 'wrong' | 'help'>): Outcome {
  if (!it.done) return 'unfinished'
  if (it.wrong === 0) return 'first'
  if (it.help === 2) return 'visual'
  if (it.help === 1) return 'verbal'
  return 'retry'
}

/**
 * Игрите с педагогически отчет. Нова атракция (за която и да е група) се добавя тук и записва `detail`
 * в резултата си — учителският отчет и печатът я поемат без други промени.
 */
export const REPORT_ACTIVITIES: Record<string, { concepts: string[]; unit: string; note?: string }> = {
  'bunny-maze': {
    // понятията, които играта може да отчете (за реда „не се е паднало в тази игра“)
    concepts: ['up', 'down', 'front', 'behind', 'on', 'out', 'near', 'far'],
    unit: 'Мисия',
    note: 'Двустъпковото указание („Първо… После…“) се отчита като две отделни задачи — всяка част поотделно.',
  },
}

export const reportable = (r: KgResult) => !!r.detail && r.detail.v === 1 && Array.isArray(r.detail.items)

export interface ConceptRow {
  concept: Concept
  basic: boolean
  /** Достигнати задачи (изпълнени и започнати). */
  tasks: number
  counts: Record<Outcome, number>
  /** Грешни опити (и при изключени подсказки). */
  wrong: number
  notReached: number
  observation: string
}

export interface HelpUse {
  outcome: Outcome
  tasks: number
  /** понятие → брой */
  where: { label: string; n: number }[]
}

export interface UnitRow extends KgUnit {
  concepts: string[]
  status: 'done' | 'unfinished' | 'not-started'
}

export interface Report {
  activity: string
  group: AgeGroupId
  runs: KgResult[]
  /** Начин на работа: всички самостоятелни, всички групови или смесено. */
  mode: WorkMode | 'mixed'
  finished: number
  unfinished: number
  hints: 'on' | 'off' | 'mixed'
  durationSec: number
  from: string
  to: string
  basic: ConceptRow[]
  extra: ConceptRow[]
  /** Понятия на играта, които не са се паднали (задачите се избират случайно). */
  absent: Concept[]
  total: Omit<ConceptRow, 'concept' | 'basic' | 'observation'>
  help: HelpUse[]
  nudges: number
  /** Само за една игра: частите (мисиите) и докъде е стигнало детето. */
  units: UnitRow[] | null
  suggestions: { title: string; items: string[]; reason: string }[]
  general: string | null
}

const zero = (): Record<Outcome, number> => ({ first: 0, retry: 0, verbal: 0, visual: 0, unfinished: 0 })

/** Неутрално описание на реда — какво се е случило, без оценка. */
export function observation(counts: Record<Outcome, number>, tasks: number): string {
  if (!tasks) return ''
  const parts: string[] = []
  if (counts.first === tasks) return tasks === 1 ? 'Самостоятелно, от първия опит.' : `Всички ${tasks} — самостоятелно, от първия опит.`
  parts.push(`${counts.first} от ${tasks} — самостоятелно от първия опит`)
  if (counts.retry) parts.push(`${counts.retry} — самостоятелно след нов опит`)
  if (counts.verbal) parts.push(`${counts.verbal} — след словесна подсказка`)
  if (counts.visual) parts.push(`${counts.visual} — след визуална подсказка`)
  if (counts.unfinished) parts.push(`${counts.unfinished} — започната, незавършена`)
  return parts.join('; ') + '.'
}

/**
 * Отчет за една или повече игри на една дейност и група (обикновено една игра или игрите за период).
 * Записите без подробности (по-стари) се пропускат — те остават в „Обобщен отчет“.
 */
export function buildReport(all: KgResult[]): Report | null {
  const runs = all.filter(reportable).sort((a, b) => a.date.localeCompare(b.date))
  if (!runs.length) return null
  const { activity, group } = runs[0]
  const rows = new Map<string, ConceptRow>()
  const row = (id: string): ConceptRow | null => {
    const c = conceptById(id)
    if (!c) return null
    let r = rows.get(id)
    if (!r) rows.set(id, (r = { concept: c, basic: isBasic(c, group), tasks: 0, counts: zero(), wrong: 0, notReached: 0, observation: '' }))
    return r
  }
  const helpWhere: Record<Outcome, Map<string, number>> = { first: new Map(), retry: new Map(), verbal: new Map(), visual: new Map(), unfinished: new Map() }
  let nudges = 0
  for (const r of runs) {
    const d = r.detail!
    nudges += d.nudges ?? 0
    for (const it of d.items) {
      const cr = row(it.c)
      if (!cr) continue
      const o = outcomeOf(it)
      cr.tasks++
      cr.counts[o]++
      cr.wrong += it.wrong
      helpWhere[o].set(it.c, (helpWhere[o].get(it.c) ?? 0) + 1)
    }
    for (const n of d.notReached ?? []) {
      const cr = row(n.c)
      if (cr) cr.notReached++
    }
  }
  const order = (a: ConceptRow, b: ConceptRow) => CONCEPTS.indexOf(a.concept) - CONCEPTS.indexOf(b.concept)
  const list = [...rows.values()].sort(order)
  for (const r of list) r.observation = observation(r.counts, r.tasks)
  const total = list.reduce(
    (t, r) => {
      t.tasks += r.tasks
      t.wrong += r.wrong
      t.notReached += r.notReached
      for (const o of OUTCOMES) t.counts[o] += r.counts[o]
      return t
    },
    { tasks: 0, counts: zero(), wrong: 0, notReached: 0 },
  )
  const seen = new Set(list.map((r) => r.concept.id))
  const absent = (REPORT_ACTIVITIES[activity]?.concepts ?? []).filter((id) => !seen.has(id)).map((id) => conceptById(id)!).filter(Boolean)
  const label = (id: string) => conceptById(id)?.label ?? id
  const help: HelpUse[] = OUTCOMES.map((o) => ({
    outcome: o,
    tasks: total.counts[o],
    where: [...helpWhere[o].entries()].sort((a, b) => CONCEPTS.findIndex((c) => c.id === a[0]) - CONCEPTS.findIndex((c) => c.id === b[0])).map(([c, n]) => ({ label: label(c), n })),
  }))
  const modes = new Set(runs.map((r) => r.mode))
  const hints = new Set(runs.map((r) => r.detail!.hintsOn))
  const finished = runs.filter((r) => r.detail!.status === 'done').length
  const single = runs.length === 1 ? runs[0].detail! : null
  const units: UnitRow[] | null = single
    ? single.units.map((u, k) => {
        const cs = [...new Set([...single.items, ...(single.notReached ?? [])].filter((x) => x.u === k).map((x) => x.c))]
        const started = single.items.some((x) => x.u === k)
        return { ...u, concepts: cs.sort((a, b) => CONCEPTS.findIndex((c) => c.id === a) - CONCEPTS.findIndex((c) => c.id === b)).map(label), status: u.done >= u.total ? 'done' : started ? 'unfinished' : 'not-started' }
      })
    : null
  return {
    activity,
    group,
    runs,
    mode: modes.size === 1 ? [...modes][0] : 'mixed',
    finished,
    unfinished: runs.length - finished,
    hints: hints.size === 2 ? 'mixed' : [...hints][0] ? 'on' : 'off',
    durationSec: runs.reduce((n, r) => n + (r.durationSec || 0), 0),
    from: runs[0].date,
    to: runs[runs.length - 1].updated ?? runs[runs.length - 1].date,
    basic: list.filter((r) => r.basic),
    extra: list.filter((r) => !r.basic),
    absent,
    total,
    help,
    nudges,
    units,
    ...suggestionsFor(list),
  }
}

/** Предложения: по темите, при които е имало нужда от помощ или повече опити (най-много три), и едно общо. */
export function suggestionsFor(list: ConceptRow[]): Pick<Report, 'suggestions' | 'general'> {
  const need = new Map<string, { n: number; labels: string[]; basic: boolean }>()
  for (const r of list) {
    const n = r.tasks - r.counts.first
    if (n <= 0) continue
    const t = need.get(r.concept.topic) ?? { n: 0, labels: [], basic: false }
    t.n += n
    t.labels.push(r.concept.label)
    t.basic ||= r.basic
    need.set(r.concept.topic, t)
  }
  const topics = [...need.entries()].filter(([t]) => SUGGESTIONS[t]).sort((a, b) => Number(b[1].basic) - Number(a[1].basic) || b[1].n - a[1].n)
  const suggestions = topics.slice(0, 3).map(([t, v]) => ({
    title: SUGGESTIONS[t].title,
    items: SUGGESTIONS[t].items.slice(0, 2),
    reason: `с помощ или с повече опити: ${v.labels.join(', ')}`,
  }))
  const cores = new Set<CoreId>(list.map((r) => r.concept.core))
  const general = [...cores].map((c) => GENERAL_SUGGESTIONS[c]).find(Boolean) ?? null
  return { suggestions, general }
}

/** Игрите за отчета: с подробен запис, по дейност, група и (по желание) от дадена дата нататък; най-новите отгоре. */
export function reportRuns(results: KgResult[], activity: string, group: AgeGroupId | null, since?: Date): KgResult[] {
  return results
    .filter((r) => reportable(r) && r.activity === activity && (!group || r.group === group) && (!since || new Date(r.updated ?? r.date) >= since))
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m} мин ${s} с` : `${s} с`
}
