'use client'

import { useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { studentProfile } from '@/lib/demo-student-app'
import {
  checkinWindow,
  creditScores,
  groupStatus,
  type RatsGroup,
  inviteParams,
} from '@/lib/rats/model'
import {
  cancelRequest,
  deleteCheckin,
  findGroupByCode,
  joinGroup,
  removeMember,
  useRats,
} from '@/lib/rats/store'
import {
  ChatView,
  CheckinDetail,
  CheckinList,
  Empty,
  fieldBase,
  focusRing,
  formatDay,
  GroupRules,
  InviteBox,
  MemberProfile,
  panelClass,
  RankingView,
  RatsAvatar,
  RatsButton,
  RatsPhoto,
  RemoveCheckin,
  ScoreStrip,
} from '../rats/parts'
import { PersonTags } from '../rats/PersonTags'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { RatsCheckinForm } from './RatsCheckinForm'
import { useStudentApp } from './StudentApp'
import { PhoneSheet, SheetHostContext } from './ui'

type View = 'feed' | 'ranking' | 'chat' | 'detalhes'
type Page = { type: 'checkin' | 'aluno'; id: string }

const GROUP_KEY = 'elevn-rats-grupo'
const inGroup = (group: RatsGroup) =>
  group.members.some((member) => member.id === studentProfile.id)

const statusText = (group: RatsGroup) => {
  const status = groupStatus(group)
  if (status === 'em-breve') return `Começa em ${formatDay(group.start)}`
  if (status === 'encerrado') return `Encerrado em ${formatDay(group.end!)}`
  return group.kind === 'clube' ? 'Clube' : `Até ${formatDay(group.end!)}`
}

/** Elevn Club in the app: opens on the student's group feed, like GymRats. */
export function RatsScreen() {
  const data = useRats()
  const { avatar, ratsCheckin, clearRatsCheckin, session } = useStudentApp()
  const me = {
    id: studentProfile.id,
    name: studentProfile.name,
    // Uploaded photos are data URLs: too heavy to copy into every message.
    avatar: avatar?.startsWith('data:') ? studentProfile.avatar : avatar,
  }
  const host = useContext(SheetHostContext)
  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef(0)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [view, setView] = useState<View>('feed')
  const [pages, setPages] = useState<Page[]>([])
  const [sheet, setSheet] = useState<'grupos' | 'checkin' | 'sair' | 'apagar' | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    try {
      setChosenId(window.sessionStorage.getItem(GROUP_KEY))
    } catch {
      /* no storage: opens on the first group */
    }
    // Invite link: /aluno?club=CODIGO
    const url = new URL(window.location.href)
    const code = inviteParams.map((name) => url.searchParams.get(name)).find(Boolean)
    if (!code) return
    inviteParams.forEach((name) => url.searchParams.delete(name))
    window.history.replaceState(window.history.state, '', url)
    const invited = findGroupByCode(code)
    if (!invited) setNotice('Este convite não é mais válido. Peça um novo para a equipe.')
    else if (inGroup(invited)) setChosenId(invited.id)
    else setPreviewId(invited.id)
  }, [])

  const groups = data?.groups ?? []
  const checkins = data?.checkins ?? []
  const mine = groups.filter(inGroup)
  const order = { ativo: 0, 'em-breve': 1, encerrado: 2 }
  const sorted = [...mine].sort(
    (a, b) =>
      order[groupStatus(a)] - order[groupStatus(b)] ||
      Number(a.kind === 'clube') - Number(b.kind === 'clube'),
  )
  const group = mine.find((item) => item.id === chosenId) ?? sorted[0]
  const preview = groups.find((item) => item.id === previewId)
  const openGroups = sorted.filter((item) => checkinWindow(item))
  const page = pages[pages.length - 1]

  // "Fazer check-in" at the end of a workout lands here with the form open.
  const canPost = Boolean(group && checkinWindow(group))
  const fallbackId = openGroups[0]?.id
  const [fromWorkout, setFromWorkout] = useState(false)
  useEffect(() => {
    if (!ratsCheckin || !data) return
    clearRatsCheckin()
    if (!canPost && !fallbackId) return
    if (!canPost) setChosenId(fallbackId)
    setFromWorkout(true)
    setSheet('checkin')
  }, [ratsCheckin, clearRatsCheckin, data, canPost, fallbackId])

  if (!data) return null

  const scroller = () => rootRef.current?.closest('main')
  const scrollTo = (top: number) =>
    requestAnimationFrame(() => scroller()?.scrollTo({ top, behavior: 'instant' }))
  const openPage = (next: Page) => {
    if (!pages.length) scrollRef.current = scroller()?.scrollTop ?? 0
    setPages([...pages, next])
    scrollTo(0)
  }
  const back = () => {
    setPages(pages.slice(0, -1))
    scrollTo(pages.length === 1 ? scrollRef.current : 0)
  }
  const chooseGroup = (id: string) => {
    setChosenId(id)
    setNotice('')
    try {
      window.sessionStorage.setItem(GROUP_KEY, id)
    } catch {
      /* choice kept only in memory */
    }
    setPages([])
    setView('feed')
    setSheet(null)
    setPreviewId(null)
    scrollTo(0)
  }
  const join = (target: RatsGroup) => {
    const result = joinGroup(target.id, me)
    if (result === 'entrou' || result === 'ja-participa') {
      chooseGroup(target.id)
      setNotice(`Você entrou em ${target.name}.`)
    } else if (result === 'bloqueado') {
      setPreviewId(null)
      setSheet(null)
      setNotice('Você não pode entrar neste grupo. Fale com a equipe.')
    }
  }

  const checkin = page?.type === 'checkin' ? checkins.find((item) => item.id === page.id) : null
  const member = page?.type === 'aluno' ? group?.members.find((item) => item.id === page.id) : null
  const moderator =
    group?.members.some((item) => item.id === me.id && item.role === 'moderador') ?? false
  const credited = group ? creditScores(group, checkins) : new Map<string, number>()

  let content: ReactNode
  if (!group) {
    content = (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Elevn Club</h1>
        <p className="mt-2 mb-6 text-sm leading-6">
          Entre em um desafio ou clube, poste seus treinos e dispute o ranking com a turma.
        </p>
        <GroupBrowser groups={groups} mine={sorted} onPick={chooseGroup} onPreview={setPreviewId} />
      </>
    )
  } else if (page && (checkin || member)) {
    const own = checkin?.memberId === me.id
    content = (
      <>
        <button
          type="button"
          onClick={back}
          className={cx(
            'mb-3 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold',
            focusRing,
          )}
        >
          <Icon name="arrowLeft" className="size-4" /> Voltar
        </button>
        {checkin && (
          <CheckinDetail
            group={group}
            checkin={checkin}
            score={credited.get(checkin.id) ?? 0}
            viewer={me}
            canModerate={moderator}
            onMember={(id) => openPage({ type: 'aluno', id })}
            actions={
              own ? (
                <RatsButton tone="quiet" className="px-2" onClick={() => setSheet('apagar')}>
                  <Icon name="trash" className="size-4" /> Apagar check-in
                </RatsButton>
              ) : (
                moderator && <RemoveCheckin checkin={checkin} />
              )
            }
          />
        )}
        {member && (
          <MemberProfile
            key={member.id}
            group={group}
            member={member}
            checkins={checkins}
            credited={credited}
            onOpen={(id) => openPage({ type: 'checkin', id })}
          />
        )}
      </>
    )
  } else {
    // Removed check-ins stay visible only to their author, with the reason.
    const feed = checkins.filter(
      (item) =>
        item.groupId === group.id && (!item.removed || moderator || item.memberId === me.id),
    )
    const status = groupStatus(group)
    const views: { id: View; label: string }[] = [
      { id: 'feed', label: 'Feed' },
      { id: 'ranking', label: 'Ranking' },
      ...(group.chatEnabled ? [{ id: 'chat' as const, label: 'Chat' }] : []),
      { id: 'detalhes', label: 'Detalhes' },
    ]
    const current = views.some((item) => item.id === view) ? view : 'feed'
    content = (
      <>
        <h1 className="sr-only">Elevn Club: {group.name}</h1>
        <button
          type="button"
          onClick={() => setSheet('grupos')}
          aria-haspopup="dialog"
          className={cx('mb-3 flex w-full items-center gap-3 rounded-2xl text-left', focusRing)}
        >
          <RatsPhoto src={group.cover} className="size-14 shrink-0 rounded-2xl" />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-lg leading-6 font-bold">{group.name}</span>
            <span className="block text-sm text-white/70">Trocar de grupo</span>
          </span>
          <Icon name="chevronUpDown" className="size-5 shrink-0" />
        </button>
        <ScoreStrip group={group} checkins={checkins} meId={me.id} />
        <nav
          aria-label="Partes do grupo"
          className="sticky top-0 z-[5] -mx-5 mt-3 mb-4 flex border-b border-[var(--app-line)] bg-[var(--app-bg)] px-3"
        >
          {views.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={current === item.id ? 'page' : undefined}
              onClick={() => {
                setView(item.id)
                setNotice('')
              }}
              className={cx(
                'min-h-12 flex-1 border-b-2 px-1 text-sm font-semibold',
                focusRing,
                '-outline-offset-2',
                current === item.id
                  ? 'border-[var(--app-gold)] text-[var(--app-gold)]'
                  : 'border-transparent text-white/75',
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {current === 'feed' && (
          <CheckinList
            group={group}
            checkins={feed}
            credited={credited}
            onOpen={(id) => openPage({ type: 'checkin', id })}
            empty={
              <Empty>
                {status === 'em-breve'
                  ? `O desafio começa em ${formatDay(group.start)}. Os check-ins abrem nesse dia.`
                  : status === 'encerrado'
                    ? 'Este desafio terminou sem check-ins.'
                    : 'Nenhum check-in ainda. Toque no + e poste o primeiro.'}
              </Empty>
            }
          />
        )}
        {current === 'ranking' && (
          <RankingView
            key={group.id}
            group={group}
            checkins={checkins}
            meId={me.id}
            canManage={moderator}
            onMember={(id) => openPage({ type: 'aluno', id })}
          />
        )}
        {current === 'chat' && (
          <ChatView
            key={group.id}
            group={group}
            messages={data.messages}
            viewer={me}
            canModerate={moderator}
            composerClassName="sticky bottom-0 -mx-5 bg-[var(--app-bg)] px-5 py-3"
          />
        )}
        {current === 'detalhes' && (
          <Details
            group={group}
            onMember={(id) => openPage({ type: 'aluno', id })}
            onLeave={() => setSheet('sair')}
          />
        )}
      </>
    )
  }

  const showAdd = group && canPost && !page && view === 'feed' && !sheet && !preview
  return (
    <div ref={rootRef} className="mx-auto max-w-xl px-5 pt-5">
      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-xl bg-[var(--app-gold)]/8 py-1 pr-1 pl-3 text-sm font-medium"
        >
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setNotice('')}
            className={cx('grid size-10 place-items-center rounded-lg', focusRing)}
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
      )}
      {content}

      {showAdd &&
        host &&
        createPortal(
          <button
            type="button"
            aria-label="Novo check-in"
            onClick={() => {
              setNotice('')
              setFromWorkout(false)
              setSheet('checkin')
            }}
            className={cx(
              'absolute right-5 z-20 grid size-15 place-items-center rounded-full [background:var(--app-cta-bg)] text-[var(--app-cta-fg)] shadow-[0_6px_18px_rgba(0,0,0,0.25)] active:scale-95',
              focusRing,
              session ? 'bottom-40' : 'bottom-26',
            )}
          >
            <Icon name="plus" className="size-7" />
          </button>,
          host,
        )}

      <PhoneSheet open={sheet === 'grupos'} onClose={() => setSheet(null)} title="Seus grupos">
        <GroupBrowser
          groups={groups}
          mine={sorted}
          currentId={group?.id}
          onPick={chooseGroup}
          onPreview={(id) => {
            setSheet(null)
            setPreviewId(id)
          }}
        />
      </PhoneSheet>

      <PhoneSheet
        open={sheet === 'checkin' && canPost}
        onClose={() => setSheet(null)}
        title="Novo check-in"
      >
        {group && (
          <RatsCheckinForm
            group={group}
            groups={openGroups}
            checkins={checkins}
            startWithWorkout={fromWorkout}
            onPosted={(message) => {
              setSheet(null)
              setPages([])
              setView('feed')
              setNotice(message)
              scrollTo(0)
            }}
          />
        )}
      </PhoneSheet>

      <PhoneSheet
        open={Boolean(preview)}
        onClose={() => setPreviewId(null)}
        title={preview?.name ?? ''}
      >
        {preview && (
          <GroupPreview
            group={preview}
            onJoin={() => join(preview)}
            onCancel={() => cancelRequest(preview.id, me.id)}
          />
        )}
      </PhoneSheet>

      <PhoneSheet open={sheet === 'sair'} onClose={() => setSheet(null)} title="Sair do grupo?">
        <p className="mb-4 text-sm leading-6">
          Você sai do ranking e do chat de {group?.name}. Seus check-ins ficam guardados e voltam a
          contar se você entrar de novo.
        </p>
        <RatsButton
          className="w-full"
          onClick={() => {
            if (!group) return
            removeMember(group.id, me.id)
            setChosenId(null)
            setView('feed')
            setSheet(null)
            setNotice(`Você saiu de ${group.name}.`)
          }}
        >
          Sair do grupo
        </RatsButton>
      </PhoneSheet>

      <PhoneSheet
        open={sheet === 'apagar' && Boolean(checkin)}
        onClose={() => setSheet(null)}
        title="Apagar check-in?"
      >
        <p className="mb-4 text-sm leading-6">
          Os pontos dele saem do ranking. Não dá para desfazer.
        </p>
        <RatsButton
          tone="danger"
          className="w-full"
          onClick={() => {
            if (!checkin) return
            deleteCheckin(checkin.id)
            setSheet(null)
            back()
            setNotice('Check-in apagado.')
          }}
        >
          Apagar check-in
        </RatsButton>
      </PhoneSheet>
    </div>
  )
}

