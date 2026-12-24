'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  studentProfile,
  workouts,
  type ExerciseAlternative,
  type PlannedSet,
  type Workout,
} from '@/lib/demo-student-app'
import type { StudentNotification } from '@/lib/student-notifications'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { AccountTab, NotificationsScreen, PhotosScreen } from './AccountTab'
import { DietTab } from './DietTab'
import type { DoneExercise } from './history'
import { HomeTab } from './HomeTab'
import { RatsScreen } from './RatsScreen'
import { ShareStudio } from './ShareStudio'
import {
  appTheme,
  appThemes,
  ratsTheme,
  formatClock,
  SheetHostContext,
  type AppThemeMode,
  type AppThemePref,
} from './ui'
import {
  CalendarScreen,
  DoneWorkoutScreen,
  HistoryScreen,
  SessionScreen,
  SummaryScreen,
  WorkoutDetail,
  WorkoutTab,
} from './WorkoutTab'

export type AppTab = 'inicio' | 'treino' | 'dieta' | 'rats' | 'conta'

export type AppRoute =
  | { name: 'workout'; code: Workout['code'] }
  | { name: 'session' }
  | { name: 'summary' }
  | { name: 'calendar' }
  | { name: 'history' }
  | { name: 'photos' }
  | { name: 'notifications' }
  /** A finished workout from the history ('hoje' = the one just finished). */
  | { name: 'done'; key: string }
  /** Share studio (Strava-style stickers) for a finished workout. */
  | { name: 'share'; key: string }

export type SetLog = PlannedSet & { kgInput: string; repsInput: string; done: boolean }

export type Session = {
  code: Workout['code']
  startedAt: number
  sets: Record<string, SetLog[]>
  rest: { endsAt: number; total: number; exercise: string } | null
  /** Exercises swapped for a coach-approved substitute today (exercise id → alternative). */
  swaps?: Record<string, ExerciseAlternative>
}

export type FinishedSession = {
  code: Workout['code']
  finishedAt: number
  seconds: number
  volume: number
  sets: number
  prs: number
  /** What was actually logged, set by set. */
  log: DoneExercise[]
  /** Observation for the coach written when finishing. */
  note?: string
}

type AppContextValue = {
  tab: AppTab
  setTab: (tab: AppTab) => void
  push: (route: AppRoute) => void
  pop: () => void
  replace: (route: AppRoute) => void
  session: Session | null
  now: number
  startSession: (code: Workout['code']) => void
  updateSet: (exerciseId: string, index: number, patch: Partial<SetLog>) => void
  toggleSetDone: (exerciseId: string, index: number) => void
  /** Swap an exercise for one of its substitutes (null goes back to the original). */
  swapExercise: (exerciseId: string, alternative: ExerciseAlternative | null) => void
  addSet: (exerciseId: string) => void
  adjustRest: (deltaSec: number) => void
  skipRest: () => void
  /** Saves the session. `note` goes to the coach (required when no set was marked). */
  finishSession: (note?: string) => void
  discardSession: () => void
  lastFinished: FinishedSession | null
  eatenMeals: string[]
  toggleMeal: (mealId: string) => void
  waterEntries: number[]
  addWater: (ml: number) => void
  undoWater: () => void
  cardioMinutes: number
  weeklyCardioMinutes: number
  saveCardio: (minutes: number) => void
  /** Profile photo (data URL or path); null shows the initials. */
  avatar: string | null
  setAvatar: (avatar: string | null) => void
  notifications: StudentNotification[]
  /** Theme the student picked (Conta → Aparência) and the one in use right now. */
  themePref: AppThemePref
  setThemePref: (pref: AppThemePref) => void
  themeMode: AppThemeMode
  /** Set when a finished workout goes to Elevn Rats as a check-in. */
  ratsCheckin: boolean
  openRatsCheckin: () => void
  clearRatsCheckin: () => void
}

