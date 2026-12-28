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
import type { CardioEntry, CardioType } from '@/lib/cardio'
import { inviteParams } from '@/lib/rats/model'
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
import {
  habitStatus,
  localDay,
  newHabitDay,
  readHabits,
  weekCardioMinutes,
  writeHabits,
  type HabitDay,
  type HabitLog,
  type HabitStatus,
} from './habits'
import type { DoneExercise } from './history'
import { HomeTab } from './HomeTab'
import { RatsScreen } from './RatsScreen'
import { ShareStudio } from './ShareStudio'
import {
  appThemes,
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
  /** Cardio logged today, one entry per machine or activity. */
  cardioEntries: CardioEntry[]
  /** Kind of the last cardio logged, to start the form with it. */
  lastCardioType: CardioType | null
  weeklyCardioMinutes: number
  addCardio: (entry: Omit<CardioEntry, 'id'>) => void
  removeCardio: (id: string) => void
  /** Water and diet of a day, for the calendar. */
  habitsOn: (date: Date) => HabitStatus
  /** Profile photo (data URL or path); null shows the initials. */
  avatar: string | null
  setAvatar: (avatar: string | null) => void
  notifications: StudentNotification[]
  /** Theme the student picked (Conta → Aparência) and the one in use right now. */
  themePref: AppThemePref
  setThemePref: (pref: AppThemePref) => void
  themeMode: AppThemeMode
  /** Set when a finished workout goes to Elevn Club as a check-in. */
  ratsCheckin: boolean
  openRatsCheckin: () => void
  clearRatsCheckin: () => void
}

const AVATAR_KEY = 'elevn-student-avatar'
const THEME_KEY = 'elevn-app-tema'
const DAILY_KEY = `elevn-habits-${studentProfile.id}`

function dailyStorageKey() {
  return `${DAILY_KEY}:${window.location.pathname}:v2`
}

const AppContext = createContext<AppContextValue | null>(null)

export function useStudentApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useStudentApp must be used inside <StudentApp>')
  return value
}

const tabs: { id: AppTab; label: string; icon: string }[] = [
  { id: 'inicio', label: 'Início', icon: 'dashboard' },
  { id: 'treino', label: 'Treino', icon: 'training' },
  { id: 'dieta', label: 'Dieta', icon: 'meal' },
  { id: 'rats', label: 'Elevn Club', icon: 'trophy' },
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
  onThemeMode,
}: {
  startAt?: { tab: AppTab; route?: AppRoute }
  notifications?: StudentNotification[]
  /** Space for the status bar / notch when shown in a phone frame. */
  topInset?: number
  /** Theme on screen, so the frame around the app (status bar, browser bar) can match. */
  onThemeMode?: (mode: AppThemeMode) => void
}) {
  const [tab, setTabState] = useState<AppTab>(startAt?.tab ?? 'inicio')
  const [stack, setStack] = useState<AppRoute[]>(startAt?.route ? [startAt.route] : [])
  const [session, setSession] = useState<Session | null>(null)
  const [lastFinished, setLastFinished] = useState<FinishedSession | null>(null)
  const [day, setDay] = useState(() => localDay())
  const [habits, setHabits] = useState<HabitLog>({})
  const [avatar, setAvatarState] = useState<string | null>(studentProfile.avatar)
  const [ratsCheckin, setRatsCheckin] = useState(false)
  const clearRatsCheckin = useCallback(() => setRatsCheckin(false), [])
  const [now, setNow] = useState(() => Date.now())
  // Client-only: the app shows "today", streaks and timers, which differ from build time.
  const [mounted, setMounted] = useState(false)
  const [sheetHost, setSheetHost] = useState<HTMLDivElement | null>(null)
  const [themePref, setThemePrefState] = useState<AppThemePref>('light')
  const [systemLight, setSystemLight] = useState(false)
  useEffect(() => {
    // Read the saved theme before the first real paint, so a dark-theme student
    // doesn't see the light app flash in.
    try {
      const saved = window.localStorage.getItem(THEME_KEY)
      if (saved === 'dark' || saved === 'light' || saved === 'system') setThemePrefState(saved)
    } catch {
      /* storage unavailable: light theme */
    }
    setHabits(readHabits(dailyStorageKey()))
    // Elevn Club invite link: open on the group.
    const query = new URLSearchParams(window.location.search)
    if (inviteParams.some((name) => query.has(name))) setTabState('rats')
    setMounted(true)
  }, [])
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
    const updateDaily = (update: (day: HabitDay) => HabitDay) => {
      const today = localDay()
      setDay(today)
      setHabits((current) => {
        const next = { ...current, [today]: update(current[today] ?? newHabitDay()) }
        writeHabits(dailyStorageKey(), next)
        return next
      })
    }
    const todayLog = habits[day] ?? newHabitDay()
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
      eatenMeals: todayLog.meals,
      toggleMeal: (mealId) =>
        updateDaily((log) => ({
          ...log,
          meals: log.meals.includes(mealId)
            ? log.meals.filter((id) => id !== mealId)
            : [...log.meals, mealId],
        })),
      waterEntries: todayLog.water,
      addWater: (ml) => updateDaily((log) => ({ ...log, water: [...log.water, ml] })),
      undoWater: () => updateDaily((log) => ({ ...log, water: log.water.slice(0, -1) })),
      cardioEntries: todayLog.cardio,
      lastCardioType:
        Object.values(habits)
          .flatMap((log) => log.cardio)
          .at(-1)?.type ?? null,
      weeklyCardioMinutes: weekCardioMinutes(habits, day),
      addCardio: (entry) => {
        const id = `cardio-${Date.now().toString(36)}`
        updateDaily((log) => ({ ...log, cardio: [...log.cardio, { ...entry, id }] }))
      },
      removeCardio: (id) =>
        updateDaily((log) => ({ ...log, cardio: log.cardio.filter((entry) => entry.id !== id) })),
      habitsOn: (date) => habitStatus(habits, date, new Date()),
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
    day,
    habits,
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
  // The share studio is always dark.
  const shownMode = route?.name === 'share' ? 'dark' : themeMode
  useEffect(() => {
    if (mounted) onThemeMode?.(shownMode)
  }, [mounted, shownMode, onThemeMode])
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
    return (
      <div style={appThemes.light} className="h-full w-full bg-[var(--app-bg)]" aria-busy="true" />
    )
  }

  return (
    <AppContext.Provider value={value}>
      <SheetHostContext.Provider value={sheetHost}>
        <div
          ref={setSheetHost}
          style={appThemes[themeMode]}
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
                      'flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-xl py-1 text-center text-[11px] leading-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--app-gold)]',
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
