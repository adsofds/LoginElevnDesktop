'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  creditScores,
  dayKey,
  formatScore,
  groupStatus,
  ranking,
  type RatsCheckin,
  type RatsGroup,
} from '@/lib/rats/model'
import { teamAccount } from '@/lib/rats/seed'
import {
  answerRequest,
  blockMember,
  createGroup,
  deleteGroup,
  removeMember,
  resetRats,
  restartChallenge,
  saveGroup,
  setRole,
  unblock,
  useRats,
} from '@/lib/rats/store'
import { appThemes } from '../student-app/ui'
import { useTrail } from '../panel/PanelState'
import { useUrlQuery } from '../panel/useUrlQuery'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { Menu } from '../ui/Menu'
import { Segmented } from '../ui/Segmented'
import {
  CheckinFields,
  cleanDraft,
  DetailFields,
  draftError,
  draftOf,
  newDraft,
  ScoringFields,
  TypeFields,
  type FormStep,
} from './GroupForm'
import {
  ChatView,
  CheckinDetail,
  CheckinList,
  currentRange,
  Empty,
  fieldBase,
  focusRing,
  formatDay,
  InviteBox,
  MemberProfile,
  panelClass,
  RankingView,
  RatsAvatar,
  RatsButton,
  RatsPhoto,
  RemoveCheckin,
  ScoreStrip,
  Segments,
} from './parts'
import { PersonTagEditor } from './PersonTagEditor'
import { PersonTags } from './PersonTags'
import { TagsAdmin } from './TagsAdmin'

/** Also the ?aba= values in the URL. */
type AdminTab = 'feed' | 'ranking' | 'chat' | 'alunos' | 'configuracoes'
type Page = { type: 'checkin' | 'aluno'; id: string }

const compete = (group: RatsGroup) => group.members.filter((item) => item.role !== 'admin').length

/**
 * Elevn Club page of the panel: groups on the left, the chosen group on the right. The
 * group, the tab and the creation flow live in the URL (?grupo=, ?aba=, ?novo=grupo). Tags are
 * a second section (?secao=tags, ?novo=tag).
 */
