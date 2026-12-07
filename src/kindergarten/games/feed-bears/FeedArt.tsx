import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Plate } from '../../art/Bears'
import { BasketBack, BasketFront } from '../../art/Fruits'
import { useArtSet } from '../../art/sprites/Sprite'
import type { BearId } from './logic'
import { basketLayout, isBasketSlice, isPlateSlice, type BasketLayout } from './artLayout'

const SET = 'feed-bears'

/** Дали всички изображения са заредени (null — още се зареждат; false — някое липсва или не се зареди). */
function useImagesOk(urls: readonly (string | null)[]): boolean | null {
  const key = urls.join('|')
  const [state, setState] = useState<Record<string, boolean>>({})
  useEffect(() => {
    if (urls.some((u) => !u) || key in state) return
    let alive = true
    Promise.all(
      urls.map(
        (u) =>
          new Promise<boolean>((res) => {
            const im = new Image()
            im.onload = () => res(true)
            im.onerror = () => res(false)
            im.src = u!
          }),
      ),
    ).then((r) => alive && setState((s) => ({ ...s, [key]: r.every(Boolean) })))
    return () => {
      alive = false
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (urls.some((u) => !u)) return false
  return key in state ? state[key] : null
}

/** Чинията на мечето: рисувана (краищата — пропорционално, средата — по ширина), иначе векторната. */
export function FeedPlate({ id, className = '' }: { id: BearId; className?: string }) {
  const art = useArtSet(SET)
  const name = `plate-${id}`
  const url = art.url(name)
  const sl = art.slice(name)
  const ok = useImagesOk([url])
  if (!url || !isPlateSlice(sl) || ok !== true) return <Plate id={id} className={className} />
  const [W, H, cl, cr] = sl
  const bg = `url("${url}")`
  return (
    <div className={`kg-plate kg-plate--painted ${className}`} data-painted={name} aria-hidden="true">
      <span style={{ aspectRatio: `${cl} / ${H}`, backgroundImage: bg, backgroundSize: 'auto 100%', backgroundPosition: 'left top' }} />
      <span
        style={{
          flex: '1 1 0',
          backgroundImage: bg,
          backgroundSize: `${(W / (W - cl - cr)) * 100}% 100%`,
          backgroundPosition: `${(cl / (cl + cr)) * 100}% 0`,
        }}
      />
      <span style={{ aspectRatio: `${cr} / ${H}`, backgroundImage: bg, backgroundSize: 'auto 100%', backgroundPosition: 'right top' }} />
    </div>
  )
}

const BASKET_FILES = ['basket-back', 'basket-front', 'basket-back-tile-l', 'basket-back-tile-r', 'basket-front-tile-l', 'basket-front-tile-r'] as const

/** Дали кошницата е рисувана: само ако са налице и двата слоя с плочките (иначе — и двата векторни, без смесване на стилове). */
// eslint-disable-next-line react-refresh/only-export-components
export function usePaintedBasket() {
  const art = useArtSet(SET)
  const urls = BASKET_FILES.map((n) => art.url(n))
  const sl = art.slice('basket')
  const ok = useImagesOk(urls)
  return ok === true && isBasketSlice(sl) ? { url: (n: string) => art.url(n)!, slice: sl } : null
}

function useBox(ref: React.RefObject<HTMLElement | null>) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const upd = () => setBox((b) => (b && b.w === el.offsetWidth && b.h === el.offsetHeight ? b : { w: el.offsetWidth, h: el.offsetHeight }))
    upd()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(upd) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [ref])
  return box
}

function PaintedBasketLayer({ layer, painted }: { layer: 'back' | 'front'; painted: NonNullable<ReturnType<typeof usePaintedBasket>> }) {
  const ref = useRef<HTMLDivElement>(null)
  const box = useBox(ref)
  const L: BasketLayout | null = box && box.h > 0 ? basketLayout(box.w, box.h, painted.slice) : null
  const [W, , cl] = painted.slice
  const main = `url("${painted.url(`basket-${layer}`)}")`
  const part = (style: CSSProperties, key: string) => <span key={key} style={{ height: '100%', flex: 'none', ...style }} />
  return (
    <div ref={ref} className={`kg-basket__art kg-basket__art--${layer}`} data-painted={`basket-${layer}`} aria-hidden="true">
      {L && [
        part({ width: L.capL, backgroundImage: main, backgroundSize: `auto 100%`, backgroundPosition: 'left top' }, 'cl'),
        L.nL > 0 && part({ width: L.nL * L.tile, backgroundImage: `url("${painted.url(`basket-${layer}-tile-l`)}")`, backgroundSize: `${L.tile}px 100%`, backgroundRepeat: 'repeat-x' }, 'tl'),
        part(
          {
            width: L.mid,
            backgroundImage: main,
            backgroundSize: `${W * L.scale * L.midStretch}px 100%`,
            backgroundPosition: `${-cl * L.scale * L.midStretch}px 0`,
          },
          'm',
        ),
        L.nR > 0 && part({ width: L.nR * L.tile, backgroundImage: `url("${painted.url(`basket-${layer}-tile-r`)}")`, backgroundSize: `${L.tile}px 100%`, backgroundRepeat: 'repeat-x' }, 'tr'),
        part({ width: L.capR, backgroundImage: main, backgroundSize: `auto 100%`, backgroundPosition: 'right top' }, 'cr'),
      ]}
    </div>
  )
}

/** Гърбът на кошницата (зад плодовете). */
export function FeedBasketBack({ painted, className }: { painted: ReturnType<typeof usePaintedBasket>; className: string }) {
  return painted ? <PaintedBasketLayer layer="back" painted={painted} /> : <BasketBack className={className} />
}

/** Предната стена на кошницата (пред плодовете; не прихваща докосване). */
export function FeedBasketFront({ painted, className }: { painted: ReturnType<typeof usePaintedBasket>; className: string }) {
  return painted ? <PaintedBasketLayer layer="front" painted={painted} /> : <BasketFront className={className} />
}
