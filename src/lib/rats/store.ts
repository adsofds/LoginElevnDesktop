'use client'

import { useSyncExternalStore } from 'react'
import {
  addDays,
  dayKey,
  daysBetween,
  newCode,
  normalizeCode,
  type RatsCheckin,
  type RatsGroup,
  type RatsMember,
  type RatsMessage,
  type RatsPerson,
} from './model'
import { seedRats, seedTags, teamAccount } from './seed'
import type { ClubTag, TagDraft, TaggedPerson } from './tags'

/**
 * Elevn Club prototype store: one state shared by the panel and the student app, kept in
 * this browser (localStorage) and synced between tabs. Swap `read`/`write` for the API
 * when the backend exists; the screens only use the hook and the actions below.
 */
export type RatsState = {
  groups: RatsGroup[]
  checkins: RatsCheckin[]
  messages: RatsMessage[]
  tags: ClubTag[]
  /** Tags of each person, by person id. */
  tagged: Record<string, TaggedPerson>
}

const KEY = 'elevn-rats-v2'
const listeners = new Set<() => void>()
let state: RatsState | null = null

function read(): RatsState {
  try {
    // The demo club was called "Clube Elevn" before the feature took the name Elevn Club.
    const raw = window.localStorage.getItem(KEY)?.replaceAll('Clube Elevn', 'Clube da Semana')
    const saved = JSON.parse(raw ?? 'null')
    if (
      Array.isArray(saved?.groups) &&
      Array.isArray(saved.checkins) &&
      Array.isArray(saved.messages)
    )
      // States saved before the tags existed start with the demo ones.
      return { ...seedTags(), ...saved }
  } catch {
    /* storage unavailable or damaged: start from the demo data */
  }
  return seedRats()
}

const getState = () => (state ??= read())

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return
    state = null
    listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function update(change: (current: RatsState) => RatsState) {
  state = change(getState())
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* full or blocked storage: the change still lives in this tab */
  }
  listeners.forEach((listener) => listener())
}

/** Null while rendering on the server (the demo dates depend on the viewer's today). */
export const useRats = () => useSyncExternalStore(subscribe, getState, () => null)

const patchGroup = (id: string, change: (group: RatsGroup) => RatsGroup) =>
  update((current) => ({
    ...current,
    groups: current.groups.map((group) => (group.id === id ? change(group) : group)),
  }))
const patchCheckin = (id: string, change: (checkin: RatsCheckin) => RatsCheckin) =>
  update((current) => ({
    ...current,
    checkins: current.checkins.map((item) => (item.id === id ? change(item) : item)),
  }))
const now = () => new Date().toISOString()

/* ---------------------------------------------------------------- student */

export type JoinResult = 'entrou' | 'pedido' | 'ja-participa' | 'bloqueado' | 'nao-encontrado'

/** Open groups let the student in; restricted ones send a request to the team. */
export function joinGroup(codeOrId: string, person: RatsPerson): JoinResult {
  const code = normalizeCode(codeOrId)
  const group = getState().groups.find((item) => item.id === codeOrId || item.code === code)
  if (!group) return 'nao-encontrado'
  if (group.blocked.some((item) => item.id === person.id)) return 'bloqueado'
  if (group.members.some((item) => item.id === person.id)) return 'ja-participa'
  if (group.access === 'restrito') {
    if (!group.requests.some((item) => item.id === person.id))
      patchGroup(group.id, (item) => ({
        ...item,
        requests: [...item.requests, { ...person, at: now() }],
      }))
    return 'pedido'
  }
  patchGroup(group.id, (item) => ({ ...item, members: [...item.members, asMember(person)] }))
  return 'entrou'
}

const asMember = (person: RatsPerson): RatsMember => ({
  id: person.id,
  name: person.name,
  avatar: person.avatar,
  role: 'aluno',
  joinedOn: dayKey(),
})

