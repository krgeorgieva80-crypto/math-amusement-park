/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = join(process.cwd(), 'public/kg/art/park')
/** Рисуваните атракции (голямо изображение и по желание версия за картата) и фонът на картата. */
const ATTRACTIONS = ['carousel', 'giants-tower', 'labyrinth', 'wonder-clock', 'shape-town']
const ALLOWED = [...ATTRACTIONS.flatMap((n) => [n, `${n}-map`]), 'bg-park-wide', 'bg-park-tall']

describe('Рисуваните атракции на картата (public/kg/art/park)', () => {
  const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as { files: Record<string, string> }

  it('манифестът съдържа само познати ресурси и всеки файл съществува (WebP)', () => {
    for (const [name, file] of Object.entries(manifest.files)) {
      expect(ALLOWED, name).toContain(name)
      expect(existsSync(join(DIR, file)), file).toBe(true)
      expect(readFileSync(join(DIR, file)).toString('ascii', 8, 12), file).toBe('WEBP')
    }
  })

  it('версията за картата не идва без голямото изображение', () => {
    for (const n of ATTRACTIONS) if (manifest.files[`${n}-map`]) expect(manifest.files[n], n).toBeTruthy()
  })

  it('фонът на картата е в двата формата — хоризонтален и вертикален', () => {
    expect(Boolean(manifest.files['bg-park-wide'])).toBe(Boolean(manifest.files['bg-park-tall']))
  })

  it('размерите на изображенията (WebP) отговарят на изискванията', () => {
    const size = (f: string) => {
      const b = readFileSync(join(DIR, f))
      // VP8X: ширина и височина (24 бита, минус 1) на отместване 24 и 27
      expect(b.toString('ascii', 12, 16), f).toBe('VP8X')
      return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] as const
    }
    for (const n of ATTRACTIONS) {
      if (!manifest.files[n]) continue
      const [w, h] = size(manifest.files[n])
      expect(Math.max(w, h), n).toBeLessThanOrEqual(1400)
      if (manifest.files[`${n}-map`]) expect(Math.max(...size(manifest.files[`${n}-map`])), n).toBe(512)
    }
  })
})
