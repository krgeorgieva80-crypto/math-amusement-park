/**
 * „Къде е катеричката?“ — „Близо и далече“ (вътрешен идентификатор `find-fox`, запазен от каталога).
 * Втора група (4–5 г.), ядро „Пространствени отношения“, атракция „Приказният лабиринт“.
 *
 * Всяка задача: ясно видим ориентир (дървото или къщичката) и две катерички — едната точно до ориентира,
 * другата в другия край на поляната. Указанието назовава ориентира: „Покажи катеричката, която е близо до дървото.“
 * В по-късните задачи на поляната са и двата ориентира (в двата края), а всяка катеричка е до един от тях —
 * детето трябва да се съобрази с назования ориентир.
 *
 * Отговорът не може да се познае по големина или цвят: двете катерички са едно и също изображение в един и същ размер.
 * Мястото на верния отговор (първа или втора катеричка по реда на екрана) се разбърква,
 * но никога три поредни пъти едно и също.
 * Без таймер и без наказания: при първа грешка — спокойно насочване; при повторно затруднение и включени подсказки —
 * ориентирът се откроява и от него тръгват пунктирни пътечки до катеричките (къса и дълга).
 */

export type Landmark = 'tree' | 'home'
export type Relation = 'near' | 'far'
export type Rng = () => number

export interface SquirrelTask {
  relation: Relation
  /** Назованият ориентир. */
  landmark: Landmark
  /** Предметите по реда на поляната (отляво надясно или отгоре надолу). */
  row: Item[]
  /** Коя катеричка е верният отговор. */
  answer: 'sqA' | 'sqB'
}

export type Item = { id: 'tree' | 'home'; kind: Landmark } | { id: 'sqA' | 'sqB'; kind: 'squirrel' }

interface Spec {
  relation: Relation
  landmark: Landmark
  both: boolean
}

/** Поредицата: първо с един ориентир, после с двата (детето се съобразява с назования). */
export function plan(count: number): Spec[] {
  const all: Spec[] = [
    { relation: 'near', landmark: 'tree', both: false },
    { relation: 'far', landmark: 'home', both: false },
    { relation: 'near', landmark: 'home', both: true },
    { relation: 'far', landmark: 'tree', both: true },
    { relation: 'near', landmark: 'tree', both: true },
  ]
  if (count <= 3) return [all[0], all[1], all[2]]
  return all.slice(0, Math.min(5, count))
}

const other = (l: Landmark): Landmark => (l === 'tree' ? 'home' : 'tree')
const lm = (k: Landmark): Item => ({ id: k, kind: k })
const SQ_A: Item = { id: 'sqA', kind: 'squirrel' }
const SQ_B: Item = { id: 'sqB', kind: 'squirrel' }

/**
 * Редът на поляната. `flip` обръща сцената (ориентирът отляво/отгоре или отдясно/отдолу).
 * Един ориентир: [ориентир, катеричка до него, …далече…, катеричка]. Два: [ориентир, катеричка, …, катеричка, другият ориентир].
 */
export function rowFor(spec: Spec, flip: boolean): { row: Item[]; answer: 'sqA' | 'sqB' } {
  let row: Item[]
  let nearNamed: 'sqA' | 'sqB'
  if (!spec.both) {
    row = [lm(spec.landmark), SQ_A, SQ_B]
    nearNamed = 'sqA'
  } else {
    row = [lm(spec.landmark), SQ_A, SQ_B, lm(other(spec.landmark))]
    nearNamed = 'sqA'
  }
  if (flip) row = [...row].reverse()
  const answer = spec.relation === 'near' ? nearNamed : nearNamed === 'sqA' ? 'sqB' : 'sqA'
  return { row, answer }
}

/** Мястото на верния отговор по реда на екрана: 0 — първата катеричка, 1 — втората. */
export const answerSlot = (t: SquirrelTask) => t.row.filter((i) => i.kind === 'squirrel').findIndex((i) => i.id === t.answer)

