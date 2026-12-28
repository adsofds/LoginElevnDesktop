import { cx } from '../ui/cx'
import type { HabitStatus } from './habits'
import { ElevnMark } from './ui'

/** Solid glyphs, drawn to be read at 8 px. */
export function HabitGlyph({ kind, className }: { kind: 'water' | 'diet'; className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={className} fill="currentColor">
      {kind === 'water' ? (
        <path d="M6 .8C4.5 3 2.2 5.2 2.2 7.5a3.8 3.8 0 0 0 7.6 0C9.8 5.2 7.5 3 6 .8Z" />
      ) : (
        <path d="M1.6 1h1v3h.7V1h1v3H5V1h1v3.6c0 .9-.6 1.6-1.4 1.8V11H3V6.4C2.2 6.2 1.6 5.5 1.6 4.6V1ZM9.8 1v10H8.3V7.4H7.1V4.2C7.1 2.4 8.2 1.2 9.8 1Z" />
      )}
    </svg>
  )
}

/** "treinou, bateu a água, completou a dieta" */
export function dayMarkLabel(trained: boolean, habits: HabitStatus) {
  return [
    trained && 'treinou',
    habits.water && 'bateu a meta de água',
    habits.diet && 'completou a dieta',
  ]
    .filter(Boolean)
    .join(', ')
}

/**
 * A day of the calendar: filled when the student trained. The water goal and the diet are
 * two tiny glyphs under the number, with no background, to keep the month calm.
 */
export function DayMark({
  day,
  trained,
  habits,
  isToday,
  future,
  selected,
  className,
}: {
  day: number
  trained: boolean
  habits: HabitStatus
  isToday: boolean
  future: boolean
  selected?: boolean
  className?: string
}) {
  return (
    <span
      className={cx(
        'relative grid place-items-center rounded-full font-semibold tabular-nums transition-colors',
        trained
          ? 'bg-[var(--app-gold)] text-[var(--app-on-gold)]'
          : future
            ? 'text-white/25'
            : 'text-white/80',
        isToday && !trained && 'ring-2 ring-[var(--app-gold)] ring-inset',
        selected && 'outline-2 outline-offset-1 outline-white/70 outline-solid',
        className,
      )}
    >
      {trained ? <ElevnMark className="w-[60%]" /> : day}
      {(habits.water || habits.diet) && (
        <span className="absolute inset-x-0 top-full mt-1 flex self-start justify-center gap-[3px] text-[var(--app-gold)]">
          {habits.water && <HabitGlyph kind="water" className="size-2" />}
          {habits.diet && <HabitGlyph kind="diet" className="size-2" />}
        </span>
      )}
    </span>
  )
}
