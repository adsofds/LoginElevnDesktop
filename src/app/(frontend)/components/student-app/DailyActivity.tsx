'use client'

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { cardioLabel, cardioTypes, maxCardioMinutes, type CardioType } from '@/lib/cardio'
import { dietPlan, studentProfile } from '@/lib/demo-student-app'
import { Icon } from '../ui/icons'
import { formatMl } from './habits'
import { useStudentApp } from './StudentApp'
import { GoldButton, PhoneSheet, SectionTitle } from './ui'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 })
const waterGoal = dietPlan.waterTargetMl
const cardioGoal = studentProfile.weeklyCardioTargetMinutes
const portions = [200, 250, 500]
const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-gold)]'
const field = `min-h-11 w-full rounded-xl border border-[var(--app-card-ring)] bg-[var(--app-card-2)] px-3 text-base ${focusRing}`

const cupOutline = 'M5 5h30l-4.2 38a4 4 0 0 1-4 3.6H13.2a4 4 0 0 1-4-3.6L5 5Z'

function WaterGlass({ fraction, className }: { fraction: number; className?: string }) {
  const clipId = useId()
  const fillHeight = Math.min(1, fraction) * 42
  return (
    <svg aria-hidden="true" viewBox="0 0 40 51" fill="none" className={className}>
      <defs>
        <clipPath id={clipId}>
          <path d={cupOutline} />
        </clipPath>
      </defs>
      <path d={cupOutline} fill="currentColor" fillOpacity=".09" />
      <g clipPath={`url(#${clipId})`}>
        <rect
          x="4"
          y="5"
          width="32"
          height={fillHeight}
          fill="currentColor"
          fillOpacity=".7"
          className="transition-[height,transform] duration-400 motion-reduce:transition-none"
          style={{ transform: `translateY(${42 - fillHeight}px)` }}
        />
      </g>
      <path d={cupOutline} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path
        d="M22 16h7m-6 8h5m-6 8h5"
        stroke="currentColor"
        strokeOpacity=".55"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function HabitCard({
  title,
  icon,
  action,
  onOpen,
  children,
}: {
  title: string
  icon: ReactNode
  action: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={`flex min-w-0 flex-col justify-between gap-2 rounded-[20px] bg-[var(--app-card)] p-3 text-left ring-1 ring-[var(--app-card-ring)] ring-inset hover:bg-[var(--app-card-2)] ${focusRing}`}
    >
      <span className="flex w-full items-center gap-1.5 text-sm font-semibold">
        {icon}
        <span className="flex-1">{title}</span>
        <span className="sr-only">{action}</span>
        <span
          aria-hidden="true"
          className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--app-card-2)] text-[var(--app-gold)]"
        >
          <Icon name="plus" className="size-3.5" />
        </span>
      </span>
      {children}
    </button>
  )
}

function Progress({ percent }: { percent: number }) {
  return (
    <span
      className="block h-1.5 w-full overflow-hidden rounded-full bg-[var(--app-card-2)]"
      aria-hidden="true"
    >
      <span
        className="block h-full rounded-full bg-[var(--app-gold)] transition-[width] duration-400 motion-reduce:transition-none"
        style={{ width: `${Math.min(100, percent)}%` }}
      />
    </span>
  )
}

