'use client'

import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  activityRule,
  addDays,
  challengeDays,
  dayKey,
  dayStreak,
  formatNumber,
  formatScore,
  fromKey,
  groupStatus,
  periodRange,
  ranking,
  reactionEmojis,
  scoringOf,
  teamRanking,
  verificationText,
  type Period,
  type RankRow,
  type RatsCheckin,
  type RatsGroup,
  type RatsMember,
  type RatsMessage,
  type RatsPerson,
  placeName,
  placeUrl,
  inviteParams,
} from '@/lib/rats/model'
import {
  addComment,
  createTeam,
  deleteComment,
  deleteMessage,
  deleteTeam,
  joinTeam,
  removeCheckin,
  restoreCheckin,
  sendMessage,
  toggleReaction,
} from '@/lib/rats/store'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { PersonTags } from './PersonTags'

/*
 * Pieces of Elevn Club used by the student app and by the panel. Colors come from the
 * app theme variables (--app-*): the student's dark or light theme in the app, and the
 * light one, which matches the admin, in the panel.
 */

export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-gold)]'
/** Text field without width or margin, for rows; `fieldClass` fills a labelled column. */
export const fieldBase = `min-h-11 rounded-xl border border-[var(--app-card-ring)] bg-[var(--app-card)] px-3 text-sm font-normal text-white placeholder:text-white/50 ${focusRing}`
export const fieldClass = `mt-1 block w-full ${fieldBase}`
export const panelClass =
  'rounded-2xl bg-[var(--app-card)] ring-1 ring-[var(--app-card-ring)] ring-inset'

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const shortDay = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const longDay = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
export const formatTime = (iso: string) => timeFormat.format(new Date(iso))
export const formatDay = (key: string) => shortDay.format(fromKey(key)).replace('.', '')
export const dayTitle = (key: string) => {
  const today = dayKey()
  if (key === today) return 'Hoje'
  if (key === addDays(today, -1)) return 'Ontem'
  const label = longDay.format(fromKey(key))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const buttonTones = {
  primary: '[background:var(--app-cta-bg)] text-[var(--app-cta-fg)] hover:brightness-110',
  secondary:
    'bg-[var(--app-card)] text-white ring-1 ring-[var(--app-card-ring)] ring-inset hover:bg-white/7',
  /** Only to confirm what can't be undone. */
  danger: 'bg-[var(--app-red)] text-[var(--app-on-gold)] hover:brightness-110',
  quiet: 'text-[var(--app-gold)] hover:bg-[var(--app-gold)]/8',
}
export function RatsButton({
  tone = 'primary',
  className,
  ...props
}: { tone?: keyof typeof buttonTones } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[background-color,filter] disabled:cursor-default disabled:opacity-45',
        buttonTones[tone],
        focusRing,
        className,
      )}
    />
  )
}

export function RatsAvatar({
  person,
  className = 'size-10 text-sm',
}: {
  person: Pick<RatsPerson, 'name' | 'avatar'>
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const initials = person.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
  return person.avatar && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={person.avatar}
      alt=""
      onError={() => setFailed(true)}
      className={cx('shrink-0 rounded-full object-cover', className)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cx(
        'grid shrink-0 place-items-center rounded-full bg-white/7 font-semibold text-white/80',
        className,
      )}
    >
      {initials}
    </span>
  )
}

