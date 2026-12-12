/**
 * „Кръг, квадрат, триъгълник“ (вътрешен идентификатор `find-circles`) — логика на играта (чист TypeScript, с тестове).
 * Първа група (3–4 г.), ядро „Геометрични фигури“, атракция „Градът на фигурите“.
 * Нормативен очакван резултат: „Има представа за кръг, квадрат и триъгълник; Избира назованата фигура“.
 *
 * Всяка задача: 6–8 едри фигури в поле; детето докосва ВСИЧКИ фигури от назования вид (2–3 на задача).
 * Цветът и големината не подсказват: всеки цвят на търсена фигура се среща и при друга фигура,
 * а и търсените, и останалите са в поне две различни големини.
 * Без таймер и без наказания: при грешка фигурата се назовава спокойно („Това е квадрат. Търсим кръг.“);
 * при повторно затруднение и включени подсказки ненамерените търсени фигури се откроят и се казва свойство.
 */

export type ShapeKind = 'circle' | 'square' | 'triangle'
export type ShapeSize = 'big' | 'mid' | 'small'
export const KINDS: ShapeKind[] = ['circle', 'square', 'triangle']
export const SIZES: ShapeSize[] = ['big', 'mid', 'small']
export const COLORS = ['red', 'blue', 'yellow', 'green', 'purple', 'orange'] as const
export type ShapeColor = (typeof COLORS)[number]

export interface Shape {
  id: string
  kind: ShapeKind
  color: ShapeColor
  size: ShapeSize
  /** Малко отместване в клетката (−1…1), за да не изглежда полето като таблица. */
  dx: number
  dy: number
}

export interface ShapesTask {
  target: ShapeKind
  shapes: Shape[]
}

export type Rng = () => number

interface Spec {
  target: ShapeKind
  total: number
  targets: number
}

/** Поредицата: кръгове → квадрати → триъгълници; при 4 и 5 задачи — отново кръгове и квадрати, с повече фигури. */
export function plan(count: number): Spec[] {
  const base: Spec[] = [
    { target: 'circle', total: 6, targets: 2 },
    { target: 'square', total: 7, targets: 3 },
    { target: 'triangle', total: 7, targets: 2 },
  ]
  const more: Spec[] = [
    { target: 'circle', total: 8, targets: 3 },
    { target: 'square', total: 8, targets: 3 },
  ]
  return [...base, ...more].slice(0, Math.max(3, Math.min(5, count)))
}

function shuffle<T>(xs: readonly T[], rng: Rng): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function makeTask(spec: Spec, rng: Rng): ShapesTask {
  const others = KINDS.filter((k) => k !== spec.target)
  const nDistractors = spec.total - spec.targets
  // разсейващите фигури: и от двата други вида, почти поравно
  const otherKinds = shuffle(others, rng)
  const distractorKinds = Array.from({ length: nDistractors }, (_, i) => otherKinds[i % 2])
  // цветове: търсените са в различни цветове; всеки от тях се среща и при разсейваща фигура
  const targetColors = shuffle(COLORS, rng).slice(0, spec.targets)
  const distractorColors = [...targetColors, ...Array.from({ length: nDistractors - spec.targets }, () => COLORS[Math.floor(rng() * COLORS.length)])]
  // големини: и в двете групи поне две различни
  const targetSizes = shuffle(SIZES, rng).slice(0, spec.targets)
  const sizeCycle = shuffle(SIZES, rng)
  const distractorSizes = shuffle(
    Array.from({ length: nDistractors }, (_, i) => sizeCycle[i % 3]),
    rng,
  )
  const dcol = shuffle(distractorColors, rng)
  const raw = [
    ...targetColors.map((color, i) => ({ kind: spec.target, color, size: targetSizes[i] })),
    ...distractorKinds.map((kind, i) => ({ kind, color: dcol[i], size: distractorSizes[i] })),
  ]
  const shapes = shuffle(raw, rng).map((s, i) => ({ ...s, id: `s${i}`, dx: rng() * 2 - 1, dy: rng() * 2 - 1 }))
  return { target: spec.target, shapes }
}

export function makeTasks(count: number, rng: Rng): ShapesTask[] {
  return plan(count).map((spec) => makeTask(spec, rng))
}

export const targetsOf = (t: ShapesTask) => t.shapes.filter((s) => s.kind === t.target)

// ───────────── фрази за гласовите записи ─────────────

const NAME: Record<ShapeKind, { one: string; many: string }> = {
  circle: { one: 'кръг', many: 'кръгове' },
  square: { one: 'квадрат', many: 'квадрати' },
  triangle: { one: 'триъгълник', many: 'триъгълници' },
}
export const shapeName = (k: ShapeKind) => NAME[k].one

