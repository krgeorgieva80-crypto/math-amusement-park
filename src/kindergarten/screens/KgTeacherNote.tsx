import { useState } from 'react'
import { Icon } from '../../components/ui/Icon'
import type { PlaySummary } from './playSummary'

/**
 * Малък незадължителен раздел „За учителя“ на финалния екран: кратко обобщение само на текущата игра.
 * Скрит по подразбиране (детският екран остава без статистика); нищо не се пази между занятията.
 */
export function KgTeacherNote({ summary }: { summary: PlaySummary }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`kg-tnote ${open ? 'is-open' : ''}`} data-teacher-note>
      {open ? (
        <div className="kg-tnote__card" role="dialog" aria-label="За учителя — тази игра">
          <div className="kg-tnote__head">
            <Icon name="teacher" size={26} />
            <b>За учителя · тази игра</b>
          </div>
          <dl className="kg-tnote__list">
            <dt>Завършени</dt>
            <dd data-note="done">{summary.done}</dd>
            <dt>Успешни от първия опит</dt>
            <dd data-note="first">{summary.firstTry}</dd>
            <dt>Използвани подсказки</dt>
            <dd data-note="hints">{summary.hints}</dd>
          </dl>
          <p className="kg-tnote__small">Само за текущата игра — не се пази.</p>
          <button type="button" className="kg-tnote__close" onClick={() => setOpen(false)}>
            Затвори
          </button>
        </div>
      ) : (
        <button type="button" className="kg-tnote__btn" onClick={() => setOpen(true)} aria-expanded={false} aria-label="За учителя — тази игра" title="За учителя">
          <Icon name="teacher" size={24} />
          <span className="kg-tnote__label">За учителя</span>
        </button>
      )}
    </div>
  )
}
