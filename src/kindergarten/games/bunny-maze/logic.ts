/**
 * „Приказният лабиринт“ — първа група (3–4 г.), ядро „Пространствени отношения“, атракция „Приказният лабиринт“.
 * Едно приключение от пет кратки мисии с различни действия и постепенно усложняване:
 *   1. Разклонът — горе / долу (избор от две пътечки; предметите в края на пътечките се разменят и не подсказват)
 *   2. Съкровищата на катеричката — пред / зад гъбката (основно), на гъбката (обогатяване); три места винаги свободни
 *   3. Пиленцата у дома — вън от оградката (кое да е от двете пиленца отвън), после горе / долу (на покрива / на тревата)
 *   4. Камъчетата в поточето — три скока при жабчето пред / зад камъчето (основно), накрая свободен скок
 *      „близо или далече — избери ти“ (игрови елемент, без оценяване)
 *   5. Вълшебната врата — горе / долу (основно), независимо за всеки подарък, накрая двустъпково указание
 * Основните цели за първа група (Наредба № 5, „Пространствени отношения“): горе, долу, отпред, отзад.
 * Чиста логика без React: задачите, проверката на отговора, подсказките и фразите.
 */

export type Rng = () => number

export type MissionId = 'fork' | 'hide' | 'chicks' | 'stones' | 'door'
export const MISSIONS: MissionId[] = ['fork', 'hide', 'chicks', 'stones', 'door']

export const MISSION_TITLE: Record<MissionId, string> = {
  fork: 'Разклонът',
  hide: 'Съкровищата на катеричката',
  chicks: 'Пиленцата у дома',
  stones: 'Камъчетата в поточето',
  door: 'Вълшебната врата',
}

export type Vertical = 'up' | 'down'
/** Мисия 2: мястото спрямо гъбката (гледната точка на детето: „пред“ — по-близо до него, „зад“ — скрито зад стъблото). */
export type Place = 'front' | 'behind' | 'on'
export type Side = 'left' | 'right'
export type Treasure = 'key' | 'acorn' | 'cone'
export type Gift = 'star' | 'flower' | 'heart' | 'leaf'
export type ChickId = 'c1' | 'c2' | 'c3' | 'c4'
export const CHICKS: ChickId[] = ['c1', 'c2', 'c3', 'c4']
/** Мисия 1: предметите в края на пътечките (само украса — не подсказват отговора). */
export type Landmark = 'tree' | 'pond' | 'bush'
export const LANDMARKS: Landmark[] = ['tree', 'pond', 'bush']

export type Step =
  | { kind: 'fork'; target: Vertical; scene: number; /** предметът в края на горната и на долната пътечка */ marks: Record<Vertical, Landmark> }
  | { kind: 'hide'; item: Treasure; target: Place; /** откъде се подава мястото „зад“ (еднакво за цялата мисия) */ peek: Side }
  | { kind: 'chicks-out'; /** двете пиленца вън от оградката (другите две са вътре); вярно е кое да е от тях */ out: ChickId[] }
  | { kind: 'chicks-up'; target: Vertical; /** от коя страна на курничката е пиленцето на тревата */ side: Side }
  /** свободен скок: детето избира близкото или далечното камъче — и двете са верни, не се оценява */
  | { kind: 'leap'; /** накъде е далечното камъче, когато зайчето е в средата */ side: Side }
  | { kind: 'frog'; target: 'front' | 'behind'; /** при кое камъче (ляво / дясно) жабчето е отзад */ side: Side }
  | { kind: 'door'; seq: { item: Gift; target: Vertical }[] }

export interface Mission {
  id: MissionId
  steps: Step[]
}

const shuffle = <T>(a: T[], rng: Rng): T[] => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}
const pick = <T>(a: readonly T[], rng: Rng): T => a[Math.floor(rng() * a.length)]