export const SHAPES_PHRASES: { id: string; text: string }[] = [
  { id: 'shapes.intro', text: 'Добре дошли в Града на фигурите! Тук има кръгове, квадрати и триъгълници.' },
  ...KINDS.map((k) => ({ id: `shapes.find.${k}`, text: `Намери всички ${NAME[k].many}.` })),
  ...KINDS.map((k) => ({ id: `shapes.found.${k}`, text: `Ето един ${NAME[k].one}!` })),
  ...KINDS.map((k) => ({ id: `shapes.is.${k}`, text: `Това е ${NAME[k].one}.` })),
  ...KINDS.map((k) => ({ id: `shapes.seek.${k}`, text: `Търсим ${NAME[k].one}.` })),
  { id: 'shapes.hint.circle', text: 'Кръгът е кръгъл и няма ъгли.' },
  { id: 'shapes.hint.square', text: 'Квадратът има четири еднакви страни и четири ъгъла.' },
  { id: 'shapes.hint.triangle', text: 'Триъгълникът има три страни и три ъгъла.' },
  ...KINDS.map((k) => ({ id: `shapes.all.${k}`, text: `Ти намери всички ${NAME[k].many}!` })),
  { id: 'shapes.praise.1', text: 'Браво!' },
  { id: 'shapes.praise.2', text: 'Точно така!' },
  { id: 'shapes.praise.3', text: 'Много добре!' },
  { id: 'shapes.end', text: 'Браво! Ти откри кръговете, квадратите и триъгълниците в Града на фигурите.' },
  { id: 'shapes.end.group', text: 'Браво, деца! Открихте кръговете, квадратите и триъгълниците в Града на фигурите.' },
  { id: 'shapes.next.child', text: 'Сега е ред на следващото дете.' },
]

export const shapesText = (id: string) => SHAPES_PHRASES.find((p) => p.id === id)?.text ?? ''

/** Какво се казва след докосване на друга фигура: първия път — назоваване; после — свойство (при включени подсказки). */
export function wrongPhrases(wrong: number, tapped: ShapeKind, target: ShapeKind, hintsOn: boolean): string[] {
  if (hintsOn && wrong >= 2) return [`shapes.is.${tapped}`, `shapes.hint.${target}`]
  return [`shapes.is.${tapped}`, `shapes.seek.${target}`]
}

// ───────────── състояние на играта ─────────────

export interface ShapesState {
  tasks: ShapesTask[]
  index: number
  phase: 'play' | 'success' | 'done'
  found: Record<string, true>
  /** Неуспешни докосвания по текущата задача. */
  wrong: number
  /** Последната докосната друга фигура (назовава се спокойно до следващото докосване). */
  named: string | null
  /** Откроени ненамерени търсени фигури (само при включени подсказки, от второто затруднение). */
  hint: boolean
  firstTry: number
  hinted: number
}

export type ShapesAction = { type: 'tap'; id: string; hintsOn: boolean } | { type: 'next' }

export function newGame(tasks: ShapesTask[]): ShapesState {
  return { tasks, index: 0, phase: 'play', found: {}, wrong: 0, named: null, hint: false, firstTry: 0, hinted: 0 }
}

export function shapesReducer(s: ShapesState, a: ShapesAction): ShapesState {
  switch (a.type) {
    case 'tap': {
      if (s.phase !== 'play' || s.found[a.id]) return s
      const t = s.tasks[s.index]
      const shape = t.shapes.find((x) => x.id === a.id)
      if (!shape) return s
      if (shape.kind !== t.target) {
        const wrong = s.wrong + 1
        return { ...s, wrong, named: shape.id, hint: s.hint || (a.hintsOn && wrong >= 2) }
      }
      const found = { ...s.found, [shape.id]: true as const }
      const done = targetsOf(t).every((x) => found[x.id])
      if (!done) return { ...s, found, named: null }
      return { ...s, found, named: null, phase: 'success', firstTry: s.firstTry + (s.wrong === 0 ? 1 : 0), hinted: s.hinted + (s.hint ? 1 : 0) }
    }
    case 'next': {
      if (s.phase !== 'success') return s
      if (s.index + 1 >= s.tasks.length) return { ...s, phase: 'done' }
      return { ...s, index: s.index + 1, phase: 'play', found: {}, wrong: 0, named: null, hint: false }
    }
  }
}

/** Детерминиран генератор (за тестове). */
export function seeded(seed: number): Rng {
  let x = seed >>> 0 || 1
  return () => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return ((x >>> 0) % 100000) / 100000
  }
}
