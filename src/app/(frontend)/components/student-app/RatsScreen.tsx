'use client'

import { useRef, useState, type FormEvent } from 'react'
import { studentProfile } from '@/lib/demo-student-app'
import { dateKey, defaultRatsSettings, initialRatsCommunities, ratsRanking, ratsScoreUnit, relativeDate, updateRatsDemo, useRatsDemo } from '@/lib/elevn-rats-demo'
import {
  initialChallenges, initialGymRatsFeed, initialGymRatsLeaderboard, ratsChallengeDates, ratsPostDates,
  type GymRatsChallenge, type GymRatsCheckinPost,
} from '../CreationWorkspace'
import { Icon } from '../ui/icons'
import { RatsCommunityWall } from '../club/RatsCommunities'
import { GoldButton, PhoneSheet } from './ui'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-gold)]'
const secondary = `min-h-11 rounded-md px-2 py-2 text-sm font-semibold ${focus}`
const field = `mt-1 min-h-11 w-full rounded-xl border border-[var(--app-card-ring)] bg-[var(--app-card-2)] px-3 text-sm text-white ${focus}`
const groupRow = `flex min-h-16 w-full items-center gap-3 rounded-xl px-4 py-3 text-left ${focus}`
const number = new Intl.NumberFormat('pt-BR')
const dateLabel = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })

function bounds(challenge: GymRatsChallenge) {
  const start = challenge.startIso ? dateKey(new Date(challenge.startIso)) : dateKey()
  const end = challenge.endIso ? dateKey(new Date(challenge.endIso)) : dateKey()
  return { start, end }
}

