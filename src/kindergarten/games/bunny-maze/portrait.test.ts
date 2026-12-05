import { describe, expect, it } from 'vitest'
import { stonesLayout, type Step } from './logic'
import { PW, isPhonePortrait, stonePortrait } from './portrait'

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

describe('„Приказният лабиринт“ на вертикален телефон', () => {
  it('отделното поле е само за телефон вертикално (по размерите на сцената на играта)', () => {
    // сцената на играта: вертикално ширина 900, височина 1200–2000 според екрана (core/Stage.tsx)
    const stage = (vw: number, vh: number) => (vh > vw ? { w: 900, h: Math.round(Math.min(2000, Math.max(1200, 900 / (vw / vh)))) } : { w: Math.round(Math.min(2100, Math.max(1200, 900 * (vw / vh)))), h: 900 })
    for (const [vw, vh] of [[390, 844], [360, 800], [375, 667], [412, 915], [430, 932]]) expect(isPhonePortrait(stage(vw, vh)), `${vw}×${vh}`).toBe(true)
    for (const [vw, vh] of [[768, 1024], [800, 1280], [600, 960], [1024, 768], [844, 390], [1280, 800], [1920, 1080]]) expect(isPhonePortrait(stage(vw, vh)), `${vw}×${vh}`).toBe(false)
  })

  it('мисия 4: при всички варианти зоните не се застъпват, „далечното“ е ясно по-далече и всичко е в полето', () => {
    // всички комбинации: ред близо/далече, ред пред/зад, страните
    for (let b = 0; b < 64; b++) {
      const bit = (n: number) => (b & (1 << n) ? 1 : 0)
      const nf = bit(0) ? ['near', 'far'] : ['far', 'near']
      const fb = bit(1) ? ['front', 'behind'] : ['behind', 'front']
      const sd = (n: number) => (bit(n) ? 'left' : 'right')
      const steps = [
        { kind: 'stone', target: nf[0], side: sd(2) },
        { kind: 'frog', target: fb[0], side: sd(3) },
        { kind: 'stone', target: nf[1], side: sd(4) },
        { kind: 'frog', target: fb[1], side: sd(5) },
      ] as Step[]
      for (const L of stonesLayout(steps)) {
        const bunny = stonePortrait(L.bunny)
        const after = stonePortrait(L.after)
        const pts = L.kind === 'stone' ? [L.near, L.far].map(stonePortrait) : [L.stones.left, L.stones.right].map(stonePortrait)
        // зоните са с радиус 118 — между двете възможности има поне два радиуса
        expect(dist(pts[0], pts[1])).toBeGreaterThanOrEqual(236)
        if (L.kind === 'stone') expect(dist(pts[1], bunny) / dist(pts[0], bunny)).toBeGreaterThanOrEqual(1.5)
        // камъчето е широко ≈ 183: изцяло в полето
        for (const p of [...pts, bunny, after]) {
          expect(p.x - 92).toBeGreaterThanOrEqual(0)
          expect(p.x + 92).toBeLessThanOrEqual(PW)
        }
        // зайчето (≈ 157 високо) не излиза над полето
        expect(after.y - 26 - 157).toBeGreaterThanOrEqual(0)
      }
    }
  })
})