/** Приключението: пет мисии в постоянен ред, с разбъркани подробности. */
export function makeAdventure(rng: Rng): Mission[] {
  // 1. три разклона: и „горе“, и „долу“ се срещат поне веднъж
  const first: Vertical = rng() < 0.5 ? 'up' : 'down'
  const other: Vertical = first === 'up' ? 'down' : 'up'
  const forks: Vertical[] = [first, other, pick<Vertical>(['up', 'down'], rng)]
  // предметите в края на пътечките: всеки е веднъж в края на търсената пътечка и веднъж — на другата,
  // така че нито един предмет не „води“ към верния отговор
  const lm = shuffle(LANDMARKS, rng)
  const marks = (target: Vertical, k: number): Record<Vertical, Landmark> => {
    const [hit, miss] = [lm[k], lm[(k + 1) % 3]]
    return target === 'up' ? { up: hit, down: miss } : { up: miss, down: hit }
  }
  const side = (): Side => (rng() < 0.5 ? 'left' : 'right')
  const vert = (): Vertical => (rng() < 0.5 ? 'up' : 'down')
  // 2. „пред“ и „зад“ — поне по веднъж; третото място е случайно (пред, зад или на); редът е разбъркан
  const places = shuffle<Place>(['front', 'behind', pick<Place>(['front', 'behind', 'on'], rng)], rng)
  const items = shuffle<Treasure>(['key', 'acorn', 'cone'], rng)
  const peek = side()
  // 4. три скока при жабчетата: „пред“ и „зад“ поне по веднъж, третият — случаен; накрая свободен скок
  //    „близо или далече“ (избира детето, не се оценява) — без редуване на различни понятия
  const fb = shuffle<'front' | 'behind'>(['front', 'behind', pick<'front' | 'behind'>(['front', 'behind'], rng)], rng)
  const stones: Step[] = [
    ...fb.map((target): Step => ({ kind: 'frog', target, side: side() })),
    { kind: 'leap', side: side() },
  ]
  // 5. горе / долу — независимо за всеки подарък (може и едно и също); последната стъпка — две указания
  const gifts = shuffle<Gift>(['star', 'flower', 'heart', 'leaf'], rng)
  return [
    { id: 'fork', steps: forks.map((target, scene) => ({ kind: 'fork', target, scene, marks: marks(target, scene) })) },
    { id: 'hide', steps: places.map((target, i) => ({ kind: 'hide', item: items[i], target, peek })) },
    {
      id: 'chicks',
      steps: [
        { kind: 'chicks-out', out: shuffle(CHICKS, rng).slice(0, 2).sort() },
        { kind: 'chicks-up', target: vert(), side: side() },
      ],
    },
    { id: 'stones', steps: stones },
    {
      id: 'door',
      steps: [
        { kind: 'door', seq: [{ item: gifts[0], target: vert() }] },
        { kind: 'door', seq: [{ item: gifts[1], target: vert() }] },
        {
          kind: 'door',
          seq: [
            { item: gifts[2], target: vert() },
            { item: gifts[3], target: vert() },
          ],
        },
      ],
    },
  ]
}

export const totalSteps = (ms: Mission[]) => ms.reduce((n, m) => n + m.steps.length, 0)
/** Стъпките, които имат верен отговор (свободният скок не се брои в отчета за учителя). */
export const assessedSteps = (ms: Mission[]) => ms.reduce((n, m) => n + m.steps.filter((st) => st.kind !== 'leap').length, 0)

// ───────────── фрази ─────────────

const TREASURE_NAME: Record<Treasure, string> = { key: 'ключето', acorn: 'жълъдчето', cone: 'шишарката' }
const PLACE_VERB: Record<Place, string> = { front: 'Сложи', behind: 'Скрий', on: 'Сложи' }
const PLACE_WORDS: Record<Place, string> = { front: 'пред гъбката', behind: 'зад гъбката', on: 'на гъбката' }
const GIFT_NAME: Record<Gift, string> = { star: 'звездичката', flower: 'цветето', heart: 'сърчицето', leaf: 'листенцето' }
const VERT_WORD: Record<Vertical, string> = { up: 'горе', down: 'долу' }
export const TREASURES: Treasure[] = ['key', 'acorn', 'cone']
export const GIFTS: Gift[] = ['star', 'flower', 'heart', 'leaf']
export const PLACES: Place[] = ['front', 'behind', 'on']
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

