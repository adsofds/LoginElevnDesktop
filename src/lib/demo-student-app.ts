/**
 * Demo data for the student app preview (Lucas Andrade). Mirrors what the panel shows in
 * his file so the coach sees the same plan on both sides. Replace with Payload data when
 * the student app goes live.
 */

import { demoLiveClinWeighIn } from './demo-liveclin'

const img = (id: string, w = 480) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=70&auto=format&fit=crop`

export type SetType = 'aquecimento' | 'normal' | 'falha'

export type PlannedSet = {
  type: SetType
  kg: number
  reps: number
  /** What the student did last time (Hevy's "Anterior" column). */
  previous?: { kg: number; reps: number }
}

export type Exercise = {
  id: string
  name: string
  muscle: string
  equipment: string
  restSec: number
  /** Length of Breno's own video for the exercise. */
  videoLength: string
  trainerNote?: string
  /**
   * Substitutes registered by the coach, for emergencies only (machine taken, crowded gym,
   * no time). The student can swap during the workout.
   */
  alternatives?: ExerciseAlternative[]
  sets: PlannedSet[]
}

export type ExerciseAlternative = { id: string; name: string; equipment: string; note?: string }

export type Workout = {
  code: 'A' | 'B' | 'C' | 'D'
  title: string
  focus: string
  minutes: number
  /** Times the student has done this workout so far. */
  timesDone: number
  muscles: string[]
  exercises: Exercise[]
}

const s = (type: SetType, kg: number, reps: number, prev?: [number, number]): PlannedSet => ({
  type,
  kg,
  reps,
  previous: prev ? { kg: prev[0], reps: prev[1] } : undefined,
})

export const workouts: Workout[] = [
  {
    code: 'A',
    title: 'Peito, Ombro e Tríceps',
    focus: 'Empurrar',
    timesDone: 8,
    muscles: ['Peito', 'Ombros', 'Tríceps'],
    minutes: 55,
    exercises: [
      {
        id: 'supino-reto',
        name: 'Supino reto com barra',
        muscle: 'Peitoral',
        equipment: 'Barra',
        restSec: 120,
        videoLength: '0:48',
        trainerNote: 'Desce controlando em 3 segundos. Escápulas presas no banco.',
        alternatives: [
          { id: 'supino-halteres', name: 'Supino reto com halteres', equipment: 'Halteres' },
          {
            id: 'supino-maquina',
            name: 'Supino na máquina',
            equipment: 'Máquina',
            note: 'Mesma faixa de repetições.',
          },
        ],
        sets: [
          s('aquecimento', 20, 15, [20, 15]),
          s('normal', 50, 10, [50, 9]),
          s('normal', 50, 10, [50, 8]),
          s('normal', 50, 8, [47.5, 8]),
        ],
      },
      {
        id: 'supino-inclinado',
        name: 'Supino inclinado com halteres',
        muscle: 'Peitoral superior',
        equipment: 'Halteres',
        restSec: 90,
        videoLength: '0:41',
        alternatives: [
          {
            id: 'supino-inclinado-maquina',
            name: 'Supino inclinado na máquina',
            equipment: 'Máquina',
          },
        ],
        sets: [
          s('normal', 22, 12, [20, 12]),
          s('normal', 22, 10, [20, 12]),
          s('normal', 22, 10, [20, 10]),
        ],
      },
      {
        id: 'desenvolvimento',
        name: 'Desenvolvimento com halteres',
        muscle: 'Ombros',
        equipment: 'Halteres',
        restSec: 90,
        videoLength: '0:36',
        sets: [
          s('normal', 16, 12, [16, 11]),
          s('normal', 16, 10, [16, 10]),
          s('normal', 16, 10, [14, 10]),
        ],
      },
      {
        id: 'elevacao-lateral',
        name: 'Elevação lateral',
        muscle: 'Ombros',
        equipment: 'Halteres',
        restSec: 60,
        videoLength: '0:29',
        trainerNote: 'Bi-set com o próximo exercício.',
        sets: [
          s('normal', 8, 15, [8, 15]),
          s('normal', 8, 15, [8, 13]),
          s('falha', 6, 15, [6, 15]),
        ],
      },
      {
        id: 'triceps-corda',
        name: 'Tríceps na polia com corda',
        muscle: 'Tríceps',
        equipment: 'Polia',
        restSec: 60,
        videoLength: '0:33',
        sets: [
          s('normal', 25, 12, [25, 12]),
          s('normal', 25, 12, [25, 11]),
          s('falha', 20, 15, [20, 14]),
        ],
      },
      {
        id: 'flexao',
        name: 'Flexão de braço',
        muscle: 'Peitoral',
        equipment: 'Peso corporal',
        restSec: 60,
        videoLength: '0:25',
        sets: [s('falha', 0, 15, [0, 14]), s('falha', 0, 12, [0, 12])],
      },
    ],
  },
  {
    code: 'B',
    title: 'Dorsal e Bíceps',
    focus: 'Puxar',
    timesDone: 7,
    muscles: ['Costas', 'Bíceps'],
    minutes: 50,
    exercises: [
      {
        id: 'puxada',
        name: 'Puxada frontal na polia',
        muscle: 'Dorsal',
        equipment: 'Polia',
        restSec: 90,
        videoLength: '0:44',
        trainerNote: 'Peito alto, puxe com os cotovelos e não balance o tronco.',
        alternatives: [
          { id: 'puxada-triangulo', name: 'Puxada com triângulo', equipment: 'Polia' },
          { id: 'barra-fixa-assistida', name: 'Barra fixa assistida', equipment: 'Gravitron' },
        ],
        sets: [
          s('aquecimento', 30, 15, [30, 15]),
          s('normal', 55, 10, [55, 10]),
          s('normal', 55, 10, [55, 9]),
          s('normal', 55, 8, [50, 10]),
        ],
      },
      {
        id: 'remada-curvada',
        name: 'Remada curvada com barra',
        muscle: 'Dorsal',
        equipment: 'Barra',
        restSec: 120,
        videoLength: '0:52',
        alternatives: [
          { id: 'remada-maquina', name: 'Remada sentada na máquina', equipment: 'Máquina' },
        ],
        sets: [
          s('normal', 40, 10, [40, 10]),
          s('normal', 40, 10, [40, 9]),
          s('normal', 40, 8, [37.5, 10]),
        ],
      },
      {
        id: 'remada-unilateral',
        name: 'Remada unilateral com halter',
        muscle: 'Dorsal',
        equipment: 'Halter',
        restSec: 60,
        videoLength: '0:38',
        sets: [
          s('normal', 24, 12, [22, 12]),
          s('normal', 24, 12, [22, 12]),
          s('normal', 24, 10, [22, 10]),
        ],
      },
      {
        id: 'rosca-direta',
        name: 'Rosca direta com barra',
        muscle: 'Bíceps',
        equipment: 'Barra',
        restSec: 60,
        videoLength: '0:31',
        sets: [
          s('normal', 20, 12, [20, 12]),
          s('normal', 20, 10, [20, 10]),
          s('falha', 15, 12, [15, 12]),
        ],
      },
      {
        id: 'rosca-martelo',
        name: 'Rosca martelo',
        muscle: 'Bíceps',
        equipment: 'Halteres',
        restSec: 60,
        videoLength: '0:27',
        sets: [s('normal', 12, 12, [12, 12]), s('normal', 12, 12, [12, 10])],
      },
    ],
  },
  {
    code: 'C',
    title: 'Pernas',
    focus: 'Membros inferiores',
    timesDone: 7,
    muscles: ['Quadríceps', 'Posterior', 'Glúteos'],
    minutes: 60,
    exercises: [
      {
        id: 'agachamento',
        name: 'Agachamento livre',
        muscle: 'Quadríceps',
        equipment: 'Barra',
        restSec: 150,
        videoLength: '0:58',
        trainerNote: 'Profundidade até a coxa paralela. Joelhos acompanham a ponta dos pés.',
        alternatives: [
          {
            id: 'agachamento-smith',
            name: 'Agachamento no Smith',
            equipment: 'Smith',
            note: 'Mantenha a mesma profundidade.',
          },
          { id: 'hack', name: 'Hack machine', equipment: 'Máquina' },
        ],
        sets: [
          s('aquecimento', 20, 12, [20, 12]),
          s('normal', 60, 10, [60, 10]),
          s('normal', 60, 10, [60, 8]),
          s('normal', 60, 8, [55, 8]),
        ],
      },
      {
        id: 'leg-press',
        name: 'Leg press 45°',
        muscle: 'Quadríceps',
        equipment: 'Máquina',
        restSec: 120,
        videoLength: '0:40',
        alternatives: [
          {
            id: 'agachamento-goblet',
            name: 'Agachamento goblet',
            equipment: 'Halter',
            note: 'Para dia sem tempo: 4 séries com descanso de 60s.',
          },
        ],
        sets: [
          s('normal', 160, 12, [150, 12]),
          s('normal', 160, 12, [150, 12]),
          s('normal', 160, 10, [150, 10]),
        ],
      },
      {
        id: 'stiff',
        name: 'Stiff com barra',
        muscle: 'Posterior de coxa',
        equipment: 'Barra',
        restSec: 90,
        videoLength: '0:46',
        sets: [
          s('normal', 40, 12, [40, 12]),
          s('normal', 40, 12, [40, 10]),
          s('normal', 40, 10, [40, 10]),
        ],
      },
      {
        id: 'gluteo-4-apoios',
        name: 'Glúteo em 4 apoios',
        muscle: 'Glúteos',
        equipment: 'Caneleira',
        restSec: 45,
        videoLength: '0:22',
        sets: [s('normal', 5, 15, [5, 15]), s('normal', 5, 15, [5, 15])],
      },
      {
        id: 'panturrilha',
        name: 'Panturrilha em pé',
        muscle: 'Panturrilhas',
        equipment: 'Máquina',
        restSec: 45,
        videoLength: '0:20',
        sets: [
          s('normal', 60, 15, [60, 15]),
          s('normal', 60, 15, [60, 14]),
          s('falha', 50, 20, [50, 18]),
        ],
      },
    ],
  },
  {
    code: 'D',
    title: 'Cardio e Abdômen',
    focus: 'Condicionamento',
    timesDone: 5,
    muscles: ['Cardio', 'Abdômen'],
    minutes: 40,
    exercises: [
      {
        id: 'esteira',
        name: 'Esteira intervalada (min)',
        muscle: 'Cardio',
        equipment: 'Esteira',
        restSec: 0,
        videoLength: '0:35',
        trainerNote: '1 minuto forte, 2 minutos leve. O "kg" aqui é a velocidade (km/h).',
        alternatives: [
          { id: 'bike', name: 'Bicicleta ergométrica (min)', equipment: 'Bike' },
          { id: 'escada', name: 'Escada (min)', equipment: 'Escada' },
        ],
        sets: [
          s('normal', 12, 1, [11, 1]),
          s('normal', 6, 2, [6, 2]),
          s('normal', 12, 1, [11, 1]),
          s('normal', 6, 2, [6, 2]),
        ],
      },
      {
        id: 'abdominal',
        name: 'Abdominal supra',
        muscle: 'Abdômen',
        equipment: 'Peso corporal',
        restSec: 45,
        videoLength: '0:24',
        sets: [
          s('normal', 0, 20, [0, 20]),
          s('normal', 0, 20, [0, 18]),
          s('falha', 0, 20, [0, 16]),
        ],
      },
      {
        id: 'prancha',
        name: 'Prancha (segundos)',
        muscle: 'Core',
        equipment: 'Peso corporal',
        restSec: 45,
        videoLength: '0:18',
        sets: [
          s('normal', 0, 45, [0, 40]),
          s('normal', 0, 45, [0, 40]),
          s('normal', 0, 45, [0, 35]),
        ],
      },
    ],
  },
]

/** The next workout in the rotation (the "Recomendado" one). */
export const nextWorkoutCode: Workout['code'] = 'B'

export type HistoryEntry = {
  daysAgo: number
  code: Workout['code']
  minutes: number
  prs: number
  comment?: string
}

export const workoutHistory: HistoryEntry[] = [
  {
    daysAgo: 1,
    code: 'A',
    minutes: 58,
    prs: 1,
    comment: 'Supino inclinado rendeu muito bem com 22 kg.',
  },
  { daysAgo: 3, code: 'D', minutes: 41, prs: 0 },
  { daysAgo: 4, code: 'C', minutes: 63, prs: 2 },
  {
    daysAgo: 6,
    code: 'B',
    minutes: 49,
    prs: 0,
    comment: 'Senti o lombar na remada curvada.',
  },
  { daysAgo: 8, code: 'A', minutes: 55, prs: 0 },
]

export type Food = {
  name: string
  /** Household measure ("2 fatias", "1 concha"); empty when the weight says it all. */
  amount: string
  /** Weight in grams (or ml) of the portion. */
  grams?: number
  kcal: number
  p: number
  c: number
  g: number
}

/** "2 fatias (50 g)", "150 g", "à vontade". */
export const portionLabel = (food: Food) =>
  food.grams ? (food.amount ? `${food.amount} (${food.grams} g)` : `${food.grams} g`) : food.amount

export type Meal = {
  id: string
  name: string
  time: string
  foods: Food[]
  /** Food-by-food substitutions approved by the nutritionist. */
  swaps?: string[]
}

export const dietPlan = {
  strategy: 'Déficit calórico estruturado',
  targets: { kcal: 1785, p: 150, c: 170, g: 55 },
  waterTargetMl: 3000,
  note: 'Nos dias de perna, some 1 banana no pré-treino (+100 kcal).',
  /** General guidelines from the nutritionist (long text, shown collapsed). */
  guidelines: [
    'Nos dias de treino de perna, some 1 banana no pré-treino (+100 kcal).',
    'Beba pelo menos 3 litros de água por dia; leve a garrafa para o treino.',
    'Pese os alimentos já prontos (cozidos ou grelhados), como está no plano.',
    'Tempere à vontade com ervas, limão, alho e cebola. Evite molhos prontos.',
    'Café e chá sem açúcar estão liberados. Use adoçante se precisar.',
    'Se pular uma refeição, não compense dobrando a próxima: siga o plano normalmente.',
    'Refeição livre: 1 por semana, de preferência no fim de semana, sem exageros.',
  ],
  meals: [
    {
      id: 'cafe',
      name: 'Café da manhã',
      time: '07:00',
      foods: [
        { name: 'Ovos mexidos', amount: '3 unidades', grams: 150, kcal: 215, p: 19, c: 2, g: 15 },
        { name: 'Pão integral', amount: '2 fatias', grams: 50, kcal: 140, p: 6, c: 24, g: 2 },
        { name: 'Mamão', amount: '1 fatia média', grams: 160, kcal: 55, p: 1, c: 13, g: 0 },
      ],
      swaps: ['Pão integral ↔ 4 col. de tapioca', 'Mamão ↔ 1 banana pequena'],
    },
    {
      id: 'lanche1',
      name: 'Lanche da manhã',
      time: '10:00',
      foods: [
        {
          name: 'Iogurte natural desnatado',
          amount: '1 pote',
          grams: 170,
          kcal: 90,
          p: 9,
          c: 12,
          g: 0,
        },
        { name: 'Whey protein', amount: '1 scoop', grams: 30, kcal: 120, p: 24, c: 3, g: 2 },
      ],
    },
    {
      id: 'almoco',
      name: 'Almoço',
      time: '12:30',
      foods: [
        { name: 'Frango grelhado', amount: '', grams: 150, kcal: 240, p: 45, c: 0, g: 6 },
        { name: 'Arroz integral', amount: '4 col. sopa', grams: 120, kcal: 150, p: 3, c: 31, g: 1 },
        { name: 'Feijão', amount: '1 concha', grams: 80, kcal: 75, p: 5, c: 13, g: 0 },
        { name: 'Salada verde', amount: 'à vontade', kcal: 25, p: 1, c: 4, g: 0 },
        { name: 'Azeite de oliva', amount: '1 col. chá', grams: 4, kcal: 35, p: 0, c: 0, g: 4 },
      ],
      swaps: ['Frango ↔ 150 g de patinho moído', 'Arroz ↔ 150 g de batata-doce'],
    },
    {
      id: 'pre',
      name: 'Pré-treino',
      time: '16:30',
      foods: [
        { name: 'Batata-doce', amount: '', grams: 150, kcal: 130, p: 2, c: 30, g: 0 },
        { name: 'Peito de peru', amount: '4 fatias', grams: 60, kcal: 60, p: 10, c: 1, g: 2 },
      ],
    },
    {
      id: 'jantar',
      name: 'Jantar',
      time: '20:00',
      foods: [
        {
          name: 'Tilápia assada',
          amount: '1 filé grande',
          grams: 180,
          kcal: 200,
          p: 40,
          c: 0,
          g: 4,
        },
        { name: 'Legumes no vapor', amount: '', grams: 200, kcal: 70, p: 3, c: 13, g: 1 },
        { name: 'Azeite de oliva', amount: '1 col. sopa', grams: 13, kcal: 90, p: 0, c: 0, g: 10 },
      ],
      swaps: ['Tilápia ↔ 150 g de frango'],
    },
    {
      id: 'ceia',
      name: 'Ceia',
      time: '22:30',
      foods: [
        { name: 'Pasta de amendoim', amount: '1 col. sopa', grams: 15, kcal: 90, p: 4, c: 3, g: 8 },
      ],
    },
  ] satisfies Meal[],
}

export const studentProfile = {
  id: demoLiveClinWeighIn.studentId,
  name: 'Lucas Andrade',
  firstName: 'Lucas',
  avatar: '/people/gustavo-lima.jpg',
  plan: 'Trimestral',
  planPrice: 'R$ 420/mês',
  daysToExpire: 3,
  goal: 'Emagrecimento',
  phase: 'Déficit',
  frequency: '5x por semana',
  weeklyTarget: 5,
  weeklyCardioTargetMinutes: 120,
  coach: 'Breno Monteiro',
  coachFirstName: 'Breno',
  coachWhatsapp: '5584999990000',
  weight: `${demoLiveClinWeighIn.weightKg.toLocaleString('pt-BR')} kg`,
  weightDelta: '-1,1 kg na quinzena',
  planWorkoutsDone: 8,
  planWorkoutsTotal: 36,
}

export type ProgressPhoto = {
  id: string
  url: string
  /** Day the photo was taken (yyyy-mm-dd), chosen by whoever uploads it. */
  dateIso: string
  pose: 'Frente' | 'Lado' | 'Costas'
  /** Weight on the day of the photo (kg), registered with the upload. */
  weightKg?: number
}

/** Same photos the panel shows in the student's file. */
export const progressPhotos: ProgressPhoto[] = [
  {
    id: 'p1',
    url: img('1583454110551-21f2fa2afe61', 500),
    dateIso: '2026-01-08',
    pose: 'Frente',
    weightKg: 88.6,
  },
  {
    id: 'p2',
    url: img('1605296867304-46d5465a13f1', 500),
    dateIso: '2026-01-08',
    pose: 'Costas',
    weightKg: 88.6,
  },
  {
    id: 'p3',
    url: img('1571019614242-c5c5dee9f50b', 500),
    dateIso: '2026-02-20',
    pose: 'Lado',
    weightKg: 86.1,
  },
  {
    id: 'p4',
    url: img('1637430308606-86576d8fef3c', 500),
    dateIso: '2026-04-12',
    pose: 'Frente',
    weightKg: 83.0,
  },
  {
    id: 'p5',
    url: img('1672344048213-76b6e77304bd', 500),
    dateIso: '2026-04-12',
    pose: 'Costas',
    weightKg: 83.0,
  },
]
