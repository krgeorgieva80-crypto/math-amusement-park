/**
 * „Кръг, квадрат, триъгълник“ (`find-circles`) — първа група (3–4 г.), ядро „Геометрични фигури“, атракция „Градът на фигурите“.
 * В поле на поляната са 6–8 едри фигури; детето докосва всички фигури от назования вид.
 * Цялата клетка около фигурата е място за докосване. Работи и с клавиатура (фигурите са бутони).
 * При грешка — само спокойно назоваване („Това е квадрат. Търсим кръг.“), без клатене и без наказателен ефект;
 * при повторно затруднение и включени подсказки ненамерените търсени фигури се откроят.
 *
 * Художествени ресурси: рисуваната поляна на парка (наличен ресурс); фигурите са геометрично точни векторни рисунки.
 */
import { useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties } from 'react'
import { Mascot } from '../../../components/art/Mascot'
import { Confetti } from '../../../components/ui/Effects'
import { GameButton } from '../../../components/ui/GameButton'
import { Icon } from '../../../components/ui/Icon'
import { useApp } from '../../../core/AppContext'
import { useStage } from '../../../core/Stage'
import { GladeScene } from '../../art/KgScenery'
import { PaintedMeadow } from '../../art/PaintedMeadow'
import { activityById } from '../../curriculum/activities'
import { useKg } from '../../KgContext'
import { KgTeacherNote } from '../../screens/KgTeacherNote'
import { KgTopBar } from '../../screens/KgTopBar'
import { playSummary } from '../../screens/playSummary'
import { KINDS, makeTasks, newGame, shapeName, shapesReducer, shapesText, targetsOf, wrongPhrases, type ShapeColor, type ShapeKind, type ShapeSize } from './logic'

const ACTIVITY_ID = 'find-circles'
const PRAISE = ['shapes.praise.1', 'shapes.praise.2', 'shapes.praise.3']

const FILL: Record<ShapeColor, string> = {
  red: '#ff6b6b',
  blue: '#4dabf7',
  yellow: '#ffd43b',
  green: '#51cf66',
  purple: '#b197fc',
  orange: '#ff9f43',
}
/** Големина на фигурата спрямо клетката. */
const SCALE: Record<ShapeSize, number> = { big: 1, mid: 0.84, small: 0.7 }

export function FindShapesGame({ onExit, onMap }: { onExit: () => void; onMap: () => void }) {
  const [round, setRound] = useState(0)
  return <ShapesRound key={round} seed={round} onExit={onExit} onMap={onMap} onRestart={() => setRound((r) => r + 1)} />
}