export const MAZE_PHRASES: { id: string; text: string }[] = [
  { id: 'maze.intro', text: 'Зайчето Скокльо отива на празник в Морковената градина. Да му помогнем да мине през лабиринта!' },
  { id: 'maze.intro.fork', text: 'Пътечката в лабиринта се разделя на две.' },
  { id: 'maze.intro.hide', text: 'Катеричката крие съкровищата си край гъбката.' },
  { id: 'maze.intro.chicks', text: 'Пиленцата си играят около курничката.' },
  { id: 'maze.intro.stones', text: 'Зайчето прескача поточето, а жабчетата играят на криеница.' },
  { id: 'maze.intro.door', text: 'Ето вълшебната врата!' },
  { id: 'maze.fork.up', text: 'Да минем по горната пътечка!' },
  { id: 'maze.fork.down', text: 'Да минем по долната пътечка!' },
  ...TREASURES.flatMap((t) => PLACES.map((p) => ({ id: `maze.hide.${t}.${p}`, text: `${PLACE_VERB[p]} ${TREASURE_NAME[t]} ${PLACE_WORDS[p]}.` }))),
  { id: 'maze.chicks.out', text: 'Покажи пиленце, което е вън от оградката.' },
  { id: 'maze.chicks.up', text: 'Покажи пиленцето, което е горе.' },
  { id: 'maze.chicks.down', text: 'Покажи пиленцето, което е долу.' },
  { id: 'maze.frog.behind', text: 'Зайчето скача при жабчето, което е зад камъчето. Покажи го!' },
  { id: 'maze.frog.front', text: 'Зайчето скача при жабчето, което е пред камъчето. Покажи го!' },
  { id: 'maze.leap', text: 'Последен скок! Близкото или далечното камъче? Избери ти!' },
  { id: 'maze.leap.near', text: 'Малък скок — близо!' },
  { id: 'maze.leap.far', text: 'Голям скок — далече!' },
  ...GIFTS.flatMap((g) => (['up', 'down'] as Vertical[]).map((v) => ({ id: `maze.door.${g}.${v}`, text: `Сложи ${GIFT_NAME[g]} ${VERT_WORD[v]}.` }))),
  { id: 'maze.first', text: 'Първо.' },
  { id: 'maze.then', text: 'После.' },
  { id: 'maze.select.next', text: 'Сега второто!' },
  { id: 'maze.hint.up', text: 'Горната пътечка се качва нагоре.' },
  { id: 'maze.hint.down', text: 'Долната пътечка слиза надолу.' },
  { id: 'maze.hint.front', text: 'Пред гъбката — отпред, най-близо до теб.' },
  { id: 'maze.hint.behind', text: 'Зад гъбката — отзад, едва се вижда.' },
  { id: 'maze.hint.on', text: 'На гъбката — отгоре, на шапчицата.' },
  { id: 'maze.hint.inside', text: 'Това пиленце е вътре в оградката. Търсим пиленце вън.' },
  { id: 'maze.hint.outside', text: 'Вън е на тревата, извън оградката.' },
  { id: 'maze.hint.roof', text: 'Горе — високо, на покрива.' },
  { id: 'maze.hint.grass', text: 'Долу — ниско, на тревата.' },
  { id: 'maze.hint.frog-behind', text: 'Зад камъчето — отзад, едва се вижда.' },
  { id: 'maze.hint.frog-front', text: 'Пред камъчето — отпред, вижда се цялото.' },
  { id: 'maze.hint.top', text: 'Горе е над вратата, високо.' },
  { id: 'maze.hint.bottom', text: 'Долу е ниско, до тревата.' },
  // подсказка, второ ниво (след втора грешка): мястото меко светва
  { id: 'maze.hint2.up', text: 'Ето я горната пътечка.' },
  { id: 'maze.hint2.down', text: 'Ето я долната пътечка.' },
  { id: 'maze.hint2.front', text: 'Ето тук — пред гъбката.' },
  { id: 'maze.hint2.behind', text: 'Ето тук — зад гъбката.' },
  { id: 'maze.hint2.on', text: 'Ето тук — на гъбката.' },
  { id: 'maze.hint2.outside', text: 'Ето ги пиленцата вън.' },
  { id: 'maze.hint2.roof', text: 'Ето го — горе, на покрива.' },
  { id: 'maze.hint2.grass', text: 'Ето го — долу, на тревата.' },
  { id: 'maze.hint2.frog-behind', text: 'Ето го — зад камъчето.' },
  { id: 'maze.hint2.frog-front', text: 'Ето го — пред камъчето.' },
  { id: 'maze.hint2.top', text: 'Ето горното място.' },
  { id: 'maze.hint2.bottom', text: 'Ето долното място.' },
  { id: 'maze.retry', text: 'Опитай пак!' },
  // пример преди първата стъпка на всяка мисия — с други предмети, за да не издава отговора
  // двигателни подготовки преди мисии 1 и 2 (без оценка: детето може да се раздвижи или да продължи веднага)
  { id: 'maze.warm.up', text: 'Зайчето се протяга нагоре. Вдигни и ти ръце горе!' },
  { id: 'maze.warm.down', text: 'Сега клекни и докосни долу — тревата!' },
  { id: 'maze.warm.front', text: 'Протегни ръце напред, пред себе си!' },
  { id: 'maze.warm.behind', text: 'Сега ги скрий отзад, зад гърба!' },
  { id: 'maze.demo.hide', text: 'Виж ябълките! Една е пред гъбката, една е зад гъбката, а една е на гъбката.' },
  { id: 'maze.demo.chicks', text: 'Виж! Това пиленце е вън от оградката, а това е вътре.' },
  { id: 'maze.demo.stones', text: 'Виж камъчетата! Това жабче е пред камъчето, а това е зад камъчето.' },
  { id: 'maze.demo.door', text: 'Виж дървото! Птичето е горе, а гъбката е долу.' },
  { id: 'maze.demo.go', text: 'Да опитаме!' },
  // ако детето се колебае: указанието се повтаря (нищо не светва)
  { id: 'maze.listen', text: 'Слушай още веднъж.' },
  { id: 'maze.praise.1', text: 'Браво!' },
  { id: 'maze.praise.2', text: 'Точно така!' },
  { id: 'maze.praise.3', text: 'Зайчето е много доволно!' },
  // преходи между мисиите и завършена мисия
  { id: 'maze.journey.start', text: 'Да тръгваме по приказната пътечка!' },
  { id: 'maze.journey.next', text: 'Зайчето продължава по пътечката.' },
  { id: 'maze.journey.home', text: 'Зайчето бърза към своя дом!' },
  { id: 'maze.journey.resume', text: 'Продължаваме приключението!' },
  { id: 'maze.done.fork', text: 'Зайчето намери пътя!' },
  { id: 'maze.done.hide', text: 'Съкровищата са скрити!' },
  { id: 'maze.done.chicks', text: 'Пиленцата са у дома!' },
  { id: 'maze.done.stones', text: 'Зайчето прескочи поточето!' },
  { id: 'maze.done.door', text: 'Вратата се отваря!' },
  { id: 'maze.star', text: 'Получаваш вълшебна звездичка!' },
  { id: 'maze.star.group', text: 'Получавате вълшебна звездичка!' },
  { id: 'maze.next.child', text: 'Сега е ред на следващото дете.' },
  { id: 'maze.end', text: 'Ура! Зайчето си е у дома, в Морковената градина. Получаваш Златното морковче!' },
  { id: 'maze.end.group', text: 'Ура, деца! Зайчето си е у дома, в Морковената градина. Получавате Златното морковче!' },
]