export function DailyActivity() {
  const { waterEntries, weeklyCardioMinutes } = useStudentApp()
  const [sheet, setSheet] = useState<'water' | 'cardio' | null>(null)
  const total = waterEntries.reduce((sum, ml) => sum + ml, 0)
  const fraction = total / waterGoal
  const percent = Math.min(100, Math.floor(fraction * 100))
  const close = () => setSheet(null)

  return (
    <section className="mt-6" aria-label="Água de hoje e cardio da semana">
      <SectionTitle>Hábitos de hoje</SectionTitle>
      <div className="mx-5 grid grid-cols-2 gap-3">
        <HabitCard
          title="Água"
          action="Adicionar água"
          onOpen={() => setSheet('water')}
          icon={
            <svg
              aria-hidden="true"
              className="size-4 shrink-0 text-[var(--app-gold)]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M12 3c-2.5 3.7-6 7.7-6 11.5a6 6 0 0 0 12 0C18 10.7 14.5 6.7 12 3Z" />
            </svg>
          }
        >
          <span className="flex w-full items-center justify-between gap-1">
            <span className="min-w-0">
              <span className="block text-lg leading-6 font-semibold tabular-nums">
                {formatMl(total)}
              </span>
              <span className="block text-sm">Meta: {formatMl(waterGoal)}</span>
            </span>
            <WaterGlass fraction={fraction} className="w-7 shrink-0 text-[var(--app-gold)]" />
          </span>
          <Progress percent={percent} />
          {percent === 100 && <span className="sr-only">Meta atingida</span>}
        </HabitCard>
        <HabitCard
          title="Cardio"
          action="Registrar cardio"
          onOpen={() => setSheet('cardio')}
          icon={
            <svg
              aria-hidden="true"
              className="size-4 shrink-0 text-[var(--app-gold)]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12h5l3-7 4 14 3-7h5" />
            </svg>
          }
        >
          <span className="w-full">
            <span className="block text-lg leading-6 font-semibold tabular-nums">
              {number.format(weeklyCardioMinutes)} min
            </span>
            <span className="block text-sm">Meta semanal: {cardioGoal} min</span>
          </span>
          <Progress percent={(weeklyCardioMinutes / cardioGoal) * 100} />
        </HabitCard>
      </div>
      <PhoneSheet
        open={sheet !== null}
        title={sheet === 'water' ? 'Água de hoje' : 'Cardio de hoje'}
        onClose={close}
      >
        {sheet === 'water' ? (
          <WaterForm total={total} fraction={fraction} />
        ) : sheet === 'cardio' ? (
          <CardioForm />
        ) : null}
      </PhoneSheet>
    </section>
  )
}

