/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeArtSet } from '../../art/sprites/artSet'
import { basketLayout, isBasketSlice, isPlateSlice } from './artLayout'

const DIR = join(process.cwd(), 'public/kg/art/feed-bears')
const PLATES = ['plate-big', 'plate-mid', 'plate-small']
const BASKET = ['basket-back', 'basket-front', 'basket-back-tile-l', 'basket-back-tile-r', 'basket-front-tile-l', 'basket-front-tile-r']
const ALLOWED = ['bg-wide', 'bg-tall', ...PLATES, ...BASKET]

/** Размер на WebP (VP8X / VP8 / VP8L). */
function webpSize(buf: Buffer): [number, number] {
  const kind = buf.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)]
  if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]
  const b = buf.readUInt32LE(21)
  return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]
}

describe('„Нахрани трите мечета“: рисуваните изображения (public/kg/art/feed-bears)', () => {
  const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as { files: Record<string, string>; slices: Record<string, number[]> }
  const set = makeArtSet('/x', manifest)

  it('само познати ресурси; всеки файл съществува и е WebP', () => {
    for (const [name, file] of Object.entries(manifest.files)) {
      expect(ALLOWED, name).toContain(name)
      expect(existsSync(join(DIR, file)), file).toBe(true)
      expect(readFileSync(join(DIR, file)).toString('ascii', 8, 12), file).toBe('WEBP')
    }
  })

  it('фонът е в двата формата и не е уголемяван над 2560 px', () => {
    for (const n of ['bg-wide', 'bg-tall']) {
      const [w, h] = webpSize(readFileSync(join(DIR, manifest.files[n])))
      expect(Math.max(w, h)).toBeLessThanOrEqual(2560)
    }
    const [ww, wh] = webpSize(readFileSync(join(DIR, manifest.files['bg-wide'])))
    const [tw, th] = webpSize(readFileSync(join(DIR, manifest.files['bg-tall'])))
    expect(ww > wh && th > tw).toBe(true)
  })

  it('трите чинии: еднаква височина; геометрията на краищата отговаря на файла', () => {
    for (const n of PLATES) {
      const s = set.slice(n)
      expect(isPlateSlice(s), n).toBe(true)
      const [w, h] = webpSize(readFileSync(join(DIR, manifest.files[n])))
      expect([w, h]).toEqual([s![0], s![1]])
      expect(s![2] + s![3]).toBeLessThan(s![1] * 1.3) // краищата не заемат повече от средата при 2,2:1
    }
    expect(new Set(PLATES.map((n) => set.slice(n)![1])).size).toBe(1)
  })

  it('кошницата: двата слоя са с еднакъв размер, плочките — с еднаква ширина', () => {
    const s = set.slice('basket')
    expect(isBasketSlice(s)).toBe(true)
    const size = (n: string) => webpSize(readFileSync(join(DIR, manifest.files[n])))
    expect(size('basket-back')).toEqual(size('basket-front'))
    expect(size('basket-back')).toEqual([s![0], s![1]])
    for (const t of BASKET.slice(2)) expect(size(t)).toEqual([s![4], s![1]])
  })
})

describe('Кошницата се разширява без деформация', () => {
  const S = [1306, 400, 204, 204, 226] as const

  it('частите запълват точно ширината; краищата пазят пропорцията', () => {
    for (const [w, h] of [[344, 64], [373, 64], [598, 83], [1017, 139], [1373, 187], [1032, 144]]) {
      const L = basketLayout(w, h, S)
      expect(L.capL + L.capR + (L.nL + L.nR) * L.tile + L.mid).toBeCloseTo(w, 6)
      expect(L.capL / h).toBeCloseTo(204 / 400, 1)
    }
  })

  it('плетката се допълва с цели плочки; средата се разтяга с най-много половин плочка', () => {
    for (let w = 500; w <= 1500; w += 7) {
      const L = basketLayout(w, 140, S)
      const midNative = (1306 - 408) * 0.35
      expect(Math.abs(L.mid - midNative)).toBeLessThanOrEqual(L.tile / 2 + 1)
      expect(Math.abs(L.nL - L.nR)).toBeLessThanOrEqual(1)
    }
  })

  it('по-тясна кутия от естествената: без плочки, само средата се свива', () => {
    const L = basketLayout(400, 140, S)
    expect(L.nL + L.nR).toBe(0)
    expect(L.midStretch).toBeLessThan(1)
  })

  it('повредена геометрия → резервната рисунка', () => {
    expect(isBasketSlice(null)).toBe(false)
    expect(isBasketSlice([10, 10, 6, 6, 3])).toBe(false)
    expect(isPlateSlice([100, 30, 20, 20])).toBe(true)
    expect(makeArtSet('/x', { files: {}, slices: { a: [1, -2] } }).slice('a')).toBeNull()
  })
})
