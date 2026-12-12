/**
 * „Приказен математически парк“ — самостоятелен модул за детската градина.
 * Собствени карта, атракции, герои, игри и учителски настройки; училищният парк не се засяга.
 */
import { useState, type CSSProperties } from 'react'
import { useStage } from '../core/Stage'
import { KgProvider, useKg } from './KgContext'
import type { KgAttractionId } from './curriculum/types'
import { AttractionScreen } from './screens/AttractionScreen'
import { GroupScreen } from './screens/GroupScreen'
import { KgMap } from './screens/KgMap'
import { KgTeacherScreen } from './screens/KgTeacherScreen'
import { FeedBearsGame } from './games/feed-bears/FeedBearsGame'
import { GiantBootsGame } from './games/giant-boots/GiantBootsGame'
import { BunnyMazeGame } from './games/bunny-maze/BunnyMazeGame'
import { DayNightGame } from './games/day-night/DayNightGame'
import { FindShapesGame } from './games/find-circles/FindShapesGame'
import { FindSquirrelGame } from './games/find-fox/FindSquirrelGame'
import { activityById } from './curriculum/activities'
import './kg.css'

type KgScreen = 'group' | 'map' | 'teacher' | { attraction: KgAttractionId } | { play: string }

export function KindergartenPark({ onExit }: { onExit: () => void }) {
  return (
    <KgProvider>
      <KgRouter onExit={onExit} />
    </KgProvider>
  )
}

function KgRouter({ onExit }: { onExit: () => void }) {
  const { group } = useKg()
  const { scale, portrait } = useStage()
  const [screen, setScreen] = useState<KgScreen>(group ? 'map' : 'group')
  const [returnTo, setReturnTo] = useState<KgScreen>('map')

  const openTeacher = () => {
    setReturnTo(screen)
    setScreen('teacher')
  }

  let content
  if (typeof screen === 'object' && 'play' in screen) {
    const a = activityById(screen.play)
    const back = () => setScreen(a ? { attraction: a.attraction } : 'map')
    const toMap = () => setScreen('map')
    content =
      screen.play === 'giant-boots' ? (
        <GiantBootsGame onExit={back} onMap={toMap} />
      ) : screen.play === 'bunny-maze' ? (
        <BunnyMazeGame onExit={back} onMap={toMap} />
      ) : screen.play === 'day-night' ? (
        <DayNightGame onExit={back} onMap={toMap} />
      ) : screen.play === 'find-circles' ? (
        <FindShapesGame onExit={back} onMap={toMap} />
      ) : screen.play === 'find-fox' ? (
        <FindSquirrelGame onExit={back} onMap={toMap} />
      ) : (
        <FeedBearsGame onExit={back} onMap={toMap} />
      )
  } else if (typeof screen === 'object') {
    content = <AttractionScreen id={screen.attraction} onBack={() => setScreen('map')} onPlay={(id) => setScreen({ play: id })} onTeacher={openTeacher} />
  } else if (screen === 'group') {
    // групата се избира веднъж при влизане; смяна — само от учителския панел (и връщане в него)
    const after: KgScreen = group ? 'teacher' : 'map'
    content = <GroupScreen onChosen={() => setScreen(after)} onBack={group ? () => setScreen(after) : onExit} />
  } else if (screen === 'teacher') {
    content = <KgTeacherScreen onBack={() => setScreen(returnTo)} onPlay={(id) => setScreen({ play: id })} onGroup={() => setScreen('group')} />
  } else {
    content = <KgMap onOpen={(id) => setScreen({ attraction: id })} onHome={onExit} onTeacher={openTeacher} onPlay={(id) => setScreen({ play: id })} />
  }

  const key = typeof screen === 'object' ? JSON.stringify(screen) : screen
  // реален размер ≥ 64 px за зоните, които докосват малките деца
  const tap = Math.max(120, Math.ceil(64 / scale))
  return (
    <div className={`kg-root ${portrait ? 'is-portrait' : 'is-landscape'}`} style={{ '--kg-s': scale, '--kg-tap': `${tap}px` } as CSSProperties}>
      <div key={key} className="screen-enter">
        {content}
      </div>
    </div>
  )
}
