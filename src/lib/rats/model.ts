/**
 * Elevn Club: the group model and the scoring rules, following GymRats' help center
 * (help.gymrats.app). Pure functions only, so the app and the panel always agree.
 *
 * - Challenge ("desafio"): start and end dates, one ranking for the whole period.
 * - Club ("clube"): never ends; the ranking restarts every week, month and year.
 */

export type GroupKind = 'desafio' | 'clube'

export type Scoring =
  | 'dias'
  | 'checkins'
  | 'pontos'
  | 'minutos'
  | 'distancia'
  | 'passos'
  | 'calorias'

export const scoringModes: { id: Scoring; label: string; unit: [string, string]; hint: string }[] =
  [
    {
      id: 'dias',
      label: 'Dias ativos',
      unit: ['dia', 'dias'],
      hint: 'Um ponto por dia com check-in. Vários no mesmo dia contam como um.',
    },
    {
      id: 'checkins',
      label: 'Total de check-ins',
      unit: ['check-in', 'check-ins'],
      hint: 'Um ponto por check-in, mesmo que seja mais de um no dia.',
    },
    {
      id: 'pontos',
      label: 'Pontos por atividade',
      unit: ['pt', 'pts'],
      hint: 'Cada atividade vale o que você definir, por check-in, por minuto ou por km.',
    },
    {
      id: 'minutos',
      label: 'Minutos',
      unit: ['min', 'min'],
      hint: 'Soma a duração de todos os check-ins.',
    },
    {
      id: 'distancia',
      label: 'Distância',
      unit: ['km', 'km'],
      hint: 'Soma os quilômetros de todos os check-ins.',
    },
    {
      id: 'passos',
      label: 'Passos',
      unit: ['passo', 'passos'],
      hint: 'Soma os passos informados nos check-ins.',
    },
    {
      id: 'calorias',
      label: 'Calorias',
      unit: ['kcal', 'kcal'],
      hint: 'Soma as calorias gastas informadas nos check-ins.',
    },
  ]

export const scoringOf = (id: Scoring) => scoringModes.find((mode) => mode.id === id)!

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
export const formatScore = (scoring: Scoring, value: number) => {
  const { unit } = scoringOf(scoring)
  return `${decimal.format(value)} ${value === 1 ? unit[0] : unit[1]}`
}
export const formatNumber = (value: number) => decimal.format(value)

/** What an activity pays: flat per check-in, or for every `every` minutes / km. */
export type ActivityBasis = 'checkin' | 'minutos' | 'km'
export type RatsActivity = {
  id: string
  icon: string
  name: string
  points: number
  basis: ActivityBasis
  every: number
}

export const activityRule = (activity: RatsActivity) =>
  activity.basis === 'checkin'
    ? `${formatNumber(activity.points)} pts por check-in`
    : `${formatNumber(activity.points)} pts a cada ${formatNumber(activity.every)} ${activity.basis === 'km' ? 'km' : 'min'}`

/** 0 = no limit. */
export type Limits = { day: number; week: number; month: number; total: number }

export type Verification = {
  mode: 'padrao' | 'rigorosa' | 'personalizada'
  /** How many days back a check-in can be dated (-1 = any day since the start). */
  backlogDays: number
  camera: boolean
  gallery: boolean
  /** Workouts logged in the Elevn app work like a synced device: no photo needed. */
  workout: boolean
}

export const verificationPresets: Record<'padrao' | 'rigorosa', Verification> = {
  padrao: { mode: 'padrao', backlogDays: -1, camera: true, gallery: true, workout: true },
  rigorosa: { mode: 'rigorosa', backlogDays: 0, camera: true, gallery: true, workout: true },
}

