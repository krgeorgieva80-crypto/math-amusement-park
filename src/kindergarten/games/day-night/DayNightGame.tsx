/**
 * „Ден и нощ“ — първа група (3–4 г.), ядро „Времеви отношения“, атракция „Часовникът на чудесата“.
 * Две големи картинки: ден (светло небе, слънце) и нощ (тъмно небе, луна, звезди). Детето докосва едната.
 * При грешка — само спокойно словесно насочване (без клатене и без наказателен ефект);
 * при повторно затруднение и включени подсказки признакът на вярната картинка се откроява.
 * Без таймер. Работи и с клавиатура (картинките са бутони).
 *
 * Художествени ресурси: само съществуващите — рисуваната поляна на парка, джуджето от „Големи и малки ботуши“,
 * зайчето от „Приказният лабиринт“; небето, слънцето, луната, звездите и „Z z“ са векторни.
 */
import { useEffect, useReducer, useRef, useState } from 'react'
import { Mascot } from '../../../components/art/Mascot'
import { Confetti } from '../../../components/ui/Effects'
import { GameButton } from '../../../components/ui/GameButton'
import { Icon } from '../../../components/ui/Icon'
import { useApp } from '../../../core/AppContext'
import { useStage } from '../../../core/Stage'
import { Dwarf } from '../../art/GiantsArt'
import { GladeScene } from '../../art/KgScenery'
import { PaintedMeadow } from '../../art/PaintedMeadow'
import { ArtProvider, Sprite, useArtSet } from '../../art/sprites/Sprite'
import { activityById } from '../../curriculum/activities'
import { useKg } from '../../KgContext'
import { KgTeacherNote } from '../../screens/KgTeacherNote'
import { KgTopBar } from '../../screens/KgTopBar'
import { playSummary } from '../../screens/playSummary'
import { Bunny, MazeDefs } from '../bunny-maze/MazeArt'
import { clockText, dayNightReducer, leadPhrase, makeTasks, newGame, sideOf, wrongPhrase, yesPhrase, type Lead, type TimeOfDay } from './logic'

const ACTIVITY_ID = 'day-night'
const PRAISE = ['clock.praise.1', 'clock.praise.2', 'clock.praise.3']
const LABEL: Record<TimeOfDay, string> = { day: 'Ден', night: 'Нощ' }

export function DayNightGame({ onExit, onMap }: { onExit: () => void; onMap: () => void }) {
  const [round, setRound] = useState(0)
  return <DayNightRound key={round} seed={round} onExit={onExit} onMap={onMap} onRestart={() => setRound((r) => r + 1)} />
}

