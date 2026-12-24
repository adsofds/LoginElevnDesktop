'use client'

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { studentProfile, workouts } from '@/lib/demo-student-app'
import {
  activityRule,
  checkinWindow,
  creditScores,
  dayKey,
  formatScore,
  photoInWindow,
  poseOf,
  verificationText,
  roundPoint,
  type CheckinActivity,
  type CheckinPlace,
  type RatsCheckin,
  type RatsGroup,
} from '@/lib/rats/model'
import { addCheckin } from '@/lib/rats/store'
import { fieldBase, fieldClass, focusRing, RatsButton, RatsPhoto } from '../rats/parts'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { useStudentApp } from './StudentApp'

type Proof = {
  kind: RatsCheckin['proof']
  photo: string
  takenAt: number
}
/** One activity being typed: metrics stay as text until posting. */
type ActivityInput = { key: string; activityId: string; amount: string }

const toNumber = (text: string) => {
  const value = Number(text.trim().replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** Shrinks the photo to fit the browser storage of the prototype (longest side 1000 px). */
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.naturalWidth * scale)
      canvas.height = Math.round(image.naturalHeight * scale)
      const context = canvas.getContext('2d')
      if (!context) return reject(new Error('canvas'))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.8))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image'))
    }
    image.src = url
  })
}

/**
 * New check-in, in GymRats' order: prove it first (photo or a workout logged in the app),
 * then title and details, then post. It can go to more than one group at once.
 */