/**
 * Двигателна подготовка преди мисията (само преди мисии 1 и 2): кратко движение с тялото „спрямо себе си“.
 * Не се оценява и не се записва; бутонът за продължаване е достъпен веднага.
 */
export const WARM_UP: Partial<Record<MissionId, string[]>> = {
  fork: ['maze.warm.up', 'maze.warm.down'],
  hide: ['maze.warm.front', 'maze.warm.behind'],
}
/**
 * Фразите на картата преди мисията: въведение, подготовка (ако има), пример (при мисия 1 подготовката заменя примера)
 * и поканата „Да опитаме!“ (надписът на бутона — озвучен).
 */
export function demoPhrases(m: number, id: MissionId): string[] {
  const warm = WARM_UP[id] ?? []
  return [...(m === 0 ? ['maze.intro'] : []), `maze.intro.${id}`, ...warm, ...(id === 'fork' ? [] : [`maze.demo.${id}`]), 'maze.demo.go']
}

export const mazeText = (id: string) => MAZE_PHRASES.find((p) => p.id === id)?.text ?? ''

/** Указанието на стъпката: идентификатори на фрази (едно или две изречения). */
export function stepPhrases(step: Step): string[] {
  switch (step.kind) {
    case 'fork':
      return [`maze.fork.${step.target}`]
    case 'hide':
      return [`maze.hide.${step.item}.${step.target}`]
    case 'chicks-out':
      return ['maze.chicks.out']
    case 'chicks-up':
      return [`maze.chicks.${step.target}`]
    case 'leap':
      return ['maze.leap']
    case 'frog':
      return [`maze.frog.${step.target}`]
    case 'door':
      return step.seq.length === 2 ? stepPhrasesFrom(step, 0) : [`maze.door.${step.seq[0].item}.${step.seq[0].target}`]
  }
}

