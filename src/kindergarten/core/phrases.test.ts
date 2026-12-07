/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KG_ATTRACTIONS } from '../curriculum/structure'
import { allPhrases } from './phrases'

describe('Гласови фрази', () => {
  it('уникални идентификатори и непразни текстове', () => {
    const all = allPhrases()
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
    for (const p of all) expect(p.text.trim().length).toBeGreaterThan(1)
  })
  it('представяне за всяка атракция', () => {
    const ids = allPhrases().map((p) => p.id)
    for (const a of KG_ATTRACTIONS) expect(ids).toContain(`kg.attr.${a.id}`)
  })
  it('RECORDING.md съдържа всяка фраза с точния текст (за записване)', () => {
    const md = readFileSync(join(process.cwd(), 'src/kindergarten/core/RECORDING.md'), 'utf8')
    const all = allPhrases()
    for (const p of all) expect(md, p.id).toContain(`| \`${p.id}\` | ${p.text} |`)
    expect(md).toContain(`## Всички фрази (${all.length})`)
  })
})
