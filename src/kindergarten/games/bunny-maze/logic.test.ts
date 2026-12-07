import { describe, expect, it } from 'vitest'
import { CHICKS, MAZE_PHRASES, MISSIONS, PLACES, chicksInside, currentStep, makeAdventure, mazeReducer, mazeText, newGame, restoreGame, seeded, stepPhrases, stepText, stonesLayout, totalSteps, assessedSteps, type MazeState, type Step } from './logic'

const H = true
const tap = (s: MazeState, target: string, hintsOn = H) => mazeReducer(s, { type: 'tap', target, hintsOn })
const next = (s: MazeState) => mazeReducer(s, { type: 'next' })

/** Верният отговор за текущата стъпка (за пиленцата — първото пиленце отвън). */
function correct(s: MazeState): string {
  const st = currentStep(s)
  switch (st.kind) {
    case 'fork':
    case 'hide':
    case 'chicks-up':
    case 'frog':
      return st.target
    case 'leap':
      return 'far'
    case 'chicks-out':
      return st.out[0]
    case 'door':
      return st.seq[s.part].target
  }
}
function wrongFor(s: MazeState): string {
  const st = currentStep(s)
  switch (st.kind) {
    case 'fork':
      return st.target === 'up' ? 'down' : 'up'
    case 'hide':
      return st.target === 'front' ? 'behind' : 'front'
    case 'chicks-out':
      return CHICKS.find((c) => !st.out.includes(c))!
    case 'chicks-up':
      return st.target === 'up' ? 'down' : 'up'
    case 'leap':
      return 'near' // свободният скок няма грешен отговор
    case 'frog':
      return st.target === 'front' ? 'behind' : 'front'
    case 'door':
      return st.seq[s.part].target === 'up' ? 'down' : 'up'
  }
}

/** Изиграва цялото приключение; при wrongFirst — по един грешен опит преди всеки верен. */
function playAll(seed: number, wrongFirst = false): MazeState {
  let s = newGame(makeAdventure(seeded(seed)))
  for (let guard = 0; guard < 200 && s.phase !== 'done'; guard++) {
    if (s.phase === 'play') {
      if (wrongFirst && s.wrong === 0 && currentStep(s).kind !== 'leap') s = tap(s, wrongFor(s))
      s = tap(s, correct(s))
    } else s = next(s)
  }
  return s
}

