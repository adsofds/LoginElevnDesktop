'use client'

import { useMemo, useSyncExternalStore } from 'react'
import type { GymRatsChallenge, GymRatsCheckinPost, GymRatsRankingEntry } from '@/app/(frontend)/components/CreationWorkspace'

export const scoringLabels = {
  points: 'Pontos por atividade',
  days: 'Dias ativos',
  checkins: 'Total de check-ins',
  minutes: 'Total de minutos',
} as const

export type RatsSettings = {
  scoring: keyof typeof scoringLabels
  inviteCode: string
  backlogDays: number
  dailyScoreLimit: number
}

export const defaultRatsSettings: RatsSettings = {
  scoring: 'points',
  inviteCode: '',
  backlogDays: 0,
  dailyScoreLimit: 0,
}

export function ratsScoreUnit(settings = defaultRatsSettings) {
  return { points: 'pts', minutes: 'min', days: 'dia(s)', checkins: 'check-in(s)' }[settings.scoring]
}

export type RatsCommunity = { id: string; name: string; description: string }
export type RatsCommunityPost = { id: string; communityId: string; author: string; text: string; postedAt?: string }

export const initialRatsCommunities: RatsCommunity[] = [
  { id: 'elevn-comunidade', name: 'Comunidade Elevn', description: 'Compartilhe seus treinos, conquistas e sua rotina com a turma.' },
]

const initialCommunityPosts: RatsCommunityPost[] = [
  { id: 'elevn-boas-vindas', communityId: 'elevn-comunidade', author: 'Equipe Elevn', text: 'Bem-vindos! Este espaço é de vocês. Que tal contar como foi seu último treino?' },
]

type Snapshot = {
  challenges?: GymRatsChallenge[]
  feed?: GymRatsCheckinPost[]
  joined?: string[]
  communities?: RatsCommunity[]
  communityPosts?: RatsCommunityPost[]
}

const key = 'elevn-rats-prototype-v1'
const changed = 'elevn-rats:changed'
let volatile: string | undefined

function snapshot() {
  if (volatile) return volatile
  try {
    return window.sessionStorage.getItem(key) ?? '{}'
  } catch {
    return '{}'
  }
}

function parse(raw: string): Snapshot {
  try {
    const value = JSON.parse(raw)
    return {
      challenges: Array.isArray(value?.challenges) ? value.challenges : undefined,
      feed: Array.isArray(value?.feed) ? value.feed : undefined,
      joined: Array.isArray(value?.joined) ? value.joined : undefined,
      communities: Array.isArray(value?.communities) ? value.communities : undefined,
      communityPosts: Array.isArray(value?.communityPosts) ? value.communityPosts : undefined,
    }
  } catch { return {} }
}

function subscribe(notify: () => void) {
  const storage = (event: StorageEvent) => { if (event.key === key || event.key === null) notify() }
  window.addEventListener('storage', storage)
  window.addEventListener(changed, notify)
  return () => {
    window.removeEventListener('storage', storage)
    window.removeEventListener(changed, notify)
  }
}

export function useRatsDemo() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '{}')
  return useMemo(() => parse(raw), [raw])
}

export function updateRatsDemo(update: (current: Snapshot) => Snapshot) {
  const next = JSON.stringify(update(parse(snapshot())))
  try {
    window.sessionStorage.setItem(key, next)
    volatile = undefined
  } catch {
    volatile = next
  }
  window.dispatchEvent(new Event(changed))
}

export function useRatsCommunityPosts(communityId: string) {
  const demo = useRatsDemo()
  return (demo.communityPosts ?? initialCommunityPosts).filter((post) => post.communityId === communityId)
}

export function publishRatsCommunityPost(communityId: string, author: string, text: string) {
  const content = text.trim()
  if (!content || content.length > 500) return false
  const post = { id: crypto.randomUUID(), communityId, author, text: content, postedAt: new Date().toISOString() }
  updateRatsDemo((current) => ({ ...current, communityPosts: [post, ...(current.communityPosts ?? initialCommunityPosts)] }))
  return true
}

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function relativeDate(offset: number) {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

export function ratsRanking(challenge: GymRatsChallenge, feed: GymRatsCheckinPost[], seed: GymRatsRankingEntry[] = []) {
  const settings = challenge.settings ?? defaultRatsSettings
  const seeded = new Map<string, GymRatsRankingEntry>(
    settings.scoring === 'points' ? seed.map((member) => [member.name, { ...member }]) : [],
  )
  const days = new Map<string, number>()
  const activityCounts = new Map<string, number>()
  const posts = feed.filter((post) => post.challengeId === challenge.id && post.workoutOrMealTag !== 'Post oficial')
    .sort((a, b) => (a.postedAtIso ?? '').localeCompare(b.postedAtIso ?? ''))
  for (const post of posts) {
    const key = `${post.studentName}:${post.activityDate ?? (post.postedAtIso ? dateKey(new Date(post.postedAtIso)) : post.id)}`
    const member = seeded.get(post.studentName)
    if (!post.studentCheckin) {
      if (member && post.status === 'reprovado') member.points = Math.max(0, member.points - post.pointsEarned)
      continue
    }
    if (post.status === 'reprovado') continue
    const result = member ?? {
      id: post.studentName, name: post.studentName, avatar: post.studentAvatar,
      workoutsPaid: 0, cardioDone: 0, mealsLogged: 0, waterDays: 0, streakDays: 0, goalBadge: '', points: 0,
    }
    const dayScore = days.get(key) ?? 0
    const activity = challenge.activities.find((item) => item.id === post.activityId)
    if (!activity) continue
    const activityKey = `${key}:${post.activityId}`
    const count = activityCounts.get(activityKey) ?? 0
    activityCounts.set(activityKey, count + 1)
    const base = count >= activity.dailyLimit ? 0
      : settings.scoring === 'days' ? Number(!dayScore)
      : settings.scoring === 'checkins' ? 1
        : settings.scoring === 'minutes' ? (post.minutes ?? 0)
          : post.pointsEarned
    const score = settings.dailyScoreLimit > 0 ? Math.min(base, Math.max(0, settings.dailyScoreLimit - dayScore)) : base
    days.set(key, dayScore + score)
    result.points += score
    seeded.set(post.studentName, result)
  }
  return [...seeded.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
}