/**
 * Указанието от дадена част нататък (за „Чуй отново“ и за втората част на двустъпковото указание):
 * „Първо.“ + първото, „После.“ + второто — сглобяват се само цели изречения.
 */
export function stepPhrasesFrom(step: Step, part: number): string[] {
  if (step.kind !== 'door' || step.seq.length < 2) return part === 0 ? stepPhrases(step) : []
  const one = (k: number) => `maze.door.${step.seq[k].item}.${step.seq[k].target}`
  return part === 0 ? ['maze.first', one(0), 'maze.then', one(1)] : ['maze.then', one(1)]
}

/** Текстът на указанието, както се вижда на екрана. */
export function stepText(step: Step): string {
  if (step.kind === 'door' && step.seq.length === 2) {
    const [a, b] = step.seq
    return `Първо сложи ${GIFT_NAME[a.item]} ${VERT_WORD[a.target]}. После ${GIFT_NAME[b.item]} — ${VERT_WORD[b.target]}.`
  }
  return stepPhrases(step).map(mazeText).join(' ')
}

export const giftName = (g: Gift) => cap(GIFT_NAME[g])
export const treasureName = (t: Treasure) => cap(TREASURE_NAME[t])

// ───────────── състояние ─────────────

export interface MazeState {
  missions: Mission[]
  /** Текуща мисия и стъпка. */
  m: number
  i: number
  /** play — действие; success — стъпката е изпълнена; mission — мисията е завършена (звездичка); done — край. */
  phase: 'play' | 'success' | 'mission' | 'done'
  /** Пиленцата, които са вътре в оградката. */
  inside: ChickId[]
  /** Свободният скок: кое камъче е избрало детето (близкото или далечното). */
  choice?: 'near' | 'far' | null
  /** Колко части от двустъпковото указание са изпълнени. */
  part: number
  /** Неуспешни опити в текущата стъпка (за отчета). */
  wrong: number
  /** Неуспешни опити в текущото действие (при двустъпково указание — във всяка част поотделно); определя нивото на подсказката. */
  tries: number
  /**
   * Подсказка на две нива. Ниво 1 (първа грешка): само думи, които обясняват понятието — нищо не светва.
   * Ниво 2 (втора и следваща грешка): правилното място меко светва (target), детето само го докосва.
   */
  hint: Hint | null
  /** Завършени мисии (звездички). */
  stars: number
  firstTry: number
  hinted: number
  /** Всяко завършено действие (при двустъпковото указание — всяка част поотделно): грешки и най-високото ниво на подсказката. */
  log: ActionLog[]
}

export interface ActionLog {
  m: number
  i: number
  part: number
  wrong: number
  /** 0 — самостоятелно; 1 — с обяснение с думи; 2 — с меко светване на мястото */
  help: 0 | 1 | 2
}

export interface Hint {
  level: 1 | 2
  /** Целта (светва само на ниво 2). */
  target: string
  phrase: string
}

export type MazeAction = { type: 'tap'; target: string; hintsOn: boolean } | { type: 'next' }