export function makeTasks(count: number, rng: Rng): SquirrelTask[] {
  const out: SquirrelTask[] = []
  for (const spec of plan(count)) {
    let flip = rng() < 0.5
    let r = rowFor(spec, flip)
    let t: SquirrelTask = { relation: spec.relation, landmark: spec.landmark, ...r }
    const n = out.length
    if (n >= 2 && answerSlot(out[n - 1]) === answerSlot(out[n - 2]) && answerSlot(out[n - 1]) === answerSlot(t)) {
      flip = !flip
      r = rowFor(spec, flip)
      t = { relation: spec.relation, landmark: spec.landmark, ...r }
    }
    out.push(t)
  }
  return out
}

// ───────────── подредба на поляната (чиста функция — проверява се с тестове при всякакви пропорции) ─────────────

/** Пропорции на изображенията (ширина / височина) и височината им спрямо височината на ориентира. */
export const ASPECT: Record<Item['kind'], number> = { tree: 528 / 640, home: 720 / 650, squirrel: 782 / 640 }
export const REL_H: Record<Item['kind'], number> = { tree: 1, home: 0.92, squirrel: 0.7 }

export interface Box {
  id: Item['id']
  kind: Item['kind']
  x: number
  y: number
  w: number
  h: number
}

export interface Layout {
  axis: 'x' | 'y'
  boxes: Box[]
}

/**
 * Подрежда предметите в поле w × h: по хоризонтала при широко поле, по вертикала при тясно (вертикален телефон).
 * „Близо“ = малка междина до ориентира; „далече“ = останалото място (поне около 1/3 от полето).
 */
export function layoutRow(row: Item[], w: number, h: number): Layout {
  const axis: 'x' | 'y' = w >= h * 1.1 ? 'x' : 'y'
  const L = axis === 'x' ? w : h
  const C = axis === 'x' ? h : w
  const margin = L * 0.03
  const near = L * 0.025
  const farMin = L * 0.32
  // най-голямото общо мащабно число H (височина на дървото), при което всичко се побира
  const along = (k: Item['kind']) => (axis === 'x' ? ASPECT[k] * REL_H[k] : REL_H[k])
  const across = (k: Item['kind']) => (axis === 'x' ? REL_H[k] : ASPECT[k] * REL_H[k])
  const units = row.reduce((s, i) => s + along(i.kind), 0)
  const nearGaps = row.length - 2 // всички междини без голямата
  const fromLength = (L - 2 * margin - nearGaps * near - farMin) / units
  const fromCross = (C * (axis === 'x' ? 0.8 : 0.92)) / Math.max(...row.map((i) => across(i.kind)))
  const H = Math.max(0, Math.min(fromLength, fromCross))
  const sizes = row.map((i) => ({ along: along(i.kind) * H, across: across(i.kind) * H }))
  const used = sizes.reduce((s, z) => s + z.along, 0) + nearGaps * near
  const far = L - 2 * margin - used
  // голямата междина е между двете катерички (между 2-ри и 3-ти предмет)
  const bigAfter = row.findIndex((i, k) => i.kind === 'squirrel' && row[k + 1]?.kind === 'squirrel')
  const boxes: Box[] = []
  let pos = margin
  row.forEach((item, k) => {
    const z = sizes[k]
    // хоризонтално — всички стъпват на една „земя“, а редът е в средата на полето
    const tallest = Math.max(...sizes.map((q) => q.across))
    const base = axis === 'x' ? Math.min(C * 0.95, (C + tallest) / 2) : 0
    const box: Box =
      axis === 'x'
        ? { id: item.id, kind: item.kind, x: pos, y: base - z.across, w: z.along, h: z.across }
        : { id: item.id, kind: item.kind, x: (C - z.across) / 2, y: pos, w: z.across, h: z.along }
    boxes.push(box)
    pos += z.along + (k === bigAfter ? far : near)
  })
  return { axis, boxes }
}

/** Разстояние между два правоъгълника (най-късата междина; 0 при допир). */
export function gap(a: Box, b: Box): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w))
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h))
  return Math.hypot(dx, dy)
}

// ───────────── фрази ─────────────

const LM_TO: Record<Landmark, string> = { tree: 'до дървото', home: 'до къщичката' }
const LM_FROM: Record<Landmark, string> = { tree: 'от дървото', home: 'от къщичката' }
const LM_NAME: Record<Landmark, string> = { tree: 'дървото', home: 'къщичката' }