export default function RatsAdmin() {
  const data = useRats()
  const query = useUrlQuery()
  const [notice, setNotice] = useState('')
  const creating = query.get('novo') === 'grupo'
  const tab = (query.get('aba') ?? 'feed') as AdminTab
  const selected = data?.groups.find((item) => item.id === query.get('grupo')) ?? data?.groups[0]
  const showTags = query.get('secao') === 'tags'
  const setQuery = query.set
  const closeTagForm = useCallback(() => setQuery({ novo: null }), [setQuery])
  useTrail(showTags ? ['Tags'] : creating ? ['Novo grupo'] : selected ? [selected.name] : [])

  if (!data)
    return <div className="h-96 rounded-2xl bg-subtle" aria-busy="true" aria-label="Carregando" />

  const { groups, checkins, messages } = data
  const group = selected
  const select = (id: string, nextTab: AdminTab = 'feed') => {
    query.set({ grupo: id, aba: nextTab === 'feed' ? null : nextTab, novo: null })
    setNotice('')
  }
  const setTab = (next: AdminTab) => query.set({ aba: next === 'feed' ? null : next })
  const setCreating = (open: boolean) => {
    query.set({ novo: open ? 'grupo' : null })
    setNotice('')
  }
  const sections: { title: string; items: RatsGroup[] }[] = [
    {
      title: 'Desafios em andamento',
      items: groups.filter((item) => item.kind === 'desafio' && groupStatus(item) === 'ativo'),
    },
    {
      title: 'Clubes',
      items: groups.filter((item) => item.kind === 'clube'),
    },
    {
      title: 'Em breve',
      items: groups.filter((item) => item.kind === 'desafio' && groupStatus(item) === 'em-breve'),
    },
    {
      title: 'Encerrados',
      items: groups.filter((item) => groupStatus(item) === 'encerrado'),
    },
  ].filter((section) => section.items.length)

  return (
    <section>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[32px] leading-[38px] font-semibold tracking-[-0.02em] text-ink">
          Elevn Club
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Seções do Elevn Club"
            value={showTags ? 'tags' : 'grupos'}
            onChange={(next) =>
              query.set({
                secao: next === 'tags' ? 'tags' : null,
                grupo: null,
                aba: null,
                novo: null,
              })
            }
            items={[
              { id: 'grupos', label: 'Grupos' },
              { id: 'tags', label: 'Tags', count: data.tags.length },
            ]}
          />
          <Button
            variant="primary"
            onClick={() => (showTags ? query.set({ novo: 'tag' }) : setCreating(true))}
          >
            <Icon name="plus" className="size-4" /> {showTags ? 'Nova tag' : 'Novo grupo'}
          </Button>
        </div>
      </header>
      {showTags && (
        <TagsAdmin
          creating={query.get('novo') === 'tag'}
          onCreate={() => query.set({ novo: 'tag' })}
          onCloseCreate={closeTagForm}
        />
      )}
      <div
        hidden={showTags}
        style={appThemes.light}
        className="grid rounded-2xl [&[hidden]]:hidden bg-[var(--app-bg)] text-white ring-1 ring-[var(--app-card-ring)] lg:grid-cols-[280px_minmax(0,1fr)]"
      >
        <aside className="border-b border-[var(--app-line)] p-4 lg:border-r lg:border-b-0">
          <nav aria-label="Grupos" className="space-y-4">
            {sections.map((section) => (
              <section key={section.title}>
                <h3 className="mb-1 px-2 text-sm font-medium text-white/70">{section.title}</h3>
                <ul className="space-y-0.5">
                  {section.items.map((item) => {
                    const current = !creating && item.id === group?.id
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-current={current ? 'true' : undefined}
                          onClick={() => select(item.id)}
                          className={cx(
                            'flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left text-sm',
                            focusRing,
                            current
                              ? 'bg-[var(--app-card)] ring-1 ring-[var(--app-card-ring)] ring-inset'
                              : 'hover:bg-white/7',
                          )}
                        >
                          <RatsPhoto src={item.cover} className="size-11 shrink-0 rounded-lg" />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 leading-5 font-semibold">
                              {item.name}
                            </span>
                            <span className="block text-white/70">
                              {compete(item)} {compete(item) === 1 ? 'aluno' : 'alunos'}
                            </span>
                          </span>
                          {item.requests.length > 0 && (
                            <span
                              className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--app-gold)] px-1.5 text-xs font-semibold text-[var(--app-on-gold)]"
                              title="Pedidos para entrar"
                            >
                              {item.requests.length}
                              <span className="sr-only"> pedidos para entrar</span>
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
            {!groups.length && (
              <p className="px-2 text-sm text-white/70">
                Nenhum grupo ainda. Crie um desafio ou um clube.
              </p>
            )}
          </nav>
        </aside>

        <div className="min-w-0 p-4 sm:p-6">
          {notice && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl bg-[var(--app-gold)]/8 py-1 pr-1 pl-3 text-sm font-medium"
            >
              <span className="flex-1">{notice}</span>
              <RatsButton tone="quiet" className="px-3" onClick={() => setNotice('')}>
                Fechar
              </RatsButton>
            </div>
          )}
          {creating ? (
            <GroupWizard
              onCancel={() => setCreating(false)}
              onCreated={(created) => {
                select(created.id, 'alunos')
                setNotice(`${created.name} criado. Agora convide os alunos.`)
              }}
            />
          ) : group ? (
            <GroupPanel
              key={group.id}
              group={group}
              checkins={checkins}
              messages={messages}
              tab={tab}
              setTab={setTab}
              notify={setNotice}
              onRestarted={(created) => {
                select(created.id)
                setNotice(
                  `${created.name} recomeçou hoje, com os mesmos alunos e o ranking zerado.`,
                )
              }}
              onDeleted={(name) => {
                query.set({ grupo: null, aba: null }, { replace: true })
                setNotice(`${name} foi excluído.`)
              }}
            />
          ) : (
            <div className="space-y-4 py-10 text-center">
              <p className="text-sm">Crie o primeiro grupo para os alunos competirem.</p>
              <div className="flex justify-center gap-2">
                <RatsButton onClick={() => setCreating(true)}>Novo grupo</RatsButton>
                <RatsButton tone="secondary" onClick={resetRats}>
                  Usar dados de exemplo
                </RatsButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- new group */

const steps: { id: FormStep; label: string }[] = [
  { id: 'tipo', label: 'Tipo' },
  { id: 'detalhes', label: 'Detalhes' },
  { id: 'pontuacao', label: 'Pontuação' },
  { id: 'checkin', label: 'Check-in e entrada' },
]

function GroupWizard({
  onCancel,
  onCreated,
}: {
  onCancel: () => void
  onCreated: (group: RatsGroup) => void
}) {
  const [draft, setDraft] = useState(newDraft)
  const [index, setIndex] = useState(0)
  const [error, setError] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => titleRef.current?.focus(), [index])
  const step = steps[index]
  const set = (patch: Partial<typeof draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setError('')
  }
  return (
    <form
      noValidate
      className="mx-auto max-w-2xl"
      onSubmit={(event) => {
        event.preventDefault()
        const problem = draftError(draft, step.id)
        if (problem) return setError(problem)
        if (index < steps.length - 1) return setIndex(index + 1)
        onCreated(createGroup(cleanDraft(draft)))
      }}
    >
      <p className="text-sm text-white/70">
        Passo {index + 1} de {steps.length}
      </p>
      <h2 ref={titleRef} tabIndex={-1} className="mb-4 text-xl font-bold outline-none">
        {
          {
            tipo: 'Que tipo de grupo você quer criar?',
            detalhes: draft.kind === 'clube' ? 'Sobre o clube' : 'Sobre o desafio',
            pontuacao: 'Pontuação',
            checkin: 'Check-in e entrada no grupo',
          }[step.id]
        }
      </h2>
      <FormStepFields step={step.id} draft={draft} set={set} />
      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-[var(--app-red)]">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-between gap-2 border-t border-[var(--app-line)] pt-4">
        <RatsButton
          tone="secondary"
          onClick={() => {
            setError('')
            if (index) setIndex(index - 1)
            else onCancel()
          }}
        >
          {index ? 'Voltar' : 'Cancelar'}
        </RatsButton>
        <RatsButton type="submit">
          {index < steps.length - 1
            ? 'Continuar'
            : draft.kind === 'clube'
              ? 'Criar clube'
              : 'Criar desafio'}
        </RatsButton>
      </div>
    </form>
  )
}

function FormStepFields({
  step,
  draft,
  set,
}: {
  step: FormStep
  draft: ReturnType<typeof newDraft>
  set: (patch: Partial<ReturnType<typeof newDraft>>) => void
}) {
  switch (step) {
    case 'tipo':
      return <TypeFields draft={draft} set={set} />
    case 'detalhes':
      return <DetailFields draft={draft} set={set} />
    case 'pontuacao':
      return <ScoringFields draft={draft} set={set} />
    case 'checkin':
      return <CheckinFields draft={draft} set={set} />
  }
}

/* ----------------------------------------------------------- group panel */

function GroupPanel({
  group,
  checkins,
  messages,
  tab,
  setTab,
  notify,
  onRestarted,
  onDeleted,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  messages: Parameters<typeof ChatView>[0]['messages']
  tab: AdminTab
  setTab: (tab: AdminTab) => void
  notify: (text: string) => void
  onRestarted: (group: RatsGroup) => void
  onDeleted: (name: string) => void
}) {
  const [pages, setPages] = useState<Page[]>([])
  const [deleting, setDeleting] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)
  // The back button can change the tab too: close whatever was open inside it.
  useEffect(() => setPages([]), [tab])
  const credited = creditScores(group, checkins)
  const page = pages[pages.length - 1]
  const checkin = page?.type === 'checkin' && checkins.find((item) => item.id === page.id)
  const member = page?.type === 'aluno' && group.members.find((item) => item.id === page.id)
  const openPage = (next: Page) => {
    setPages([...pages, next])
    topRef.current?.scrollIntoView({ block: 'nearest' })
  }
  const tabs: { id: AdminTab; label: string; count?: number }[] = [
    { id: 'feed', label: 'Feed' },
    { id: 'ranking', label: 'Ranking' },
    ...(group.chatEnabled ? [{ id: 'chat' as const, label: 'Chat' }] : []),
    { id: 'alunos', label: 'Alunos', count: group.requests.length },
    { id: 'configuracoes', label: 'Configurações' },
  ]
  const current = tabs.some((item) => item.id === tab) ? tab : 'feed'

  let content: ReactNode
  if (checkin || member) {
    content = (
      <div className="mx-auto max-w-xl">
        <RatsButton
          tone="quiet"
          className="mb-3 -ml-2 px-2"
          onClick={() => setPages(pages.slice(0, -1))}
        >
          <Icon name="arrowLeft" className="size-4" /> Voltar
        </RatsButton>
        {checkin && (
          <CheckinDetail
            group={group}
            checkin={checkin}
            score={credited.get(checkin.id) ?? 0}
            viewer={teamAccount}
            canModerate
            onMember={(id) => openPage({ type: 'aluno', id })}
            actions={<RemoveCheckin checkin={checkin} />}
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
            tags={<PersonTagEditor person={member} />}
          />
        )}
      </div>
    )
  } else if (current === 'feed') {
    content = (
      <AdminFeed
        group={group}
        checkins={checkins}
        credited={credited}
        onOpen={(id) => openPage({ type: 'checkin', id })}
      />
    )
  } else if (current === 'ranking') {
    content = (
      <RankingView
        group={group}
        checkins={checkins}
        canManage
        onMember={(id) => openPage({ type: 'aluno', id })}
      />
    )
  } else if (current === 'chat') {
    content = (
      <ChatView
        group={group}
        messages={messages}
        viewer={teamAccount}
        canModerate
        className="flex h-[560px] flex-col"
        composerClassName="border-t border-[var(--app-line)] pt-3"
      />
    )
  } else if (current === 'alunos') {
    content = (
      <Members
        group={group}
        checkins={checkins}
        notify={notify}
        onMember={(id) => openPage({ type: 'aluno', id })}
      />
    )
  } else {
    content = <GroupSettings group={group} notify={notify} />
  }

  return (
    <div ref={topRef} className="scroll-mt-24">
      <header className="mb-4 flex items-start gap-4">
        <RatsPhoto src={group.cover} className="size-18 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-7 font-bold [overflow-wrap:anywhere]">{group.name}</h2>
          <p className="text-sm text-white/75">
            {group.kind === 'clube'
              ? `Clube desde ${formatDay(group.start)}`
              : `Desafio de ${formatDay(group.start)} a ${formatDay(group.end!)}`}
            {' · '}
            {compete(group)} {compete(group) === 1 ? 'aluno' : 'alunos'}
          </p>
        </div>
        <Menu
          label="Ações do grupo"
          trigger={({ open, toggle, id }) => (
            <button
              type="button"
              aria-label="Ações do grupo"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-controls={id}
              onClick={toggle}
              className={cx(
                'grid size-11 cursor-pointer place-items-center rounded-xl hover:bg-white/7',
                focusRing,
              )}
            >
              <Icon name="dots" className="size-5" />
            </button>
          )}
          items={[
            ...(group.kind === 'desafio' && groupStatus(group) !== 'em-breve'
              ? [
                  {
                    id: 'recomecar',
                    label: 'Recomeçar desafio',
                    description: 'Mesmos alunos e regras, ranking zerado a partir de hoje',
                    onSelect: () => {
                      const created = restartChallenge(group.id)
                      if (created) onRestarted(created)
                    },
                  },
                ]
              : []),
            {
              id: 'excluir',
              label: 'Excluir grupo',
              danger: true,
              onSelect: () => setDeleting(true),
            },
          ]}
        />
      </header>

      {deleting && (
        <div role="alert" className="mb-4 rounded-2xl bg-[var(--app-red)]/8 p-4 text-sm">
          <p className="font-semibold">Excluir {group.name}?</p>
          <p className="mt-1">
            Os check-ins, o ranking e o chat somem para todos os alunos. Não dá para desfazer.
          </p>
          <div className="mt-3 flex gap-2">
            <RatsButton
              tone="danger"
              onClick={() => {
                deleteGroup(group.id)
                onDeleted(group.name)
              }}
            >
              Excluir grupo
            </RatsButton>
            <RatsButton tone="secondary" onClick={() => setDeleting(false)}>
              Cancelar
            </RatsButton>
          </div>
        </div>
      )}

      <ScoreStrip group={group} checkins={checkins} />
      <nav
        aria-label="Partes do grupo"
        className="mt-4 mb-5 flex gap-1 overflow-x-auto border-b border-[var(--app-line)] [scrollbar-width:none]"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={current === item.id ? 'page' : undefined}
            onClick={() => {
              setPages([])
              setTab(item.id)
              notify('')
            }}
            className={cx(
              'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 text-sm font-semibold',
              focusRing,
              '-outline-offset-2',
              current === item.id
                ? 'border-[var(--app-gold)] text-[var(--app-gold)]'
                : 'border-transparent text-white/75 hover:text-white',
            )}
          >
            {item.label}
            {item.count ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--app-gold)] px-1 text-xs text-[var(--app-on-gold)]">
                {item.count}
              </span>
            ) : null}
          </button>
        ))}
      </nav>
      {content}
    </div>
  )
}

function AdminFeed({
  group,
  checkins,
  credited,
  onOpen,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  credited: Map<string, number>
  onOpen: (id: string) => void
}) {
  const [filter, setFilter] = useState<'todos' | 'hoje' | 'removidos'>('todos')
  const [who, setWho] = useState('')
  const today = dayKey()
  const list = checkins.filter(
    (item) =>
      item.groupId === group.id &&
      (!who || item.memberId === who) &&
      (filter === 'removidos'
        ? item.removed
        : filter === 'hoje'
          ? item.date === today && !item.removed
          : true),
  )
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segments
          label="Filtrar check-ins"
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'todos', label: 'Todos' },
            { id: 'hoje', label: 'Hoje' },
            { id: 'removidos', label: 'Removidos' },
          ]}
        />
        <select
          aria-label="Filtrar por aluno"
          value={who}
          onChange={(event) => setWho(event.target.value)}
          className={fieldBase}
        >
          <option value="">Todos os alunos</option>
          {group.members
            .filter((item) => item.role !== 'admin')
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
        </select>
      </div>
      <CheckinList
        key={`${filter}-${who}`}
        group={group}
        checkins={list}
        credited={credited}
        onOpen={onOpen}
        empty={
          <Empty>
            {filter === 'removidos'
              ? 'Nenhum check-in removido.'
              : filter === 'hoje'
                ? 'Nenhum check-in hoje.'
                : groupStatus(group) === 'em-breve'
                  ? `Os check-ins abrem em ${formatDay(group.start)}.`
                  : 'Nenhum check-in ainda.'}
          </Empty>
        }
      />
    </div>
  )
}

