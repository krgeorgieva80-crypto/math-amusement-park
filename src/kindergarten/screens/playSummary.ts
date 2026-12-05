export interface PlaySummary {
  /** Завършени задачи / мисии */
  done: string
  /** Успешни от първия опит */
  firstTry: string
  /** Използвани подсказки */
  hints: string
}

/** Кратко обобщение само на текущата игра (за раздела „За учителя“); нищо не се пази. */
export function playSummary({ done, total, unit, firstTry, hinted, hintsOn }: { done: string | null; total: number; unit: string; firstTry: number; hinted: number; hintsOn: boolean }): PlaySummary {
  return {
    done: done ?? `${total} ${unit}`,
    firstTry: `${firstTry} от ${total}`,
    hints: hintsOn ? (hinted ? `при ${hinted} ${hinted === 1 ? 'задача' : 'задачи'}` : 'не са били нужни') : 'изключени',
  }
}
