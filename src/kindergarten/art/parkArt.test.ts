/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIR = join(process.cwd(), 'public/kg/art/park')
/** Рисуваните атракции: голямо изображение и (по желание) опростена версия за картата. */
const ALLOWED = ['carousel', 'carousel-map']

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
    if (manifest.files['carousel-map']) expect(manifest.files.carousel).toBeTruthy()
  })
})