const AVATAR_KEY = 'elevn-student-avatar'
const THEME_KEY = 'elevn-app-tema'
const DAILY_KEY = `elevn-habits-${studentProfile.id}`
const emptyWaterEntries: number[] = []

type DailyLog = { day: string; water: number[]; cardioMinutes: number }
type WeeklyCardio = { week: string; minutes: Record<string, number> }

function dailyStorageKey() {
  return `${DAILY_KEY}:${window.location.pathname}`
}

const AppContext = createContext<AppContextValue | null>(null)

function localDay(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function weekOf(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  const monday = new Date(year, month - 1, date)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return localDay(monday)
}

export function useStudentApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useStudentApp must be used inside <StudentApp>')
  return value
}

const tabs: { id: AppTab; label: string; icon: string }[] = [
  { id: 'inicio', label: 'Início', icon: 'dashboard' },
  { id: 'treino', label: 'Treino', icon: 'training' },
  { id: 'dieta', label: 'Dieta', icon: 'meal' },
  { id: 'rats', label: 'Elevn Rats', icon: 'trophy' },
  { id: 'conta', label: 'Conta', icon: 'settings' },
]

/**
 * Empty log for a session. On the first time doing a workout there is nothing to
 * compare with, so "Anterior" stays empty and no set can count as a record.
 */
function freshSets(workout: Workout, firstTime = false): Record<string, SetLog[]> {
  return Object.fromEntries(
    workout.exercises.map((exercise) => [
      exercise.id,
      exercise.sets.map((set) => ({
        ...set,
        previous: firstTime ? undefined : set.previous,
        kgInput: '',
        repsInput: '',
        done: false,
      })),
    ]),
  )
}

/**
 * The student app (mobile only). Rendered inside a phone frame in the panel preview and
 * full screen at /aluno. `startAt` lets the preview jump straight to a screen.
 */
