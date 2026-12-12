/**
 * „Къде е катеричката?“ — „Близо и далече“ (`find-fox`). Втора група (4–5 г.), ядро „Пространствени отношения“,
 * атракция „Приказният лабиринт“.
 * На поляната има ясно видим ориентир (дървото или къщичката) и две еднакви катерички — близо до него и далече от него.
 * Детето докосва катеричката, за която пита указанието. Мястото за докосване е цялата ивица около катеричката.
 * При грешка — спокойно насочване към ориентира, без клатене и без звук за грешка; при повторно затруднение
 * и включени подсказки ориентирът се откроява и от него тръгват пунктирни пътечки до двете катерички.
 *
 * Художествени ресурси: само одобрените от „Приказният лабиринт“ — катеричката, дървото, къщичката — и рисуваната поляна.
 * Изображенията не се променят (без огледално обръщане и без различни размери на двете катерички).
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
import { ArtProvider, Sprite } from '../../art/sprites/Sprite'
import { activityById } from '../../curriculum/activities'
import { useKg } from '../../KgContext'
import { KgTeacherNote } from '../../screens/KgTeacherNote'
import { KgTopBar } from '../../screens/KgTopBar'
import { playSummary } from '../../screens/playSummary'
import { layoutRow, leadPhrase, makeTasks, newGame, squirrelReducer, squirrelText, wrongPhrase, yesPhrase, type Box, type Item, type Layout } from './logic'

const ACTIVITY_ID = 'find-fox'
const PRAISE = ['squirrel.praise.1', 'squirrel.praise.2', 'squirrel.praise.3']
const ART: Record<Item['kind'], string> = { tree: 'hill-tree', home: 'home', squirrel: 'squirrel' }
const WORD = { near: 'близо', far: 'далече' } as const

export function FindSquirrelGame({ onExit, onMap }: { onExit: () => void; onMap: () => void }) {
  const [round, setRound] = useState(0)
  return (
    <ArtProvider game="bunny-maze">
      <SquirrelRound key={round} seed={round} onExit={onExit} onMap={onMap} onRestart={() => setRound((r) => r + 1)} />
    </ArtProvider>
  )
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

function SquirrelRound({ seed, onExit, onMap, onRestart }: { seed: number; onExit: () => void; onMap: () => void; onRestart: () => void }) {
  const { width: w, height: h, portrait, scale } = useStage()
  const low = !portrait && scale < 0.55
  const app = useApp()
  const { group, settings, play, say, sayAll } = useKg()
  const activity = activityById(ACTIVITY_ID)!
  const count = settings.taskCounts[ACTIVITY_ID] ?? activity.taskCount.default
  const [s, dispatch] = useReducer(squirrelReducer, count, (n: number) => newGame(makeTasks(n, Math.random)))
  const [message, setMessage] = useState<string | null>(null)
  const [praise, setPraise] = useState(PRAISE[0])
  const [noRecording, setNoRecording] = useState(0)
  const [fieldRef, field] = useSize<HTMLDivElement>()
  const motion = app.settings.animationsOn && !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const celebrated = useRef(false)
  const t = s.tasks[s.index]
  const leadId = leadPhrase(t)
  const groupMode = settings.workMode === 'group'
  const first = s.index === 0 && s.wrong === 0 && s.phase === 'play'

  useEffect(() => {
    if (s.phase !== 'play') return
    if (s.index === 0) sayAll(['squirrel.intro', leadId])
    else say(leadId)
  }, [s.index, s.phase === 'play']) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.phase !== 'done' || celebrated.current || !group) return
    celebrated.current = true
    play('fanfare')
    say(groupMode ? 'squirrel.end.group' : 'squirrel.end')
  }, [s.phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (id: 'sqA' | 'sqB') => {
    if (s.phase !== 'play') return
    const next = squirrelReducer(s, { type: 'choose', id, hintsOn: settings.hintsOn })
    dispatch({ type: 'choose', id, hintsOn: settings.hintsOn })
    setNoRecording(0)
    if (next.phase === 'success') {
      const p = PRAISE[(s.index + s.wrong) % PRAISE.length]
      setPraise(p)
      setMessage(null)
      play('success')
      sayAll(groupMode ? [yesPhrase(t), 'squirrel.next.child'] : [p, yesPhrase(t)])
    } else {
      // спокойно: само думи, без клатене и без звук за „грешка“
      play('hint')
      const msg = wrongPhrase(next.wrong, t, settings.hintsOn)
      setMessage(squirrelText(msg))
      say(msg)
    }
  }

  const replayIds = s.phase === 'success' ? [yesPhrase(t)] : first ? ['squirrel.intro', leadId] : [leadId]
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
      <div className="screen kg-screen kg-sq is-done" data-phase="done">
        {background}
        <div className="kg-dn__veil" aria-hidden="true" />
        <Confetti seed={seed + 51} />
        <KgTopBar
          onBack={onExit}
          backLabel="Към атракцията"
          extra={<KgTeacherNote summary={playSummary({ done: null, total: s.tasks.length, unit: s.tasks.length === 1 ? 'задача' : 'задачи', firstTry: s.firstTry, hinted: s.hinted, hintsOn: settings.hintsOn })} />}
        />
        <div className="kg-done">
          <h1 className="kg-done__title">{groupMode ? 'Браво, деца!' : 'Чудесно!'}</h1>
          <div className="kg-sq__finale" aria-hidden="true">
            <Scene layout={layoutRow([{ id: 'tree', kind: 'tree' }, { id: 'sqA', kind: 'squirrel' }, { id: 'sqB', kind: 'squirrel' }], 620, 190)} labels={{ sqA: WORD.near, sqB: WORD.far }} />
          </div>
          <p className="kg-done__text">{squirrelText(groupMode ? 'squirrel.end.group' : 'squirrel.end')}</p>
          <div className="kg-done__buttons">
            <GameButton color="green" size="lg" icon="refresh" onClick={() => (play('click'), onRestart())}>
              Играй пак
            </GameButton>
            <GameButton color="turquoise" size="lg" icon="back" onClick={onExit}>
              Към лабиринта
            </GameButton>
            <GameButton color="yellow" size="lg" icon="map" onClick={onMap}>
              Към картата
            </GameButton>
          </div>
        </div>
      </div>
    )
  }

  const layout = field ? layoutRow(t.row, field.w, field.h) : null
  const chosenWord = WORD[t.relation]
  return (
    <div
      className={`screen kg-screen kg-sq ${motion ? 'has-motion' : ''} ${low ? 'is-low' : ''}`}
      data-task={JSON.stringify(t)}
      data-phase={s.phase}
      data-wrong={s.wrong}
      data-hint={s.hint ? '1' : '0'}
      data-axis={layout?.axis ?? ''}
    >
      {background}
      <div className="kg-dn__veil" aria-hidden="true" />
      <KgTopBar
        onBack={onExit}
        backLabel="Към атракцията"
        extra={settings.voiceOn ? <GameButton color="turquoise" size="md" icon="sound" onClick={replay} aria-label="Чуй отново" title="Чуй отново" silent className="kg-replay" /> : null}
      />

      <div className="kg-task kg-dn__task kg-sq__task" aria-live="polite">
        <div className="kg-task__words">
          <p className={`kg-task__text ${noRecording ? 'is-flash' : ''}`} key={`text-${noRecording}`}>
            {first && !low && <>{squirrelText('squirrel.intro')} </>}
            {squirrelText(leadId)}
          </p>
          <div className={`kg-task__say ${s.phase === 'success' ? 'is-praise' : ''} ${message || s.phase === 'success' || noRecording ? '' : 'is-empty'}`} role="status">
            <Mascot mood={s.phase === 'success' ? 'cheer' : 'encourage'} size={76} />
            <span className="kg-task__say-text">
              {s.phase === 'success' ? (
                <>
                  {!groupMode && <b>{squirrelText(praise)} </b>}
                  {squirrelText(yesPhrase(t))}
                  {groupMode && <b> {squirrelText('squirrel.next.child')}</b>}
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

      <div ref={fieldRef} className={`kg-sq__field ${s.phase === 'success' ? 'is-success' : ''}`}>
        {layout && field && (
          <>
            {s.hint && <Paths layout={layout} landmark={t.landmark} w={field.w} h={field.h} />}
            <Scene layout={layout} hintMark={s.hint ? t.landmark : null} chosen={s.phase === 'success' ? t.answer : null} labels={s.phase === 'success' ? { [t.answer]: chosenWord } : {}} />
            {/* местата за докосване: цялата ивица около всяка катеричка (напречно на реда) */}
            {layout.boxes
              .filter((b) => b.kind === 'squirrel')
              .map((b) => (
                <button
                  key={`${s.index}-${b.id}`}
                  type="button"
                  className="kg-sq__tap"
                  data-squirrel={b.id}
                  style={tapStyle(b, layout, field)}
                  aria-label={b.id === 'sqA' ? 'Първата катеричка' : 'Втората катеричка'}
                  onClick={() => choose(b.id as 'sqA' | 'sqB')}
                  disabled={s.phase !== 'play'}
                />
              ))}
          </>
        )}
        {s.phase === 'success' && layout && field && (
          <div className="kg-sq__next" style={nextStyle(layout, field)}>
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

/**
 * Мястото за докосване: катеричката плюс ивица около нея — напречно на реда по цялото поле,
 * а по реда — към голямото празно място (до средата му, без да стига до другата катеричка).
 */
function tapStyle(b: Box, layout: Layout, field: { w: number; h: number }): CSSProperties {
  const pad = 14
  const x = layout.axis === 'x'
  const sq = layout.boxes.filter((o) => o.kind === 'squirrel').sort((p, q) => (x ? p.x - q.x : p.y - q.y))
  const start = (o: Box) => (x ? o.x : o.y)
  const end = (o: Box) => (x ? o.x + o.w : o.y + o.h)
  const mid = (end(sq[0]) + start(sq[1])) / 2
  const reach = Math.max(pad, Math.min((start(sq[1]) - end(sq[0])) / 2 - 8, (x ? b.w : b.h) * 0.6))
  const [a, z] = b.id === sq[0].id ? [start(b) - pad, Math.min(end(b) + reach, mid - 8)] : [Math.max(start(b) - reach, mid + 8), end(b) + pad]
  return x ? { left: a, width: z - a, top: 0, height: field.h } : { top: a, height: z - a, left: 0, width: field.w }
}

/** „Напред“ стои в средата на голямото празно място между двете катерички (не закрива нищо). */
function nextStyle(layout: Layout, field: { w: number; h: number }): CSSProperties {
  const sq = layout.boxes.filter((b) => b.kind === 'squirrel').sort((a, b) => (layout.axis === 'x' ? a.x - b.x : a.y - b.y))
  if (layout.axis === 'x') return { left: (sq[0].x + sq[0].w + sq[1].x) / 2, top: field.h / 2 }
  return { left: field.w / 2, top: (sq[0].y + sq[0].h + sq[1].y) / 2 }
}

function Scene({ layout, hintMark = null, chosen = null, labels = {} }: { layout: Layout; hintMark?: string | null; chosen?: string | null; labels?: Partial<Record<string, string>> }) {
  const span = layout.boxes.reduce((m, b) => ({ w: Math.max(m.w, b.x + b.w), h: Math.max(m.h, b.y + b.h) }), { w: 0, h: 0 })
  return (
    <div className="kg-sq__scene" style={{ minWidth: span.w, minHeight: span.h }}>
      {layout.boxes.map((b) => (
        <span
          key={b.id}
          className={`kg-sq__item is-${b.kind} ${hintMark === b.kind ? 'is-hint' : ''} ${chosen === b.id ? 'is-chosen' : ''} ${chosen && b.kind === 'squirrel' && chosen !== b.id ? 'is-other' : ''}`}
          data-item={b.id}
          style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
        >
          <Sprite name={ART[b.kind]} fallback={<Fallback kind={b.kind} />} className="kg-sq__img" />
          {labels[b.id] && <span className="kg-sq__word">{labels[b.id]}</span>}
        </span>
      ))}
    </div>
  )
}

/** Подсказката: пунктирни пътечки от назования ориентир до двете катерички (къса и дълга). */
function Paths({ layout, landmark, w, h }: { layout: Layout; landmark: string; w: number; h: number }) {
  const mark = layout.boxes.find((b) => b.kind === landmark)
  if (!mark) return null
  const c = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h * (layout.axis === 'x' ? 0.85 : 0.5) })
  const m = c(mark)
  return (
    <svg className="kg-sq__paths" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      {layout.boxes
        .filter((b) => b.kind === 'squirrel')
        .map((b) => {
          const p = c(b)
          return <line key={b.id} x1={m.x} y1={m.y} x2={p.x} y2={p.y} data-path={b.id} />
        })}
    </svg>
  )
}

function Fallback({ kind }: { kind: Item['kind'] }) {
  return (
    <svg viewBox="0 0 100 100" className="kg-sq__img" aria-hidden="true">
      {kind === 'tree' && (
        <>
          <rect x="42" y="55" width="16" height="40" fill="#a0683a" />
          <circle cx="50" cy="40" r="34" fill="#7cc95a" stroke="#3b2a4f" strokeWidth="3" />
        </>
      )}
      {kind === 'home' && <path d="M15 95 V50 L50 15 L85 50 V95 Z" fill="#ffe3b0" stroke="#3b2a4f" strokeWidth="3" />}
      {kind === 'squirrel' && <ellipse cx="50" cy="65" rx="30" ry="30" fill="#e08a3c" stroke="#3b2a4f" strokeWidth="3" />}
    </svg>
  )
}