export function RatsScreen() {
  const demo = useRatsDemo()
  const challenges = (demo.challenges ?? initialChallenges).map(ratsChallengeDates)
  const communities = demo.communities ?? initialRatsCommunities
  const feed = (demo.feed ?? initialGymRatsFeed).map(ratsPostDates)
  const [selectedId, select] = useState<string | null>(null)
  const challenge = challenges.find((item) => item.id === selectedId)
  const community = communities.find((item) => item.id === selectedId)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const triggers = useRef(new Map<string, HTMLButtonElement>())
  const focusHeading = () => requestAnimationFrame(() => headingRef.current?.focus())
  const selectGroup = (id: string) => { select(id); focusHeading() }
  const backToGroups = () => {
    const id = selectedId
    select(null)
    requestAnimationFrame(() => ((id && triggers.current.get(id)) || headingRef.current)?.focus())
  }

  return (
    <div className="mx-auto max-w-xl px-5 pt-5">
      {challenge || community ? (
        <>
          <button type="button" className={`${secondary} mb-4 inline-flex items-center gap-2`} onClick={backToGroups}>
            <Icon name="arrowLeft" className="size-4" /> Elevn Rats
          </button>
          {community ? (
            <>
              <header className="mb-5 space-y-2">
                <h1 ref={headingRef} tabIndex={-1} className={`text-[1.65rem] leading-tight font-bold tracking-tight [overflow-wrap:anywhere] ${focus}`}>{community.name}</h1>
                {community.description && <p className="text-sm leading-6 [overflow-wrap:anywhere]">{community.description}</p>}
              </header>
              <RatsCommunityWall key={community.id} communityId={community.id} author={studentProfile.name} />
            </>
          ) : challenge && <RatsDetail key={challenge.id} challenge={challenge} feed={feed} joined={Boolean(demo.joined?.includes(challenge.id))} headingRef={headingRef} />}
        </>
      ) : (
        <>
          <header className="mb-4">
            <h1 ref={headingRef} tabIndex={-1} className={`text-3xl font-bold tracking-tight ${focus}`}>Elevn Rats</h1>
          </header>
          <h2 className="mb-2 text-base font-bold">Comunidades</h2>
          <ul className="mb-5 divide-y divide-[var(--app-line)] rounded-xl bg-[var(--app-card)]">
            {communities.map((item) => (
              <li key={item.id}>
                <button type="button"
                  ref={(node) => { if (node) triggers.current.set(item.id, node); else triggers.current.delete(item.id) }}
                  onClick={() => selectGroup(item.id)} className={groupRow}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{item.name}</span>
                    <span className="block text-sm text-white/80">Mural</span>
                  </span>
                  <Icon name="chevronRight" className="size-5 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
          <h2 className="mb-2 text-base font-bold">Desafios</h2>
          <ul className="divide-y divide-[var(--app-line)] rounded-xl bg-[var(--app-card)]">
            {challenges.map((item) => {
              const { start, end } = bounds(item)
              const today = dateKey()
              const status = end < today ? 'Encerrado' : start > today ? 'Em breve' : 'Em andamento'
              return (
                <li key={item.id}>
                  <button type="button" data-rats-id={item.id}
                    ref={(node) => { if (node) triggers.current.set(item.id, node); else triggers.current.delete(item.id) }}
                    onClick={() => selectGroup(item.id)}
                    className={groupRow}>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold [overflow-wrap:anywhere]">{item.title}</span>
                      <span className="block text-sm text-white/80">{demo.joined?.includes(item.id) ? 'Participando' : status}</span>
                    </span>
                    <Icon name="chevronRight" className="size-5 shrink-0" />
                  </button>
                </li>
              )
            })}
          </ul>
          {!challenges.length && <p className="text-sm">Ainda não há desafios para participar.</p>}
        </>
      )}
    </div>
  )
}

function RatsDetail({ challenge, feed, joined, headingRef }: {
  challenge: GymRatsChallenge
  feed: GymRatsCheckinPost[]
  joined: boolean
  headingRef: React.RefObject<HTMLHeadingElement | null>
}) {
  const [panel, setPanel] = useState<'join' | 'checkin' | null>(null)
  const [view, setView] = useState<'ranking' | 'feed'>('ranking')
  const [code, setCode] = useState('')
  const [wrongCode, setWrongCode] = useState(false)
  const settings = challenge.settings ?? defaultRatsSettings
  const { start, end } = bounds(challenge)
  const today = dateKey()
  const closed = end < today
  const active = start <= today && !closed
  const ranking = ratsRanking(challenge, feed, challenge.id === initialChallenges[0].id ? initialGymRatsLeaderboard : [])
  const posts = feed.filter((item) => item.challengeId === challenge.id && (item.status !== 'reprovado' || item.studentName === studentProfile.name))
  const unit = ratsScoreUnit(settings)
  const dayMs = 86_400_000
  const startMs = Date.parse(start)
  const total = Math.max(1, (Date.parse(end) - startMs) / dayMs + 1)
  const elapsed = Math.min(total, Math.max(0, (Date.parse(today) - startMs) / dayMs + 1))
  const prizes = [challenge.prizeFirst, challenge.prizeSecond, challenge.prizeThird]

  function join() {
    updateRatsDemo((current) => ({ ...current, joined: [...new Set([...(current.joined ?? []), challenge.id])] }))
    setPanel(null)
  }

  return (
    <>
      <header className="space-y-3">
        <h1 ref={headingRef} tabIndex={-1} className={`text-[1.65rem] leading-tight font-bold tracking-tight [overflow-wrap:anywhere] ${focus}`}>{challenge.title}</h1>
        <div className="space-y-1.5">
          <div role="progressbar" aria-label="Dias do desafio" aria-valuemin={0} aria-valuemax={total} aria-valuenow={elapsed}
            className="h-2.5 overflow-hidden rounded-sm bg-[#dededb]">
            <div className="h-full rounded-sm bg-[var(--app-gold)]" style={{ width: `${100 * elapsed / total}%` }} />
          </div>
          <p className="flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
            <span>Início: {dateLabel.format(new Date(`${start}T12:00`))}</span>
            <span>Fim: {dateLabel.format(new Date(`${end}T12:00`))}</span>
          </p>
        </div>
        {challenge.description && <p className="text-sm leading-6 [overflow-wrap:anywhere]">{challenge.description}</p>}
        {!joined && !closed && <GoldButton className={focus} onClick={() => settings.inviteCode ? setPanel('join') : join()}>Participar</GoldButton>}
        {joined && active && <GoldButton className={focus} onClick={() => setPanel('checkin')}>Fazer check-in</GoldButton>}
        {(challenge.rules.some(Boolean) || prizes.some(Boolean)) && (
          <details className="border-b border-[var(--app-line)]">
            <summary className={`min-h-11 cursor-pointer rounded py-3 text-sm font-semibold ${focus}`}>Regras e prêmios</summary>
            <ul className="list-disc space-y-1 pb-3 pl-5 text-sm [overflow-wrap:anywhere]">
              {challenge.rules.filter(Boolean).map((rule, index) => <li key={`rule-${index}`}>{rule}</li>)}
              {prizes.map((prize, index) => prize && <li key={`prize-${index}`}>{index + 1}º lugar: {prize}</li>)}
            </ul>
          </details>
        )}
      </header>
      <div className="mt-4 mb-3 flex gap-4 border-b border-[var(--app-line)]" role="group" aria-label="Conteúdo do desafio">
        {(['ranking', 'feed'] as const).map((item) => (
          <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}
            className={`${secondary} rounded-none border-b-2 ${view === item ? 'border-[var(--app-gold)] text-[var(--app-gold)]' : 'border-transparent'}`}>
            {item === 'ranking' ? 'Ranking' : 'Mural'}
          </button>
        ))}
      </div>
      <section aria-label={view === 'ranking' ? 'Ranking individual' : 'Mural de check-ins'} className="rounded-xl bg-[var(--app-card)] px-4">
        {view === 'ranking' ? (
          ranking.length ? <ol className="divide-y divide-[var(--app-line)]">
            {ranking.map((member, index) => (
              <li key={member.id} className="flex items-center gap-3 py-3 text-sm">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--app-card-2)] font-semibold">{member.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><strong className="block">{member.name}</strong>{number.format(member.points)} {unit}</span>
                <strong className="shrink-0 text-base tabular-nums">{index + 1}º</strong>
              </li>
            ))}
          </ol> : <p className="py-4 text-sm">O ranking aparece com os primeiros check-ins.</p>
        ) : (
          posts.length ? <ul className="divide-y divide-[var(--app-line)]">
            {posts.map((post) => (
              <li key={post.id} className="space-y-1 py-3 text-sm">
                <p className="font-semibold">{post.studentName} · {post.activityKind}</p>
                <p>{post.note || post.title}{post.minutes ? ` · ${post.minutes} min` : ''}</p>
                {post.photoUrl4x3 && <CheckinPhoto src={post.photoUrl4x3} />}
                {post.status === 'reprovado' && <p className="text-[var(--app-red)]">Reprovado: {post.rejectReason}</p>}
              </li>
            ))}
          </ul> : <p className="py-4 text-sm">Ainda não há check-ins neste desafio.</p>
        )}
      </section>
      <PhoneSheet open={panel !== null} onClose={() => setPanel(null)} title={panel === 'join' ? 'Entrar por convite' : 'Registrar check-in'}>
        {panel === 'join' && (
          <form className="space-y-3" onSubmit={(event) => {
            event.preventDefault()
            if (code.trim().toLowerCase() !== settings.inviteCode.toLowerCase()) setWrongCode(true)
            else join()
          }}>
            <label className="block text-sm">Código de convite
              <input className={field} required maxLength={24} value={code} onChange={(event) => { setCode(event.target.value); setWrongCode(false) }} />
            </label>
            {wrongCode && <p role="alert" className="text-sm text-[var(--app-red)]">O código não corresponde a este desafio.</p>}
            <GoldButton type="submit" className={focus}>Entrar</GoldButton>
          </form>
        )}
        {panel === 'checkin' && <RatsCheckinForm challenge={challenge} onSaved={() => { setView('feed'); setPanel(null) }} />}
      </PhoneSheet>
    </>
  )
}

function CheckinPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <p className="rounded-xl bg-[var(--app-card-2)] p-3">Foto indisponível</p>
  // Check-in previews can be local data URLs, not CMS media.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="Foto do check-in" onError={() => setFailed(true)} className="aspect-[4/3] w-full rounded-xl object-cover" />
}

function RatsCheckinForm({ challenge, onSaved }: { challenge: GymRatsChallenge; onSaved: () => void }) {
  const settings = challenge.settings ?? defaultRatsSettings
  const [activityId, setActivityId] = useState(challenge.activities[0]?.id ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const activity = challenge.activities.find((item) => item.id === activityId)
  const { start, end } = bounds(challenge)
  const earliest = [start, dateKey(relativeDate(-settings.backlogDays))].sort()[1]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const note = String(form.get('note') ?? '').trim()
    const activityDate = String(form.get('date') || dateKey())
    const minutes = Number(form.get('minutes') ?? 0)
    const file = form.get('photo')
    if (!activity || activityDate < earliest || activityDate > end || activityDate > dateKey()) {
      setError('Escolha uma atividade e uma data dentro do período permitido.')
      return
    }
    if (settings.scoring === 'minutes' && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) {
      setError('Informe a duração em minutos.')
      return
    }
    if (activity.requiresPhoto && !(file instanceof File && file.size)) {
      setError('Adicione uma foto para esta atividade.')
      return
    }
    setSaving(true)
    setError('')
    try {
      let photo = ''
      if (file instanceof File && file.size) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1_000_000) {
          setError('Use uma imagem JPG, PNG ou WebP de até 1 MB.')
          return
        }
        photo = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onerror = reject
          reader.onload = () => resolve(String(reader.result))
          reader.readAsDataURL(file)
        })
      }
      const post: GymRatsCheckinPost = {
        id: `rats-${crypto.randomUUID()}`, challengeId: challenge.id, studentName: studentProfile.name,
        studentAvatar: studentProfile.avatar, activityId, activityKind: activity.name, activityIcon: activity.icon,
        workoutOrMealTag: 'Check-in do aluno', pointsEarned: activity.points, title: activity.name, note,
        photoUrl4x3: photo, timeLabel: 'Agora', postedAtIso: new Date().toISOString(), activityDate,
        minutes, status: 'aprovado', cheersCount: 0, studentCheckin: true,
      }
      updateRatsDemo((current) => {
        const feed = current.feed ?? initialGymRatsFeed.map(ratsPostDates)
        const count = feed.filter((item) => item.studentCheckin && item.challengeId === challenge.id &&
          item.studentName === studentProfile.name && item.activityId === activityId &&
          item.activityDate === activityDate && item.status !== 'reprovado').length
        if (count >= activity.dailyLimit) throw new Error('daily-limit')
        return { ...current, feed: [post, ...feed] }
      })
      onSaved()
    } catch (error) {
      setError(error instanceof Error && error.message === 'daily-limit'
        ? 'Você já atingiu o limite diário de check-ins para esta atividade.'
        : 'Não foi possível ler a foto. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm">Atividade
        <select className={field} required value={activityId} onChange={(event) => setActivityId(event.target.value)}>
          {challenge.activities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {activity?.rule && <p className="text-sm">{activity.rule}</p>}
      {settings.backlogDays > 0 && (
        <label className="block text-sm">Data da atividade
          <input className={field} name="date" type="date" min={earliest} max={dateKey()} defaultValue={dateKey()} required />
        </label>
      )}
      {settings.scoring === 'minutes' && (
        <label className="block text-sm">Duração (min)
          <input className={field} name="minutes" type="number" min={1} max={1440} required />
        </label>
      )}
      <label className="block text-sm">Foto {activity?.requiresPhoto ? '(obrigatória)' : '(opcional)'}
        <input className={`${field} py-2`} name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      </label>
      <label className="block text-sm">Comentário (opcional)<textarea className={`${field} py-2`} rows={2} name="note" maxLength={300} /></label>
      {error && <p role="alert" className="text-sm text-[var(--app-red)]">{error}</p>}
      <GoldButton type="submit" disabled={saving} className={focus}>{saving ? 'Salvando…' : 'Salvar check-in'}</GoldButton>
    </form>
  )
}