/** Check-in or cover photo, with a quiet tile when the image can't load. */
export function RatsPhoto({
  src,
  alt = '',
  className,
}: {
  src: string
  alt?: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  if (!src || failed)
    return (
      <span className={cx('grid place-items-center bg-white/7 text-white/40', className)}>
        <Icon name="training" className="size-6" />
        {alt && <span className="sr-only">{alt}</span>}
      </span>
    )
  return (
    // Check-in photos are local data URLs here, not CMS media.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={cx('object-cover', className)}
    />
  )
}

export function Segments<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: { id: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-white/7 p-1"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={value === item.id}
          onClick={() => onChange(item.id)}
          className={cx(
            'min-h-9 cursor-pointer rounded-lg px-3 text-sm font-semibold',
            focusRing,
            value === item.id
              ? 'bg-white text-[var(--app-on-fg)]'
              : 'text-white/70 hover:text-white',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

/** Ranking shown by default: the whole challenge, or the club's current week. */
export const currentRange = (group: RatsGroup) =>
  group.kind === 'clube' ? periodRange('semana', dayKey(), group.weekStart) : undefined

/* ---------------------------------------------------------------- banner */

/** Leader, me and what is left, always on top of the feed. */
export function ScoreStrip({
  group,
  checkins,
  meId,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  meId?: string
}) {
  const status = groupStatus(group)
  const range = currentRange(group)
  const rows = ranking(group, checkins, range)
  const leaders = rows.filter((row) => row.rank === 1 && row.score > 0)
  const me = rows.find((row) => row.member.id === meId)
  const days = challengeDays(group)
  const today = dayKey()
  const left =
    status === 'em-breve'
      ? { label: 'Começa em', value: formatDay(group.start) }
      : status === 'encerrado'
        ? { label: 'Encerrado em', value: formatDay(group.end!) }
        : range
          ? { label: 'Semana até', value: formatDay(range.to) }
          : { label: 'Restam', value: `${days.left} ${days.left === 1 ? 'dia' : 'dias'}` }
  const teams = group.teamsEnabled ? teamRanking(group, rows) : []
  const myTeam = teams.find((row) => row.team.id === me?.member.teamId)

  return (
    <div className={cx(panelClass, 'text-sm')}>
      <dl className="grid grid-cols-3 divide-x divide-[var(--app-line)] py-3">
        <div className="min-w-0 px-3">
          <dt className="text-white/70">{status === 'encerrado' ? 'Campeão' : 'Líder'}</dt>
          <dd className="truncate font-semibold">
            {leaders.length === 0
              ? 'Ninguém'
              : leaders.length === 1
                ? leaders[0].member.name.split(' ')[0]
                : `Empate (${leaders.length})`}
          </dd>
          {leaders.length > 0 && (
            <dd className="text-white/70 tabular-nums">
              {formatScore(group.scoring, leaders[0].score)}
            </dd>
          )}
        </div>
        <div className="min-w-0 px-3">
          <dt className="text-white/70">{meId ? 'Você' : 'Check-ins hoje'}</dt>
          {me ? (
            <>
              <dd className="font-semibold tabular-nums">
                {me.score > 0 ? `${me.rank}º lugar` : 'Sem pontos'}
              </dd>
              <dd className="truncate text-white/70 tabular-nums">
                {formatScore(group.scoring, me.score)}
              </dd>
            </>
          ) : (
            <dd className="font-semibold tabular-nums">
              {
                checkins.filter(
                  (item) => item.groupId === group.id && item.date === today && !item.removed,
                ).length
              }
            </dd>
          )}
        </div>
        <div className="min-w-0 px-3">
          <dt className="text-white/70">{left.label}</dt>
          <dd className="font-semibold tabular-nums">{left.value}</dd>
          {status === 'ativo' && !range && (
            <dd className="text-white/70 tabular-nums">
              dia {days.day} de {days.total}
            </dd>
          )}
        </div>
      </dl>
      {meId && me && teams.length > 0 && (
        <p className="border-t border-[var(--app-line)] px-3 py-2">
          {myTeam ? (
            <>
              Sua equipe: <strong>{myTeam.team.name}</strong>,{' '}
              {formatScore(group.scoring, myTeam.score)} ({myTeam.rank}º)
            </>
          ) : (
            'Você ainda não está em uma equipe. Entre em uma pelo Ranking.'
          )}
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ feed */

export const newestFirst = (a: RatsCheckin, b: RatsCheckin) =>
  b.date.localeCompare(a.date) || b.at.localeCompare(a.at)

const memberOf = (group: RatsGroup, id: string): Pick<RatsPerson, 'name' | 'avatar'> =>
  group.members.find((item) => item.id === id) ??
  group.blocked.find((item) => item.id === id) ?? { name: 'Ex-participante', avatar: null }

export function CheckinList({
  group,
  checkins,
  credited,
  onOpen,
  showAuthor = true,
  empty,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  credited: Map<string, number>
  onOpen: (id: string) => void
  showAuthor?: boolean
  empty: ReactNode
}) {
  const [limit, setLimit] = useState(20)
  if (!checkins.length) return <>{empty}</>
  const visible = [...checkins].sort(newestFirst).slice(0, limit)
  const days = [...new Set(visible.map((item) => item.date))]
  return (
    <div className="space-y-5">
      {days.map((day) => (
        <section key={day} aria-label={dayTitle(day)}>
          <h3 className="mb-2 text-sm font-semibold text-white/70">{dayTitle(day)}</h3>
          <ul className={cx(panelClass, 'divide-y divide-[var(--app-line)] overflow-hidden')}>
            {visible
              .filter((item) => item.date === day)
              .map((item) => {
                const author = memberOf(group, item.memberId)
                const reactions = Object.entries(item.reactions)
                const total = reactions.reduce((sum, [, who]) => sum + who.length, 0)
                const score = credited.get(item.id) ?? 0
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      data-checkin={item.id}
                      onClick={() => onOpen(item.id)}
                      className={cx(
                        'flex w-full cursor-pointer items-center gap-3 p-3 text-left hover:bg-white/4',
                        focusRing,
                        '-outline-offset-2',
                      )}
                    >
                      <RatsPhoto src={item.photo} className="size-16 shrink-0 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 leading-5 font-semibold [overflow-wrap:anywhere]">
                          {item.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-sm text-white/70">
                          {showAuthor && (
                            <>
                              <RatsAvatar person={author} className="size-5 text-[9px]" />
                              <span className="truncate">{author.name}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="shrink-0 tabular-nums">{formatTime(item.at)}</span>
                        </span>
                        {showAuthor && <PersonTags personId={item.memberId} className="my-1" />}
                        {item.place && (
                          <span className="mt-0.5 flex items-center gap-1 text-sm text-white/70">
                            <Icon name="pin" className="size-4 shrink-0" />
                            <span className="truncate">{placeName(item.place)}</span>
                          </span>
                        )}
                        {item.removed ? (
                          <span className="mt-0.5 block text-sm font-medium text-[var(--app-red)]">
                            Removido pela equipe
                          </span>
                        ) : (
                          (total > 0 || item.comments.length > 0) && (
                            <span className="mt-0.5 block text-sm text-white/70">
                              {total > 0 &&
                                `${reactions.map(([emoji]) => emoji).join('')} ${total}`}
                              {total > 0 && item.comments.length > 0 && ' · '}
                              {item.comments.length > 0 &&
                                `${item.comments.length} ${item.comments.length === 1 ? 'comentário' : 'comentários'}`}
                            </span>
                          )
                        )}
                      </span>
                      {!item.removed && (
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                          +{formatScore(group.scoring, score)}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
      {checkins.length > limit && (
        <RatsButton tone="secondary" className="w-full" onClick={() => setLimit(limit + 20)}>
          Ver mais check-ins
        </RatsButton>
      )}
    </div>
  )
}

/* --------------------------------------------------------------- check-in */

const proofLabel = {
  camera: 'Foto da câmera',
  galeria: 'Foto da galeria',
  treino: 'Treino registrado no app',
}

export function CheckinDetail({
  group,
  checkin,
  score,
  viewer,
  canModerate,
  actions,
  onMember,
}: {
  group: RatsGroup
  checkin: RatsCheckin
  score: number
  viewer: RatsPerson
  canModerate: boolean
  actions?: ReactNode
  onMember?: (id: string) => void
}) {
  const [text, setText] = useState('')
  const author = memberOf(group, checkin.memberId)
  const metrics = [
    checkin.minutes && `${formatNumber(checkin.minutes)} min`,
    checkin.km && `${formatNumber(checkin.km)} km`,
    checkin.steps && `${formatNumber(checkin.steps)} passos`,
    checkin.kcal && `${formatNumber(checkin.kcal)} kcal`,
  ].filter(Boolean)
  const canTalk = canModerate || group.members.some((item) => item.id === viewer.id)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    addComment(checkin.id, viewer, text.trim())
    setText('')
  }

  return (
    <article className="space-y-4">
      <RatsPhoto
        src={checkin.photo}
        alt={`Foto do check-in de ${author.name}`}
        className="aspect-[4/3] w-full rounded-2xl"
      />
      <header>
        <h2 className="text-xl leading-7 font-bold [overflow-wrap:anywhere]">{checkin.title}</h2>
        <button
          type="button"
          disabled={!onMember || !group.members.some((item) => item.id === checkin.memberId)}
          onClick={() => onMember?.(checkin.memberId)}
          className={cx(
            'mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg text-left disabled:cursor-default',
            focusRing,
          )}
        >
          <RatsAvatar person={author} />
          <span className="text-sm">
            <span className="block font-semibold">{author.name}</span>
            <PersonTags personId={checkin.memberId} max={3} className="my-1" />
            <span className="block text-white/70">
              {dayTitle(checkin.date)}, postado às {formatTime(checkin.at)}
            </span>
          </span>
        </button>
        {checkin.note && (
          <p className="mt-2 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">
            {checkin.note}
          </p>
        )}
      </header>

      {checkin.removed && (
        <p className="rounded-xl bg-[var(--app-red)]/8 p-3 text-sm text-[var(--app-red)]">
          Removido pela equipe e fora do ranking. Motivo: {checkin.removed.reason}
        </p>
      )}

      <dl className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4 text-sm')}>
        {checkin.activities.map((log, index) => {
          const activity = group.activities.find((item) => item.id === log.activityId)
          return (
            <div key={index} className="flex justify-between gap-3 py-2.5">
              <dt>
                {activity ? `${activity.icon} ${activity.name}` : 'Atividade removida do grupo'}
              </dt>
              <dd className="tabular-nums">
                {[
                  log.minutes && `${formatNumber(log.minutes)} min`,
                  log.km && `${formatNumber(log.km)} km`,
                ]
                  .filter(Boolean)
                  .join(' · ') || '1 check-in'}
              </dd>
            </div>
          )
        })}
        {metrics.length > 0 && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt>Treino</dt>
            <dd className="tabular-nums">{metrics.join(' · ')}</dd>
          </div>
        )}
        {checkin.place && (
          <div className="flex justify-between gap-3 py-2.5">
            <dt>Local</dt>
            <dd className="min-w-0 text-right [overflow-wrap:anywhere]">
              {placeName(checkin.place)}
              {placeUrl(checkin.place) && (
                <a
                  href={placeUrl(checkin.place)!}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(
                    'ml-2 inline-block rounded font-semibold text-[var(--app-gold)] underline underline-offset-2',
                    focusRing,
                  )}
                >
                  Ver no mapa
                </a>
              )}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-3 py-2.5">
          <dt>Comprovação</dt>
          <dd>{proofLabel[checkin.proof]}</dd>
        </div>
        <div className="flex justify-between gap-3 py-2.5 font-semibold">
          <dt>Contou no ranking</dt>
          <dd className="tabular-nums">{formatScore(group.scoring, score)}</dd>
        </div>
      </dl>

      {actions}

      {!checkin.removed && canTalk && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Reações">
          {reactionEmojis.map((emoji) => {
            const who = checkin.reactions[emoji] ?? []
            const mine = who.includes(viewer.id)
            return (
              <button
                key={emoji}
                type="button"
                aria-pressed={mine}
                aria-label={`Reagir com ${emoji}${who.length ? `, ${who.length}` : ''}`}
                onClick={() => toggleReaction(checkin.id, emoji, viewer.id)}
                className={cx(
                  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full px-3 text-base ring-1 ring-inset',
                  focusRing,
                  mine
                    ? 'bg-[var(--app-gold)]/10 ring-[var(--app-gold)]'
                    : 'bg-[var(--app-card)] ring-[var(--app-card-ring)] hover:bg-white/7',
                )}
              >
                {emoji}
                {who.length > 0 && (
                  <span className="text-sm font-semibold tabular-nums">{who.length}</span>
                )}
              </button>
            )
          })}
        </div>
      )}

      <section aria-label="Comentários" className="space-y-3">
        <h3 className="text-sm font-semibold">
          Comentários{checkin.comments.length ? ` (${checkin.comments.length})` : ''}
        </h3>
        {checkin.comments.length > 0 && (
          <ul className="space-y-3">
            {checkin.comments.map((comment) => (
              <li key={comment.id} className="flex gap-2.5 text-sm">
                <RatsAvatar
                  person={{ ...memberOf(group, comment.memberId), name: comment.name }}
                  className="size-8 text-xs"
                />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <p>
                    <strong className="font-semibold">{comment.name}</strong>{' '}
                    <span className="text-white/70">{formatTime(comment.at)}</span>
                  </p>
                  <PersonTags personId={comment.memberId} className="my-0.5" />
                  <p>{comment.text}</p>
                </div>
                {(canModerate || comment.memberId === viewer.id) && (
                  <IconButton
                    icon="trash"
                    label={`Apagar comentário de ${comment.name}`}
                    onClick={() => deleteComment(checkin.id, comment.id)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {!checkin.removed && canTalk && (
          <form onSubmit={submit} className="flex gap-2">
            <input
              aria-label="Escreva um comentário"
              placeholder="Escreva um comentário"
              maxLength={300}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className={cx(fieldBase, 'w-full')}
            />
            <RatsButton type="submit" disabled={!text.trim()}>
              Enviar
            </RatsButton>
          </form>
        )}
      </section>
    </article>
  )
}

const removeReasons = [
  'A foto não comprova o treino',
  'Check-in repetido',
  'Dia ou duração errados',
  'Fora das regras do grupo',
]

/** Team and moderators: take a check-in out of the ranking with a reason, or bring it back. */
export function RemoveCheckin({ checkin }: { checkin: RatsCheckin }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(removeReasons[0])
  if (checkin.removed)
    return (
      <RatsButton tone="secondary" onClick={() => restoreCheckin(checkin.id)}>
        Devolver ao ranking
      </RatsButton>
    )
  if (!open)
    return (
      <RatsButton tone="quiet" className="px-2" onClick={() => setOpen(true)}>
        <Icon name="trash" className="size-4" /> Remover do ranking
      </RatsButton>
    )
  return (
    <form
      className={cx(panelClass, 'space-y-3 p-4')}
      onSubmit={(event) => {
        event.preventDefault()
        const other = String(new FormData(event.currentTarget).get('other') ?? '').trim()
        if (!reason && !other) return
        removeCheckin(checkin.id, reason || other)
        setOpen(false)
      }}
    >
      <label className="block text-sm font-medium">
        Motivo, que o aluno vai ver
        <select
          autoFocus
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className={fieldClass}
        >
          {removeReasons.map((item) => (
            <option key={item}>{item}</option>
          ))}
          <option value="">Outro motivo</option>
        </select>
      </label>
      {!reason && (
        <input
          name="other"
          aria-label="Escreva o motivo"
          placeholder="Escreva o motivo"
          required
          maxLength={120}
          className={fieldClass}
        />
      )}
      <div className="flex gap-2">
        <RatsButton type="submit">Remover do ranking</RatsButton>
        <RatsButton tone="secondary" onClick={() => setOpen(false)}>
          Cancelar
        </RatsButton>
      </div>
    </form>
  )
}

export function IconButton({
  icon,
  label,
  onClick,
}: {
  icon: string
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cx(
        'grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-white/60 hover:bg-white/7 hover:text-white',
        focusRing,
      )}
    >
      <Icon name={icon} className="size-4" />
    </button>
  )
}

/* --------------------------------------------------------------- ranking */

const periodNames: Record<Period, string> = { semana: 'Semana', mes: 'Mês', ano: 'Ano' }

export function RankingView({
  group,
  checkins,
  meId,
  canManage = false,
  onMember,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  meId?: string
  canManage?: boolean
  onMember: (id: string) => void
}) {
  const [mode, setMode] = useState<'pessoas' | 'equipes'>('pessoas')
  const [period, setPeriod] = useState<Period>('semana')
  const [offset, setOffset] = useState(0)
  const club = group.kind === 'clube'
  const today = dayKey()
  const range = club ? periodRange(period, today, group.weekStart, offset) : undefined
  const rows = ranking(group, checkins, range)
  const status = groupStatus(group)
  const closed = club ? offset < 0 : status === 'encerrado'
  const winners = closed ? rows.filter((row) => row.rank === 1 && row.score > 0) : []
  const hasPrevious =
    club && periodRange(period, today, group.weekStart, offset - 1).to >= group.start

  return (
    <div className="space-y-4">
      {group.teamsEnabled && (
        <Segments
          label="Tipo de ranking"
          value={mode}
          onChange={setMode}
          items={[
            { id: 'pessoas', label: 'Individual' },
            { id: 'equipes', label: 'Equipes' },
          ]}
        />
      )}
      {club && (
        <>
          <Segments
            label="Período do ranking"
            value={period}
            onChange={(next) => {
              setPeriod(next)
              setOffset(0)
            }}
            items={(['semana', 'mes', 'ano'] as const).map((id) => ({
              id,
              label: periodNames[id],
            }))}
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Período anterior"
              disabled={!hasPrevious}
              onClick={() => setOffset(offset - 1)}
              className={cx(
                'grid size-11 cursor-pointer place-items-center rounded-xl hover:bg-white/7 disabled:cursor-default disabled:opacity-30',
                focusRing,
              )}
            >
              <Icon name="arrowLeft" className="size-4" />
            </button>
            <p className="text-center text-sm font-semibold" aria-live="polite">
              {period === 'ano'
                ? range!.from.slice(0, 4)
                : `${formatDay(range!.from)} a ${formatDay(range!.to)}`}
              <span className="block font-normal text-white/70">
                {offset === 0 ? 'Em andamento' : 'Resultado final'}
              </span>
            </p>
            <button
              type="button"
              aria-label="Próximo período"
              disabled={offset === 0}
              onClick={() => setOffset(offset + 1)}
              className={cx(
                'grid size-11 cursor-pointer place-items-center rounded-xl hover:bg-white/7 disabled:cursor-default disabled:opacity-30',
                focusRing,
              )}
            >
              <Icon name="arrowRight" className="size-4" />
            </button>
          </div>
        </>
      )}

      {winners.length > 0 && mode === 'pessoas' && (
        <p className="rounded-xl bg-[var(--app-gold)]/8 p-3 text-sm">
          🏆 {winners.length === 1 ? 'Campeão' : 'Campeões'}:{' '}
          <strong>{winners.map((row) => row.member.name).join(', ')}</strong>
        </p>
      )}

      {mode === 'equipes' && group.teamsEnabled ? (
        <TeamList group={group} rows={rows} meId={meId} canManage={canManage} onMember={onMember} />
      ) : rows.length ? (
        <ol className={cx(panelClass, 'divide-y divide-[var(--app-line)] overflow-hidden')}>
          {rows.map((row) => (
            <li key={row.member.id}>
              <RankLine
                group={group}
                row={row}
                mine={row.member.id === meId}
                prize={!club ? group.prizes[row.rank - 1] : undefined}
                onClick={() => onMember(row.member.id)}
              />
            </li>
          ))}
        </ol>
      ) : (
        <Empty>Ninguém entrou neste grupo ainda.</Empty>
      )}
    </div>
  )
}

function RankLine({
  group,
  row,
  mine,
  prize,
  onClick,
}: {
  group: RatsGroup
  row: RankRow
  mine: boolean
  prize?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm hover:bg-white/4',
        focusRing,
        '-outline-offset-2',
        mine && 'bg-[var(--app-gold)]/8',
      )}
    >
      <span className="w-7 shrink-0 text-base font-bold tabular-nums">{row.rank}º</span>
      <RatsAvatar person={row.member} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {row.member.name}
          {mine && ' (você)'}
        </span>
        <PersonTags personId={row.member.id} className="my-0.5" />
        <span className="block truncate text-white/70">
          {row.score > 0 && prize
            ? prize
            : `${row.checkins} ${row.checkins === 1 ? 'check-in' : 'check-ins'}`}
        </span>
      </span>
      <strong className="shrink-0 font-semibold tabular-nums">
        {formatScore(group.scoring, row.score)}
      </strong>
    </button>
  )
}

function TeamList({
  group,
  rows,
  meId,
  canManage,
  onMember,
}: {
  group: RatsGroup
  rows: RankRow[]
  meId?: string
  canManage: boolean
  onMember: (id: string) => void
}) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const teams = teamRanking(group, rows)
  const me = rows.find((row) => row.member.id === meId)
  const withoutTeam = rows.filter(
    (row) => !group.teams.some((team) => team.id === row.member.teamId),
  )
  const canCreate = canManage || Boolean(me)

  return (
    <div className="space-y-3">
      {teams.map(({ team, members, score, rank }) => {
        const mine = me?.member.teamId === team.id
        return (
          <details key={team.id} open={mine || canManage} className={cx(panelClass, 'group')}>
            <summary
              className={cx(
                'flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-sm [&::-webkit-details-marker]:hidden',
                focusRing,
              )}
            >
              <span className="w-7 text-base font-bold tabular-nums">{rank}º</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{team.name}</span>
                <span className="block text-white/70">
                  {members.length} {members.length === 1 ? 'pessoa' : 'pessoas'}
                  {mine && ' · sua equipe'}
                </span>
              </span>
              <strong className="tabular-nums">{formatScore(group.scoring, score)}</strong>
              <Icon
                name="chevronRight"
                className="size-4 text-white/60 transition-transform group-open:rotate-90"
              />
            </summary>
            <div className="border-t border-[var(--app-line)] px-4 py-2">
              <ul>
                {members.map((row) => (
                  <li key={row.member.id} className="flex items-center gap-2.5 py-1 text-sm">
                    <button
                      type="button"
                      onClick={() => onMember(row.member.id)}
                      className={cx(
                        'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg text-left',
                        focusRing,
                      )}
                    >
                      <RatsAvatar person={row.member} className="size-8 text-xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{row.member.name}</span>
                        <PersonTags personId={row.member.id} />
                      </span>
                      <span className="tabular-nums">{formatScore(group.scoring, row.score)}</span>
                    </button>
                    {canManage && (
                      <IconButton
                        icon="close"
                        label={`Tirar ${row.member.name} da equipe`}
                        onClick={() => joinTeam(group.id, row.member.id, undefined)}
                      />
                    )}
                  </li>
                ))}
              </ul>
              {me && (
                <RatsButton
                  tone="quiet"
                  className="w-full"
                  onClick={() => joinTeam(group.id, me.member.id, mine ? undefined : team.id)}
                >
                  {mine ? 'Sair da equipe' : 'Entrar nesta equipe'}
                </RatsButton>
              )}
              {canManage && (
                <div className="flex flex-wrap items-center gap-2 py-2">
                  <select
                    aria-label={`Colocar alguém em ${team.name}`}
                    value=""
                    disabled={!withoutTeam.length}
                    onChange={(event) => joinTeam(group.id, event.target.value, team.id)}
                    className={cx(fieldBase, 'grow disabled:opacity-50')}
                  >
                    <option value="">
                      {withoutTeam.length ? 'Adicionar aluno à equipe' : 'Todos já têm equipe'}
                    </option>
                    {withoutTeam.map((row) => (
                      <option key={row.member.id} value={row.member.id}>
                        {row.member.name}
                      </option>
                    ))}
                  </select>
                  <RatsButton tone="quiet" onClick={() => deleteTeam(group.id, team.id)}>
                    Excluir equipe
                  </RatsButton>
                </div>
              )}
            </div>
          </details>
        )
      })}
      {!teams.length && <Empty>Nenhuma equipe criada ainda.</Empty>}
      {teams.length > 0 && withoutTeam.length > 0 && (
        <p className="text-sm text-white/70">
          Sem equipe: {withoutTeam.map((row) => row.member.name).join(', ')}
        </p>
      )}
      {canCreate &&
        (creating ? (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim()) return
              createTeam(group.id, name.trim(), canManage ? undefined : meId)
              setName('')
              setCreating(false)
            }}
          >
            <input
              autoFocus
              aria-label="Nome da equipe"
              placeholder="Nome da equipe"
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={cx(fieldBase, 'w-full')}
            />
            <RatsButton type="submit" disabled={!name.trim()}>
              Criar
            </RatsButton>
          </form>
        ) : (
          <RatsButton tone="secondary" className="w-full" onClick={() => setCreating(true)}>
            <Icon name="plus" className="size-4" /> Criar equipe
          </RatsButton>
        ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-white/25 px-4 py-8 text-center text-sm text-white/70">
      {children}
    </p>
  )
}

/* --------------------------------------------------------------- profile */

export function MemberProfile({
  group,
  member,
  checkins,
  credited,
  onOpen,
  tags,
}: {
  group: RatsGroup
  member: RatsMember
  checkins: RatsCheckin[]
  credited: Map<string, number>
  onOpen: (id: string) => void
  /** The panel replaces the read-only tags with the editor. */
  tags?: ReactNode
}) {
  const [offset, setOffset] = useState(0)
  const today = dayKey()
  const mine = checkins.filter(
    (item) => item.groupId === group.id && item.memberId === member.id && !item.removed,
  )
  const days = [...new Set(mine.map((item) => item.date))]
  const score = mine.reduce((sum, item) => sum + (credited.get(item.id) ?? 0), 0)
  const month = periodRange('mes', today, group.weekStart, offset)
  const first = fromKey(month.from)
  const blanks = (first.getDay() - group.weekStart + 7) % 7
  const length = fromKey(month.to).getDate()
  const weekdays = Array.from({ length: 7 }, (_, index) => 'DSTQQSS'[(index + group.weekStart) % 7])

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <RatsAvatar person={member} className="size-16 text-xl" />
        <div className="min-w-0">
          <h2 className="text-xl font-bold [overflow-wrap:anywhere]">{member.name}</h2>
          <p className="text-sm text-white/70">No grupo desde {formatDay(member.joinedOn)}</p>
          {!tags && <PersonTags personId={member.id} max={Infinity} className="mt-1.5" />}
        </div>
      </header>
      {tags}
      <dl
        className={cx(
          panelClass,
          'grid grid-cols-3 divide-x divide-[var(--app-line)] py-3 text-sm',
        )}
      >
        {[
          [
            group.kind === 'clube' ? 'Desde o início' : 'Pontuação',
            formatScore(group.scoring, Math.round(score * 100) / 100),
          ],
          ['Check-ins', String(mine.length)],
          [
            'Sequência',
            `${dayStreak(days, today)} ${dayStreak(days, today) === 1 ? 'dia' : 'dias'}`,
          ],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 px-3">
            <dt className="text-white/70">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <section className={cx(panelClass, 'p-4')} aria-label="Calendário de check-ins">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            aria-label="Mês anterior"
            disabled={addDays(month.from, -1) < group.start}
            onClick={() => setOffset(offset - 1)}
            className={cx(
              'grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-white/7 disabled:opacity-30',
              focusRing,
            )}
          >
            <Icon name="arrowLeft" className="size-4" />
          </button>
          <h3 className="text-sm font-semibold first-letter:uppercase">
            {new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(first)}
          </h3>
          <button
            type="button"
            aria-label="Próximo mês"
            disabled={offset === 0}
            onClick={() => setOffset(offset + 1)}
            className={cx(
              'grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-white/7 disabled:opacity-30',
              focusRing,
            )}
          >
            <Icon name="arrowRight" className="size-4" />
          </button>
        </div>
        <div className="mx-auto grid max-w-sm grid-cols-7 gap-1 text-center text-sm tabular-nums">
          {weekdays.map((label, index) => (
            <span key={index} aria-hidden="true" className="py-1 text-white/70">
              {label}
            </span>
          ))}
          {Array.from({ length: blanks }, (_, index) => (
            <span key={`blank-${index}`} />
          ))}
          {Array.from({ length }, (_, index) => {
            const key = addDays(month.from, index)
            const done = days.includes(key)
            return (
              <span
                key={key}
                aria-label={`${index + 1}${done ? ', com check-in' : ''}`}
                className={cx(
                  'mx-auto grid size-9 place-items-center rounded-full',
                  done
                    ? 'bg-[var(--app-gold)] font-semibold text-[var(--app-on-gold)]'
                    : key > today
                      ? 'text-white/40'
                      : 'text-white/80',
                  key === today && !done && 'ring-1 ring-[var(--app-gold)] ring-inset',
                )}
              >
                {index + 1}
              </span>
            )
          })}
        </div>
      </section>
      <CheckinList
        group={group}
        checkins={mine}
        credited={credited}
        onOpen={onOpen}
        showAuthor={false}
        empty={<Empty>Nenhum check-in ainda.</Empty>}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ chat */

export function ChatView({
  group,
  messages,
  viewer,
  canModerate,
  className,
  composerClassName,
}: {
  group: RatsGroup
  messages: RatsMessage[]
  viewer: RatsPerson
  canModerate: boolean
  className?: string
  composerClassName?: string
}) {
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  const list = messages
    .filter((item) => item.groupId === group.id)
    .sort((a, b) => a.at.localeCompare(b.at))
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [list.length])

  return (
    <section aria-label="Chat do grupo" className={className}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.length ? (
          <ul className="space-y-3 pb-3">
            {list.map((item, index) => {
              const mine = item.memberId === viewer.id
              const day = dayKey(new Date(item.at))
              const newDay = index === 0 || dayKey(new Date(list[index - 1].at)) !== day
              return (
                <li key={item.id}>
                  {newDay && (
                    <p className="py-2 text-center text-sm text-white/70">{dayTitle(day)}</p>
                  )}
                  <div className={cx('flex items-end gap-2', mine && 'flex-row-reverse')}>
                    {!mine && <RatsAvatar person={item} className="size-8 text-xs" />}
                    <div
                      className={cx(
                        'max-w-[78%] rounded-2xl px-3.5 py-2 text-sm [overflow-wrap:anywhere]',
                        mine
                          ? 'bg-[var(--app-gold)] text-[var(--app-on-gold)]'
                          : 'bg-[var(--app-card)] ring-1 ring-[var(--app-card-ring)] ring-inset',
                      )}
                    >
                      {!mine && (
                        <>
                          <p className="font-semibold">{item.name}</p>
                          <PersonTags personId={item.memberId} className="mt-0.5 mb-1" />
                        </>
                      )}
                      <p className="whitespace-pre-wrap">{item.text}</p>
                      <p
                        className={cx(
                          'text-right text-xs',
                          mine ? 'text-[var(--app-on-gold)]/85' : 'text-white/70',
                        )}
                      >
                        {formatTime(item.at)}
                      </p>
                    </div>
                    {(canModerate || mine) && (
                      <IconButton
                        icon="trash"
                        label="Apagar mensagem"
                        onClick={() => deleteMessage(item.id)}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty>Nenhuma mensagem ainda. Puxe o assunto!</Empty>
        )}
        <div ref={endRef} className="scroll-mb-44" />
      </div>
      <form
        className={cx('flex gap-2', composerClassName)}
        onSubmit={(event) => {
          event.preventDefault()
          if (!text.trim()) return
          sendMessage(group.id, viewer, text.trim())
          setText('')
        }}
      >
        <input
          aria-label="Mensagem para o grupo"
          placeholder="Mensagem para o grupo"
          maxLength={500}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={cx(fieldBase, 'w-full')}
        />
        <RatsButton type="submit" disabled={!text.trim()}>
          Enviar
        </RatsButton>
      </form>
    </section>
  )
}

/* ----------------------------------------------------------------- rules */

const weekdayNames = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export function limitsText(group: Pick<RatsGroup, 'limits' | 'scoring' | 'weekStart'>) {
  const { day, week, month, total } = group.limits
  return [
    day > 0 && `${formatScore(group.scoring, day)} por dia`,
    week > 0 &&
      `${formatScore(group.scoring, week)} por semana (recomeça ${group.weekStart === 0 || group.weekStart === 6 ? 'no' : 'na'} ${weekdayNames[group.weekStart]})`,
    month > 0 && `${formatScore(group.scoring, month)} por mês`,
    total > 0 && `${formatScore(group.scoring, total)} no total`,
  ].filter(Boolean) as string[]
}

/** Everything a student needs to know before posting: scoring, limits, proof and prizes. */
export function GroupRules({ group }: { group: RatsGroup }) {
  const mode = scoringOf(group.scoring)
  const limits = limitsText(group)
  const rules = group.rules.filter(Boolean)
  const prizes = group.prizes.filter(Boolean)
  return (
    <div className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4 text-sm leading-6')}>
      <section className="py-3">
        <h3 className="font-semibold">Pontuação: {mode.label}</h3>
        <p className="text-white/80">{mode.hint}</p>
        {group.scoring === 'pontos' && (
          <ul className="mt-2 space-y-1">
            {group.activities.map((activity) => (
              <li key={activity.id} className="flex justify-between gap-3">
                <span>
                  {activity.icon} {activity.name}
                </span>
                <span className="text-right">{activityRule(activity)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {limits.length > 0 && (
        <section className="py-3">
          <h3 className="font-semibold">Limite de pontos</h3>
          <p className="text-white/80">
            Até {limits.join(', ')}. Você pode postar mais, só não soma além disso.
          </p>
        </section>
      )}
      <section className="py-3">
        <h3 className="font-semibold">Como comprovar</h3>
        <p className="text-white/80">
          {verificationText(group.verification)}
          {group.poseOfDay && ' A foto precisa ter a pose do dia.'}
        </p>
      </section>
      {rules.length > 0 && (
        <section className="py-3">
          <h3 className="font-semibold">Regras do grupo</h3>
          <ul className="list-disc pl-5 text-white/80">
            {rules.map((rule, index) => (
              <li key={index}>{rule}</li>
            ))}
          </ul>
        </section>
      )}
      {prizes.length > 0 && (
        <section className="py-3">
          <h3 className="font-semibold">Prêmios</h3>
          <ol className="text-white/80">
            {group.prizes.map(
              (prize, index) =>
                prize && (
                  <li key={index}>
                    {index + 1}º lugar: {prize}
                  </li>
                ),
            )}
          </ol>
        </section>
      )}
    </div>
  )
}

/** Invite code with copy and WhatsApp. */
export function InviteBox({ group }: { group: RatsGroup }) {
  const [copied, setCopied] = useState<'codigo' | 'link' | 'erro' | null>(null)
  const [origin, setOrigin] = useState('')
  useEffect(() => setOrigin(window.location.origin), [])
  const link = `${origin}/aluno?${inviteParams[0]}=${group.code}`
  const message = `Entre no ${group.name} no app da Elevn: ${link} (código ${group.code})`
  const copy = async (what: 'codigo' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'codigo' ? group.code : link)
      setCopied(what)
    } catch {
      setCopied('erro')
    }
  }
  return (
    <div className={cx(panelClass, 'space-y-3 p-4 text-sm')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          Código do grupo
          <strong className="block text-2xl font-bold tracking-[0.12em] select-all">
            {group.code}
          </strong>
        </p>
        <RatsButton tone="secondary" onClick={() => copy('codigo')}>
          {copied === 'codigo' ? 'Copiado' : 'Copiar código'}
        </RatsButton>
      </div>
      <p className="text-white/80">
        {group.access === 'aberto'
          ? 'Quem tiver o link ou o código entra direto.'
          : 'Quem usar o link ou o código pede para entrar, e a equipe aprova.'}
      </p>
      <div className="grid gap-2">
        <RatsButton tone="secondary" onClick={() => copy('link')}>
          {copied === 'link' ? 'Copiado' : 'Copiar link'}
        </RatsButton>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className={cx(
            'inline-flex min-h-11 items-center justify-center rounded-xl [background:var(--app-cta-bg)] px-4 text-sm font-semibold text-[var(--app-cta-fg)] hover:brightness-110',
            focusRing,
          )}
        >
          Enviar no WhatsApp
        </a>
      </div>
      {copied === 'erro' && (
        <p role="alert">Não deu para copiar. Selecione o código acima e copie manualmente.</p>
      )}
    </div>
  )
}