function ShapesRound({ seed, onExit, onMap, onRestart }: { seed: number; onExit: () => void; onMap: () => void; onRestart: () => void }) {
  const { width: w, height: h, portrait, scale } = useStage()
  // нисък хоризонтален екран (телефон легнал): указанието без въведението, за да остане място за фигурите
  const low = !portrait && scale < 0.55
  const fieldRef = useRef<HTMLDivElement>(null)
  const [field, setField] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = fieldRef.current
    if (!el) return
    const measure = () => setField({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const app = useApp()
  const { group, settings, play, say, sayAll } = useKg()
  const activity = activityById(ACTIVITY_ID)!
  const count = settings.taskCounts[ACTIVITY_ID] ?? activity.taskCount.default
  const [s, dispatch] = useReducer(shapesReducer, count, (n: number) => newGame(makeTasks(n, Math.random)))
  const [message, setMessage] = useState<string | null>(null)
  const [praise, setPraise] = useState(PRAISE[0])
  const [noRecording, setNoRecording] = useState(0)
  const motion = app.settings.animationsOn && !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const celebrated = useRef(false)
  const t = s.tasks[s.index]
  const leadId = `shapes.find.${t.target}`
  const groupMode = settings.workMode === 'group'
  const targets = targetsOf(t)
  const first = s.index === 0 && s.wrong === 0 && Object.keys(s.found).length === 0 && s.phase === 'play'

  useEffect(() => {
    if (s.phase !== 'play') return
    if (s.index === 0) sayAll(['shapes.intro', leadId])
    else say(leadId)
  }, [s.index, s.phase === 'play']) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.phase !== 'done' || celebrated.current || !group) return
    celebrated.current = true
    play('fanfare')
    say(groupMode ? 'shapes.end.group' : 'shapes.end')
  }, [s.phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (id: string) => {
    if (s.phase !== 'play' || s.found[id]) return
    const shape = t.shapes.find((x) => x.id === id)!
    const next = shapesReducer(s, { type: 'tap', id, hintsOn: settings.hintsOn })
    dispatch({ type: 'tap', id, hintsOn: settings.hintsOn })
    setNoRecording(0)
    if (next.phase === 'success') {
      const p = PRAISE[(s.index + s.wrong) % PRAISE.length]
      setPraise(p)
      setMessage(null)
      play('success')
      sayAll(groupMode ? [`shapes.all.${t.target}`, 'shapes.next.child'] : [p, `shapes.all.${t.target}`])
    } else if (shape.kind === t.target) {
      play('pick')
      setMessage(shapesText(`shapes.found.${t.target}`))
      say(`shapes.found.${t.target}`)
    } else {
      // спокойно: фигурата се назовава, без клатене и без звук за „грешка“
      play('hint')
      const ids = wrongPhrases(next.wrong, shape.kind, t.target, settings.hintsOn)
      setMessage(ids.map(shapesText).join(' '))
      sayAll(ids)
    }
  }

  const replayIds = s.phase === 'success' ? [`shapes.all.${t.target}`] : first ? ['shapes.intro', leadId] : [leadId]
  const replay = () => {
    if (!sayAll(replayIds)) setNoRecording((n) => n + 1)
  }

  const nextTask = () => {
    play('click')
    setMessage(null)
    setNoRecording(0)
    dispatch({ type: 'next' })
  }

  const background = <PaintedMeadow w={w} h={h} fallback={<GladeScene w={w} h={h} horizon={h * (portrait ? 0.3 : 0.42)} />} />

  if (s.phase === 'done') {
    return (
      <div className="screen kg-screen kg-shp is-done" data-phase="done">
        {background}
        <div className="kg-dn__veil" aria-hidden="true" />
        <Confetti seed={seed + 41} />
        <KgTopBar
          onBack={onExit}
          backLabel="Към атракцията"
          extra={<KgTeacherNote summary={playSummary({ done: null, total: s.tasks.length, unit: s.tasks.length === 1 ? 'задача' : 'задачи', firstTry: s.firstTry, hinted: s.hinted, hintsOn: settings.hintsOn })} />}
        />
        <div className="kg-done">
          <h1 className="kg-done__title">{groupMode ? 'Браво, деца!' : 'Чудесно!'}</h1>
          <div className="kg-shp__finale" aria-hidden="true">
            {KINDS.map((k, i) => (
              <span key={k} className="kg-shp__finale-item">
                <svg viewBox="-50 -50 100 100" className="kg-shp__finale-shape">
                  <ShapeArt kind={k} color={(['red', 'blue', 'yellow'] as const)[i]} k={0.9} />
                </svg>
                <span className="kg-dn__finale-name">{shapeName(k)}</span>
              </span>
            ))}
          </div>
          <p className="kg-done__text">{shapesText(groupMode ? 'shapes.end.group' : 'shapes.end')}</p>
          <div className="kg-done__buttons">
            <GameButton color="green" size="lg" icon="refresh" onClick={() => (play('click'), onRestart())}>
              Играй пак
            </GameButton>
            <GameButton color="turquoise" size="lg" icon="back" onClick={onExit}>
              Към градчето
            </GameButton>
            <GameButton color="yellow" size="lg" icon="map" onClick={onMap}>
              Към картата
            </GameButton>
          </div>
        </div>
      </div>
    )
  }

  const n = t.shapes.length
  const { cols, rows } = gridFor(n, field, portrait)
  const foundCount = targets.filter((x) => s.found[x.id]).length
  return (
    <div
      className={`screen kg-screen kg-shp ${motion ? 'has-motion' : ''} ${low ? 'is-low' : ''}`}
      data-task={JSON.stringify(t)}
      data-found={JSON.stringify(s.found)}
      data-phase={s.phase}
      data-wrong={s.wrong}
      data-hint={s.hint ? '1' : '0'}
    >
      {background}
      <div className="kg-dn__veil" aria-hidden="true" />
      <KgTopBar
        onBack={onExit}
        backLabel="Към атракцията"
        extra={settings.voiceOn ? <GameButton color="turquoise" size="md" icon="sound" onClick={replay} aria-label="Чуй отново" title="Чуй отново" silent className="kg-replay" /> : null}
      />

      <div className="kg-task kg-dn__task kg-shp__task" aria-live="polite">
        {/* колко фигури са намерени (звездички — без да показват формата) */}
        <div className="kg-task__picture kg-shp__progress" aria-label={`Намерени ${foundCount} от ${targets.length}`}>
          {targets.map((x, i) => (
            <svg key={x.id} viewBox="-12 -12 24 24" className={`kg-shp__star ${i < foundCount ? 'is-on' : ''}`} aria-hidden="true">
              <polygon points={STAR} />
            </svg>
          ))}
        </div>
        <div className="kg-task__words">
          <p className={`kg-task__text ${noRecording ? 'is-flash' : ''}`} key={`text-${noRecording}`}>
            {first && !low && <>{shapesText('shapes.intro')} </>}
            {shapesText(leadId)}
          </p>
          <div className={`kg-task__say ${s.phase === 'success' ? 'is-praise' : ''} ${message || s.phase === 'success' || noRecording ? '' : 'is-empty'}`} role="status">
            <Mascot mood={s.phase === 'success' ? 'cheer' : 'encourage'} size={76} />
            <span className="kg-task__say-text">
              {s.phase === 'success' ? (
                <>
                  {!groupMode && <b>{shapesText(praise)} </b>}
                  {shapesText(`shapes.all.${t.target}`)}
                  {groupMode && <b> {shapesText('shapes.next.child')}</b>}
                </>
              ) : noRecording ? (
                <span className="kg-dn__no-rec" data-no-recording="1">
                  Записът още не е готов — указанието е изписано тук.
                </span>
              ) : (
                message
              )}
            </span>
          </div>
        </div>
        <span className="kg-task__step" aria-label={`Задача ${s.index + 1} от ${s.tasks.length}`}>
          {s.tasks.map((_, i) => (
            <i key={i} className={i < s.index || (i === s.index && s.phase === 'success') ? 'is-done' : i === s.index ? 'is-now' : ''} />
          ))}
        </span>
      </div>

      <div ref={fieldRef} className={`kg-shp__field ${s.phase === 'success' ? 'is-success' : ''}`} style={{ '--cols': cols, '--rows': rows } as CSSProperties}>
        {t.shapes.map((x) => {
          const found = !!s.found[x.id]
          const hint = s.hint && !found && x.kind === t.target
          return (
            <button
              key={`${s.index}-${x.id}`}
              type="button"
              className={`kg-shp__cell ${found ? 'is-found' : ''} ${hint ? 'is-hint' : ''} ${s.named === x.id ? 'is-named' : ''}`}
              data-shape={x.id}
              data-kind={x.kind}
              data-size={x.size}
              aria-label={found ? `${shapeName(x.kind)} — намерен` : 'Фигура'}
              onClick={() => choose(x.id)}
              disabled={s.phase !== 'play'}
            >
              <svg viewBox="-50 -50 100 100" className="kg-shp__svg" aria-hidden="true">
                <ShapeArt kind={x.kind} color={x.color} k={SCALE[x.size]} dx={x.dx} dy={x.dy} halo={found ? 'found' : hint ? 'hint' : null} />
              </svg>
              {s.named === x.id && (
                <span className="kg-shp__name" aria-hidden="true">
                  {shapeName(x.kind)}
                </span>
              )}
            </button>
          )
        })}
        {s.phase === 'success' && (
          <div className="kg-shp__next">
            <button type="button" className="kg-round-btn kg-round-btn--next" onClick={nextTask}>
              <span className="kg-round-btn__face">
                <Icon name="next" size={84} />
              </span>
              <span className="kg-round-btn__label">Напред</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Подредба на полето: броят колони, при който клетките са най-едри (най-малката им страна е най-голяма). */
function gridFor(n: number, field: { w: number; h: number } | null, portrait: boolean): { cols: number; rows: number } {
  if (!field || field.w <= 0 || field.h <= 0) {
    const cols = portrait ? 2 : Math.ceil(n / 2)
    return { cols, rows: Math.ceil(n / cols) }
  }
  let best = { cols: 1, rows: n, side: 0 }
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols)
    // без почти празен последен ред (напр. 7 фигури в 6 + 1)
    if (rows > 1 && n - (rows - 1) * cols < cols / 2) continue
    const side = Math.min(field.w / cols, field.h / rows)
    if (side > best.side) best = { cols, rows, side }
  }
  return { cols: best.cols, rows: best.rows }
}

const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5
  const r = i % 2 === 0 ? 11 : 4.6
  return `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`
}).join(' ')

/**
 * Геометрично правилна фигура в изправено положение, в квадрат −50…50.
 * k — големина (1 = най-голямата); dx, dy — отместване в свободното място на клетката.
 * Кръг с диаметър D; квадрат със страна 0,88·D; равностранен триъгълник със страна 1,08·D (връх нагоре) —
 * така трите фигури изглеждат приблизително еднакво едри при една и съща големина.
 */
function ShapeArt({ kind, color, k, dx = 0, dy = 0, halo = null }: { kind: ShapeKind; color: ShapeColor; k: number; dx?: number; dy?: number; halo?: 'found' | 'hint' | null }) {
  const D = 90 * k
  const free = (90 - D) / 2
  const cx = dx * free
  const cy = dy * free
  const stroke = { stroke: '#3b2a4f', strokeWidth: 4, strokeLinejoin: 'round' as const }
  let body
  if (kind === 'circle') body = <circle cx={cx} cy={cy} r={D / 2} fill={FILL[color]} {...stroke} />
  else if (kind === 'square') {
    const a = D * 0.88
    body = <rect x={cx - a / 2} y={cy - a / 2} width={a} height={a} fill={FILL[color]} {...stroke} />
  } else {
    const side = D * 1.08
    const hgt = (side * Math.sqrt(3)) / 2
    // центърът на описания правоъгълник съвпада с центъра на клетката
    body = <polygon points={`${cx},${cy - hgt / 2} ${cx - side / 2},${cy + hgt / 2} ${cx + side / 2},${cy + hgt / 2}`} fill={FILL[color]} {...stroke} />
  }
  return (
    <g data-geom={kind}>
      {halo && <circle className={`kg-shp__halo is-${halo}`} cx={cx} cy={cy} r={D / 2 + 7} />}
      {body}
    </g>
  )
}