export function newGame(missions: Mission[]): MazeState {
  return { missions, m: 0, i: 0, phase: 'play', inside: [], part: 0, wrong: 0, tries: 0, hint: null, stars: 0, firstTry: 0, hinted: 0, log: [] }
}

export const currentStep = (s: MazeState): Step => s.missions[s.m].steps[s.i]

/** Мисия 3, стъпка „вън“: пиленцата вътре в оградката (след верен избор — и прибраното пиленце). */
export function chicksInside(s: MazeState): ChickId[] {
  const st = currentStep(s)
  if (st.kind !== 'chicks-out') return []
  return CHICKS.filter((c) => !st.out.includes(c) || s.inside.includes(c))
}

/** Подсказка за грешен избор: целта и фразата от първо ниво (обяснява думата). */
function hintBase(step: Step, part: number, tapped: string): { target: string; phrase: string } {
  switch (step.kind) {
    case 'fork':
      return { target: step.target, phrase: `maze.hint.${step.target}` }
    case 'hide':
      return { target: step.target, phrase: `maze.hint.${step.target}` }
    case 'chicks-out':
      // светват и двете пиленца отвън (вярно е кое да е от тях)
      return { target: 'outside', phrase: CHICKS.includes(tapped as ChickId) && !step.out.includes(tapped as ChickId) ? 'maze.hint.inside' : 'maze.hint.outside' }
    case 'chicks-up':
      return { target: step.target, phrase: step.target === 'up' ? 'maze.hint.roof' : 'maze.hint.grass' }
    case 'leap':
      // и двата избора са верни — подсказка не се стига
      return { target: tapped, phrase: 'maze.retry' }
    case 'frog':
      return { target: step.target, phrase: `maze.hint.frog-${step.target}` }
    case 'door': {
      const t = step.seq[part].target
      return { target: t, phrase: t === 'up' ? 'maze.hint.top' : 'maze.hint.bottom' }
    }
  }
}

/** Подсказка според поредната грешка в текущото действие: първата — само думи; втората и следващите — и светване. */
export function hintFor(step: Step, part: number, tapped: string, tries: number): Hint {
  const b = hintBase(step, part, tapped)
  if (tries < 2) return { level: 1, ...b }
  // второ ниво: за „пиленце вътре“ при прибирането — пак „търсим отвън“
  const key = b.phrase.replace('maze.hint.', '')
  const second = key === 'inside' ? 'outside' : key
  return { level: 2, target: b.target, phrase: `maze.hint2.${second}` }
}

/** Записва завършеното действие в дневника. */
const logged = (s: MazeState, hintsOn: boolean): ActionLog[] => [
  ...(s.log ?? []),
  { m: s.m, i: s.i, part: s.part, wrong: s.tries, help: !hintsOn || s.tries === 0 ? 0 : s.tries === 1 ? 1 : 2 },
]

/** Стъпката е изпълнена (s.part — частта, която току-що е завършена; s.tries — грешките в нея). */
const finishStep = (s: MazeState, hintsOn: boolean): MazeState => ({
  ...s,
  log: logged(s, hintsOn),
  phase: 'success',
  hint: null,
  firstTry: s.firstTry + (s.wrong === 0 ? 1 : 0),
  hinted: s.hinted + (s.wrong > 0 && hintsOn ? 1 : 0),
})

