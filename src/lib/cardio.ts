/**
 * Kinds of cardio, in the order the app shows them. The ids are saved in the student's
 * log and are the ones the cardio templates should prescribe, so don't rename them.
 */
export const cardioTypes = [
  { id: 'esteira', label: 'Esteira' },
  { id: 'bike', label: 'Bike' },
  { id: 'escada', label: 'Escada' },
  { id: 'eliptico', label: 'Elíptico' },
  { id: 'caminhada', label: 'Caminhada' },
  { id: 'corrida', label: 'Corrida' },
  { id: 'remo', label: 'Remo' },
  { id: 'corda', label: 'Corda' },
  { id: 'natacao', label: 'Natação' },
  { id: 'outro', label: 'Outro' },
] as const

export type CardioType = (typeof cardioTypes)[number]['id']

export type CardioEntry = {
  id: string
  type: CardioType
  /** Only for `outro`: what the student did. */
  name?: string
  minutes: number
}

export const cardioLabel = (entry: Pick<CardioEntry, 'type' | 'name'>) =>
  (entry.type === 'outro' && entry.name) ||
  cardioTypes.find((item) => item.id === entry.type)!.label

/** Longest cardio accepted in one day: the day itself. */
export const maxCardioMinutes = 1440
