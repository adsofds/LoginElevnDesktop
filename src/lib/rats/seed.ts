import {
  addDays,
  dayKey,
  verificationPresets,
  type RatsCheckin,
  type RatsGroup,
  type RatsMember,
  type RatsMessage,
  type RatsPerson,
} from './model'
import type { ClubTag, TaggedPerson } from './tags'

/** Demo data for Elevn Club, relative to today. */

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=70&w=900`
const gym = img('1637430308606-86576d8fef3c')
const run = img('1502904550040-7534597429ae')
const meal = img('1543352632-5a4b24e4d2a6')

export const coverPresets = [
  { label: 'Musculação', url: gym },
  { label: 'Cardio', url: run },
  { label: 'Alimentação', url: meal },
]

/** The Elevn team: manages every group and never competes. */
export const teamAccount: RatsPerson = {
  id: 'equipe-elevn',
  name: 'Equipe Elevn',
  avatar: '/people/breno-monteiro.png',
}

const people: RatsPerson[] = [
  { id: 'student-lucas', name: 'Lucas Andrade', avatar: '/people/gustavo-lima.jpg' },
  { id: 'student-camila', name: 'Camila Rocha', avatar: '/people/paula-nunes.jpg' },
  { id: 'student-juliana', name: 'Juliana Costa', avatar: '/people/renata-alves.jpg' },
  { id: 'student-pedro', name: 'Pedro Lima', avatar: null },
  { id: 'student-rafael', name: 'Rafael Souza', avatar: null },
  { id: 'student-aline', name: 'Aline Moraes', avatar: null },
  { id: 'student-thiago', name: 'Thiago Nunes', avatar: null },
]
const person = (id: string) => people.find((item) => item.id === `student-${id}`)!

type Seed = {
  who: string
  ago: number
  time: string
  title: string
  note?: string
  photo?: string
  minutes?: number
  km?: number
}

const templates: Omit<Seed, 'who' | 'ago' | 'time'>[] = [
  { title: 'Dorsal e bíceps', photo: gym, minutes: 58 },
  { title: 'Corrida no parque', photo: run, minutes: 34, km: 5.2 },
  { title: 'Inferiores completo', photo: gym, minutes: 64 },
  { title: 'Bike antes do trabalho', photo: run, minutes: 30, km: 11 },
  { title: 'Peito e tríceps', photo: gym, minutes: 52 },
]

export function seedTags(): { tags: ClubTag[]; tagged: Record<string, TaggedPerson> } {
  const holder = (id: string, tags: string[]): [string, TaggedPerson] => {
    const { name, avatar } = person(id)
    return [`student-${id}`, { name, avatar, tags }]
  }
  return {
    tags: [
      {
        id: 'tag-primeiro-desafio',
        name: 'Ganhador do Primeiro Desafio',
        color: 'dourado',
        icon: 'trophy',
      },
      { id: 'tag-aulao', name: 'Aulão de Verão', color: 'azul', icon: 'calendar' },
      { id: 'tag-destaque', name: 'Destaque do Mês', color: 'roxo', icon: 'star' },
    ],
    tagged: Object.fromEntries([
      holder('camila', ['tag-primeiro-desafio', 'tag-aulao']),
      holder('juliana', ['tag-aulao']),
    ]),
  }
}

/** Which of the last days each student trained (0 = today). */
const attendance: Record<string, number[]> = {
  camila: [0, 1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15, 16, 18],
  lucas: [1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 14, 16, 17],
  juliana: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 15, 17, 18],
  thiago: [1, 3, 5, 6, 8, 10, 12, 13, 15, 17],
  aline: [2, 4, 5, 7, 9, 11, 14, 16],
  rafael: [0, 4, 8, 11, 15],
  pedro: [6, 13],
}

export function seedRats() {
  const today = dayKey()
  const at = (ago: number, time: string) =>
    new Date(`${addDays(today, -ago)}T${time}:00`).toISOString()
  const members = (ids: string[], joinedAgo: number, teams?: Record<string, string>) => [
    { ...teamAccount, role: 'admin', joinedOn: addDays(today, -joinedAgo) } as RatsMember,
    ...ids.map((id): RatsMember => ({
      ...person(id),
      role: 'aluno',
      joinedOn: addDays(today, -joinedAgo),
      teamId: teams?.[id],
    })),
  ]
  const noLimits = { day: 0, week: 0, month: 0, total: 0 }

  const groups: RatsGroup[] = [
    {
      id: 'desafio-consistencia',
      kind: 'desafio',
      name: 'Desafio 30 Dias de Consistência',
      description:
        'Trinta dias para criar o hábito. Treinou, postou a foto, garantiu o ponto do dia.',
      cover: gym,
      start: addDays(today, -18),
      end: addDays(today, 11),
      scoring: 'dias',
      activities: [],
      limits: noLimits,
      weekStart: 1,
      verification: verificationPresets.padrao,
      poseOfDay: false,
      access: 'aberto',
      listed: true,
      code: 'ELEVN3',
      teamsEnabled: true,
      teams: [
        { id: 'time-manha', name: 'Turma da manhã' },
        { id: 'time-noite', name: 'Turma da noite' },
      ],
      chatEnabled: true,
      prizes: [
        '1 mês de consultoria + kit whey e creatina',
        '50% na renovação do plano + camiseta Elevn',
        'Avaliação física + coqueteleira Elevn',
      ],
      rules: ['Vale qualquer treino de pelo menos 30 minutos.', 'Uma foto por check-in.'],
      members: members(['lucas', 'camila', 'juliana', 'thiago', 'aline', 'rafael', 'pedro'], 18, {
        lucas: 'time-manha',
        camila: 'time-manha',
        rafael: 'time-manha',
        juliana: 'time-noite',
        thiago: 'time-noite',
        aline: 'time-noite',
      }),
      requests: [],
      blocked: [],
    },
    {
      id: 'clube-elevn',
      kind: 'clube',
      name: 'Clube da Semana',
      description:
        'O grupo de todos os alunos. Sem data para acabar: o ranking recomeça toda segunda.',
      cover: run,
      start: addDays(today, -60),
      scoring: 'pontos',
      activities: [
        {
          id: 'musculacao',
          icon: '🏋️',
          name: 'Musculação',
          points: 10,
          basis: 'minutos',
          every: 10,
        },
        { id: 'corrida', icon: '🏃', name: 'Corrida', points: 15, basis: 'km', every: 1 },
        { id: 'bike', icon: '🚴', name: 'Bike', points: 5, basis: 'km', every: 1 },
        {
          id: 'refeicao',
          icon: '🥗',
          name: 'Refeição do plano',
          points: 10,
          basis: 'checkin',
          every: 1,
        },
      ],
      limits: { ...noLimits, day: 150 },
      weekStart: 1,
      verification: verificationPresets.padrao,
      poseOfDay: false,
      access: 'aberto',
      listed: true,
      code: 'CLUBE7',
      teamsEnabled: false,
      teams: [],
      chatEnabled: true,
      prizes: [],
      rules: ['O campeão da semana escolhe a música do aulão de sábado.'],
      members: members(['lucas', 'camila', 'juliana', 'thiago', 'aline'], 60),
      requests: [],
      blocked: [],
    },
    {
      id: 'desafio-verao',
      kind: 'desafio',
      name: 'Projeto Verão: 100 km',
      description: 'Quem soma mais quilômetros em um mês, correndo, pedalando ou caminhando.',
      cover: run,
      start: addDays(today, 8),
      end: addDays(today, 37),
      scoring: 'distancia',
      activities: [],
      limits: { ...noLimits, day: 20 },
      weekStart: 1,
      verification: verificationPresets.rigorosa,
      poseOfDay: true,
      access: 'restrito',
      listed: true,
      code: 'VERAO5',
      teamsEnabled: false,
      teams: [],
      chatEnabled: true,
      prizes: ['Tênis de corrida', '', ''],
      rules: [],
      members: members(['camila', 'thiago'], 2),
      requests: [
        { ...person('juliana'), at: at(1, '19:20') },
        { ...person('rafael'), at: at(0, '08:05') },
      ],
      blocked: [],
    },
  ]

  const nameOf = (id: string) => person(id).name
  const checkins: RatsCheckin[] = []
  Object.entries(attendance).forEach(([who, days], personIndex) => {
    days.forEach((ago, index) => {
      const pick = templates[(index + personIndex) % templates.length]
      const hour = 6 + ((index * 5 + personIndex * 3) % 14)
      checkins.push({
        id: `seed-${who}-${ago}`,
        groupId: 'desafio-consistencia',
        memberId: `student-${who}`,
        title: pick.title,
        note: '',
        photo: pick.photo ?? '',
        proof: 'camera',
        date: addDays(today, -ago),
        at: at(
          ago,
          ago === 0 ? '05:40' : `${String(hour).padStart(2, '0')}:${10 + personIndex * 6}`,
        ),
        minutes: pick.minutes,
        km: pick.km,
        activities: [],
        reactions:
          index % 3 === 0
            ? { '🔥': ['student-lucas', 'student-camila'].filter((id) => id !== `student-${who}`) }
            : {},
        comments: [],
      })
    })
  })
  const featured = checkins.find((item) => item.id === 'seed-camila-0')
  if (featured) {
    featured.title = 'Agachamento com carga nova'
    featured.note = 'Subi 5 kg mantendo a técnica. Valeu a pena acordar cedo!'
    featured.photo = gym
    featured.place = { name: 'Academia Ponta Negra', lat: -5.88, lng: -35.175 }
    featured.reactions = {
      '🔥': ['student-juliana', 'student-thiago', 'student-aline'],
      '💪': ['student-rafael'],
    }
    featured.comments = [
      {
        id: 'c1',
        memberId: 'student-juliana',
        name: nameOf('juliana'),
        text: 'Monstra! 👏',
        at: at(0, '05:52'),
      },
    ]
  }

  const clubDays: Record<string, number[]> = {
    lucas: [1, 3, 5, 8, 10, 12],
    camila: [0, 2, 4, 6, 9, 11, 13],
    juliana: [1, 2, 6, 7, 9, 14],
    thiago: [0, 3, 8, 12],
    aline: [5, 10],
  }
  Object.entries(clubDays).forEach(([who, days], personIndex) => {
    days.forEach((ago, index) => {
      const running = (index + personIndex) % 3 === 1
      const km = 4 + ((index + personIndex) % 4)
      const minutes = 40 + ((index * 10 + personIndex * 5) % 40)
      checkins.push({
        id: `club-${who}-${ago}`,
        groupId: 'clube-elevn',
        memberId: `student-${who}`,
        title: running ? `Corrida de ${km} km` : 'Treino do dia',
        note: '',
        photo: running ? run : gym,
        proof: 'camera',
        date: addDays(today, -ago),
        at: at(ago, ago === 0 ? '05:30' : `${String(7 + index).padStart(2, '0')}:1${personIndex}`),
        place: running ? { name: 'Parque das Dunas', lat: -5.813, lng: -35.193 } : undefined,
        activities: running
          ? [{ activityId: 'corrida', km }]
          : [{ activityId: 'musculacao', minutes }],
        reactions: {},
        comments: [],
      })
    })
  })

  const message = (
    id: string,
    groupId: string,
    who: RatsPerson,
    text: string,
    when: string,
  ): RatsMessage => ({
    id,
    groupId,
    memberId: who.id,
    name: who.name,
    avatar: who.avatar,
    text,
    at: when,
  })
  const messages: RatsMessage[] = [
    message(
      'm1',
      'desafio-consistencia',
      teamAccount,
      'Passamos da metade! Quem está fora do pódio ainda tem tempo de sobra. 💪',
      at(2, '09:00'),
    ),
    message(
      'm2',
      'desafio-consistencia',
      person('thiago'),
      'Amanhã eu passo a Aline, podem anotar',
      at(1, '20:14'),
    ),
    message('m3', 'desafio-consistencia', person('aline'), 'Vai sonhando 😂', at(1, '20:16')),
    message(
      'm4',
      'clube-elevn',
      teamAccount,
      'Bem-vindos ao Clube da Semana! O ranking recomeça toda segunda.',
      at(12, '10:00'),
    ),
    message('m5', 'clube-elevn', person('camila'), 'Alguém corre no sábado cedo?', at(1, '18:42')),
  ]

  return { groups, checkins, messages, ...seedTags() }
}