function WaterForm({ total, fraction }: { total: number; fraction: number }) {
  const { addWater, undoWater, waterEntries } = useStudentApp()
  const [ml, setMl] = useState('')
  const [error, setError] = useState(false)
  const [feedback, setFeedback] = useState('')
  const id = useId()

  function add(amount: number) {
    addWater(amount)
    setMl('')
    setError(false)
    setFeedback(`${formatMl(amount)} adicionados.`)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = Number(ml)
    if (!/^\d+$/.test(ml) || amount < 1 || amount > 3000) {
      setError(true)
      return
    }
    add(amount)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-2xl bg-[var(--app-card-2)] p-4">
        <WaterGlass fraction={fraction} className="w-14 shrink-0 text-[var(--app-gold)]" />
        <div aria-live="polite">
          <p className="text-xl font-semibold tabular-nums">
            {formatMl(total)} de {formatMl(waterGoal)}
          </p>
          <p className="text-sm">
            {total >= waterGoal
              ? 'Meta diária atingida'
              : `Faltam ${formatMl(waterGoal - total)} para a meta`}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Porções rápidas">
        {portions.map((portion) => (
          <button
            key={portion}
            type="button"
            onClick={() => add(portion)}
            className={`min-h-11 rounded-xl bg-[var(--app-card-2)] px-1 text-sm font-semibold ${focusRing}`}
          >
            +{portion} ml
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate className="space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">
          Outra quantidade (ml)
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="Ex.: 350"
          value={ml}
          onChange={(event) => {
            setMl(event.target.value)
            setError(false)
          }}
          aria-invalid={error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={field}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-[var(--app-red)]">
            Informe de 1 a 3.000 ml.
          </p>
        )}
        <GoldButton type="submit" className={focusRing}>
          Adicionar água
        </GoldButton>
      </form>
      {waterEntries.length > 0 && (
        <button
          type="button"
          className={`min-h-11 w-full rounded-xl px-2 text-sm font-semibold ${focusRing}`}
          onClick={() => {
            undoWater()
            setFeedback('Último registro removido.')
          }}
        >
          Desfazer último registro ({formatMl(waterEntries[waterEntries.length - 1])})
        </button>
      )}
      <p className="sr-only" role="status">
        {feedback}
      </p>
    </div>
  )
}

function CardioForm() {
  const { cardioEntries, lastCardioType, weeklyCardioMinutes, addCardio, removeCardio } =
    useStudentApp()
  const [type, setType] = useState<CardioType | null>(lastCardioType)
  const [name, setName] = useState('')
  const [minutes, setMinutes] = useState('')
  const [error, setError] = useState<{ field: 'type' | 'minutes'; text: string } | null>(null)
  const [feedback, setFeedback] = useState('')
  const id = useId()
  const todayTotal = cardioEntries.reduce((sum, entry) => sum + entry.minutes, 0)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const amount = Number(minutes)
    if (!type) return setError({ field: 'type', text: 'Escolha o tipo de cardio.' })
    if (!/^\d+$/.test(minutes) || amount < 1)
      return setError({ field: 'minutes', text: 'Informe os minutos.' })
    if (todayTotal + amount > maxCardioMinutes)
      return setError({ field: 'minutes', text: 'O total passa das 24 horas do dia.' })
    const entry = { type, minutes: amount, name: (type === 'outro' && name.trim()) || undefined }
    addCardio(entry)
    setMinutes('')
    setName('')
    setError(null)
    setFeedback(`${cardioLabel(entry)}: ${amount} min adicionados.`)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm">
        Nesta semana:{' '}
        <strong>
          {weeklyCardioMinutes} / {cardioGoal} min
        </strong>{' '}
        · Segunda a domingo
      </p>
      {cardioEntries.length > 0 && (
        <ul
          aria-label="Cardio de hoje"
          className="divide-y divide-[var(--app-line)] rounded-2xl bg-[var(--app-card-2)] pl-4"
        >
          {cardioEntries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-semibold">{cardioLabel(entry)}</span>
              <span className="tabular-nums">{entry.minutes} min</span>
              <button
                type="button"
                aria-label={`Remover ${cardioLabel(entry)}, ${entry.minutes} min`}
                onClick={() => {
                  removeCardio(entry.id)
                  setFeedback(`${cardioLabel(entry)} removido.`)
                }}
                className={`grid size-11 shrink-0 place-items-center rounded-xl ${focusRing}`}
              >
                <Icon name="close" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <fieldset aria-describedby={error?.field === 'type' ? `${id}-error` : undefined}>
        <legend className="text-sm font-medium">Tipo de cardio</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {cardioTypes.map((item) => (
            <label
              key={item.id}
              className="flex min-h-11 cursor-pointer items-center rounded-xl bg-[var(--app-card-2)] px-3.5 text-sm font-semibold ring-1 ring-[var(--app-card-ring)] ring-inset has-checked:bg-white has-checked:text-[var(--app-on-fg)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--app-gold)]"
            >
              <input
                type="radio"
                name={`${id}-type`}
                className="sr-only"
                checked={type === item.id}
                onChange={() => {
                  setType(item.id)
                  setError(null)
                }}
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>
      {type === 'outro' && (
        <label className="block text-sm font-medium">
          Qual? (opcional)
          <input
            type="text"
            maxLength={30}
            placeholder="Ex.: Dança"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`mt-2 ${field}`}
          />
        </label>
      )}
      <div className="space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">
          Tempo (min)
        </label>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="Ex.: 30"
          value={minutes}
          onChange={(event) => {
            setMinutes(event.target.value)
            setError(null)
          }}
          aria-invalid={error?.field === 'minutes'}
          aria-describedby={error?.field === 'minutes' ? `${id}-error` : undefined}
          className={field}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-[var(--app-red)]">
            {error.text}
          </p>
        )}
      </div>
      <GoldButton type="submit" className={focusRing}>
        Adicionar cardio
      </GoldButton>
      <p className="sr-only" role="status">
        {feedback}
      </p>
    </form>
  )
}