export const findGroupByCode = (code: string) =>
  getState().groups.find((item) => item.code === normalizeCode(code))

export const cancelRequest = (groupId: string, personId: string) =>
  patchGroup(groupId, (group) => ({
    ...group,
    requests: group.requests.filter((item) => item.id !== personId),
  }))

/** Leaving keeps the check-ins: coming back restores the score. */
export const removeMember = (groupId: string, memberId: string) =>
  patchGroup(groupId, (group) => ({
    ...group,
    members: group.members.filter((item) => item.id !== memberId),
  }))

export function addCheckin(
  checkin: Omit<RatsCheckin, 'id' | 'at' | 'reactions' | 'comments' | 'removed'>,
) {
  const created: RatsCheckin = {
    ...checkin,
    id: crypto.randomUUID(),
    at: now(),
    reactions: {},
    comments: [],
  }
  update((current) => ({ ...current, checkins: [created, ...current.checkins] }))
  return created
}

export const deleteCheckin = (id: string) =>
  update((current) => ({
    ...current,
    checkins: current.checkins.filter((item) => item.id !== id),
  }))

export const toggleReaction = (id: string, emoji: string, memberId: string) =>
  patchCheckin(id, (item) => {
    const who = item.reactions[emoji] ?? []
    const next = who.includes(memberId)
      ? who.filter((other) => other !== memberId)
      : [...who, memberId]
    const { [emoji]: _old, ...rest } = item.reactions
    return { ...item, reactions: next.length ? { ...item.reactions, [emoji]: next } : rest }
  })

export const addComment = (id: string, person: RatsPerson, text: string) =>
  patchCheckin(id, (item) => ({
    ...item,
    comments: [
      ...item.comments,
      { id: crypto.randomUUID(), memberId: person.id, name: person.name, text, at: now() },
    ],
  }))

export const deleteComment = (id: string, commentId: string) =>
  patchCheckin(id, (item) => ({
    ...item,
    comments: item.comments.filter((comment) => comment.id !== commentId),
  }))

export const sendMessage = (groupId: string, person: RatsPerson, text: string) =>
  update((current) => ({
    ...current,
    messages: [
      ...current.messages,
      {
        id: crypto.randomUUID(),
        groupId,
        memberId: person.id,
        name: person.name,
        avatar: person.avatar,
        text,
        at: now(),
      },
    ],
  }))

export const deleteMessage = (id: string) =>
  update((current) => ({
    ...current,
    messages: current.messages.filter((item) => item.id !== id),
  }))

export const joinTeam = (groupId: string, memberId: string, teamId: string | undefined) =>
  patchGroup(groupId, (group) => ({
    ...group,
    members: group.members.map((item) => (item.id === memberId ? { ...item, teamId } : item)),
  }))

export function createTeam(groupId: string, name: string, memberId?: string) {
  const team = { id: crypto.randomUUID(), name }
  patchGroup(groupId, (group) => ({
    ...group,
    teams: [...group.teams, team],
    members: group.members.map((item) =>
      item.id === memberId ? { ...item, teamId: team.id } : item,
    ),
  }))
  return team
}

/* ------------------------------------------------------------------- team */

export type GroupDraft = Omit<
  RatsGroup,
  'id' | 'code' | 'members' | 'requests' | 'blocked' | 'teams'
>

export function createGroup(draft: GroupDraft) {
  const group: RatsGroup = {
    ...draft,
    id: crypto.randomUUID(),
    code: newCode(),
    teams: [],
    members: [{ ...teamAccount, role: 'admin', joinedOn: dayKey() }],
    requests: [],
    blocked: [],
  }
  update((current) => ({ ...current, groups: [group, ...current.groups] }))
  return group
}

export const saveGroup = (id: string, draft: GroupDraft) =>
  patchGroup(id, (group) => ({ ...group, ...draft }))