export function RatsCheckinForm({
  group,
  groups,
  checkins,
  startWithWorkout,
  onPosted,
}: {
  group: RatsGroup
  /** Every group the student can post to right now, the current one included. */
  groups: RatsGroup[]
  checkins: RatsCheckin[]
  startWithWorkout: boolean
  onPosted: (message: string) => void
}) {
  const { lastFinished } = useStudentApp()
  const today = dayKey()
  const workout =
    lastFinished && dayKey(new Date(lastFinished.finishedAt)) === today
      ? {
          at: lastFinished.finishedAt,
          minutes: Math.max(1, Math.round(lastFinished.seconds / 60)),
          title: `Treino ${lastFinished.code}: ${workouts.find((item) => item.code === lastFinished.code)?.title ?? ''}`,
        }
      : null
  const workoutUsed = (target: RatsGroup) =>
    checkins.some(
      (item) =>
        item.groupId === target.id &&
        item.memberId === studentProfile.id &&
        item.workoutAt === workout?.at &&
        workout !== null,
    )
  const strengthActivity = (target: RatsGroup) =>
    target.activities.find((item) => /muscula|treino|for[cç]a/i.test(item.name))
  const workoutActivities = (target: RatsGroup): ActivityInput[] => {
    const activity = strengthActivity(target)
    return activity && workout && activity.basis !== 'km'
      ? [{ key: crypto.randomUUID(), activityId: activity.id, amount: String(workout.minutes) }]
      : []
  }
  const canUseWorkout = Boolean(workout && group.verification.workout && !workoutUsed(group))
  const begin = startWithWorkout && canUseWorkout

  const [proof, setProof] = useState<Proof | null>(
    begin ? { kind: 'treino', photo: '', takenAt: workout!.at } : null,
  )
  const [title, setTitle] = useState(begin ? workout!.title : '')
  const [note, setNote] = useState('')
  const [place, setPlace] = useState<CheckinPlace | null>(null)
  const [date, setDate] = useState(today)
  const [minutes, setMinutes] = useState(begin ? String(workout!.minutes) : '')
  const [km, setKm] = useState('')
  const [steps, setSteps] = useState('')
  const [kcal, setKcal] = useState('')
  const [activities, setActivities] = useState<Record<string, ActivityInput[]>>(() =>
    begin ? Object.fromEntries(groups.map((item) => [item.id, workoutActivities(item)])) : {},
  )
  const [extra, setExtra] = useState<string[]>([])
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const longest = (target: RatsGroup) =>
    Math.max(
      toNumber(minutes),
      ...(activities[target.id] ?? []).map((item) =>
        target.activities.find((activity) => activity.id === item.activityId)?.basis === 'minutos'
          ? toNumber(item.amount)
          : 0,
      ),
    )

  /** Why this check-in can't go to a group, following its verification rules. */
  const blockFor = (target: RatsGroup, candidate = proof): string | null => {
    const window = checkinWindow(target, today)
    if (!window) return 'Este grupo não está aberto para check-ins hoje.'
    if (!date || date < window.from || date > window.to)
      return target.verification.backlogDays === 0
        ? 'Este grupo só aceita check-in do próprio dia.'
        : 'Esta data está fora do que o grupo aceita.'
    if (!candidate) return null
    const { camera, gallery, workout: fromApp, mode } = target.verification
    if (candidate.kind === 'camera' && !camera) return 'Este grupo não aceita foto da câmera.'
    if (candidate.kind === 'galeria' && !gallery) return 'Este grupo não aceita foto da galeria.'
    if (candidate.kind === 'treino' && !fromApp) return 'Este grupo pede uma foto.'
    if (candidate.kind === 'treino' && workoutUsed(target))
      return 'Este treino já virou check-in neste grupo.'
    if (
      mode === 'rigorosa' &&
      candidate.kind === 'galeria' &&
      !photoInWindow(candidate.takenAt, longest(target))
    )
      return 'Neste grupo a foto da galeria precisa ter sido tirada durante o treino de hoje.'
    return null
  }

  /** Last places the student used, newest first. */
  const recentPlaces = checkins
    .filter((item) => item.memberId === studentProfile.id && item.place?.name)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((item) => item.place!)
    .filter((item, index, all) => all.findIndex((other) => other.name === item.name) === index)
    .slice(0, 3)

  const targets = groups.filter((item) => item.id === group.id || extra.includes(item.id))
  const window = checkinWindow(group, today)
  const pose = targets.some((item) => item.poseOfDay) ? poseOf(today) : null
  const needs = (scoring: RatsGroup['scoring']) => targets.some((item) => item.scoring === scoring)
  const general = targets.some((item) => item.scoring !== 'pontos')

  const logsFor = (target: RatsGroup): CheckinActivity[] =>
    target.scoring !== 'pontos'
      ? []
      : (activities[target.id] ?? []).flatMap((item) => {
          const activity = target.activities.find((other) => other.id === item.activityId)
          if (!activity) return []
          const amount = toNumber(item.amount) || undefined
          return [
            {
              activityId: activity.id,
              ...(activity.basis === 'km' ? { km: amount } : {}),
              ...(activity.basis === 'minutos' ? { minutes: amount } : {}),
            },
          ]
        })
  const draftFor = (target: RatsGroup) => ({
    groupId: target.id,
    memberId: studentProfile.id,
    title: title.trim(),
    note: note.trim(),
    place:
      place && (place.name.trim() || place.lat !== undefined)
        ? { ...place, name: place.name.trim() }
        : undefined,
    photo: proof?.photo ?? '',
    proof: proof?.kind ?? ('camera' as const),
    workoutAt: proof?.kind === 'treino' ? workout?.at : undefined,
    date,
    minutes: target.scoring === 'pontos' ? undefined : toNumber(minutes) || undefined,
    km: target.scoring === 'pontos' ? undefined : toNumber(km) || undefined,
    steps: target.scoring === 'passos' ? toNumber(steps) || undefined : undefined,
    kcal: target.scoring === 'calorias' ? toNumber(kcal) || undefined : undefined,
    activities: logsFor(target),
  })
  /** Points this check-in would add now, limits included. */
  const worth = (target: RatsGroup) =>
    creditScores(target, [
      ...checkins,
      {
        ...draftFor(target),
        id: 'rascunho',
        at: new Date().toISOString(),
        reactions: {},
        comments: [],
      },
    ]).get('rascunho') ?? 0

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>, kind: 'camera' | 'galeria') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setReading(true)
    setError('')
    try {
      const next: Proof = {
        kind,
        photo: await shrinkPhoto(file),
        takenAt: kind === 'camera' ? Date.now() : file.lastModified,
      }
      setProof(next)
      setExtra((current) =>
        current.filter(
          (id) =>
            !blockFor(
              groups.find((item) => item.id === id)!,
              next,
            ),
        ),
      )
    } catch {
      setError('Não foi possível abrir esta foto. Tente outra, em JPG ou PNG.')
    } finally {
      setReading(false)
    }
  }

  function applyWorkout() {
    if (!workout) return
    setError('')
    setDate(today)
    setProof({ kind: 'treino', photo: '', takenAt: workout.at })
    setTitle((current) => current || workout.title)
    setMinutes((current) => current || String(workout.minutes))
    setActivities((current) => ({
      ...Object.fromEntries(groups.map((item) => [item.id, workoutActivities(item)])),
      ...current,
    }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!proof) return setError('Escolha uma foto ou o treino do app.')
    if (!title.trim()) return setError('Dê um título para o check-in.')
    for (const target of targets) {
      const block = blockFor(target)
      if (block) return setError(targets.length > 1 ? `${target.name}: ${block}` : block)
      if (target.scoring === 'pontos') {
        const inputs = activities[target.id] ?? []
        if (!inputs.length)
          return setError(`Adicione pelo menos uma atividade para somar pontos em ${target.name}.`)
        const missing = inputs.find((item) => {
          const activity = target.activities.find((other) => other.id === item.activityId)
          return activity && activity.basis !== 'checkin' && !toNumber(item.amount)
        })
        if (missing) {
          const activity = target.activities.find((item) => item.id === missing.activityId)!
          return setError(
            `Informe ${activity.basis === 'km' ? 'a distância' : 'a duração'} de ${activity.name}.`,
          )
        }
      }
    }
    const earned = targets.map((target) => ({ target, score: worth(target) }))
    targets.forEach((target) => addCheckin(draftFor(target)))
    const scored = earned.filter((item) => item.score > 0)
    onPosted(
      scored.length
        ? `Check-in postado: ${scored
            .map(
              ({ target, score }) =>
                `+${formatScore(target.scoring, score)}${targets.length > 1 ? ` em ${target.name}` : ''}`,
            )
            .join(' e ')}.`
        : 'Check-in postado. Ele não somou pontos no ranking.',
    )
  }

  const inputs = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-proof="camera"
        onChange={(event) => pickPhoto(event, 'camera')}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-proof="galeria"
        onChange={(event) => pickPhoto(event, 'galeria')}
      />
    </>
  )
  const errorLine = error && (
    <p role="alert" className="text-sm font-medium text-[var(--app-red)]">
      {error}
    </p>
  )

  if (!proof) {
    const options = [
      {
        show: group.verification.camera,
        icon: 'photo',
        label: 'Tirar foto',
        hint: 'Abre a câmera do celular',
        run: () => cameraRef.current?.click(),
      },
      {
        show: group.verification.gallery,
        icon: 'dashboard',
        label: 'Escolher da galeria',
        hint:
          group.verification.mode === 'rigorosa'
            ? 'Só foto tirada durante o treino de hoje'
            : 'Uma foto que você já tirou',
        run: () => galleryRef.current?.click(),
      },
      {
        show: group.verification.workout,
        icon: 'training',
        label: 'Usar treino do app',
        hint: !workout
          ? 'Termine um treino hoje na aba Treino'
          : workoutUsed(group)
            ? 'O treino de hoje já virou check-in aqui'
            : `${workout.title} · ${workout.minutes} min, sem precisar de foto`,
        disabled: !canUseWorkout,
        run: applyWorkout,
      },
    ].filter((item) => item.show)
    return (
      <div className="space-y-3">
        {inputs}
        {pose && <PoseCard pose={pose} />}
        <p className="text-sm">Primeiro, comprove o treino:</p>
        <ul className="space-y-2">
          {options.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                disabled={item.disabled || reading}
                onClick={item.run}
                className={cx(
                  'flex min-h-16 w-full items-center gap-3 rounded-2xl bg-[var(--app-card-2)] px-4 py-3 text-left disabled:opacity-55',
                  focusRing,
                )}
              >
                <Icon name={item.icon} className="size-6 shrink-0 text-[var(--app-gold)]" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{item.label}</span>
                  <span className="block text-white/80">{item.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {reading && <p role="status">Abrindo a foto…</p>}
        {errorLine}
        <p className="text-sm text-white/70">{verificationText(group.verification)}</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} onChange={() => setError('')} noValidate className="space-y-4">
      {inputs}
      {proof.kind === 'treino' ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--app-card-2)] p-3 text-sm">
          <Icon name="training" className="size-6 text-[var(--app-gold)]" />
          <p className="min-w-0 flex-1">
            <strong className="block">Treino registrado no app</strong>
            {workout?.title} · {workout?.minutes} min
          </p>
          <RatsButton tone="quiet" className="px-2" onClick={() => setProof(null)}>
            Trocar
          </RatsButton>
        </div>
      ) : (
        <div className="relative">
          <RatsPhoto
            src={proof.photo}
            alt="Foto escolhida"
            className="aspect-[4/3] w-full rounded-2xl"
          />
          <RatsButton
            tone="secondary"
            className="absolute right-2 bottom-2"
            onClick={() => setProof(null)}
          >
            Trocar foto
          </RatsButton>
        </div>
      )}
      {pose && proof.kind !== 'treino' && <PoseCard pose={pose} />}

      <label className="block text-sm font-medium">
        Título
        <input
          className={fieldClass}
          maxLength={60}
          value={title}
          placeholder="Ex.: Corrida no parque"
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="block text-sm font-medium">
        Descrição (opcional)
        <textarea
          className={cx(fieldClass, 'resize-none py-2.5')}
          rows={2}
          maxLength={300}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      <PlaceField value={place} onChange={setPlace} recent={recentPlaces} />

      {window && window.from < window.to && proof.kind !== 'treino' && (
        <label className="block text-sm font-medium">
          Dia do treino
          <input
            type="date"
            className={fieldClass}
            min={window.from}
            max={window.to}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      )}

      {general && (
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label={needs('minutos') ? 'Duração (min)' : 'Duração (min, opcional)'}
            value={minutes}
            onChange={setMinutes}
          />
          <NumberField
            label={needs('distancia') ? 'Distância (km)' : 'Distância (km, opcional)'}
            value={km}
            onChange={setKm}
          />
          {needs('passos') && <NumberField label="Passos" value={steps} onChange={setSteps} />}
          {needs('calorias') && (
            <NumberField label="Calorias (kcal)" value={kcal} onChange={setKcal} />
          )}
        </div>
      )}

      {targets
        .filter((target) => target.scoring === 'pontos')
        .map((target) => (
          <ActivityPicker
            key={target.id}
            group={target}
            title={targets.length > 1 ? `Atividades em ${target.name}` : 'Atividades'}
            value={activities[target.id] ?? []}
            onChange={(next) => setActivities((current) => ({ ...current, [target.id]: next }))}
          />
        ))}

      {groups.length > 1 && (
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Postar também em</legend>
          {groups
            .filter((item) => item.id !== group.id)
            .map((item) => {
              const block = blockFor(item)
              return (
                <label key={item.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="size-5 accent-[var(--app-gold)]"
                    checked={extra.includes(item.id)}
                    disabled={Boolean(block) && !extra.includes(item.id)}
                    onChange={(event) =>
                      setExtra((current) =>
                        event.target.checked
                          ? [...current, item.id]
                          : current.filter((id) => id !== item.id),
                      )
                    }
                  />
                  <span>
                    {item.name}
                    {block && <span className="block text-white/70">{block}</span>}
                  </span>
                </label>
              )
            })}
        </fieldset>
      )}

      <ul className="rounded-xl bg-[var(--app-card-2)] px-3 py-2 text-sm" aria-live="polite">
        {targets.map((target) => (
          <li key={target.id} className="flex justify-between gap-3 py-0.5">
            <span className="min-w-0 truncate">
              {targets.length > 1 ? target.name : 'Vai somar no ranking'}
            </span>
            <strong className="shrink-0 tabular-nums">
              +{formatScore(target.scoring, worth(target))}
            </strong>
          </li>
        ))}
      </ul>
      {errorLine}
      <RatsButton type="submit" className="min-h-13 w-full text-base">
        Postar
      </RatsButton>
    </form>
  )
}

