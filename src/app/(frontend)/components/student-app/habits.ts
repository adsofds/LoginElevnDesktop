import { cardioTypes, maxCardioMinutes, type CardioEntry } from '@/lib/cardio'
import { dietPlan } from '@/lib/demo-student-app'

/** What the student logged in one day. */
export type HabitDay = { water: number[]; meals: string[]; cardio: CardioEntry[] }
/** One entry per day, keyed by `localDay`. */
export type HabitLog = Record<string, HabitDay>

/** How a day went, for the calendar. The totals only exist on days with a log. */
export type HabitStatus = { water: boolean; diet: boolean; waterMl?: number; meals?: number }

/** Demo: the day starts with the first two meals already checked. */
export const newHabitDay = (): HabitDay => ({ water: [], meals: ['cafe', 'lanche1'], cardio: [] })

const isMinutes = (value: unknown) =>
  Number.isInteger(value) && Number(value) > 0 && Number(value) <= maxCardioMinutes

function isHabitDay(value: unknown): value is HabitDay {
  const day = value as HabitDay | null
  return (
    Array.isArray(day?.water) &&
    day.water.every((ml) => Number.isInteger(ml) && ml > 0 && ml <= 3000) &&
    Array.isArray(day.meals) &&
    Array.isArray(day.cardio) &&
    day.cardio.every(
      (entry) => cardioTypes.some((type) => type.id === entry?.type) && isMinutes(entry.minutes),
    )
  )
}

export function readHabits(key: string): HabitLog {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? 'null')
    if (!saved || typeof saved !== 'object') return {}
    return Object.fromEntries(Object.entries(saved).filter(([, day]) => isHabitDay(day)))
  } catch {
    return {}
  }
}

export function writeHabits(key: string, log: HabitLog) {
  try {
    window.localStorage.setItem(key, JSON.stringify(log))
  } catch {
    /* full or blocked storage: the log still works until the app closes */
  }
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

/** Monday to Sunday total, for the weekly cardio goal. */
export function weekCardioMinutes(log: HabitLog, day: string) {
  const [year, month, date] = day.split('-').map(Number)
  const current = new Date(year, month - 1, date)
  current.setDate(current.getDate() - ((current.getDay() + 6) % 7))
  let total = 0
  for (let index = 0; index < 7; index += 1) {
    for (const entry of log[localDay(current)]?.cardio ?? []) total += entry.minutes
    current.setDate(current.getDate() + 1)
  }
  return total
}

/** Water goal reached and every meal checked on that day. */
export function habitStatus(log: HabitLog, date: Date, today: Date): HabitStatus {
  const key = localDay(date)
  const isToday = key === localDay(today)
  const day = log[key] ?? (isToday ? newHabitDay() : undefined)
  if (day) {
    const waterMl = day.water.reduce((sum, ml) => sum + ml, 0)
    const meals = dietPlan.meals.filter((meal) => day.meals.includes(meal.id)).length
    return {
      water: waterMl >= dietPlan.waterTargetMl,
      diet: meals === dietPlan.meals.length,
      waterMl,
      meals,
    }
  }
  if (date > today) return { water: false, diet: false }
  // Demo history for the days before the student's own log.
  const seed = date.getDate() * 7 + date.getMonth() * 5
  return { water: seed % 10 < 6, diet: (seed + date.getDay() * 3) % 9 < 5 }
}

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })

export function formatMl(ml: number) {
  return ml < 1000 ? `${number.format(ml)} ml` : `${number.format(ml / 1000)} L`
}