export function mazeReducer(s: MazeState, a: MazeAction): MazeState {
  switch (a.type) {
    case 'tap': {
      if (s.phase !== 'play') return s
      const step = currentStep(s)
      const miss = (): MazeState => {
        const tries = s.tries + 1
        return { ...s, wrong: s.wrong + 1, tries, hint: a.hintsOn ? hintFor(step, s.part, a.target, tries) : null }
      }
      switch (step.kind) {
        case 'leap': {
          // свободен скок: и двете камъчета са верни; не се записва в дневника и не се брои в отчета
          if (a.target !== 'near' && a.target !== 'far') return s
          return { ...s, choice: a.target, phase: 'success', hint: null }
        }
        case 'fork':
        case 'hide':
        case 'chicks-up':
        case 'frog':
          return a.target === step.target ? finishStep(s, a.hintsOn) : miss()
        case 'chicks-out': {
          // кое да е пиленце отвън е вярно; то подскача вътре
          const c = a.target as ChickId
          if (!CHICKS.includes(c)) return s
          return step.out.includes(c) ? finishStep({ ...s, inside: [c] }, a.hintsOn) : miss()
        }
        case 'door': {
          if (a.target !== step.seq[s.part].target) return miss()
          const part = s.part + 1
          // всяка част се записва поотделно
          if (part === step.seq.length) return { ...finishStep(s, a.hintsOn), part }
          return { ...s, part, hint: null, tries: 0, log: logged(s, a.hintsOn) }
        }
      }
      return s
    }
    case 'next': {
      if (s.phase === 'success') {
        const lastStep = s.i === s.missions[s.m].steps.length - 1
        if (lastStep) return { ...s, phase: 'mission', stars: s.stars + 1 }
        return { ...s, i: s.i + 1, phase: 'play', part: 0, wrong: 0, tries: 0, hint: null, inside: [], choice: null }
      }
      if (s.phase === 'mission') {
        if (s.m === s.missions.length - 1) return { ...s, phase: 'done' }
        return { ...s, m: s.m + 1, i: 0, phase: 'play', part: 0, wrong: 0, tries: 0, hint: null, inside: [], choice: null }
      }
      return s
    }
  }
}

// ───────────── запазен напредък ─────────────

const SIDES = ['left', 'right']
const VERTS = ['up', 'down']
/** Стъпката отговаря на сегашната версия на задачите. */
function validStep(st: Step): boolean {
  if (!st || typeof st !== 'object') return false
  switch (st.kind) {
    case 'fork':
      return VERTS.includes(st.target) && !!st.marks && (['up', 'down'] as const).every((v) => LANDMARKS.includes(st.marks[v]))
    case 'hide':
      return TREASURES.includes(st.item) && PLACES.includes(st.target) && SIDES.includes(st.peek)
    case 'chicks-out':
      return Array.isArray(st.out) && st.out.length === 2 && st.out.every((c) => CHICKS.includes(c))
    case 'chicks-up':
      return VERTS.includes(st.target) && SIDES.includes(st.side)
    case 'leap':
      return SIDES.includes(st.side)
    case 'frog':
      return (st.target === 'front' || st.target === 'behind') && SIDES.includes(st.side)
    case 'door':
      return Array.isArray(st.seq) && st.seq.length > 0 && st.seq.every((g) => GIFTS.includes(g.item) && VERTS.includes(g.target))
    default:
      return false
  }
}

/**
 * Проверява запазено (недовършено) приключение, преди да се продължи. Връща състоянието, готово за игра,
 * или null, ако записът е непълен, повреден или приключението вече е завършено.
 * Подсказката не се пази, а двустъпковото указание на вратата започва от първата част; звездичките остават.
 */
export function restoreGame(raw: unknown): MazeState | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<MazeState>
  const ids: MissionId[] = ['fork', 'hide', 'chicks', 'stones', 'door']
  if (!Array.isArray(s.missions) || s.missions.length !== ids.length) return null
  if (!s.missions.every((m, k) => m && m.id === ids[k] && Array.isArray(m.steps) && m.steps.length > 0)) return null
  // запис от по-стара версия на задачите (например „в / под“ или „близо / далече“ с оценяване) — започва ново приключение
  if (!s.missions.every((m) => m.steps.every(validStep))) return null
  const st4 = s.missions[3].steps
  if (st4.length !== 4 || !st4.slice(0, 3).every((x) => x.kind === 'frog') || st4[3].kind !== 'leap') return null
  const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi
  if (!int(s.m, 0, ids.length - 1) || !int(s.i, 0, s.missions[s.m!].steps.length - 1)) return null
  if (!int(s.stars, 0, ids.length) || !int(s.firstTry, 0, 99) || !int(s.hinted, 0, 99)) return null
  if (s.phase !== 'play' && s.phase !== 'success' && s.phase !== 'mission') return null
  // звездичките отговарят на завършените мисии
  if (s.stars !== s.m! + (s.phase === 'mission' ? 1 : 0)) return null
  const inside = Array.isArray(s.inside) ? CHICKS.filter((c) => s.inside!.includes(c)) : []
  // грешките в текущата стъпка се пазят (за честен брой „от първия път“); подсказката — не
  const wrong = int(s.wrong, 0, 99) ? s.wrong! : 0
  const log = Array.isArray(s.log) ? s.log.filter((e) => e && int(e.m, 0, 4) && int(e.i, 0, 9) && int(e.part, 0, 1) && int(e.wrong, 0, 99) && int(e.help, 0, 2)) : []
  // при продължаване двустъпковото указание започва отначало: записите от недовършената стъпка отпадат
  const kept = s.phase === 'play' ? log.filter((e) => !(e.m === s.m && e.i === s.i)) : log
  const choice = s.choice === 'near' || s.choice === 'far' ? s.choice : null
  return { ...(s as MazeState), inside, choice, wrong, tries: 0, hint: null, log: kept, part: s.phase === 'play' ? 0 : (s.part ?? 0) }
}