function DayNightRound({ seed, onExit, onMap, onRestart }: { seed: number; onExit: () => void; onMap: () => void; onRestart: () => void }) {
  const { width: w, height: h, portrait } = useStage()
  const app = useApp()
  const { group, settings, play, say, sayAll } = useKg()
  const activity = activityById(ACTIVITY_ID)!
  const count = settings.taskCounts[ACTIVITY_ID] ?? activity.taskCount.default
  const [s, dispatch] = useReducer(dayNightReducer, count, (n: number) => newGame(makeTasks(n, Math.random)))
  const [message, setMessage] = useState<string | null>(null)
  const [praise, setPraise] = useState(PRAISE[0])
  // „Чуй отново“ при включен глас, но без запис: указанието се откроява на екрана и се показва кратка бележка
  const [noRecording, setNoRecording] = useState(0)
  const motion = app.settings.animationsOn && !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const celebrated = useRef(false)
  const t = s.tasks[s.index]
  const leadId = leadPhrase(t.lead)
  const groupMode = settings.workMode === 'group'
  const first = s.index === 0 && s.wrong === 0 && s.phase === 'play'

  // указанието на задачата; в началото на играта — първо краткото представяне
  useEffect(() => {
    if (s.phase !== 'play') return
    if (s.index === 0) sayAll(['clock.intro', leadId])
    else say(leadId)
  }, [s.index, s.phase === 'play']) // eslint-disable-line react-hooks/exhaustive-deps

  // край — празнуване (обобщението е само за тази игра — раздел „За учителя“; не се пази)
  useEffect(() => {
    if (s.phase !== 'done' || celebrated.current || !group) return
    celebrated.current = true
    play('fanfare')
    say(groupMode ? 'clock.end.group' : 'clock.end')
  }, [s.phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (time: TimeOfDay) => {
    if (s.phase !== 'play') return
    const next = dayNightReducer(s, { type: 'choose', time, hintsOn: settings.hintsOn })
    dispatch({ type: 'choose', time, hintsOn: settings.hintsOn })
    setNoRecording(0)
    if (next.phase === 'success') {
      const p = PRAISE[(s.index + s.wrong) % PRAISE.length]
      setPraise(p)
      setMessage(null)
      play('success')
      sayAll(groupMode ? [yesPhrase(t.lead), 'clock.next.child'] : [p, yesPhrase(t.lead)])
    } else {
      // спокойно: само думи, без клатене и без звук за „грешка“
      play('hint')
      const id = wrongPhrase(next.wrong, t.answer, settings.hintsOn)
      setMessage(clockText(id))
      say(id)
    }
  }

  const replayIds = s.phase === 'success' ? [yesPhrase(t.lead)] : first ? ['clock.intro', leadId] : [leadId]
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
      <div className="screen kg-screen kg-dn is-done" data-phase="done">
        {background}
        <div className="kg-dn__veil" aria-hidden="true" />
        <Confetti seed={seed + 31} />
        <KgTopBar
          onBack={onExit}
          backLabel="Към атракцията"
          extra={<KgTeacherNote summary={playSummary({ done: null, total: s.tasks.length, unit: s.tasks.length === 1 ? 'задача' : 'задачи', firstTry: s.firstTry, hinted: s.hinted, hintsOn: settings.hintsOn })} />}
        />
        <div className="kg-done">
          <h1 className="kg-done__title">{groupMode ? 'Браво, деца!' : 'Чудесно!'}</h1>
          <div className="kg-dn__finale" aria-hidden="true">
            {(['day', 'night'] as const).map((time) => (
              <span key={time} className="kg-dn__finale-item">
                <Scene time={time} lead={time} small />
                <span className="kg-dn__finale-name">{LABEL[time]}</span>
              </span>
            ))}
          </div>
          <p className="kg-done__text">{clockText(groupMode ? 'clock.end.group' : 'clock.end')}</p>
          <div className="kg-done__buttons">
            <GameButton color="green" size="lg" icon="refresh" onClick={() => (play('click'), onRestart())}>
              Играй пак
            </GameButton>
            <GameButton color="turquoise" size="lg" icon="back" onClick={onExit}>
              Към часовника
            </GameButton>
            <GameButton color="yellow" size="lg" icon="map" onClick={onMap}>
              Към картата
            </GameButton>
          </div>
        </div>
      </div>
    )
  }

  const sides: TimeOfDay[] = sideOf(t, 'day') === 'left' ? ['day', 'night'] : ['night', 'day']
  return (
    <div
      className={`screen kg-screen kg-dn ${motion ? 'has-motion' : ''}`}
      data-task={JSON.stringify(t)}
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

      {/* задачата */}
      <div className="kg-task kg-dn__task" aria-live="polite">
        <div className="kg-task__picture kg-dn__icons" aria-hidden="true">
          <svg viewBox="-50 -50 100 100" className="kg-dn__icon">
            <SunShape r={26} />
          </svg>
          <svg viewBox="-50 -50 100 100" className="kg-dn__icon kg-dn__icon--night">
            <circle r="46" fill="#2b2f7a" />
            <MoonShape r={24} />
          </svg>
        </div>
        <div className="kg-task__words">
          <p className={`kg-task__text ${noRecording ? 'is-flash' : ''}`} key={`text-${noRecording}`}>
            {first && <>{clockText('clock.intro')} </>}
            {clockText(leadId)}
          </p>
          <div className={`kg-task__say ${s.phase === 'success' ? 'is-praise' : ''} ${message || s.phase === 'success' || noRecording ? '' : 'is-empty'}`} role="status">
            <Mascot mood={s.phase === 'success' ? 'cheer' : 'encourage'} size={76} />
            <span className="kg-task__say-text">
              {s.phase === 'success' ? (
                <>
                  {!groupMode && <b>{clockText(praise)} </b>}
                  {clockText(yesPhrase(t.lead))}
                  {groupMode && <b> {clockText('clock.next.child')}</b>}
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

      {/* двете картинки */}
      <div className="kg-dn__cards">
        {sides.map((time) => {
          const chosen = s.phase === 'success' && time === t.answer
          return (
            <button
              key={`${s.index}-${time}`}
              type="button"
              className={`kg-dn__card is-${time} ${chosen ? 'is-chosen' : ''} ${s.phase === 'success' && !chosen ? 'is-other' : ''} ${s.hint && time === t.answer ? 'is-hint' : ''}`}
              data-time={time}
              aria-label={LABEL[time]}
              onClick={() => choose(time)}
              disabled={s.phase !== 'play'}
            >
              <Scene time={time} lead={t.lead} />
              {chosen && (
                <span className="kg-dn__name" aria-hidden="true">
                  {LABEL[time]}
                </span>
              )}
            </button>
          )
        })}
        {s.phase === 'success' && (
          // „Напред“ стои върху другата (по-бледа) картинка — не закрива избраната и надписа ѝ
          <div className={`kg-dn__next is-over-${sides.indexOf(t.answer) === 0 ? 1 : 0}`}>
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

/* ───────────── картинките ───────────── */

/** Една картинка: небе с признаците + рисуваната поляна + (по задачата) герой. */
function Scene({ time, lead, small = false }: { time: TimeOfDay; lead: Lead; small?: boolean }) {
  const park = useArtSet('park')
  const meadow = park.url('bg-park-wide')
  const night = time === 'night'
  return (
    <span className={`kg-dn__scene is-${time} ${small ? 'is-small' : ''}`} data-scene={time}>
      <span className="kg-dn__sky" />
      {meadow ? <img className="kg-dn__ground" src={meadow} alt="" aria-hidden="true" draggable={false} /> : <span className="kg-dn__ground kg-dn__ground--vector" />}
      {night && <span className="kg-dn__shade" />}
      {night ? (
        <>
          <svg className="kg-dn__sign kg-dn__moon" viewBox="-50 -50 100 100" aria-hidden="true">
            <circle className="kg-dn__ring" r="47" />
            <MoonShape r={30} />
          </svg>
          {STARS.map(([x, y, r], i) => (
            <svg key={i} className="kg-dn__sign kg-dn__star" viewBox="-12 -12 24 24" style={{ left: `${x}%`, top: `${y}%`, height: `${r}%` }} aria-hidden="true">
              <StarShape />
            </svg>
          ))}
        </>
      ) : (
        <>
          <svg className="kg-dn__sign kg-dn__sun" viewBox="-50 -50 100 100" aria-hidden="true">
            <circle className="kg-dn__ring" r="47" />
            <SunShape r={22} />
          </svg>
          <svg className="kg-dn__cloud" viewBox="0 0 120 60" aria-hidden="true">
            <path d="M18 50 C 4 50 4 30 20 30 C 22 14 44 10 52 24 C 60 8 90 10 90 30 C 108 28 112 50 96 50 Z" fill="#fff" stroke="#d9ecf7" strokeWidth="3" />
          </svg>
        </>
      )}
      {!small && <Hero lead={lead} time={time} />}
    </span>
  )
}

/** Звездите: [x %, y %, височина %] — в горната част на небето, далече от луната. */
const STARS: [number, number, number][] = [
  [8, 8, 9],
  [24, 22, 7],
  [38, 6, 8],
  [52, 20, 6],
  [14, 34, 6],
  [44, 34, 5],
]

/** Илюстрацията към задачата: зайчето играе (денем), джуджето спи (нощем) / е будно (денем). */
function Hero({ lead, time }: { lead: Lead; time: TimeOfDay }) {
  if (lead === 'play' && time === 'day')
    return (
      <span className="kg-dn__hero kg-dn__hero--bunny" data-hero="bunny">
        <ArtProvider game="bunny-maze">
          <svg viewBox="-80 -210 160 220" aria-hidden="true">
            <MazeDefs />
            <Bunny mood="happy" />
          </svg>
        </ArtProvider>
      </span>
    )
  if (lead === 'sleep')
    return (
      <span className={`kg-dn__hero kg-dn__hero--dwarf is-${time}`} data-hero={time === 'night' ? 'dwarf-sleep' : 'dwarf-awake'}>
        <ArtProvider game="giant-boots">
          <Sprite name={time === 'night' ? 'dwarf-blink' : 'dwarf-idle'} fallback={<Dwarf mood="idle" size={200} />} />
        </ArtProvider>
        {time === 'night' && (
          <span className="kg-dn__zz" aria-hidden="true">
            <i>Z</i>
            <i>z</i>
          </span>
        )}
      </span>
    )
  return null
}

function SunShape({ r }: { r: number }) {
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5
        return <line key={i} x1={Math.cos(a) * r * 1.3} y1={Math.sin(a) * r * 1.3} x2={Math.cos(a) * r * 1.85} y2={Math.sin(a) * r * 1.85} stroke="#f5b83d" strokeWidth={r * 0.2} strokeLinecap="round" />
      })}
      <circle r={r} fill="#ffe066" stroke="#e79a2b" strokeWidth={r * 0.12} />
    </g>
  )
}

function MoonShape({ r }: { r: number }) {
  // полумесец: светъл кръг, „изрязан“ от по-малък отместен кръг
  const x = r * 0.5
  const y = r * 0.866
  const d = `M ${x} ${-y} A ${r} ${r} 0 1 0 ${x} ${y} A ${r * 0.95} ${r * 0.95} 0 0 1 ${x} ${-y} Z`
  return <path d={d} fill="#fff4b8" stroke="#e8c95a" strokeWidth={r * 0.1} strokeLinejoin="round" />
}

function StarShape() {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 === 0 ? 11 : 4.6
    return `${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`
  }).join(' ')
  return <polygon points={pts} fill="#fff6c2" stroke="#f1cf55" strokeWidth="1.4" strokeLinejoin="round" />
}
