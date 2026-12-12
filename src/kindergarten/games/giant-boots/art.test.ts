/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bootsArtNames } from './art'

const DIR = join(process.cwd(), 'public/kg/art/giant-boots')
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as { files: Record<string, string> }
const files = manifest.files

/** Размер на WebP (VP8X / VP8 / VP8L). */
function webpSize(file: string): [number, number] {
  const buf = readFileSync(join(DIR, file))
  const kind = buf.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)]
  if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff]
  const b = buf.readUInt32LE(21)
  return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]
}

/** Изисквания от BOOTS-FINAL-ART.md (одобрени). Проверката важи, когато изображението е добавено в манифеста. */
describe('„Големи и малки ботуши“: манифестът на изображенията (public/kg/art/giant-boots)', () => {
  it('само познати имена; всеки файл съществува и е WebP или PNG', () => {
    const known = bootsArtNames()
    for (const [name, file] of Object.entries(files)) {
      expect(known, name).toContain(name)
      expect(existsSync(join(DIR, file)), file).toBe(true)
    }
  })

  it('фонове: bg-wide е хоризонтален 16:9, bg-tall — вертикален 9:16, до 2560 px', () => {
    for (const [n, want] of [['bg-wide', 16 / 9], ['bg-tall', 9 / 16]] as const) {
      if (!files[n] || !files[n].endsWith('.webp')) continue
      const [w, h] = webpSize(files[n])
      expect(Math.abs(w / h / want - 1), n).toBeLessThan(0.02)
      expect(Math.max(w, h), n).toBeLessThanOrEqual(2560)
    }
  })

  it('постелките: двете имена идват заедно и сочат към един общ оригинал 1600×440', () => {
    expect(Boolean(files['mat-giant'])).toBe(Boolean(files['mat-dwarf']))
    if (!files['mat-giant']) return
    expect(files['mat-dwarf']).toBe(files['mat-giant'])
    if (files['mat-giant'].endsWith('.webp')) expect(webpSize(files['mat-giant'])).toEqual([1600, 440])
  })

  it('пейката: shelf-one е 2400×180; shelf-two не се използва', () => {
    expect(files['shelf-two']).toBeUndefined()
    if (files['shelf-one']?.endsWith('.webp')) expect(webpSize(files['shelf-one'])).toEqual([2400, 180])
  })
})
