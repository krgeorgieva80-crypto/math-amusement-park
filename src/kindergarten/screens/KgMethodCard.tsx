import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { GameButton } from '../../components/ui/GameButton'
import type { MethodCard } from '../curriculum/methodCards'

interface Props {
  card: MethodCard
  title: string
  /** напр. „Първа група · 3–4 години · Количествени отношения“ */
  meta: string
  onClose: () => void
}

function Sections({ card }: { card: MethodCard }) {
  return (
    <>
      <section className="kg-mc__sec" data-sec="goal">
        <h3>Образователна цел</h3>
        <p>{card.goal}</p>
      </section>
      <section className="kg-mc__sec" data-sec="concepts">
        <h3>Основни математически понятия</h3>
        <ul>
          {card.concepts.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
      <section className="kg-mc__sec" data-sec="outcomes">
        <h3>Очаквани резултати</h3>
        <ul>
          {card.outcomes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
      <section className="kg-mc__sec" data-sec="questions">
        <h3>Примерни въпроси към децата</h3>
        <ol>
          {card.questions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
      </section>
      <section className="kg-mc__sec" data-sec="practice">
        <h3>Практическа дейност с реални предмети</h3>
        <p>{card.practice}</p>
      </section>
    </>
  )
}

/**
 * Методическа карта в учителския панел. Отваря се над панела, без да сменя групата, играта или
 * незавършеното занятие. „Отпечатай“ отваря стандартния диалог за печат: печата се само картата (A4).
 */
export function KgMethodCard({ card, title, meta, onClose }: Props) {
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('kg-print-mode')
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      root.classList.remove('kg-print-mode')
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <>
      <div className="kg-mc-layer" data-method-card={card.activityId}>
        <div className="kg-mc" role="dialog" aria-modal="true" aria-label={`Методическа карта — ${title}`}>
          <header className="kg-mc__head">
            <span className="kg-mc__kicker">Методическа карта</span>
            <h2 className="kg-mc__title">{title}</h2>
            <span className="kg-mc__meta">{meta}</span>
          </header>
          <div className="kg-mc__body">
            <Sections card={card} />
          </div>
          <div className="kg-mc__actions">
            <GameButton color="turquoise" size="md" onClick={() => window.print()} data-print>
              Отпечатай
            </GameButton>
            <GameButton color="yellow" size="md" icon="close" onClick={onClose} data-close>
              Затвори
            </GameButton>
          </div>
        </div>
      </div>
      {createPortal(
        <div className="kg-print-root" aria-hidden="true">
          <article className="kg-mc-print">
            <header className="kg-mc-print__head">
              <span className="kg-mc__kicker">Методическа карта</span>
              <h1>{title}</h1>
              <span className="kg-mc__meta">{meta}</span>
            </header>
            <Sections card={card} />
            <footer className="kg-mc-print__foot">Приказен математически парк · за учителя</footer>
          </article>
        </div>,
        document.body,
      )}
    </>
  )
}
