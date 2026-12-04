import { useState } from 'react'
import { createPortal } from 'react-dom'
import { GameButton } from '../../components/ui/GameButton'
import { activityById } from '../curriculum/activities'
import { attractionOfCore, coreById, groupById } from '../curriculum/structure'
import type { AgeGroupId } from '../curriculum/types'
import { buildReport, formatDuration, OUTCOME_LABEL, REPORT_ACTIVITIES, reportable, reportRuns, type ConceptRow, type Outcome, type Report } from '../core/kgReport'
import { MAX_RESULTS, WARN_RESULTS, type KgResult } from '../core/kgStorage'
import { useKg } from '../KgContext'

const dateTime = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`
}
const dateOnly = (iso: string) => dateTime(iso).split(',')[0]
const stars = (n: number, of: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, of - n))
const MODE_LABEL = { solo: 'Самостоятелна (едно дете)', group: 'Групова (интерактивен дисплей)', mixed: 'Самостоятелни и групови игри' }

type Range = 'today' | 'week' | 'all'
const RANGE_LABEL: Record<Range, string> = { today: 'Днес', week: 'Последните 7 дни', all: 'Всички' }
function since(r: Range): Date | undefined {
  if (r === 'all') return undefined
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (r === 'week') d.setDate(d.getDate() - 6)
  return d
}

const CELLS: Outcome[] = ['first', 'retry', 'verbal', 'visual', 'unfinished']

function ConceptTr({ r }: { r: ConceptRow }) {
  return (
    <tr data-concept={r.concept.id}>
      <td>
        <b>{r.concept.label}</b>
        {r.concept.alt ? ` (${r.concept.alt})` : ''}
      </td>
      <td className="n">{r.tasks}</td>
      {CELLS.map((o) => (
        <td key={o} className={`n ${r.counts[o] ? `k-${o}` : 'z'}`} data-outcome={o}>
          {r.counts[o]}
        </td>
      ))}
      <td className={`n ${r.wrong ? '' : 'z'}`} data-wrong>
        {r.wrong}
      </td>
      <td className="obs">
        {r.observation}
        {r.notReached ? ` Недостигнати: ${r.notReached}.` : ''}
      </td>
    </tr>
  )
}

/** Отчетът — еднакъв на екрана и при печат. */
export function ReportBody({ report, notes, onNotes, forPrint }: { report: Report; notes: string; onNotes?: (v: string) => void; forPrint?: boolean }) {
  const act = activityById(report.activity)
  const spec = REPORT_ACTIVITIES[report.activity]
  const g = groupById(report.group)
  const single = report.runs.length === 1 ? report.runs[0] : null
  const units = report.units
  const doneUnits = units?.filter((u) => u.status === 'done').length ?? 0
  const t = report.total
  return (
    <div className="kg-rep" data-report={single ? 'run' : 'period'}>
      <h1>„{act?.title ?? report.activity}“ — педагогически отчет</h1>
      <p className="kg-rep__sub">
        Приказен математически парк · {act ? `${attractionOfCore(act.core).name} · ${coreById(act.core).name}` : ''} · {g.name} ({g.ages})
      </p>
      {report.mode !== 'solo' && (
        <p className="kg-rep__flag" data-flag="group">
          {report.mode === 'group' ? 'Групова игра: резултатите се отнасят за групата, а не за отделно дете.' : 'Сред игрите има групови: резултатите се отнасят за групата и за отделни деца заедно.'}
        </p>
      )}
      {!single && (
        <p className="kg-rep__flag" data-flag="period">
          Обобщение на {report.runs.length} {report.runs.length === 1 ? 'игра' : 'игри'} на това устройство. Възможно е да са играли различни деца — отчетът описва игрите, а не конкретно дете.
        </p>
      )}
      <div className="kg-rep__meta">
        <div>
          <b>{single ? 'Дата и час' : 'Период'}</b>
          {single ? dateTime(single.date) : `${dateOnly(report.from)} – ${dateOnly(report.to)}`}
        </div>
        <div>
          <b>Начин на работа</b>
          {MODE_LABEL[report.mode]}
        </div>
        <div>
          <b>Продължителност</b>
          {formatDuration(report.durationSec)}
        </div>
        <div>
          <b>{single ? 'Състояние' : 'Игри'}</b>
          {single ? (
            single.detail!.status === 'done' ? (
              'Завършена'
            ) : (
              'Незавършена (прекъсната)'
            )
          ) : (
            <>
              {report.finished} завършени, {report.unfinished} незавършени
            </>
          )}
        </div>
        {units && (
          <div>
            <b>{spec?.unit ?? 'Части'}</b>
            {doneUnits} завършени от {units.length} ({stars(doneUnits, units.length)})
          </div>
        )}
        <div>
          <b>Подсказки в играта</b>
          {report.hints === 'on' ? 'Включени (словесна, после визуална)' : report.hints === 'off' ? 'Изключени от учителя' : 'Включени в някои игри'}
        </div>
      </div>
      {single && report.mode === 'solo' && (
        <div className="kg-rep__child">
          Дете (по желание, попълва се на ръка — не се пази в устройството): <span>&nbsp;</span>
        </div>
      )}

      {units && (
        <>
          <h2>1. Изпълнени мисии</h2>
          <table className="kg-rep__units">
            <thead>
              <tr>
                <th>{spec?.unit ?? 'Част'}</th>
                <th>Понятия</th>
                <th>Задачи</th>
                <th>Състояние</th>
              </tr>
            </thead>
            <tbody>
              {units.map((u, k) => (
                <tr key={u.id} data-unit={u.id}>
                  <td>
                    {k + 1}. {u.title}
                  </td>
                  <td>{u.concepts.join(', ')}</td>
                  <td className="n">
                    {u.done} от {u.total}
                  </td>
                  <td className={`st st--${u.status}`}>{u.status === 'done' ? 'Завършена' : u.status === 'unfinished' ? 'Незавършена — играта е прекъсната' : 'Недостигната'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>{units ? '2.' : '1.'} Резултати по пространствени понятия</h2>
      <table className="kg-rep__concepts">
        <thead>
          <tr>
            <th rowSpan={2} className="c">
              Понятие
            </th>
            <th rowSpan={2}>Задачи</th>
            <th colSpan={2}>Изпълнено самостоятелно</th>
            <th colSpan={2}>Изпълнено с помощ</th>
            <th rowSpan={2}>Започната, незавър­шена</th>
            <th rowSpan={2}>Грешни опити</th>
            <th rowSpan={2} className="o">
              Наблюдение
            </th>
          </tr>
          <tr>
            <th>от първия опит</th>
            <th>след нов опит, без подсказка</th>
            <th>след словесна подсказка</th>
            <th>след визуална подсказка</th>
          </tr>
        </thead>
        <tbody>
          {report.basic.length > 0 && (
            <tr className="grp">
              <td colSpan={9}>Основни понятия за {g.name.toLowerCase()}</td>
            </tr>
          )}
          {report.basic.map((r) => (
            <ConceptTr key={r.concept.id} r={r} />
          ))}
          {(report.extra.length > 0 || report.absent.length > 0) && (
            <tr className="grp">
              <td colSpan={9}>Допълнителни понятия (обогатяване)</td>
            </tr>
          )}
          {report.extra.map((r) => (
            <ConceptTr key={r.concept.id} r={r} />
          ))}
          {report.absent.map((c) => (
            <tr key={c.id} data-concept={c.id} className="absent">
              <td>{c.label}</td>
              <td className="n">—</td>
              <td colSpan={7} className="obs">
                Не се е паднало в {single ? 'тази игра' : 'тези игри'} (задачите се избират случайно).
              </td>
            </tr>
          ))}
          <tr className="grp total" data-total>
            <td>Общо</td>
            <td className="n">{t.tasks}</td>
            {CELLS.map((o) => (
              <td key={o} className="n" data-outcome={o}>
                {t.counts[o]}
              </td>
            ))}
            <td className="n" data-wrong>
              {t.wrong}
            </td>
            <td className="obs">{t.notReached ? `+${t.notReached} недостигнати (не се броят за грешки).` : ''}</td>
          </tr>
        </tbody>
      </table>
      <div className="kg-rep__legend">
        <div>
          <span className="k-first">Самостоятелно от първия опит</span> — без грешка и без подсказка.
        </div>
        <div>
          <span className="k-verbal">След словесна подсказка</span> — след първа грешка играта обяснява думата; нищо не светва.
        </div>
        <div>
          <span className="k-retry">Самостоятелно след нов опит</span> — имало е грешка, а подсказките са били изключени от учителя.
        </div>
        <div>
          <span className="k-visual">След визуална подсказка</span> — след втора грешка правилното място меко светва.
        </div>
        <div>
          <span className="k-unfinished">Започната, незавършена</span> — детето е опитало, но играта е прекъсната преди верния отговор.
        </div>
        <div>Недостигнати — задачи, до които играта не е стигнала; не се броят за грешки.</div>
        {spec?.note && <div>{spec.note}</div>}
      </div>
      <p className="kg-rep__note">
        Изпълнението след подсказка показва, че детето <b>може с подкрепа</b>, но не се отчита като самостоятелно усвоено. Отчетът описва {single ? 'една игра' : 'няколко игри'} и не е оценка на развитието: за извод са
        нужни повторни наблюдения в игра и в ежедневието.
      </p>

      <div className="kg-rep__keep">
        <h2>{units ? '3.' : '2.'} Използвана помощ</h2>
        <table className="kg-rep__help">
          <thead>
            <tr>
              <th>Изпълнение</th>
              <th>Задачи</th>
              <th>При кои понятия</th>
            </tr>
          </thead>
          <tbody>
            {(['verbal', 'visual', 'retry', 'unfinished', 'first'] as Outcome[]).map((o) => {
              const h = report.help.find((x) => x.outcome === o)!
              if (o === 'retry' && !h.tasks && report.hints === 'on') return null
              return (
                <tr key={o} data-help={o}>
                  <td>{o === 'verbal' ? 'Словесна подсказка (ниво 1)' : o === 'visual' ? 'Визуална подсказка (ниво 2 — мястото светва)' : o === 'retry' ? 'Нов опит без подсказка (подсказките изключени)' : o === 'unfinished' ? 'Започната, незавършена' : 'Без помощ — от първия опит'}</td>
                  <td className="n">{h.tasks}</td>
                  <td>{h.where.length ? h.where.map((w) => `${w.label} ×${w.n}`).join(', ') : '—'}</td>
                </tr>
              )
            })}
            <tr data-help="nudge">
              <td>Меко насочване след колебание (светват всички възможни места, без да издават отговора)</td>
              <td className="n">{report.nudges}</td>
              <td>само за сведение — не е подсказка</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="kg-rep__keep">
        <h2>{units ? '4.' : '3.'} Предложения за игри в групата и у дома</h2>
        <p className="kg-rep__note kg-rep__note--top">
          {report.suggestions.length
            ? 'Предложенията следват понятията, при които е имало нужда от помощ или повече опити. Те са покана за игра, а не задача за упражняване.'
            : 'В тази игра всички достигнати задачи са изпълнени самостоятелно от първия опит. Предложение за ежедневието:'}
        </p>
        <ul className="kg-rep__sug">
          {report.suggestions.map((s) => (
            <li key={s.title} data-suggestion={s.title}>
              <b>{s.title}</b> <span className="kg-rep__why">({s.reason})</span>
              <ul>
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </li>
          ))}
          {report.general && (
            <li>
              <b>Всеки ден:</b> {report.general}
            </li>
          )}
        </ul>
      </div>

      <div className="kg-rep__keep">
        <h2>{units ? '5.' : '4.'} Бележки на учителя</h2>
        {forPrint ? (
          <div className="kg-rep__notes">{notes && <p>{notes}</p>}</div>
        ) : (
          <>
            <textarea className="kg-rep__notes-input" value={notes} onChange={(e) => onNotes?.(e.target.value)} placeholder="Бележки за печат (по желание)" aria-label="Бележки на учителя" rows={4} />
            <p className="kg-rep__note">Бележките се отпечатват с отчета, но не се пазят на устройството. Не пишете имена или лични данни.</p>
          </>
        )}
      </div>

      <p className="kg-rep__foot">
        Отчетът е съставен автоматично от устройството, на което е играно. Пазят се само обобщени данни за играта — без имена и лични данни. Приказен математически парк · {act?.title}.
      </p>
    </div>
  )
}

/** Печат / PDF: отчетът се показва извън мащабираната сцена само при печат (A4). */
function PrintPortal({ report, notes }: { report: Report; notes: string }) {
  return createPortal(
    <div className="kg-print-root" aria-hidden="true">
      <ReportBody report={report} notes={notes} forPrint />
    </div>,
    document.body,
  )
}

/** Карта „Педагогически отчет“ в учителския панел. */
export function PedagogyCard() {
  const { results, group, deleteResult, storage } = useKg()
  const activities = Object.keys(REPORT_ACTIVITIES)
  const [activity, setActivity] = useState(activities[0])
  const [range, setRange] = useState<Range>('all')
  const [view, setView] = useState<{ kind: 'run'; id: string } | { kind: 'period' } | null>(null)
  const [notes, setNotes] = useState('')
  const [confirmDel, setConfirmDel] = useState<string | null>(null)
  const runs = reportRuns(results, activity, group, since(range))
  const older = results.filter((r) => r.activity === activity && (!group || r.group === group) && !reportable(r)).length
  const opened: KgResult[] = view?.kind === 'run' ? results.filter((r) => r.id === view.id) : view?.kind === 'period' ? runs : []
  const report = view ? buildReport(opened) : null

  // бележките са само за текущия печат — при всяко отваряне започват празни
  const open = (v: typeof view) => {
    setNotes('')
    setView(v)
  }

  const act = activityById(activity)
  const g = group ? groupById(group as AgeGroupId) : null

  return (
    <section className="teacher-card kg-tcard kg-tcard--report kg-tcard--pedagogy" data-pedagogy>
      <h3 className="teacher-card__title">Педагогически отчет{act ? ` · „${act.title}“` : ''}</h3>
      {storage.writeFailed && <p className="kg-alert">Последният резултат не можа да се запази на устройството (паметта на браузъра е пълна или е включен частен режим).</p>}
      {storage.count >= WARN_RESULTS && (
        <p className="kg-alert" data-storage-warn>
          Паметта за отчети е почти пълна: {storage.count} от {MAX_RESULTS} записа. След {MAX_RESULTS} най-старите записи ще се премахват автоматично. Отпечатайте нужните отчети и изтрийте старите.
        </p>
      )}
      {storage.dropped > 0 && (
        <p className="kg-alert" data-storage-dropped>
          Паметта беше пълна: {storage.dropped} най-стари {storage.dropped === 1 ? 'запис беше премахнат' : 'записа бяха премахнати'} автоматично{storage.lastDropped ? ` (последно на ${dateOnly(storage.lastDropped)})` : ''}.
        </p>
      )}
      {report && view ? (
        <div className="kg-rep-screen">
          <div className="kg-tcard__actions">
            <GameButton color="green" size="md" onClick={() => window.print()} data-print>
              Отпечатай / запази като PDF
            </GameButton>
            <GameButton color="orange" size="md" icon="back" onClick={() => setView(null)}>
              Към списъка
            </GameButton>
          </div>
          <p className="teacher-note">За PDF изберете „Запази като PDF“ в прозореца за печат (размер A4).</p>
          <ReportBars report={report} />
          <ReportBody report={report} notes={notes} onNotes={setNotes} />
          <PrintPortal report={report} notes={notes} />
        </div>
      ) : (
        <>
          <p className="teacher-note">
            За всяка игра се вижда кои понятия детето е изпълнило самостоятелно и при кои е имало нужда от помощ. Записите са само по дата и час — без имена.
            {g ? ` Показани са игрите на ${g.name.toLowerCase()}.` : ''}
          </p>
          {activities.length > 1 && (
            <div className="segmented kg-segmented" role="radiogroup" aria-label="Игра">
              {activities.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={a === activity} className={`segmented__opt ${a === activity ? 'is-on' : ''}`} onClick={() => setActivity(a)}>
                  {activityById(a)?.title ?? a}
                </button>
              ))}
            </div>
          )}
          <div className="setting-row setting-row--stack">
            <span className="setting-row__label">Период</span>
            <div className="segmented kg-segmented" role="radiogroup" aria-label="Период">
              {(Object.keys(RANGE_LABEL) as Range[]).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={r === range} data-range={r} className={`segmented__opt ${r === range ? 'is-on' : ''}`} onClick={() => setRange(r)}>
                  {RANGE_LABEL[r]}
                </button>
              ))}
            </div>
          </div>
          {runs.length === 0 ? (
            <div className="results-empty">Няма игри с подробен запис за този период.</div>
          ) : (
            <>
              <table className="results-table kg-report kg-runs">
                <thead>
                  <tr>
                    <th>Дата и час</th>
                    <th>Начин</th>
                    <th>Мисии</th>
                    <th>Състояние</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => {
                    const d = r.detail!
                    const done = d.units.filter((u) => u.done >= u.total).length
                    return (
                      <tr key={r.id} data-run={r.id} data-status={d.status}>
                        <td>{dateTime(r.date)}</td>
                        <td>{r.mode === 'group' ? 'Групова' : 'Самостоятелна'}</td>
                        <td aria-label={`${done} от ${d.units.length}`}>{stars(done, d.units.length)}</td>
                        <td className={d.status === 'done' ? 'kg-ok' : 'kg-part'}>{d.status === 'done' ? 'Завършена' : 'Незавършена'}</td>
                        <td className="kg-runs__act">
                          {confirmDel === r.id ? (
                            <>
                              <GameButton color="orange" size="sm" icon="trash" onClick={() => (deleteResult(r.id), setConfirmDel(null))}>
                                Да, изтрий
                              </GameButton>
                              <GameButton color="turquoise" size="sm" onClick={() => setConfirmDel(null)}>
                                Отказ
                              </GameButton>
                            </>
                          ) : (
                            <>
                              <GameButton color="turquoise" size="sm" onClick={() => open({ kind: 'run', id: r.id })}>
                                Отвори
                              </GameButton>
                              <GameButton color="orange" size="sm" icon="trash" aria-label="Изтрий записа" title="Изтрий записа" onClick={() => setConfirmDel(r.id)} />
                            </>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {runs.length > 1 && group && (
                <GameButton color="yellow" size="md" onClick={() => open({ kind: 'period' })}>
                  Обобщен отчет за периода ({runs.length} игри)
                </GameButton>
              )}
            </>
          )}
          {older > 0 && (
            <p className="teacher-note" data-older={older}>
              {older} по-стари {older === 1 ? 'игра' : 'игри'} без подробен запис (отпреди педагогическия отчет) — включени са само в „Обобщен отчет“.
            </p>
          )}
        </>
      )}
    </section>
  )
}

/** Кратка лента по понятие (само на екрана). */
function ReportBars({ report }: { report: Report }) {
  const rows = [...report.basic, ...report.extra]
  return (
    <div className="kg-bars" aria-hidden="true">
      <div className="kg-bars__legend">
        {CELLS.map((o) => (
          <span key={o}>
            <i className={`b-${o}`} />
            {OUTCOME_LABEL[o]}
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.concept.id} className={`kg-bars__row ${r.basic ? '' : 'is-extra'}`}>
          <b>{r.concept.label}</b>
          <div className="kg-bars__bar">
            {CELLS.map((o) => (r.counts[o] ? <span key={o} className={`b-${o}`} style={{ flexGrow: r.counts[o] }} /> : null))}
          </div>
          <span>
            {r.counts.first} от {r.tasks}
          </span>
        </div>
      ))}
    </div>
  )
}