describe('„Приказният лабиринт“ — приключението', () => {
  it('пет мисии в постоянен ред, с постепенно усложняване', () => {
    for (let seed = 1; seed < 200; seed++) {
      const ms = makeAdventure(seeded(seed))
      expect(ms.map((m) => m.id)).toEqual(MISSIONS)
      const [fork, hide, chicks, stones, door] = ms
      // 1: три разклона, и горе, и долу
      expect(fork.steps).toHaveLength(3)
      const dirs = fork.steps.map((s) => (s as Extract<Step, { kind: 'fork' }>).target)
      expect(dirs).toContain('up')
      expect(dirs).toContain('down')
      // 2: „пред“ и „зад“ поне по веднъж (основните), третото място — пред, зад или на; различни съкровища
      const hs = hide.steps as Extract<Step, { kind: 'hide' }>[]
      const ts = hs.map((x) => x.target)
      expect(ts).toContain('front')
      expect(ts).toContain('behind')
      expect(new Set(hs.map((x) => x.item)).size).toBe(3)
      expect(new Set(hs.map((x) => x.peek)).size).toBe(1)
      // 3: прибиране и разпознаване
      expect(chicks.steps.map((x) => x.kind)).toEqual(['chicks-out', 'chicks-up'])
      // 4: три скока при жабчетата (пред и зад поне по веднъж), накрая свободният скок — без редуване на понятията
      expect(stones.steps.map((x) => x.kind)).toEqual(['frog', 'frog', 'frog', 'leap'])
      const t4 = stones.steps.slice(0, 3).map((x) => (x as { target: string }).target)
      expect(new Set(t4)).toEqual(new Set(['front', 'behind']))
      // 5: една, една, после двустъпково указание; посоките са независими
      const ds = door.steps as Extract<Step, { kind: 'door' }>[]
      expect(ds.map((d) => d.seq.length)).toEqual([1, 1, 2])
      expect(new Set(ds.flatMap((d) => d.seq.map((g) => g.item))).size).toBe(4)
      expect(totalSteps(ms)).toBe(15)
      expect(assessedSteps(ms)).toBe(14)
    }
  })

  it('цялото приключение се изиграва до край: 5 звездички, всички стъпки от първия опит', () => {
    const s = playAll(7)
    expect(s.phase).toBe('done')
    expect(s.stars).toBe(5)
    // свободният скок не се брои: 14 стъпки с верен отговор
    expect(s.firstTry).toBe(14)
    expect(s.hinted).toBe(0)
  })

  it('свободният скок: и двете камъчета са верни; не се оценява и не се записва в дневника', () => {
    for (const pick of ['near', 'far'] as const) {
      let s = newGame(makeAdventure(seeded(9)))
      while (currentStep(s).kind !== 'leap') s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
      const before = { firstTry: s.firstTry, hinted: s.hinted, log: s.log.length }
      expect(stepPhrases(currentStep(s))).toEqual(['maze.leap'])
      expect(tap(s, 'stone-x')).toBe(s) // нищо друго не е избор
      s = tap(s, pick)
      expect([s.phase, s.choice, s.wrong, s.hint]).toEqual(['success', pick, 0, null])
      expect({ firstTry: s.firstTry, hinted: s.hinted, log: s.log.length }).toEqual(before)
      expect(mazeText(`maze.leap.${pick}`).length).toBeGreaterThan(5)
      s = next(s)
      expect(s.phase).toBe('mission')
      expect(s.stars).toBe(4)
    }
  })

  it('грешен избор: без наказание — стъпката продължава, показва се подсказка и се отчита', () => {
    const s = playAll(11, true)
    expect(s.phase).toBe('done')
    expect(s.stars).toBe(5)
    expect(s.firstTry).toBe(0)
    expect(s.hinted).toBe(14)
  })

  it('подсказката сочи вярната цел и е с подходяща фраза', () => {
    let s = newGame(makeAdventure(seeded(3)))
    const st = currentStep(s) as Extract<Step, { kind: 'fork' }>
    s = tap(s, st.target === 'up' ? 'down' : 'up')
    expect(s.phase).toBe('play')
    // първа грешка: ниво 1 — само думи (мястото не светва; сцената показва светване само на ниво 2)
    expect(s.hint).toEqual({ level: 1, target: st.target, phrase: `maze.hint.${st.target}` })
    expect(mazeText(s.hint!.phrase).length).toBeGreaterThan(5)
    // втора грешка: ниво 2 — мястото меко светва, с кратка фраза „Ето…“
    s = tap(s, st.target === 'up' ? 'down' : 'up')
    expect(s.hint).toEqual({ level: 2, target: st.target, phrase: `maze.hint2.${st.target}` })
    expect(mazeText(s.hint!.phrase)).toMatch(/^Ето/)
    expect(s.wrong).toBe(2)
    // без подсказки — само нов опит
    const off = tap(newGame(makeAdventure(seeded(3))), st.target === 'up' ? 'down' : 'up', false)
    expect(off.hint).toBeNull()
    expect(off.wrong).toBe(1)
  })

  it('двустъпковото указание: подсказката се брои за всяка част поотделно', () => {
    let s = newGame(makeAdventure(seeded(4)))
    while (currentStep(s).kind !== 'door' || (currentStep(s) as Extract<Step, { kind: 'door' }>).seq.length < 2) {
      s = tap(s, correct(s))
      if (s.phase !== 'play') s = mazeReducer(s, { type: 'next' })
    }
    const st = currentStep(s) as Extract<Step, { kind: 'door' }>
    const wrong = (v: string) => (v === 'up' ? 'down' : 'up')
    s = tap(s, wrong(st.seq[0].target))
    s = tap(s, wrong(st.seq[0].target))
    expect(s.hint?.level).toBe(2)
    s = tap(s, st.seq[0].target)
    // втората част започва отначало: без подсказка, първата грешка в нея пак е ниво 1
    expect([s.part, s.tries, s.hint]).toEqual([1, 0, null])
    s = tap(s, wrong(st.seq[1].target))
    expect(s.hint?.level).toBe(1)
    expect(s.wrong).toBe(3)
  })

  it('пиленцата, стъпка 1: вярно е кое да е от двете пиленца отвън; то подскача вътре', () => {
    for (const pickN of [0, 1]) {
      let s = newGame(makeAdventure(seeded(5)))
      while (s.missions[s.m].id !== 'chicks') s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
      const st = currentStep(s) as Extract<Step, { kind: 'chicks-out' }>
      expect(st.out).toHaveLength(2)
      // две вътре, две вън
      expect(chicksInside(s)).toHaveLength(2)
      for (const c of st.out) expect(chicksInside(s)).not.toContain(c)
      // пиленце отвътре — грешка, с обяснение за „вътре“; на второ ниво светват и двете пиленца отвън
      const inner = chicksInside(s)[0]
      s = tap(s, inner)
      expect(s.phase).toBe('play')
      expect(s.hint).toMatchObject({ level: 1, phrase: 'maze.hint.inside' })
      s = tap(s, inner)
      expect(s.hint).toMatchObject({ level: 2, target: 'outside', phrase: 'maze.hint2.outside' })
      s = tap(s, st.out[pickN])
      expect(s.phase).toBe('success')
      expect(chicksInside(s)).toContain(st.out[pickN])
      expect(chicksInside(s)).toHaveLength(3)
    }
  })

  it('пиленцата, стъпка 2: горе (на покрива) или долу (на тревата) — случайно', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed < 80; seed++) {
      const st = makeAdventure(seeded(seed))[2].steps[1] as Extract<Step, { kind: 'chicks-up' }>
      expect(st.kind).toBe('chicks-up')
      seen.add(`${st.target}-${st.side}`)
    }
    expect(seen.size).toBe(4)
    let s = newGame(makeAdventure(seeded(7)))
    while (!(s.missions[s.m].id === 'chicks' && s.i === 1)) s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
    const st = currentStep(s) as Extract<Step, { kind: 'chicks-up' }>
    s = tap(s, st.target === 'up' ? 'down' : 'up')
    expect(s.hint?.phrase).toBe(st.target === 'up' ? 'maze.hint.roof' : 'maze.hint.grass')
    s = tap(s, st.target)
    expect(s.phase).toBe('success')
  })

  it('разклонът: предметите в края на пътечките не подсказват отговора', () => {
    for (let seed = 1; seed < 300; seed++) {
      const steps = makeAdventure(seeded(seed))[0].steps as Extract<Step, { kind: 'fork' }>[]
      // в края на търсената пътечка всеки път стои различен предмет, и всеки предмет е веднъж „верен“ и веднъж „неверен“
      const hit = steps.map((st) => st.marks[st.target])
      const miss = steps.map((st) => st.marks[st.target === 'up' ? 'down' : 'up'])
      expect(new Set(hit).size).toBe(3)
      expect(new Set(miss).size).toBe(3)
      for (const st of steps) expect(st.marks.up).not.toBe(st.marks.down)
    }
    // езерцето се среща и горе
    const pondUp = Array.from({ length: 100 }, (_, i) => makeAdventure(seeded(i + 1))[0].steps).flat().some((st) => (st as Extract<Step, { kind: 'fork' }>).marks.up === 'pond')
    expect(pondUp).toBe(true)
  })

  it('двустъпковото указание изисква и двете части в реда', () => {
    let s = newGame(makeAdventure(seeded(9)))
    while (!(currentStep(s).kind === 'door' && (currentStep(s) as Extract<Step, { kind: 'door' }>).seq.length === 2 && s.phase === 'play')) s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
    const st = currentStep(s) as Extract<Step, { kind: 'door' }>
    s = tap(s, st.seq[0].target)
    expect(s.part).toBe(1)
    expect(s.phase).toBe('play')
    const other = st.seq[1].target === 'up' ? 'down' : 'up'
    s = tap(s, other) // грешка във втората част
    expect(s.wrong).toBe(1)
    expect(s.part).toBe(1)
    s = tap(s, st.seq[1].target)
    expect(s.phase).toBe('success')
    expect(stepText(st)).toMatch(/^Първо сложи .+ (горе|долу)\. После .+ — (горе|долу)\.$/)
  })

  it('действия извън хода на играта не променят състоянието', () => {
    const s0 = newGame(makeAdventure(seeded(2)))
    expect(next(s0)).toBe(s0)
    const s1 = tap(s0, correct(s0))
    expect(tap(s1, 'up')).toBe(s1)
  })

  it('всяко указание има записваема фраза; фразите са уникални', () => {
    const ids = new Set(MAZE_PHRASES.map((p) => p.id))
    expect(ids.size).toBe(MAZE_PHRASES.length)
    for (let seed = 1; seed < 60; seed++)
      for (const m of makeAdventure(seeded(seed)))
        for (const st of m.steps) {
          for (const id of stepPhrases(st)) expect(ids).toContain(id)
          expect(stepText(st).length).toBeGreaterThan(10)
        }
    for (const m of MISSIONS) expect(ids).toContain(`maze.intro.${m}`)
    for (const p of MAZE_PHRASES) if (p.id.startsWith('maze.hint.')) expect(p.text.length).toBeGreaterThan(8)
  })

  it('поточето: четири последователни скока; при свободния скок близкото и далечното ясно се различават; жабчето отзад е разпределено случайно', () => {
    const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
    const sides = { behindLeft: 0, behindRight: 0, farLeft: 0, farRight: 0 }
    for (let seed = 1; seed < 400; seed++) {
      const steps = makeAdventure(seeded(seed))[3].steps
      const lay = stonesLayout(steps)
      expect(lay).toHaveLength(4)
      lay.forEach((l, j) => {
        // всеки скок е напред, ред по ред
        for (const a of l.kind === 'leap' ? [l.near, l.far] : [l.after]) expect(a.y).toBeLessThan(l.bunny.y)
        if (j > 0) {
          const prev = lay[j - 1]
          expect(prev.kind).toBe('frog')
          if (prev.kind === 'frog') expect(l.bunny).toEqual(prev.after)
        }
        if (l.kind === 'leap') {
          expect(j).toBe(3)
          expect(d(l.far, l.bunny)).toBeGreaterThan(1.6 * d(l.near, l.bunny))
          expect(Math.abs(l.near.x - l.far.x)).toBeGreaterThanOrEqual(440) // зоните не се застъпват (и на вертикален телефон)
          sides[l.far.x < l.bunny.x ? 'farLeft' : 'farRight']++
        } else {
          expect(Math.abs(l.stones.left.x - l.stones.right.x)).toBeGreaterThanOrEqual(440)
          sides[l.behind === 'left' ? 'behindLeft' : 'behindRight']++
        }
      })
    }
    // жабчето отзад и далечното камъче са и вляво, и вдясно
    for (const v of Object.values(sides)) expect(v).toBeGreaterThan(40)
  })

  it('съкровищата: и трите места са възможни при всяка стъпка; заето място приема и второ съкровище', () => {
    for (let seed = 1; seed < 200; seed++) {
      let s = newGame(makeAdventure(seeded(seed)))
      while (s.m < 1) s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
      for (let i = 0; i < 3; i++) {
        const st = currentStep(s) as Extract<Step, { kind: 'hide' }>
        // всяко друго място е просто грешка (без „заето“) — правилното е само търсеното
        for (const p of PLACES.filter((x) => x !== st.target)) expect(tap(s, p).phase).toBe('play')
        s = next(tap(s, st.target))
      }
    }
  })

  it('вратата: посоките са независими — срещат се и еднакви поред; дневникът пази двете части поотделно', () => {
    let same = 0
    for (let seed = 1; seed < 200; seed++) {
      const ds = makeAdventure(seeded(seed))[4].steps as Extract<Step, { kind: 'door' }>[]
      if (ds[0].seq[0].target === ds[1].seq[0].target) same++
    }
    expect(same).toBeGreaterThan(40)
    const s = playAll(11, true)
    const door = s.log.filter((e) => e.m === 4)
    expect(door.map((e) => [e.i, e.part])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
    ])
    // playAll греши веднъж на стъпка: в двустъпковото указание — само в първата част; втората се отчита отделно като самостоятелна
    expect(door.map((e) => [e.wrong, e.help])).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
      [0, 0],
    ])
  })

  it('запазен напредък: продължава от същата мисия със звездичките; повреден запис се отхвърля', () => {
    let s = newGame(makeAdventure(seeded(7)))
    // мисия 1 докрай → празнуване (звездичка) → мисия 2
    while (s.phase !== 'mission') s = s.phase === 'play' ? tap(s, correct(s)) : next(s)
    const atReward = JSON.parse(JSON.stringify(s))
    const r1 = restoreGame(atReward)!
    expect(r1.phase).toBe('mission')
    expect(r1.stars).toBe(1)
    expect(next(r1).m).toBe(1) // не повтаря мисия 1
    s = next(s)
    s = tap(s, PLACES.find((x) => x !== correct(s))!) // грешка
    const r2 = restoreGame(JSON.parse(JSON.stringify(s)))!
    expect([r2.m, r2.i, r2.phase, r2.stars, r2.wrong, r2.tries, r2.hint]).toEqual([1, 0, 'play', 1, 1, 0, null])
    // приключението се довършва от записа
    let z = r2
    for (let g = 0; g < 200 && z.phase !== 'done'; g++) z = z.phase === 'play' ? tap(z, correct(z)) : next(z)
    expect(z.phase).toBe('done')
    expect(z.stars).toBe(5)
    // повредени или завършени записи
    expect(restoreGame(null)).toBeNull()
    expect(restoreGame({ ...atReward, stars: 3 })).toBeNull()
    expect(restoreGame({ ...atReward, m: 9 })).toBeNull()
    expect(restoreGame({ ...atReward, phase: 'done' })).toBeNull()
    expect(restoreGame({ ...atReward, missions: atReward.missions.slice(1) })).toBeNull()
    // запис от по-старата версия (съкровища „в / под“) — ново приключение вместо грешка
    const old = JSON.parse(JSON.stringify(atReward))
    old.missions[1].steps[0] = { kind: 'hide', item: 'key', target: 'in' }
    expect(restoreGame(old)).toBeNull()
    // запис отпреди промяната на мисия 4 („близо / далече“ с оценяване, редувано с жабчетата) — също ново приключение
    const old4 = JSON.parse(JSON.stringify(atReward))
    old4.missions[3].steps = [
      { kind: 'stone', target: 'near', side: 'left' },
      { kind: 'frog', target: 'front', side: 'left' },
      { kind: 'stone', target: 'far', side: 'right' },
      { kind: 'frog', target: 'behind', side: 'right' },
    ]
    expect(restoreGame(old4)).toBeNull()
    // изборът при свободния скок се пази само като „близо“ / „далече“
    expect(restoreGame({ ...atReward, choice: 'x' })!.choice).toBeNull()
  })
})