/** Optional place: a name, the phone's position (only when the student asks), or both. */
function PlaceField({
  value,
  onChange,
  recent,
}: {
  value: CheckinPlace | null
  onChange: (value: CheckinPlace | null) => void
  recent: CheckinPlace[]
}) {
  const [status, setStatus] = useState<'parado' | 'buscando' | 'negado' | 'falhou'>('parado')
  // Typing goes on while the phone looks for the position: read the latest value then.
  const latest = useRef(value)
  latest.current = value
  if (!value)
    return (
      <RatsButton
        tone="secondary"
        className="w-full"
        onClick={() => {
          setStatus('parado')
          onChange({ name: '' })
        }}
      >
        <Icon name="pin" className="size-5" /> Adicionar localização
      </RatsButton>
    )

  const located = value.lat !== undefined
  const locate = () => {
    if (!navigator.geolocation) return setStatus('falhou')
    setStatus('buscando')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setStatus('parado')
        // Removed while searching: leave it out.
        if (latest.current)
          onChange({
            ...latest.current,
            lat: roundPoint(coords.latitude),
            lng: roundPoint(coords.longitude),
          })
      },
      (problem) => setStatus(problem.code === problem.PERMISSION_DENIED ? 'negado' : 'falhou'),
      { timeout: 15000, maximumAge: 300000 },
    )
  }
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Localização</legend>
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium">
          Local
          <input
            className={fieldClass}
            maxLength={60}
            value={value.name}
            placeholder="Ex.: Academia, parque, praia"
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
        </label>
        <button
          type="button"
          aria-label="Tirar localização"
          onClick={() => onChange(null)}
          className={cx('grid size-11 shrink-0 place-items-center rounded-xl', focusRing)}
        >
          <Icon name="close" className="size-4" />
        </button>
      </div>
      {!value.name && recent.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Locais recentes">
          {recent.map((item) => (
            <RatsButton
              key={item.name}
              tone="secondary"
              className="px-3"
              onClick={() => onChange(item)}
            >
              {item.name}
            </RatsButton>
          ))}
        </div>
      )}
      {located ? (
        <p className="flex items-center gap-2 text-sm" role="status">
          <Icon name="check" className="size-4 shrink-0 text-[var(--app-gold)]" />
          <span className="flex-1">Ponto aproximado marcado no mapa</span>
          <RatsButton tone="quiet" className="px-2" onClick={() => onChange({ name: value.name })}>
            Tirar ponto
          </RatsButton>
        </p>
      ) : (
        <RatsButton
          tone="quiet"
          className="-ml-2 px-2"
          disabled={status === 'buscando'}
          onClick={locate}
        >
          <Icon name="pin" className="size-5" />
          {status === 'buscando' ? 'Buscando sua localização…' : 'Usar minha localização'}
        </RatsButton>
      )}
      {(status === 'negado' || status === 'falhou') && !located && (
        <p role="alert" className="text-sm text-[var(--app-red)]">
          {status === 'negado'
            ? 'O navegador bloqueou a localização. Libere o acesso ou digite o nome do lugar.'
            : 'Não foi possível achar sua localização. Digite o nome do lugar.'}
        </p>
      )}
      <p className="text-sm text-white/70">Quem está no grupo vê o local.</p>
    </fieldset>
  )
}