function GroupLine({
  group,
  detail,
  current,
  onClick,
}: {
  group: RatsGroup
  detail: string
  current?: boolean
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-current={current ? 'true' : undefined}
        className={cx(
          'flex min-h-16 w-full items-center gap-3 rounded-xl py-2 text-left text-sm',
          focusRing,
        )}
      >
        <RatsPhoto src={group.cover} className="size-12 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold [overflow-wrap:anywhere]">{group.name}</span>
          <span className="block text-white/75">{detail}</span>
        </span>
        <Icon
          name={current ? 'check' : 'chevronRight'}
          className={cx('size-5 shrink-0', current && 'text-[var(--app-gold)]')}
        />
      </button>
    </li>
  )
}

function GroupBrowser({
  groups,
  mine,
  currentId,
  onPick,
  onPreview,
}: {
  groups: RatsGroup[]
  mine: RatsGroup[]
  currentId?: string
  onPick: (id: string) => void
  onPreview: (id: string) => void
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const waiting = groups.filter((item) =>
    item.requests.some((request) => request.id === studentProfile.id),
  )
  const open = groups.filter(
    (item) =>
      item.listed &&
      !inGroup(item) &&
      !waiting.includes(item) &&
      groupStatus(item) !== 'encerrado' &&
      !item.blocked.some((person) => person.id === studentProfile.id),
  )
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = findGroupByCode(code)
    if (!found) return setError('Nenhum grupo com este código. Confira com a equipe.')
    if (inGroup(found)) onPick(found.id)
    else onPreview(found.id)
  }
  return (
    <div className="space-y-5">
      {mine.length > 0 && (
        <ul className="divide-y divide-[var(--app-line)]">
          {mine.map((item) => (
            <GroupLine
              key={item.id}
              group={item}
              detail={statusText(item)}
              current={item.id === currentId}
              onClick={() => onPick(item.id)}
            />
          ))}
        </ul>
      )}
      {waiting.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-white/70">Aguardando aprovação</h3>
          <ul className="divide-y divide-[var(--app-line)]">
            {waiting.map((item) => (
              <GroupLine
                key={item.id}
                group={item}
                detail="A equipe ainda vai responder"
                onClick={() => onPreview(item.id)}
              />
            ))}
          </ul>
        </section>
      )}
      {open.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-white/70">Você pode participar</h3>
          <ul className="divide-y divide-[var(--app-line)]">
            {open.map((item) => (
              <GroupLine
                key={item.id}
                group={item}
                detail={statusText(item)}
                onClick={() => onPreview(item.id)}
              />
            ))}
          </ul>
        </section>
      )}
      <form onSubmit={submit} className="space-y-2">
        <label className="block text-sm font-medium">
          Tem um código de convite?
          <span className="mt-1 flex gap-2">
            <input
              className={cx(
                fieldBase,
                'w-full tracking-widest uppercase placeholder:tracking-normal placeholder:normal-case',
              )}
              value={code}
              maxLength={12}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="Ex.: ELEVN3"
              onChange={(event) => {
                setCode(event.target.value)
                setError('')
              }}
            />
            <RatsButton type="submit" disabled={!code.trim()}>
              Buscar
            </RatsButton>
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-[var(--app-red)]">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