export const verificationText = (rules: Verification) =>
  rules.mode === 'padrao'
    ? 'Foto da câmera ou da galeria, ou treino registrado no app. Pode lançar dias passados.'
    : rules.mode === 'rigorosa'
      ? 'Só check-in do próprio dia. Foto da galeria vale apenas se foi tirada durante o treino.'
      : [
          rules.backlogDays < 0
            ? 'Pode lançar qualquer dia passado'
            : rules.backlogDays === 0
              ? 'Só check-in do próprio dia'
              : `Pode lançar até ${rules.backlogDays} ${rules.backlogDays === 1 ? 'dia' : 'dias'} atrás`,
          `Aceita ${[rules.camera && 'câmera', rules.gallery && 'galeria', rules.workout && 'treino do app'].filter(Boolean).join(', ')}`,
        ].join('. ') + '.'

export type MemberRole = 'admin' | 'moderador' | 'aluno'
export type RatsPerson = { id: string; name: string; avatar: string | null }
export type RatsMember = RatsPerson & { role: MemberRole; joinedOn: string; teamId?: string }
export type RatsTeam = { id: string; name: string }

export type RatsGroup = {
  id: string
  kind: GroupKind
  name: string
  description: string
  cover: string
  /** Day keys (yyyy-mm-dd). Clubs have no end. */
  start: string
  end?: string
  scoring: Scoring
  activities: RatsActivity[]
  limits: Limits
  /** Day the week restarts: 0 = Sunday … 1 = Monday (default). */
  weekStart: number
  verification: Verification
  /** Daily pose the student copies in the photo. Never changes the score. */
  poseOfDay: boolean
  access: 'aberto' | 'restrito'
  /** Shown to every student in the app, not only to those with the code. */
  listed: boolean
  code: string
  teamsEnabled: boolean
  teams: RatsTeam[]
  chatEnabled: boolean
  prizes: string[]
  rules: string[]
  members: RatsMember[]
  requests: (RatsPerson & { at: string })[]
  blocked: RatsPerson[]
}

export type CheckinActivity = { activityId: string; minutes?: number; km?: number }
export type RatsComment = { id: string; memberId: string; name: string; text: string; at: string }
/** Where the workout was. The point is rounded to about 100 m (`roundPoint`). */
export type CheckinPlace = { name: string; lat?: number; lng?: number }

/** Three decimals, about 100 m: enough to find the gym without giving an exact address. */
export const roundPoint = (value: number) => Math.round(value * 1000) / 1000

export const placeName = (place: CheckinPlace) => place.name || 'Local no mapa'

export const placeUrl = (place: CheckinPlace) =>
  place.lat === undefined || place.lng === undefined
    ? null
    : `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`

/** Invite link: /aluno?club=CODIGO (`rats` is the old name, still accepted). */
export const inviteParams = ['club', 'rats'] as const

export type RatsCheckin = {
  id: string
  groupId: string
  memberId: string
  title: string
  note: string
  photo: string
  proof: 'camera' | 'galeria' | 'treino'
  /** The app workout used as proof (its finish time): one check-in per group. */
  workoutAt?: number
  /** Workout day. */
  date: string
  /** When it was posted. */
  at: string
  minutes?: number
  km?: number
  steps?: number
  kcal?: number
  place?: CheckinPlace
  activities: CheckinActivity[]
  reactions: Record<string, string[]>
  comments: RatsComment[]
  /** Removed by the team: out of the ranking, with the reason shown to the student. */
  removed?: { reason: string; at: string }
}

export type RatsMessage = {
  id: string
  groupId: string
  memberId: string
  name: string
  avatar: string | null
  text: string
  at: string
}

/* ------------------------------------------------------------------ days */

export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
/** Noon, so adding days never trips on daylight saving. */
export const fromKey = (key: string) => new Date(`${key}T12:00:00`)
export const addDays = (key: string, days: number) => {
  const date = fromKey(key)
  date.setDate(date.getDate() + days)
  return dayKey(date)
}
export const daysBetween = (from: string, to: string) =>
  Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000)

export type Period = 'semana' | 'mes' | 'ano'
export type Range = { from: string; to: string }

export function weekRange(day: string, weekStart: number): Range {
  const from = addDays(day, -((fromKey(day).getDay() - weekStart + 7) % 7))
  return { from, to: addDays(from, 6) }
}