function PoseCard({ pose }: { pose: { emoji: string; name: string } }) {
  return (
    <p className="flex items-center gap-3 rounded-2xl bg-[var(--app-gold)]/8 p-3 text-sm">
      <span className="text-3xl" aria-hidden="true">
        {pose.emoji}
      </span>
      <span>
        <strong className="block">Pose do dia</strong>
        {pose.name} e apareça assim na foto.
      </span>
    </p>
  )
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex flex-col justify-end text-sm font-medium">
      {label}
      <input
        inputMode="decimal"
        maxLength={7}
        className={fieldClass}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ''))}
      />
    </label>
  )
}

function ActivityPicker({
  group,
  title,
  value,
  onChange,
}: {
  group: RatsGroup
  title: string
  value: ActivityInput[]
  onChange: (value: ActivityInput[]) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title}</legend>
      {value.map((item) => {
        const activity = group.activities.find((other) => other.id === item.activityId)
        if (!activity) return null
        return (
          <div
            key={item.key}
            className="flex items-center gap-2 rounded-xl bg-[var(--app-card-2)] py-2 pr-1 pl-3 text-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">
                {activity.icon} {activity.name}
              </span>
              <span className="block text-white/80">{activityRule(activity)}</span>
            </span>
            {activity.basis !== 'checkin' && (
              <label className="flex items-center gap-1.5">
                <span className="sr-only">
                  {activity.basis === 'km' ? 'Distância' : 'Duração'} de {activity.name}
                </span>
                <input
                  inputMode="decimal"
                  maxLength={6}
                  value={item.amount}
                  onChange={(event) =>
                    onChange(
                      value.map((other) =>
                        other.key === item.key
                          ? { ...other, amount: event.target.value.replace(/[^\d.,]/g, '') }
                          : other,
                      ),
                    )
                  }
                  className={cx(fieldBase, 'w-18 text-right')}
                />
                {activity.basis === 'km' ? 'km' : 'min'}
              </label>
            )}
            <button
              type="button"
              aria-label={`Tirar ${activity.name}`}
              onClick={() => onChange(value.filter((other) => other.key !== item.key))}
              className={cx('grid size-10 shrink-0 place-items-center rounded-lg', focusRing)}
            >
              <Icon name="close" className="size-4" />
            </button>
          </div>
        )
      })}
      <select
        aria-label="Adicionar atividade"
        value=""
        onChange={(event) =>
          event.target.value &&
          onChange([
            ...value,
            { key: crypto.randomUUID(), activityId: event.target.value, amount: '' },
          ])
        }
        className={cx(fieldBase, 'w-full font-semibold')}
      >
        <option value="">+ Adicionar atividade</option>
        {group.activities.map((activity) => (
          <option key={activity.id} value={activity.id}>
            {activity.icon} {activity.name} ({activityRule(activity)})
          </option>
        ))}
      </select>
    </fieldset>
  )
}
