import { describe, expect, it } from 'vitest'
import { ACTIVITIES } from './activities'
import { METHOD_CARDS, methodCardFor } from './methodCards'

describe('методически карти', () => {
  it('има карта за всяка готова игра в първа група — и само за готови игри', () => {
    const ready = ACTIVITIES.filter((a) => a.status === 'ready' && a.group === 1).map((a) => a.id).sort()
    expect(METHOD_CARDS.map((c) => c.activityId).sort()).toEqual(ready)
    expect(ready).toEqual(['bunny-maze', 'day-night', 'feed-bears', 'find-circles', 'giant-boots'])
  })

  it('всяка карта има петте раздела; 3–4 въпроса към децата', () => {
    for (const c of METHOD_CARDS) {
      expect(c.goal.length).toBeGreaterThan(20)
      expect(c.concepts.length).toBeGreaterThan(2)
      expect(c.outcomes.length).toBeGreaterThan(2)
      expect(c.questions.length).toBeGreaterThanOrEqual(3)
      expect(c.questions.length).toBeLessThanOrEqual(4)
      expect(c.practice.length).toBeGreaterThan(40)
    }
  })

  it('одобрените уточнения', () => {
    expect(methodCardFor('feed-bears')!.questions).toContain('Има ли достатъчно плодове за всички мечета?')
    expect(methodCardFor('feed-bears')!.questions.join(' ')).not.toMatch(/махнем/)
    expect(methodCardFor('giant-boots')!.questions).toContain('Намери един голям и един малък предмет в стаята.')
    expect(methodCardFor('bunny-maze')!.practice).toContain('„Първо сложи мечето на стола, после постави топката зад него.“')
  })

  it('лабиринтът: официално име и понятията, които играта реално упражнява', () => {
    const maze = ACTIVITIES.find((a) => a.id === 'bunny-maze')!
    expect(maze.title).toBe('Приказният лабиринт')
    expect(maze.targetOutcome).toContain('пред или зад')
    // „близо – далече“ е само игрови избор, без оценяване
    expect(maze.targetOutcome).toMatch(/„близо“ и „далече“ — само като свободен избор/)
    expect(maze.targetOutcome).not.toMatch(/в, на или под/)
  })
})