function GroupPreview({
  group,
  onJoin,
  onCancel,
}: {
  group: RatsGroup
  onJoin: () => void
  onCancel: () => void
}) {
  const waiting = group.requests.some((item) => item.id === studentProfile.id)
  const people = group.members.filter((item) => item.role !== 'admin').length
  const ended = groupStatus(group) === 'encerrado'
  return (
    <div className="space-y-4">
      <RatsPhoto src={group.cover} className="aspect-[2/1] w-full rounded-2xl" />
      <p className="text-sm font-medium">
        {group.kind === 'clube'
          ? 'Clube, sem data para acabar'
          : `${formatDay(group.start)} a ${formatDay(group.end!)}`}
        {' · '}
        {people} {people === 1 ? 'participante' : 'participantes'}
      </p>
      {group.description && <p className="text-sm leading-6">{group.description}</p>}
      <GroupRules group={group} />
      {ended ? (
        <p className="text-sm">Este desafio já terminou.</p>
      ) : waiting ? (
        <>
          <p role="status" className="text-sm font-medium">
            Pedido enviado. Você entra assim que a equipe aprovar.
          </p>
          <RatsButton tone="secondary" className="w-full" onClick={onCancel}>
            Cancelar pedido
          </RatsButton>
        </>
      ) : (
        <RatsButton className="w-full" onClick={onJoin}>
          {group.access === 'aberto' ? 'Participar' : 'Pedir para entrar'}
        </RatsButton>
      )}
    </div>
  )
}