// ───────────── разположение в мисия 4 (в проектното поле 1000×700) ─────────────

/** Редовете на пресичането: брегът (зайчето тръгва оттук) и четири реда камъчета — по един скок на стъпка. */
export const CROSS_ROWS = [650, 510, 380, 250, 120]
const X_MIN = 130
const X_MAX = 870
/** Камъчетата при жабчетата (еднакво далече от средата; кое е при жабчето отзад — случайно). */
export const FROG_STONES: Record<Side, number> = { left: 270, right: 730 }
type Pt = { x: number; y: number }
const clampX = (x: number) => Math.max(X_MIN, Math.min(X_MAX, x))

export type CrossStep =
  | { kind: 'leap'; bunny: Pt; near: Pt; far: Pt }
  | { kind: 'frog'; bunny: Pt; stones: Record<Side, Pt>; /** при кое камъче жабчето е отзад */ behind: Side; after: Pt }

/**
 * Пресичането на поточето: всяка стъпка премества зайчето с един ред напред.
 * Свободният скок (близо / далече) — две камъчета в последния ред: близкото е на 100 встрани, далечното — до другия край
 * (поне 1,6 пъти по-далече и достатъчно встрани, за да не се застъпват зоните и на вертикален телефон).
 * Жабчетата — две камъчета (ляво и дясно), при всяко жабче: едното пред камъчето, другото зад него;
 * зайчето скача на камъчето на жабчето, което детето е показало.
 */
export function stonesLayout(steps: Step[]): CrossStep[] {
  let bx = 500
  return steps.map((st, j) => {
    const bunny = { x: bx, y: CROSS_ROWS[j] }
    const y = CROSS_ROWS[j + 1]
    if (st.kind === 'frog') {
      const stones = { left: { x: FROG_STONES.left, y }, right: { x: FROG_STONES.right, y } }
      const pick: Side = st.target === 'behind' ? st.side : st.side === 'left' ? 'right' : 'left'
      const after = stones[pick]
      bx = after.x
      return { kind: 'frog' as const, bunny, stones, behind: st.side, after }
    }
    const sd = st.kind === 'leap' ? st.side : 'right'
    // далечното — към по-далечния край (в средата — според стъпката); близкото — на 100 към другата страна
    const farX = Math.abs(X_MAX - bx) === Math.abs(bx - X_MIN) ? (sd === 'left' ? X_MIN : X_MAX) : Math.abs(X_MAX - bx) > Math.abs(bx - X_MIN) ? X_MAX : X_MIN
    const dir = Math.sign(farX - bx)
    let nearX = clampX(bx - dir * 100)
    if (Math.abs(nearX - bx) < 90) nearX = clampX(bx + dir * 100)
    const near = { x: nearX, y }
    const far = { x: farX, y }
    // свободният скок е последен — накъде скача зайчето, решава детето (вж. choice)
    bx = near.x
    return { kind: 'leap' as const, bunny, near, far }
  })
}

/** Детерминиран генератор (за тестове и съпоставими снимки). */
export function seeded(seed: number): Rng {
  let x = seed % 2147483647 || 1
  return () => (x = (x * 16807) % 2147483647) / 2147483647
}
