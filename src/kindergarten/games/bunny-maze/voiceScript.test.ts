/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAZE_PHRASES, MISSIONS, demoPhrases } from './logic'

const DIR = join(process.cwd(), 'art-src/kg/voice/bunny-maze')
const read = (f: string) => readFileSync(join(DIR, f), 'utf8')
/** Редовете на CSV (разделител „;“; полета с „;“ са в кавички). */
function csvRows(text: string): string[][] {
  return text
    .trim()
    .split('\n')
    .map((line) => [...line.matchAll(/("([^"]|"")*"|[^;]*)(;|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, 8))
}

describe('„Приказният лабиринт“: сценарият за озвучаване съответства на играта', () => {
  const rows = csvRows(read('phrases.csv')).slice(1)

  it('CSV: всяка фраза веднъж, с точния текст и име на файл', () => {
    expect(rows).toHaveLength(MAZE_PHRASES.length)
    const byId = new Map(rows.map((r) => [r[1], r]))
    expect(byId.size).toBe(MAZE_PHRASES.length)
    for (const p of MAZE_PHRASES) {
      const r = byId.get(p.id)
      expect(r, p.id).toBeTruthy()
      expect(r![5], p.id).toBe(p.text)
      expect(r![2]).toBe(`${p.id}.mp3`)
    }
  })

  it('SCRIPT.md: всяка фраза е в сценария (думите за място може да са удебелени)', () => {
    const md = read('SCRIPT.md').replace(/\*\*/g, '')
    for (const p of MAZE_PHRASES) expect(md, p.id).toContain(`| \`${p.id}.mp3\` | ${p.text} |`)
  })

  it('пилотът за мисия 1: 22 фрази — всичко, което звучи до звездичката на мисия 1', () => {
    const pilot = rows.filter((r) => r[7] === '1').map((r) => r[1])
    expect(pilot).toHaveLength(22)
    const md = read('PILOT-MISSION-1.md')
    for (const id of pilot) expect(md).toContain(`\`${id}.mp3\``)
    for (const id of demoPhrases(0, MISSIONS[0])) expect(pilot).toContain(id)
    for (const id of ['maze.fork.up', 'maze.fork.down', 'maze.hint.up', 'maze.hint2.down', 'maze.listen', 'maze.done.fork', 'maze.star']) expect(pilot).toContain(id)
  })

  it('поканата „Да опитаме!“ се изговаря в края на всеки пример', () => {
    MISSIONS.forEach((id, m) => expect(demoPhrases(m, id).at(-1)).toBe('maze.demo.go'))
  })
})