export default function StudentApp({
  startAt,
  notifications = [],
  topInset = 0,
}: {
  startAt?: { tab: AppTab; route?: AppRoute }
  notifications?: StudentNotification[]
  /** Space for the status bar / notch when shown in a phone frame. */
  topInset?: number
}) {
  const [tab, setTabState] = useState<AppTab>(startAt?.tab ?? 'inicio')
  const [stack, setStack] = useState<AppRoute[]>(startAt?.route ? [startAt.route] : [])
  const [session, setSession] = useState<Session | null>(null)
  const [lastFinished, setLastFinished] = useState<FinishedSession | null>(null)
  const [eatenMeals, setEatenMeals] = useState<string[]>(['cafe', 'lanche1'])
  const [day, setDay] = useState(() => localDay())
  const [dailyLog, setDailyLog] = useState<DailyLog | null>(null)
  const [weeklyCardio, setWeeklyCardio] = useState<WeeklyCardio | null>(null)
  const [avatar, setAvatarState] = useState<string | null>(studentProfile.avatar)
  const [ratsCheckin, setRatsCheckin] = useState(false)
  const clearRatsCheckin = useCallback(() => setRatsCheckin(false), [])
  const [now, setNow] = useState(() => Date.now())
  // Client-only: the app shows "today", streaks and timers, which differ from build time.
  const [mounted, setMounted] = useState(false)
  const [sheetHost, setSheetHost] = useState<HTMLDivElement | null>(null)
  const [themePref, setThemePrefState] = useState<AppThemePref>('dark')
  const [systemLight, setSystemLight] = useState(false)
  useEffect(() => {
    // Read the saved theme before the first real paint, so a light-theme student
    // doesn't see the dark app flash in.
    try {
      const saved = window.localStorage.getItem(THEME_KEY)
      if (saved === 'dark' || saved === 'light' || saved === 'system') setThemePrefState(saved)
    } catch {
      /* storage unavailable: dark theme */
    }
    try {
      const raw = window.sessionStorage.getItem(dailyStorageKey())
      const saved: DailyLog | null = raw ? JSON.parse(raw) : null
      if (
        saved?.day === localDay() &&
        Array.isArray(saved.water) &&
        saved.water.every((ml) => Number.isInteger(ml) && ml > 0 && ml <= 3000) &&
        Number.isInteger(saved.cardioMinutes) &&
        saved.cardioMinutes >= 0 &&
        saved.cardioMinutes <= 1440
      ) {
        setDailyLog(saved)
      }
      const cardioRaw = window.sessionStorage.getItem(`${dailyStorageKey()}:cardio`)
      const cardio: WeeklyCardio | null = cardioRaw ? JSON.parse(cardioRaw) : null
      const today = localDay()
      const week = weekOf(today)
      if (
        cardio?.week === week &&
        cardio.minutes &&
        Object.values(cardio.minutes).every(
          (min) => Number.isInteger(min) && min >= 0 && min <= 1440,
        )
      ) {
        setWeeklyCardio(cardio)
      } else if (
        saved?.day === today &&
        Number.isInteger(saved.cardioMinutes) &&
        saved.cardioMinutes > 0 &&
        saved.cardioMinutes <= 1440
      ) {
        setWeeklyCardio({ week, minutes: { [today]: saved.cardioMinutes } })
      }
    } catch {
      /* Storage unavailable: entries still work in memory. */
    }
    // Elevn Rats invite link: open on the group.
    if (new URLSearchParams(window.location.search).has('rats')) setTabState('rats')
    setMounted(true)
  }, [])
  useEffect(() => {
    if (!dailyLog) return
    try {
      window.sessionStorage.setItem(dailyStorageKey(), JSON.stringify(dailyLog))
    } catch {
      /* Keep the in-memory log if storage is unavailable. */
    }
  }, [dailyLog])
  useEffect(() => {
    if (!weeklyCardio) return
    try {
      window.sessionStorage.setItem(`${dailyStorageKey()}:cardio`, JSON.stringify(weeklyCardio))
    } catch {
      /* Keep the in-memory log if storage is unavailable. */
    }
  }, [weeklyCardio])
  // "Automático" follows the phone's light/dark setting, live.
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!query) return
    const sync = () => setSystemLight(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  const setThemePref = useCallback((pref: AppThemePref) => {
    setThemePrefState(pref)
    try {
      window.localStorage.setItem(THEME_KEY, pref)
    } catch {
      /* blocked storage: the theme still changes for this session */
    }
  }, [])
  const themeMode: AppThemeMode =
    themePref === 'system' ? (systemLight ? 'light' : 'dark') : themePref

  // Demo: the photo the student picks stays on this device. With app login it goes to the
  // student's record (Payload Media) and shows in the panel too.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AVATAR_KEY)
      if (saved !== null) setAvatarState(saved || null)
    } catch {
      /* storage unavailable: keep the default photo */
    }
  }, [])
  const setAvatar = useCallback((next: string | null) => {
    setAvatarState(next)
    try {
      window.localStorage.setItem(AVATAR_KEY, next ?? '')
    } catch {
      /* storage full or blocked: the photo still changes for this session */
    }
  }, [])

  useEffect(() => {
    if (!session) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session])

  useEffect(() => {
    const syncDay = () => setDay(localDay())
    syncDay()
    const timer = window.setInterval(syncDay, 1000)
    window.addEventListener('focus', syncDay)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', syncDay)
    }
  }, [])

  // Preview shortcuts that start inside a workout need a session to exist.
  useEffect(() => {
    if (startAt?.route?.name === 'session' && !session) {
      const workout = workouts[1]
      const sets = freshSets(workout)
      // Show the log mid-workout: first exercise done, rest timer running.
      sets[workout.exercises[0].id] = sets[workout.exercises[0].id].map((set, index) => ({
        ...set,
        kgInput: index < 2 ? String(set.kg) : '',
        repsInput: index < 2 ? String(set.reps) : '',
        done: index < 2,
      }))
      setSession({
        code: workout.code,
        startedAt: Date.now() - 14 * 60_000,
        sets,
        rest: { endsAt: Date.now() + 64_000, total: 90, exercise: workout.exercises[0].name },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Rest timer: clear when it ends and buzz if the device allows it.
  useEffect(() => {
    if (session?.rest && now >= session.rest.endsAt) {
      try {
        window.navigator.vibrate?.([120, 80, 120])
      } catch {
        /* no vibration */
      }
      setSession((current) => (current ? { ...current, rest: null } : current))
    }
  }, [now, session])

  const value = useMemo<AppContextValue>(() => {
    const workoutOf = (code: Workout['code']) => workouts.find((item) => item.code === code)!
    const updateDaily = (update: (log: DailyLog) => DailyLog) => {
      const today = localDay()
      setDay(today)
      setDailyLog((current) =>
        update(current?.day === today ? current : { day: today, water: [], cardioMinutes: 0 }),
      )
    }
    const todayLog = dailyLog?.day === day ? dailyLog : null
    const weekLog = weeklyCardio?.week === weekOf(day) ? weeklyCardio.minutes : {}
    return {
      tab,
      setTab: (next) => {
        setTabState(next)
        setStack([])
      },
      push: (route) => setStack((current) => [...current, route]),
      pop: () => setStack((current) => current.slice(0, -1)),
      replace: (route) => setStack((current) => [...current.slice(0, -1), route]),
      session,
      now,
      startSession: (code) => {
        const workout = workoutOf(code)
        const firstTime = workout.timesDone + (lastFinished?.code === code ? 1 : 0) === 0
        setSession({ code, startedAt: Date.now(), sets: freshSets(workout, firstTime), rest: null })
        setNow(Date.now())
        setStack((current) => [...current, { name: 'session' }])
      },
      updateSet: (exerciseId, index, patch) =>
        setSession((current) =>
          current
            ? {
                ...current,
                sets: {
                  ...current.sets,
                  [exerciseId]: current.sets[exerciseId].map((set, i) =>
                    i === index ? { ...set, ...patch } : set,
                  ),
                },
              }
            : current,
        ),
      toggleSetDone: (exerciseId, index) =>
        setSession((current) => {
          if (!current) return current
          const exercise = workoutOf(current.code).exercises.find((item) => item.id === exerciseId)!
          const set = current.sets[exerciseId][index]
          const done = !set.done
          // Empty inputs take the planned values, like Hevy's placeholders.
          const filled = {
            ...set,
            done,
            kgInput: set.kgInput || String(set.kg),
            repsInput: set.repsInput || String(set.reps),
          }
          return {
            ...current,
            sets: {
              ...current.sets,
              [exerciseId]: current.sets[exerciseId].map((item, i) =>
                i === index ? filled : item,
              ),
            },
            rest:
              done && exercise.restSec
                ? {
                    endsAt: Date.now() + exercise.restSec * 1000,
                    total: exercise.restSec,
                    exercise: exercise.name,
                  }
                : current.rest,
          }
        }),
      addSet: (exerciseId) =>
        setSession((current) => {
          if (!current) return current
          const list = current.sets[exerciseId]
          const last = list[list.length - 1]
          return {
            ...current,
            sets: {
              ...current.sets,
              [exerciseId]: [
                ...list,
                {
                  ...last,
                  type: 'normal',
                  previous: undefined,
                  kgInput: '',
                  repsInput: '',
                  done: false,
                },
              ],
            },
          }
        }),
      adjustRest: (delta) =>
        setSession((current) =>
          current?.rest
            ? {
                ...current,
                rest: {
                  ...current.rest,
                  endsAt: Math.max(Date.now() + 1000, current.rest.endsAt + delta * 1000),
                  total: Math.max(5, current.rest.total + delta),
                },
              }
            : current,
        ),
      skipRest: () => setSession((current) => (current ? { ...current, rest: null } : current)),
      swapExercise: (exerciseId, alternative) =>
        setSession((current) => {
          if (!current) return current
          const swaps = { ...current.swaps }
          if (alternative) swaps[exerciseId] = alternative
          else delete swaps[exerciseId]
          // Loads of another exercise don't compare: no "Anterior" and no records for it.
          const original = workoutOf(current.code).exercises.find((item) => item.id === exerciseId)
          const sets = current.sets[exerciseId].map((set, index) => ({
            ...set,
            previous: alternative ? undefined : original?.sets[index]?.previous,
            kgInput: '',
            repsInput: '',
            done: false,
          }))
          return { ...current, swaps, sets: { ...current.sets, [exerciseId]: sets } }
        }),
      finishSession: (note?: string) => {
        if (!session) return
        const workout = workoutOf(session.code)
        let volume = 0
        let sets = 0
        let prs = 0
        const log: DoneExercise[] = []
        for (const exercise of workout.exercises) {
          const done: DoneExercise['sets'] = []
          for (const set of session.sets[exercise.id] ?? []) {
            if (!set.done) continue
            const kg = Number(set.kgInput.replace(',', '.')) || 0
            const reps = Number(set.repsInput) || 0
            sets += 1
            if (exercise.muscle !== 'Cardio') volume += kg * reps
            const pr = !!set.previous && kg > 0 && kg * reps > set.previous.kg * set.previous.reps
            if (pr) prs += 1
            done.push({ type: set.type, kg, reps, pr })
          }
          log.push({
            id: exercise.id,
            name: session.swaps?.[exercise.id]?.name ?? exercise.name,
            muscle: exercise.muscle,
            sets: done,
          })
        }
        setLastFinished({
          code: session.code,
          finishedAt: Date.now(),
          log,
          note: note?.trim() || undefined,
          seconds: Math.round((Date.now() - session.startedAt) / 1000),
          volume: Math.round(volume),
          sets,
          prs,
        })
        setSession(null)
        setStack([{ name: 'summary' }])
        setTabState('treino')
      },
      discardSession: () => {
        setSession(null)
        setStack([])
      },
      lastFinished,
      eatenMeals,
      toggleMeal: (mealId) =>
        setEatenMeals((current) =>
          current.includes(mealId) ? current.filter((id) => id !== mealId) : [...current, mealId],
        ),
      waterEntries: todayLog?.water ?? emptyWaterEntries,
      addWater: (ml) => updateDaily((log) => ({ ...log, water: [...log.water, ml] })),
      undoWater: () => updateDaily((log) => ({ ...log, water: log.water.slice(0, -1) })),
      cardioMinutes: weekLog[day] ?? 0,
      weeklyCardioMinutes: Object.values(weekLog).reduce((sum, min) => sum + min, 0),
      saveCardio: (minutes) => {
        const today = localDay()
        const week = weekOf(today)
        setDay(today)
        setWeeklyCardio((current) => ({
          week,
          minutes: { ...(current?.week === week ? current.minutes : {}), [today]: minutes },
        }))
      },
      avatar,
      setAvatar,
      notifications,
      themePref,
      setThemePref,
      themeMode,
      ratsCheckin,
      openRatsCheckin: () => {
        setRatsCheckin(true)
        setStack([])
        setTabState('rats')
      },
      clearRatsCheckin,
    }
  }, [
    tab,
    session,
    now,
    lastFinished,
    eatenMeals,
    day,
    dailyLog,
    weeklyCardio,
    avatar,
    setAvatar,
    notifications,
    themePref,
    setThemePref,
    themeMode,
    ratsCheckin,
    clearRatsCheckin,
  ])

  const route = stack[stack.length - 1]
  const fullScreen =
    route?.name === 'session' || route?.name === 'summary' || route?.name === 'share'

  let screen: ReactNode
  if (route) {
    switch (route.name) {
      case 'workout':
        screen = <WorkoutDetail code={route.code} />
        break
      case 'session':
        screen = <SessionScreen />
        break
      case 'summary':
        screen = <SummaryScreen />
        break
      case 'calendar':
        screen = <CalendarScreen />
        break
      case 'history':
        screen = <HistoryScreen />
        break
      case 'photos':
        screen = <PhotosScreen />
        break
      case 'notifications':
        screen = <NotificationsScreen />
        break
      case 'done':
        screen = <DoneWorkoutScreen doneKey={route.key} />
        break
      case 'share':
        screen = <ShareStudio doneKey={route.key} />
        break
    }
  } else {
    screen =
      tab === 'inicio' ? (
        <HomeTab />
      ) : tab === 'treino' ? (
        <WorkoutTab />
      ) : tab === 'dieta' ? (
        <DietTab />
      ) : tab === 'rats' ? (
        <RatsScreen />
      ) : (
        <AccountTab />
      )
  }

  const sessionWorkout = session ? workouts.find((item) => item.code === session.code) : null
  const showSessionBar = session && route?.name !== 'session'

  if (!mounted) {
    return <div style={appTheme} className="h-full w-full bg-[var(--app-bg)]" aria-busy="true" />
  }

  return (
    <AppContext.Provider value={value}>
      <SheetHostContext.Provider value={sheetHost}>
        <div
          ref={setSheetHost}
          style={tab === 'rats' && !route ? ratsTheme : appThemes[themeMode]}
          className="relative flex h-full w-full flex-col overflow-clip bg-[var(--app-bg)] font-sans text-white antialiased [-webkit-tap-highlight-color:transparent]"
        >
          {/* Gold glow at the top, like the Smart Fit app */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[140%] -translate-x-1/2 rounded-[50%] opacity-40 blur-3xl"
            style={{
              background: 'radial-gradient(closest-side, var(--app-glow), transparent)',
            }}
          />
          {topInset > 0 && (
            <div
              aria-hidden="true"
              className="relative z-30 shrink-0 bg-[var(--app-bg)]/90 backdrop-blur"
              style={{ height: topInset }}
            />
          )}
          <main
            key={`${tab}-${stack.length}-${route?.name ?? 'root'}`}
            className={cx(
              'relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] animate-[app-screen-in_200ms_ease-out] motion-reduce:animate-none',
              fullScreen ? 'pb-6' : 'pb-28',
            )}
          >
            {screen}
          </main>

          {showSessionBar && sessionWorkout && (
            <button
              type="button"
              onClick={() => value.push({ name: 'session' })}
              className="absolute inset-x-3 bottom-[84px] z-20 flex items-center gap-3 rounded-2xl bg-[var(--app-gold)] px-4 py-3 text-left text-[var(--app-on-gold)] shadow-lg"
            >
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--app-on-gold)]/50 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2.5 rounded-full bg-[var(--app-on-gold)]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold tracking-wide uppercase opacity-70">
                  Treino em andamento
                </span>
                <span className="block truncate text-sm font-semibold">
                  Treino {sessionWorkout.code} · {sessionWorkout.title}
                </span>
              </span>
              <span className="font-semibold tabular-nums">
                {formatClock(Math.round((now - session!.startedAt) / 1000))}
              </span>
            </button>
          )}

          {!fullScreen && (
            <nav
              aria-label="Abas do app"
              className="absolute inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-[var(--app-line)] bg-[var(--app-bg)]/95 px-2 pt-2 pb-6 backdrop-blur"
            >
              {tabs.map((item) => {
                const active = tab === item.id && !route
                const current = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => value.setTab(item.id)}
                    aria-current={current ? 'page' : undefined}
                    className={cx(
                      'flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-xl py-1 text-center text-sm leading-4 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-gold)]',
                      current ? 'text-[var(--app-gold)]' : 'text-white/75',
                    )}
                  >
                    <span
                      className={cx(
                        'grid h-7 w-12 place-items-center rounded-full transition-colors',
                        active ? 'bg-white/10' : '',
                      )}
                    >
                      <Icon name={item.icon} className="size-[22px]" />
                    </span>
                    {item.label}
                  </button>
                )
              })}
            </nav>
          )}
        </div>
      </SheetHostContext.Provider>
    </AppContext.Provider>
  )
}