export const leadPhrase = (t: { relation: Relation; landmark: Landmark }) => `squirrel.${t.relation}.${t.landmark}`
export const yesPhrase = (t: { relation: Relation; landmark: Landmark }) => `squirrel.yes.${t.relation}.${t.landmark}`

export const SQUIRREL_PHRASES: { id: string; text: string }[] = [
  { id: 'squirrel.intro', text: 'Катеричките играят на поляната. Помогни ми да ги намеря!' },
  ...(['tree', 'home'] as Landmark[]).flatMap((l) => [
    { id: `squirrel.near.${l}`, text: `Покажи катеричката, която е близо ${LM_TO[l]}.` },
    { id: `squirrel.far.${l}`, text: `Покажи катеричката, която е далече ${LM_FROM[l]}.` },
  ]),
  { id: 'squirrel.retry.tree', text: 'Намери първо дървото. После погледни катеричките.' },
  { id: 'squirrel.retry.home', text: 'Намери първо къщичката. После погледни катеричките.' },
  { id: 'squirrel.hint.near', text: 'Виж пътечките. Близо е катеричката с късата пътечка.' },
  { id: 'squirrel.hint.far', text: 'Виж пътечките. Далече е катеричката с дългата пътечка.' },
  ...(['tree', 'home'] as Landmark[]).flatMap((l) => [
    { id: `squirrel.yes.near.${l}`, text: `Да! Тази катеричка е близо ${LM_TO[l]}.` },
    { id: `squirrel.yes.far.${l}`, text: `Да! Тази катеричка е далече ${LM_FROM[l]}.` },
  ]),
  { id: 'squirrel.praise.1', text: 'Браво!' },
  { id: 'squirrel.praise.2', text: 'Точно така!' },
  { id: 'squirrel.praise.3', text: 'Много добре!' },
  { id: 'squirrel.end', text: 'Браво! Ти намери всички катерички — и близките, и далечните.' },
  { id: 'squirrel.end.group', text: 'Браво, деца! Намерихте всички катерички — и близките, и далечните.' },
  { id: 'squirrel.next.child', text: 'Сега е ред на следващото дете.' },
]

export const squirrelText = (id: string) => SQUIRREL_PHRASES.find((p) => p.id === id)?.text ?? ''
export const landmarkName = (l: Landmark) => LM_NAME[l]

/** След грешка: първия път — спокойно насочване към ориентира; после — пътечките (при включени подсказки). */
export function wrongPhrase(wrong: number, t: { relation: Relation; landmark: Landmark }, hintsOn: boolean): string {
  return hintsOn && wrong >= 2 ? `squirrel.hint.${t.relation}` : `squirrel.retry.${t.landmark}`
}

// ───────────── състояние ─────────────

export interface SquirrelState {
  tasks: SquirrelTask[]
  index: number
  phase: 'play' | 'success' | 'done'
  wrong: number
  hint: boolean
  firstTry: number
  hinted: number
}

export type SquirrelAction = { type: 'choose'; id: 'sqA' | 'sqB'; hintsOn: boolean } | { type: 'next' }

export function newGame(tasks: SquirrelTask[]): SquirrelState {
  return { tasks, index: 0, phase: 'play', wrong: 0, hint: false, firstTry: 0, hinted: 0 }
}

export function squirrelReducer(s: SquirrelState, a: SquirrelAction): SquirrelState {
  switch (a.type) {
    case 'choose': {
      if (s.phase !== 'play') return s
      const t = s.tasks[s.index]
      if (a.id !== t.answer) {
        const wrong = s.wrong + 1
        return { ...s, wrong, hint: s.hint || (a.hintsOn && wrong >= 2) }
      }
      return { ...s, phase: 'success', firstTry: s.firstTry + (s.wrong === 0 ? 1 : 0), hinted: s.hinted + (s.hint ? 1 : 0) }
    }
    case 'next': {
      if (s.phase !== 'success') return s
      if (s.index + 1 >= s.tasks.length) return { ...s, phase: 'done' }
      return { ...s, index: s.index + 1, phase: 'play', wrong: 0, hint: false }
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