function Details({
  group,
  onMember,
  onLeave,
}: {
  group: RatsGroup
  onMember: (id: string) => void
  onLeave: () => void
}) {
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <p className="text-sm font-semibold">
          {group.kind === 'clube'
            ? `Clube desde ${formatDay(group.start)}. O ranking recomeça toda semana, mês e ano.`
            : `Desafio de ${formatDay(group.start)} a ${formatDay(group.end!)}`}
        </p>
        {group.description && <p className="text-sm leading-6">{group.description}</p>}
      </section>
      <section>
        <h2 className="mb-2 text-base font-bold">Regras</h2>
        <GroupRules group={group} />
      </section>
      <section>
        <h2 className="mb-2 text-base font-bold">Convidar</h2>
        <InviteBox group={group} />
      </section>
      <section>
        <h2 className="mb-2 text-base font-bold">Participantes ({group.members.length})</h2>
        <ul className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4')}>
          {group.members.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={item.role === 'admin'}
                onClick={() => onMember(item.id)}
                className={cx(
                  'flex min-h-14 w-full items-center gap-3 text-left text-sm',
                  focusRing,
                )}
              >
                <RatsAvatar person={item} />
                <span className="min-w-0 flex-1 py-1.5 font-medium">
                  <span className="block truncate">{item.name}</span>
                  <PersonTags personId={item.id} />
                </span>
                {item.role !== 'aluno' && (
                  <span className="text-white/70">
                    {item.role === 'admin' ? 'Admin' : 'Moderador'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <RatsButton tone="quiet" className="w-full" onClick={onLeave}>
        Sair do grupo
      </RatsButton>
    </div>
  )
}
