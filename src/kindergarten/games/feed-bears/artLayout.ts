/**
 * Геометрия за разширяване на рисуваните чинии и кошница без деформация.
 *
 * slice от manifest.json:
 *   чиния:    [W, H, левКрай, десенКрай]            — краищата се мащабират само пропорционално, средата — по ширина
 *   кошница:  [W, H, левКрай, десенКрай, плочка]    — краищата и средата (с кърпичката) — пропорционално;
 *                                                      плетката се допълва с цели плочки отляво и отдясно
 */

export interface BasketLayout {
  /** мащаб на изображението (височина на кутията / H) */
  scale: number
  capL: number
  capR: number
  /** брой плочки отляво и отдясно на средата */
  nL: number
  nR: number
  tile: number
  /** ширина на средата и колко е разтегната спрямо естествената (1 = без разтягане) */
  mid: number
  midStretch: number
}

export const isPlateSlice = (s: readonly number[] | null): s is readonly [number, number, number, number] =>
  !!s && s.length >= 4 && s[0] > 0 && s[1] > 0 && s[2] + s[3] < s[0]

export const isBasketSlice = (s: readonly number[] | null): s is readonly [number, number, number, number, number] =>
  isPlateSlice(s) && s.length >= 5 && (s as readonly number[])[4] > 0

/**
 * Кошница в кутия boxW×boxH: краищата и средата — в естествен вид; излишната ширина — цели плочки плетка
 * (броят се закръглява, остатъкът леко разтяга или свива средата, най-много с половин плочка).
 */
export function basketLayout(boxW: number, boxH: number, s: readonly [number, number, number, number, number]): BasketLayout {
  const [W, H, cl, cr, tw] = s
  const scale = boxH / H
  // цели пиксели — без процепи между частите
  const capL = Math.round(cl * scale)
  const capR = Math.round(cr * scale)
  const tile = Math.max(1, Math.round(tw * scale))
  const midNative = (W - cl - cr) * scale
  const extra = boxW - W * scale
  const n = extra > 0 && tile > 0 ? Math.round(extra / tile) : 0
  const nL = Math.floor(n / 2)
  const nR = n - nL
  const mid = Math.max(0, boxW - capL - capR - n * tile)
  return { scale, capL, capR, nL, nR, tile, mid, midStretch: midNative > 0 ? mid / midNative : 1 }
}
