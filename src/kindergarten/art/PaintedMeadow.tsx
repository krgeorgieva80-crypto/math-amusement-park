import { useState, type ReactNode } from 'react'
import { useArtSet } from './sprites/Sprite'

/**
 * Рисуван фон на целия екран: вертикалният вариант при вертикален екран, иначе хоризонталният
 * (по подразбиране — поляната на парка `bg-park-tall` / `bg-park-wide`).
 * - fallback — ако файлът липсва в набора или не се зареди;
 * - loading  — докато се зарежда (по подразбиране fallback);
 * - over     — рисува се върху заредената поляна (напр. пътеката на картата).
 */
export function PaintedMeadow({
  w,
  h,
  fallback,
  loading = fallback,
  over,
  set = 'park',
  wide = 'bg-park-wide',
  tall = 'bg-park-tall',
}: {
  w: number
  h: number
  set?: string
  wide?: string
  tall?: string
  fallback: ReactNode
  loading?: ReactNode
  over?: ReactNode
}) {
  const art = useArtSet(set)
  const name = w < h ? tall : wide
  const url = art.url(name)
  const [loaded, setLoaded] = useState<Record<string, 'ok' | 'error'>>({})
  const state = url ? loaded[url] : undefined
  if (!url || state === 'error') return <>{fallback}</>
  return (
    <>
      {state !== 'ok' && loading}
      <img
        key={url}
        className={`kg-scene kg-scene--painted ${state === 'ok' ? 'is-loaded' : ''}`}
        src={url}
        alt=""
        aria-hidden="true"
        draggable={false}
        data-painted={name}
        onLoad={() => setLoaded((s) => ({ ...s, [url]: 'ok' }))}
        onError={() => setLoaded((s) => ({ ...s, [url]: 'error' }))}
      />
      {over}
    </>
  )
}