/** `offset` 0 is the current period, -1 the previous one… */
export function periodRange(period: Period, day: string, weekStart: number, offset = 0): Range {
  if (period === 'semana') return weekRange(addDays(day, offset * 7), weekStart)
  const [year, month] = day.split('-').map(Number)
  if (period === 'ano') return { from: `${year + offset}-01-01`, to: `${year + offset}-12-31` }
  return {
    from: dayKey(new Date(year, month - 1 + offset, 1, 12)),
    to: dayKey(new Date(year, month + offset, 0, 12)),
  }
}

export type GroupStatus = 'ativo' | 'em-breve' | 'encerrado'
export function groupStatus(group: RatsGroup, today = dayKey()): GroupStatus {
  if (group.start > today) return 'em-breve'
  if (group.end && group.end < today) return 'encerrado'
  return 'ativo'
}

export function challengeDays(group: RatsGroup, today = dayKey()) {
  const total = group.end ? daysBetween(group.start, group.end) + 1 : 0
  const day = Math.min(total, Math.max(0, daysBetween(group.start, today) + 1))
  return { total, day, left: Math.max(0, total - day) }
}

/* --------------------------------------------------------------- scoring */

/** Points of one activity: whole blocks only (20 min at "every 10 min" = 2 blocks). */
export function activityPoints(activity: RatsActivity, log: CheckinActivity) {
  if (activity.basis === 'checkin') return activity.points
  const amount = (activity.basis === 'km' ? log.km : log.minutes) ?? 0
  // The epsilon keeps 0.3 / 0.1 at 3 blocks instead of 2.
  return Math.floor(amount / activity.every + 1e-9) * activity.points
}

type Scorable = Pick<RatsCheckin, 'minutes' | 'km' | 'steps' | 'kcal' | 'activities'>

/** What a check-in is worth before the "one per day" rule and the limits. */
export function rawScore(group: RatsGroup, checkin: Scorable) {
  switch (group.scoring) {
    case 'dias':
    case 'checkins':
      return 1
    case 'minutos':
      return checkin.minutes ?? 0
    case 'distancia':
      return checkin.km ?? 0
    case 'passos':
      return checkin.steps ?? 0
    case 'calorias':
      return checkin.kcal ?? 0
    case 'pontos':
      return checkin.activities.reduce((sum, log) => {
        const activity = group.activities.find((item) => item.id === log.activityId)
        return activity ? sum + activityPoints(activity, log) : sum
      }, 0)
  }
}

const round = (value: number) => Math.round(value * 100) / 100

/**
 * Points each check-in really earned (id → points). Limits never block a check-in: the
 * exceeding points just don't count. They follow the calendar (week restart day, first
 * of the month), not the start of the challenge.
 */
export function creditScores(group: RatsGroup, checkins: RatsCheckin[]) {
  const credited = new Map<string, number>()
  const used = new Map<string, number>()
  const activeDays = new Set<string>()
  const ordered = checkins
    .filter((item) => item.groupId === group.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at))
  for (const item of ordered) {
    const outside = item.date < group.start || (group.end !== undefined && item.date > group.end)
    if (item.removed || outside) {
      credited.set(item.id, 0)
      continue
    }
    const dayId = `${item.memberId}|${item.date}`
    let value = rawScore(group, item)
    if (group.scoring === 'dias' && activeDays.has(dayId)) value = 0
    activeDays.add(dayId)
    const windows: [number, string][] = [
      [group.limits.day, `d|${dayId}`],
      [group.limits.week, `w|${item.memberId}|${weekRange(item.date, group.weekStart).from}`],
      [group.limits.month, `m|${item.memberId}|${item.date.slice(0, 7)}`],
      [group.limits.total, `t|${item.memberId}`],
    ]
    for (const [limit, key] of windows)
      if (limit > 0) value = Math.min(value, Math.max(0, limit - (used.get(key) ?? 0)))
    value = round(value)
    for (const [, key] of windows) used.set(key, round((used.get(key) ?? 0) + value))
    credited.set(item.id, value)
  }
  return credited
}