export const deleteGroup = (id: string) =>
  update((current) => ({
    ...current,
    groups: current.groups.filter((item) => item.id !== id),
    checkins: current.checkins.filter((item) => item.groupId !== id),
    messages: current.messages.filter((item) => item.groupId !== id),
  }))

/** Same group, rules and members with a zeroed ranking; the old challenge stays as history. */
export function restartChallenge(id: string) {
  const source = getState().groups.find((item) => item.id === id)
  if (!source) return null
  const today = dayKey()
  const group: RatsGroup = {
    ...source,
    id: crypto.randomUUID(),
    code: newCode(),
    start: today,
    end: addDays(today, source.end ? daysBetween(source.start, source.end) : 29),
    members: source.members.map((item) => ({ ...item, joinedOn: today })),
    requests: [],
  }
  update((current) => ({ ...current, groups: [group, ...current.groups] }))
  return group
}

export const answerRequest = (groupId: string, personId: string, accept: boolean) =>
  patchGroup(groupId, (group) => {
    const person = group.requests.find((item) => item.id === personId)
    return {
      ...group,
      requests: group.requests.filter((item) => item.id !== personId),
      members: accept && person ? [...group.members, asMember(person)] : group.members,
    }
  })

export const setRole = (groupId: string, memberId: string, role: 'moderador' | 'aluno') =>
  patchGroup(groupId, (group) => ({
    ...group,
    members: group.members.map((item) => (item.id === memberId ? { ...item, role } : item)),
  }))

/** Blocking also removes; the student can't come back with the code. */
export const blockMember = (groupId: string, memberId: string) =>
  patchGroup(groupId, (group) => {
    const member = group.members.find((item) => item.id === memberId)
    if (!member) return group
    return {
      ...group,
      members: group.members.filter((item) => item.id !== memberId),
      blocked: [...group.blocked, { id: member.id, name: member.name, avatar: member.avatar }],
    }
  })

export const unblock = (groupId: string, personId: string) =>
  patchGroup(groupId, (group) => ({
    ...group,
    blocked: group.blocked.filter((item) => item.id !== personId),
  }))

export const deleteTeam = (groupId: string, teamId: string) =>
  patchGroup(groupId, (group) => ({
    ...group,
    teams: group.teams.filter((item) => item.id !== teamId),
    members: group.members.map((item) =>
      item.teamId === teamId ? { ...item, teamId: undefined } : item,
    ),
  }))

export const removeCheckin = (id: string, reason: string) =>
  patchCheckin(id, (item) => ({ ...item, removed: { reason, at: now() } }))
export const restoreCheckin = (id: string) =>
  patchCheckin(id, ({ removed: _removed, ...item }) => item)

/** Creates a tag, or changes the one with `id` everywhere it appears. */
export const saveTag = (draft: TagDraft, id?: string) =>
  update((current) => ({
    ...current,
    tags: id
      ? current.tags.map((tag) => (tag.id === id ? { ...draft, id } : tag))
      : [...current.tags, { ...draft, id: crypto.randomUUID() }],
  }))

/** Deletes the tag and takes it off everyone. */
export const deleteTag = (id: string) =>
  update((current) => ({
    ...current,
    tags: current.tags.filter((tag) => tag.id !== id),
    tagged: Object.fromEntries(
      Object.entries(current.tagged).map(([personId, person]) => [
        personId,
        { ...person, tags: person.tags.filter((item) => item !== id) },
      ]),
    ),
  }))

/** Gives the tag to the person, or takes it back. The tag itself stays. */
export const toggleTag = (person: RatsPerson, tagId: string) =>
  update((current) => {
    const tags = current.tagged[person.id]?.tags ?? []
    return {
      ...current,
      tagged: {
        ...current.tagged,
        [person.id]: {
          name: person.name,
          avatar: person.avatar,
          tags: tags.includes(tagId) ? tags.filter((id) => id !== tagId) : [tagId, ...tags],
        },
      },
    }
  })

export const resetRats = () => update(() => seedRats())
