/**
 * „Ден и нощ“ — логика на играта (чист TypeScript, с тестове).
 * Първа група (3–4 г.), ядро „Времеви отношения“, атракция „Часовникът на чудесата“.
 * Нормативен очакван резултат: „Разпознава и назовава ден и нощ“.
 *
 * Всяка задача показва две големи картинки — ден (светло небе и слънце) и нощ (тъмно небе, луна и звезди) —
 * и кратко указание. Детето докосва едната картинка. Мястото на верния отговор се разбърква,
 * но никога три поредни пъти от една и съща страна.
 * Задачите с герои (зайчето играе, джуджето спи) са само илюстрации от приказката:
 * преценява се единствено дали детето разпознава деня и нощта.
 * Без таймер и без наказания: при грешка — спокойно словесно насочване; при повторно затруднение
 * и включени подсказки — признакът (слънцето или луната и звездите) се откроява.
 */

export type TimeOfDay = 'day' | 'night'
export type Side = 'left' | 'right'
/** Указанието на задачата. */
export type Lead = 'day' | 'night' | 'play' | 'sleep' | 'stars'

export interface DayNightTask {
  lead: Lead
  /** Коя картинка е вярна. */
  answer: TimeOfDay
  /** От коя страна е денят (нощта е от другата). */
  daySide: Side
}

export type Rng = () => number

export const ANSWER_OF: Record<Lead, TimeOfDay> = { day: 'day', night: 'night', play: 'day', sleep: 'night', stars: 'night' }

/** Поредицата указания: първо пряко „ден“ и „нощ“, после илюстрации от приказката. */
export function plan(count: number): Lead[] {
  if (count <= 3) return ['day', 'night', 'sleep']
  if (count === 4) return ['day', 'night', 'play', 'sleep']
  return ['day', 'night', 'play', 'sleep', 'stars']
}

/** Страната на ВЕРНАТА картинка за всяка задача: случайна, но не три поредни пъти една и съща. */
export function answerSides(n: number, rng: Rng): Side[] {
  const out: Side[] = []
  for (let i = 0; i < n; i++) {
    let side: Side = rng() < 0.5 ? 'left' : 'right'
    if (i >= 2 && out[i - 1] === out[i - 2] && out[i - 1] === side) side = side === 'left' ? 'right' : 'left'
    out.push(side)
  }
  return out
}

export function makeTasks(count: number, rng: Rng): DayNightTask[] {
  const leads = plan(count)
  const sides = answerSides(leads.length, rng)
  return leads.map((lead, i) => {
    const answer = ANSWER_OF[lead]
    const correct = sides[i]
    const daySide: Side = answer === 'day' ? correct : correct === 'left' ? 'right' : 'left'
    return { lead, answer, daySide }
  })
}

export const sideOf = (t: DayNightTask, time: TimeOfDay): Side => (time === 'day' ? t.daySide : t.daySide === 'left' ? 'right' : 'left')

// ───────────── фрази за гласовите записи ─────────────

export const CLOCK_PHRASES: { id: string; text: string }[] = [
  { id: 'clock.intro', text: 'Погледни двете картинки. На едната е ден, а на другата е нощ.' },
  { id: 'clock.day', text: 'Покажи картинката, на която е ден.' },
  { id: 'clock.night', text: 'Покажи картинката, на която е нощ.' },
  { id: 'clock.play', text: 'Покажи кога зайчето играе на поляната.' },
  { id: 'clock.sleep', text: 'Покажи кога джуджето спи.' },
  { id: 'clock.stars', text: 'Покажи кога светят звездите.' },
  { id: 'clock.retry', text: 'Погледни пак небето. Какво виждаш на него?' },
  { id: 'clock.hint.day', text: 'Денем небето е светло и грее слънце.' },
  { id: 'clock.hint.night', text: 'Нощем небето е тъмно. Светят луната и звездите.' },
  { id: 'clock.yes.day', text: 'Да, ден е — небето е светло и грее слънце.' },
  { id: 'clock.yes.night', text: 'Да, нощ е — светят луната и звездите.' },
  { id: 'clock.yes.play', text: 'Да, ден е. Слънцето грее, а зайчето играе на поляната.' },
  { id: 'clock.yes.sleep', text: 'Да, нощ е. Джуджето спи, а над него светят луната и звездите.' },
  { id: 'clock.yes.stars', text: 'Да, звездите светят нощем, когато небето е тъмно.' },
  { id: 'clock.praise.1', text: 'Браво!' },
  { id: 'clock.praise.2', text: 'Точно така!' },
  { id: 'clock.praise.3', text: 'Много добре!' },
  { id: 'clock.end', text: 'Браво! Ти позна кога е ден и кога е нощ.' },
  { id: 'clock.end.group', text: 'Браво, деца! Познахте кога е ден и кога е нощ.' },
  { id: 'clock.next.child', text: 'Сега е ред на следващото дете.' },
]

export const clockText = (id: string) => CLOCK_PHRASES.find((p) => p.id === id)?.text ?? ''
export const leadPhrase = (lead: Lead) => `clock.${lead}`
export const yesPhrase = (lead: Lead) => `clock.yes.${lead}`
export const hintPhrase = (answer: TimeOfDay) => `clock.hint.${answer}`

// ───────────── състояние на играта ─────────────

export interface DayNightState {
  tasks: DayNightTask[]
  index: number
  phase: 'play' | 'success' | 'done'
  /** Неуспешни опити по текущата задача. */
  wrong: number
  /** Откроен признак на вярната картинка (само при включени подсказки, от втората грешка нататък). */
  hint: boolean
  firstTry: number
  hinted: number
}

export type DayNightAction = { type: 'choose'; time: TimeOfDay; hintsOn: boolean } | { type: 'next' }

export function newGame(tasks: DayNightTask[]): DayNightState {
  return { tasks, index: 0, phase: 'play', wrong: 0, hint: false, firstTry: 0, hinted: 0 }
}

export function dayNightReducer(s: DayNightState, a: DayNightAction): DayNightState {
  switch (a.type) {
    case 'choose': {
      if (s.phase !== 'play') return s
      const t = s.tasks[s.index]
      if (a.time !== t.answer) {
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

/** Какво казва Звездичка след грешка: първия път — спокойно насочване; после — признакът (ако подсказките са включени). */
export function wrongPhrase(wrong: number, answer: TimeOfDay, hintsOn: boolean): string {
  return hintsOn && wrong >= 2 ? hintPhrase(answer) : 'clock.retry'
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
