import { useEffect } from 'react'
import { Icon } from '../../components/ui/Icon'
import { useStage } from '../../core/Stage'
import { Bear } from '../art/Bears'
import { Giant } from '../art/GiantsArt'
import { BunnyCard } from '../games/bunny-maze/MazeArt'
import { KG_ATTRACTION_ART, ShapeTownArt, WonderClockArt } from '../art/KgAttractions'
import { ChooserScene } from '../art/KgScenery'
import { PaintedMeadow } from '../art/PaintedMeadow'
import { ArtProvider, Sprite } from '../art/sprites/Sprite'
import { ACTIVITIES } from '../curriculum/activities'
import { attractionById, coreById } from '../curriculum/structure'
import type { KgAttractionId } from '../curriculum/types'
import { useKg } from '../KgContext'
import { KgTopBar } from './KgTopBar'

type EntranceBg = 'vector' | 'meadow' | 'meadow-soft'

/**
 * Фон на входния екран на атракцията.
 * - 'meadow-soft' — рисуваната поляна на картата под деликатен светъл воал (одобрен вариант В);
 * - 'vector'      — векторната поляна (докато няма решение за съответния екран).
 */
const ENTRANCE_BG: Partial<Record<KgAttractionId, EntranceBg>> = {
  'giants-tower': 'meadow-soft',
  labyrinth: 'meadow-soft',
  'wonder-clock': 'meadow-soft',
  'shape-town': 'meadow-soft',
}

/** Само за сравнение на екраните без решение: ?kgbg=meadow | meadow-soft | vector. Одобрените не се влияят. */
const PREVIEW_BG = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('kgbg')

function entranceBg(id: KgAttractionId): EntranceBg {
  const approved = ENTRANCE_BG[id]
  if (approved) return approved
  return PREVIEW_BG === 'meadow' || PREVIEW_BG === 'meadow-soft' ? PREVIEW_BG : 'vector'
}

function EntranceBackdrop({ id, w, h }: { id: KgAttractionId; w: number; h: number }) {
  const vector = <ChooserScene w={w} h={h} />
  const bg = entranceBg(id)
  if (bg === 'vector') return vector
  // воалът е само върху рисуваната поляна; ако тя не се зареди — векторният фон без воал
  return <PaintedMeadow w={w} h={h} fallback={vector} over={bg === 'meadow-soft' ? <div className="kg-scene kg-scene--veil" aria-hidden="true" /> : undefined} />
}

/** Вход на атракция: илюстрация, кратко представяне и игрите за текущата група. */
export function AttractionScreen({
  id,
  onBack,
  onPlay,
  onTeacher,
}: {
  id: KgAttractionId
  onBack: () => void
  onPlay: (activityId: string) => void
  onTeacher: () => void
}) {
  const { width: w, height: h } = useStage()
  const { group, play, say, hasVoice } = useKg()
  const a = attractionById(id)
  const Art = KG_ATTRACTION_ART[id]
  const games = ACTIVITIES.filter((x) => x.attraction === id && x.group === group)
  const intro = `kg.attr.${id}`
  useEffect(() => {
    say(intro)
  }, [intro]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="screen kg-screen kg-attraction" data-attraction={id}>
      <EntranceBackdrop id={id} w={w} h={h} />
      <KgTopBar onBack={onBack} backLabel="Към картата" onTeacher={onTeacher} />
      <div className="kg-attraction__body">
        <div className="kg-attraction__hero">
          <svg viewBox="0 0 240 240" className="kg-attraction__art" aria-hidden="true">
            <Art size={240} />
          </svg>
        </div>
        <div className="kg-attraction__info">
          <h1 className="kg-attraction__name" style={{ borderColor: a.color }}>
            {a.name}
          </h1>
          <p className="kg-attraction__intro">
            {a.intro}
            {hasVoice(intro) && (
              <button type="button" className="kg-listen" onClick={() => say(intro)} aria-label="Чуй отново" title="Чуй отново">
                <Icon name="sound" size={34} />
              </button>
            )}
          </p>
          <p className="kg-attraction__core">{coreById(a.core).name}</p>
          <div className="kg-games">
            {games.map((g) =>
              g.status === 'ready' ? (
                <button
                  key={g.id}
                  type="button"
                  className="kg-game-card is-ready"
                  data-activity={g.id}
                  onClick={() => {
                    play('click')
                    onPlay(g.id)
                  }}
                >
                  <span className="kg-game-card__art" aria-hidden="true">
                    {g.id === 'giant-boots' ? (
                      <Giant mood="hopeful" size={104} />
                    ) : g.id === 'bunny-maze' ? (
                      <BunnyCard size={120} />
                    ) : g.id === 'day-night' ? (
                      <WonderClockArt size={150} variant="map" />
                    ) : g.id === 'find-fox' ? (
                      <span className="kg-game-card__sprite">
                        <ArtProvider game="bunny-maze">
                          <Sprite name="squirrel" fallback={<BunnyCard size={110} />} />
                        </ArtProvider>
                      </span>
                    ) : g.id === 'find-circles' ? (
                      <ShapeTownArt size={150} variant="map" />
                    ) : (
                      <Bear id="mid" mood="hungry" size={130} />
                    )}
                  </span>
                  <span className="kg-game-card__title">{g.title}</span>
                  <span className="kg-game-card__go">
                    <Icon name="play" size={36} /> Играй
                  </span>
                </button>
              ) : (
                <div key={g.id} className="kg-game-card is-planned" data-activity={g.id} aria-disabled="true">
                  <span className="kg-game-card__lock" aria-hidden="true">
                    <Icon name="lock" size={48} />
                  </span>
                  <span className="kg-game-card__title">{g.title}</span>
                  <span className="kg-game-card__soon">Подготвя се</span>
                </div>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