export type RankRow = { member: RatsMember; score: number; checkins: number; rank: number }

/** Standard competition ranking: ties share the place and the next one skips (1, 2, 2, 4). */
function withRanks<T extends { score: number }>(rows: T[]): (T & { rank: number })[] {
  return rows.map((row) => ({
    ...row,
    rank: 1 + rows.filter((other) => other.score > row.score).length,
  }))
}

/** The team follows the group but doesn't compete. */
export const competes = (member: RatsMember) => member.role !== 'admin'

/**
 * Ranking of a group. Pass a range for clubs; there, a check-in posted after the period
 * closed doesn't change its result.
 */
export function ranking(group: RatsGroup, checkins: RatsCheckin[], range?: Range): RankRow[] {
  const credited = creditScores(group, checkins)
  const rows = group.members.filter(competes).map((member) => {
    let score = 0
    let count = 0
    for (const item of checkins) {
      if (item.groupId !== group.id || item.memberId !== member.id || item.removed) continue
      if (range) {
        const postedLate = dayKey(new Date(item.at)) > range.to
        if (item.date < range.from || item.date > range.to || postedLate) continue
      }
      count += 1
      score += credited.get(item.id) ?? 0
    }
    return { member, score: round(score), checkins: count }
  })
  rows.sort((a, b) => b.score - a.score || a.member.name.localeCompare(b.member.name, 'pt-BR'))
  return withRanks(rows)
}

export type TeamRow = { team: RatsTeam; members: RankRow[]; score: number; rank: number }

/** A team's score is the sum of its members' scores. */
export function teamRanking(group: RatsGroup, rows: RankRow[]): TeamRow[] {
  const teams = group.teams.map((team) => {
    const members = rows.filter((row) => row.member.teamId === team.id)
    return { team, members, score: round(members.reduce((sum, row) => sum + row.score, 0)) }
  })
  teams.sort((a, b) => b.score - a.score || a.team.name.localeCompare(b.team.name, 'pt-BR'))
  return withRanks(teams)
}

/** Days in a row with a check-in, ending today or yesterday. */
export function dayStreak(days: string[], today = dayKey()) {
  const set = new Set(days)
  let cursor = set.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/* --------------------------------------------------------- check-in rules */

/** First and last workout day a check-in can have today, or null when it can't be made. */
export function checkinWindow(group: RatsGroup, today = dayKey()): Range | null {
  if (groupStatus(group, today) !== 'ativo') return null
  const { backlogDays } = group.verification
  const earliest = backlogDays < 0 ? group.start : addDays(today, -backlogDays)
  return { from: earliest < group.start ? group.start : earliest, to: today }
}

/**
 * Strict verification: a gallery photo must have been taken during the workout (at least
 * the last hour). `takenAt` is the file's own date in this prototype; the backend should
 * read the photo's EXIF date instead.
 */
export function photoInWindow(takenAt: number, minutes = 0, now = Date.now()) {
  return takenAt <= now + 60_000 && now - takenAt <= Math.max(60, minutes) * 60_000
}

const poses = [
  { emoji: '✌️', name: 'Faça um V com os dedos' },
  { emoji: '👍', name: 'Joinha para a câmera' },
  { emoji: '💪', name: 'Mostre o bíceps' },
  { emoji: '🤙', name: 'Hang loose' },
  { emoji: '🖐️', name: 'Mão aberta' },
  { emoji: '🫡', name: 'Bata continência' },
  { emoji: '👌', name: 'Sinal de ok' },
]
export const poseOf = (day = dayKey()) =>
  poses[((daysBetween('2026-01-01', day) % poses.length) + poses.length) % poses.length]

export const reactionEmojis = ['🔥', '💪', '👏', '❤️', '😂']

/** Codes avoid look-alikes (0/O, 1/I/L) because students type them. */
export function newCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const values = crypto.getRandomValues(new Uint32Array(6))
  return Array.from(values, (value) => letters[value % letters.length]).join('')
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