function Members({
  group,
  checkins,
  notify,
  onMember,
}: {
  group: RatsGroup
  checkins: RatsCheckin[]
  notify: (text: string) => void
  onMember: (id: string) => void
}) {
  const rows = ranking(group, checkins, currentRange(group))
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-6">
        {group.requests.length > 0 && (
          <section>
            <h3 className="mb-2 text-base font-bold">
              Pedidos para entrar ({group.requests.length})
            </h3>
            <ul className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4')}>
              {group.requests.map((person) => (
                <li key={person.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <RatsAvatar person={person} />
                  <span className="min-w-32 flex-1 font-semibold">
                    {person.name}
                    <PersonTags personId={person.id} className="mt-0.5" />
                  </span>
                  <span className="flex gap-2">
                    <RatsButton
                      aria-label={`Aprovar ${person.name}`}
                      onClick={() => {
                        answerRequest(group.id, person.id, true)
                        notify(`${person.name} entrou no grupo.`)
                      }}
                    >
                      Aprovar
                    </RatsButton>
                    <RatsButton
                      tone="secondary"
                      aria-label={`Recusar ${person.name}`}
                      onClick={() => {
                        answerRequest(group.id, person.id, false)
                        notify(`Pedido de ${person.name} recusado.`)
                      }}
                    >
                      Recusar
                    </RatsButton>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3 className="mb-2 text-base font-bold">Alunos ({rows.length})</h3>
          {rows.length ? (
            <ul className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4')}>
              {[...rows]
                .sort((a, b) => a.member.name.localeCompare(b.member.name, 'pt-BR'))
                .map(({ member, score }) => (
                  <li key={member.id} className="flex items-center gap-3 py-2 text-sm">
                    <button
                      type="button"
                      onClick={() => onMember(member.id)}
                      className={cx(
                        'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left',
                        focusRing,
                      )}
                    >
                      <RatsAvatar person={member} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{member.name}</span>
                        <PersonTags personId={member.id} className="my-0.5" />
                        <span className="block text-white/70">
                          {member.role === 'moderador' ? 'Moderador · ' : ''}
                          desde {formatDay(member.joinedOn)}
                        </span>
                      </span>
                      <span className="tabular-nums">{formatScore(group.scoring, score)}</span>
                    </button>
                    <Menu
                      label={`Ações de ${member.name}`}
                      trigger={({ open, toggle, id }) => (
                        <button
                          type="button"
                          aria-label={`Ações de ${member.name}`}
                          aria-haspopup="menu"
                          aria-expanded={open}
                          aria-controls={id}
                          onClick={toggle}
                          className={cx(
                            'grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-white/7',
                            focusRing,
                          )}
                        >
                          <Icon name="dots" className="size-5" />
                        </button>
                      )}
                      items={[
                        {
                          id: 'papel',
                          label:
                            member.role === 'moderador' ? 'Tirar da moderação' : 'Tornar moderador',
                          description:
                            member.role === 'moderador'
                              ? undefined
                              : 'Pode remover check-ins, comentários e mensagens',
                          onSelect: () =>
                            setRole(
                              group.id,
                              member.id,
                              member.role === 'moderador' ? 'aluno' : 'moderador',
                            ),
                        },
                        {
                          id: 'remover',
                          label: 'Remover do grupo',
                          description: 'Pode voltar com o convite',
                          onSelect: () => {
                            removeMember(group.id, member.id)
                            notify(`${member.name} saiu do grupo. Os check-ins ficam guardados.`)
                          },
                        },
                        {
                          id: 'bloquear',
                          label: 'Bloquear',
                          description: 'Sai do grupo e não consegue voltar',
                          danger: true,
                          onSelect: () => {
                            blockMember(group.id, member.id)
                            notify(`${member.name} foi bloqueado neste grupo.`)
                          },
                        },
                      ]}
                    />
                  </li>
                ))}
            </ul>
          ) : (
            <Empty>Nenhum aluno ainda. Envie o convite para começar.</Empty>
          )}
        </section>
        {group.blocked.length > 0 && (
          <section>
            <h3 className="mb-2 text-base font-bold">Bloqueados</h3>
            <ul className={cx(panelClass, 'divide-y divide-[var(--app-line)] px-4')}>
              {group.blocked.map((person) => (
                <li key={person.id} className="flex items-center gap-3 py-2 text-sm">
                  <RatsAvatar person={person} />
                  <span className="flex-1 font-semibold">{person.name}</span>
                  <RatsButton tone="quiet" onClick={() => unblock(group.id, person.id)}>
                    Desbloquear
                  </RatsButton>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <section>
        <h3 className="mb-2 text-base font-bold">Convidar alunos</h3>
        <InviteBox group={group} />
      </section>
    </div>
  )
}

function GroupSettings({ group, notify }: { group: RatsGroup; notify: (text: string) => void }) {
  const [draft, setDraft] = useState(() => draftOf(group))
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const set = (patch: Partial<typeof draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setDirty(true)
    setError('')
  }
  return (
    <form
      noValidate
      className="max-w-2xl"
      onSubmit={(event) => {
        event.preventDefault()
        for (const step of steps) {
          const problem = draftError(draft, step.id)
          if (problem) return setError(problem)
        }
        saveGroup(group.id, cleanDraft(draft))
        setDirty(false)
        notify('Configurações salvas. O ranking já usa as novas regras.')
      }}
    >
      {steps.map((step, index) => (
        <section
          key={step.id}
          className={cx('py-6', index ? 'border-t border-[var(--app-line)]' : 'pt-0')}
        >
          <h3 className="mb-3 text-base font-bold">{step.label}</h3>
          <FormStepFields step={step.id} draft={draft} set={set} />
        </section>
      ))}
      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--app-line)] bg-[var(--app-bg)] px-1 py-4">
        {error && (
          <p role="alert" className="mr-auto text-sm font-medium text-[var(--app-red)]">
            {error}
          </p>
        )}
        <RatsButton type="submit" disabled={!dirty}>
          Salvar alterações
        </RatsButton>
      </div>
    </form>
  )
}
