'use client'

import { useState, type ChangeEvent, type ReactNode } from 'react'
import {
  addDays,
  dayKey,
  daysBetween,
  scoringModes,
  scoringOf,
  verificationPresets,
  verificationText,
  type ActivityBasis,
  type RatsActivity,
  type RatsGroup,
} from '@/lib/rats/model'
import { coverPresets } from '@/lib/rats/seed'
import type { GroupDraft } from '@/lib/rats/store'
import { cx } from '../ui/cx'
import { fieldBase, fieldClass, focusRing, IconButton, RatsButton, RatsPhoto } from './parts'

const defaultActivities = (): RatsActivity[] => [
  { id: 'musculacao', icon: '🏋️', name: 'Musculação', points: 10, basis: 'minutos', every: 10 },
  { id: 'corrida', icon: '🏃', name: 'Corrida', points: 15, basis: 'km', every: 1 },
  { id: 'caminhada', icon: '🚶', name: 'Caminhada', points: 8, basis: 'km', every: 1 },
]

export function newDraft(): GroupDraft {
  const today = dayKey()
  return {
    kind: 'desafio',
    name: '',
    description: '',
    cover: coverPresets[0].url,
    start: today,
    end: addDays(today, 29),
    scoring: 'dias',
    activities: defaultActivities(),
    limits: { day: 0, week: 0, month: 0, total: 0 },
    weekStart: 1,
    verification: verificationPresets.padrao,
    poseOfDay: false,
    access: 'aberto',
    listed: true,
    teamsEnabled: false,
    chatEnabled: true,
    prizes: ['', '', ''],
    rules: [],
  }
}

export function draftOf(group: RatsGroup): GroupDraft {
  const {
    id: _id,
    code: _code,
    members: _members,
    requests: _requests,
    blocked: _blocked,
    teams: _teams,
    ...draft
  } = group
  return structuredClone({
    ...draft,
    prizes: [0, 1, 2].map((index) => draft.prizes[index] ?? ''),
    activities: draft.activities.length ? draft.activities : defaultActivities(),
  })
}

export type FormStep = 'tipo' | 'detalhes' | 'pontuacao' | 'checkin'

/** First problem of a step, in words the admin can act on. */
export function draftError(draft: GroupDraft, step: FormStep): string | null {
  if (step === 'detalhes') {
    if (!draft.name.trim()) return 'Dê um nome para o grupo.'
    if (!draft.start) return 'Escolha a data de início.'
    if (draft.kind === 'desafio' && (!draft.end || draft.end < draft.start))
      return 'O término precisa ser igual ou depois do início.'
  }
  if (step === 'pontuacao' && draft.scoring === 'pontos') {
    if (!draft.activities.length) return 'Adicione pelo menos uma atividade.'
    for (const item of draft.activities) {
      if (!item.name.trim()) return 'Toda atividade precisa de um nome.'
      if (!(item.points > 0)) return `Informe quantos pontos vale ${item.name}.`
      if (item.basis !== 'checkin' && !(item.every > 0))
        return `Informe a cada quantos ${item.basis === 'km' ? 'km' : 'minutos'} ${item.name} pontua.`
    }
  }
  if (step === 'checkin') {
    const { camera, gallery, workout } = draft.verification
    if (!camera && !gallery && !workout) return 'Aceite pelo menos uma forma de comprovar.'
  }
  return null
}

/** What gets saved: clubs lose the end date and empty lines go away. */
export const cleanDraft = (draft: GroupDraft): GroupDraft => ({
  ...draft,
  name: draft.name.trim(),
  description: draft.description.trim(),
  end: draft.kind === 'clube' ? undefined : draft.end,
  activities:
    draft.scoring === 'pontos'
      ? draft.activities.map((item) => ({ ...item, name: item.name.trim() }))
      : draft.activities,
  prizes: draft.prizes.map((item) => item.trim()),
  rules: draft.rules.map((item) => item.trim()).filter(Boolean),
})

type FieldsProps = { draft: GroupDraft; set: (patch: Partial<GroupDraft>) => void }

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children}
      {hint && <span className="mt-1 block text-sm font-normal text-white/70">{hint}</span>}
    </label>
  )
}

/** Card-like radio, used for every "pick one" of the form. */
function Choice({
  name,
  checked,
  title,
  hint,
  onPick,
}: {
  name: string
  checked: boolean
  title: string
  hint: string
  onPick: () => void
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer gap-3 rounded-2xl p-4 text-sm ring-1 ring-inset has-focus-visible:outline-2 has-focus-visible:outline-[var(--app-gold)]',
        checked
          ? 'bg-[var(--app-gold)]/6 ring-[var(--app-gold)]'
          : 'bg-[var(--app-card)] ring-[var(--app-card-ring)] hover:bg-[var(--app-card-2)]/60',
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onPick}
        className="mt-0.5 size-4 shrink-0 accent-[var(--app-gold)]"
      />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block leading-5 text-white/75">{hint}</span>
      </span>
    </label>
  )
}

function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer gap-3 py-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-[var(--app-gold)]"
      />
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-white/70">{hint}</span>}
      </span>
    </label>
  )
}

/** Whole or decimal number, empty while typing. */
function NumberInput({
  value,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: number
  onChange: (value: number) => void
  label: string
  placeholder?: string
  className?: string
}) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  return (
    <input
      inputMode="decimal"
      aria-label={label}
      maxLength={8}
      placeholder={placeholder}
      value={text}
      onChange={(event) => {
        const next = event.target.value.replace(/[^\d.,]/g, '')
        setText(next)
        const parsed = Number(next.replace(',', '.'))
        onChange(Number.isFinite(parsed) ? parsed : 0)
      }}
      className={cx(fieldBase, className)}
    />
  )
}

export function TypeFields({ draft, set }: FieldsProps) {
  const pick = (kind: GroupDraft['kind']) =>
    set({
      kind,
      end: kind === 'desafio' ? (draft.end ?? addDays(dayKey(), 29)) : draft.end,
    })
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="sr-only">Tipo de grupo</legend>
      <Choice
        name="tipo"
        checked={draft.kind === 'desafio'}
        title="Desafio"
        hint="Tem começo e fim. Um ranking para o período todo, com campeão no final."
        onPick={() => pick('desafio')}
      />
      <Choice
        name="tipo"
        checked={draft.kind === 'clube'}
        title="Clube"
        hint="Não acaba. O ranking recomeça toda semana, todo mês e todo ano."
        onPick={() => pick('clube')}
      />
    </fieldset>
  )
}

export function DetailFields({ draft, set }: FieldsProps) {
  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.naturalWidth * scale)
      canvas.height = Math.round(image.naturalHeight * scale)
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      set({ cover: canvas.toDataURL('image/jpeg', 0.8) })
    }
    image.onerror = () => URL.revokeObjectURL(url)
    image.src = url
  }
  const length = draft.end && draft.start ? daysBetween(draft.start, draft.end) + 1 : 0
  return (
    <div className="space-y-4">
      <Field label="Nome">
        <input
          className={fieldClass}
          maxLength={60}
          value={draft.name}
          placeholder={draft.kind === 'clube' ? 'Ex.: Clube da corrida' : 'Ex.: 30 dias sem falhar'}
          onChange={(event) => set({ name: event.target.value })}
        />
      </Field>
      <Field label="Descrição (opcional)">
        <textarea
          rows={3}
          maxLength={400}
          className={cx(fieldClass, 'resize-none py-2.5')}
          value={draft.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Início">
          <input
            type="date"
            className={fieldClass}
            value={draft.start}
            onChange={(event) => set({ start: event.target.value })}
          />
        </Field>
        {draft.kind === 'desafio' && (
          <Field
            label="Término"
            hint={length > 0 ? `${length} ${length === 1 ? 'dia' : 'dias'} de desafio` : undefined}
          >
            <input
              type="date"
              className={fieldClass}
              min={draft.start}
              value={draft.end ?? ''}
              onChange={(event) => set({ end: event.target.value })}
            />
          </Field>
        )}
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Capa</legend>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <RatsPhoto src={draft.cover} alt="Capa escolhida" className="h-20 w-32 rounded-xl" />
          {coverPresets.map((preset) => (
            <button
              key={preset.url}
              type="button"
              aria-label={`Capa ${preset.label}`}
              aria-pressed={draft.cover === preset.url}
              onClick={() => set({ cover: preset.url })}
              className={cx(
                'cursor-pointer rounded-lg ring-2 aria-pressed:ring-[var(--app-gold)] not-aria-pressed:ring-transparent',
                focusRing,
              )}
            >
              <RatsPhoto src={preset.url} className="h-12 w-16 rounded-lg" />
            </button>
          ))}
          <label
            className={cx(
              'inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-sm font-semibold text-[var(--app-gold)] hover:bg-[var(--app-gold)]/8 has-focus-visible:outline-2',
            )}
          >
            Enviar imagem
            <input type="file" accept="image/*" className="sr-only" onChange={upload} />
          </label>
        </div>
      </fieldset>
    </div>
  )
}

export function ScoringFields({ draft, set }: FieldsProps) {
  const unit = scoringOf(draft.scoring).unit[1]
  const limits = [
    ['day', 'Por dia'],
    ['week', 'Por semana'],
    ['month', 'Por mês'],
    ['total', 'No total'],
  ] as const
  const [showLimits, setShowLimits] = useState(Object.values(draft.limits).some(Boolean))
  const setActivity = (id: string, patch: Partial<RatsActivity>) =>
    set({
      activities: draft.activities.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })
  return (
    <div className="space-y-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-medium">Como o ranking soma</legend>
        {scoringModes.map((mode) => (
          <Choice
            key={mode.id}
            name="pontuacao"
            checked={draft.scoring === mode.id}
            title={mode.label}
            hint={mode.hint}
            onPick={() => set({ scoring: mode.id })}
          />
        ))}
      </fieldset>

      {draft.scoring === 'pontos' && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Atividades e quanto valem</legend>
          {draft.activities.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--app-card)] p-3 text-sm ring-1 ring-[var(--app-card-ring)] ring-inset"
            >
              <input
                aria-label="Emoji da atividade"
                maxLength={4}
                value={item.icon}
                onChange={(event) => setActivity(item.id, { icon: event.target.value })}
                className={cx(fieldBase, 'w-13 text-center text-lg')}
              />
              <input
                aria-label="Nome da atividade"
                placeholder="Nome da atividade"
                maxLength={40}
                value={item.name}
                onChange={(event) => setActivity(item.id, { name: event.target.value })}
                className={cx(fieldBase, 'min-w-40 flex-1')}
              />
              <span className="flex items-center gap-2">
                <NumberInput
                  label={`Pontos de ${item.name || 'nova atividade'}`}
                  value={item.points}
                  onChange={(points) => setActivity(item.id, { points })}
                  className="w-18 text-right"
                />
                pts
              </span>
              <span className="flex items-center gap-2">
                {item.basis === 'checkin' ? (
                  'por'
                ) : (
                  <>
                    a cada
                    <NumberInput
                      label={`A cada quanto ${item.name || 'nova atividade'} pontua`}
                      value={item.every}
                      onChange={(every) => setActivity(item.id, { every })}
                      className="w-18 text-right"
                    />
                  </>
                )}
                <select
                  aria-label={`Medida de ${item.name || 'nova atividade'}`}
                  value={item.basis}
                  onChange={(event) =>
                    setActivity(item.id, { basis: event.target.value as ActivityBasis })
                  }
                  className={fieldBase}
                >
                  <option value="checkin">check-in</option>
                  <option value="minutos">minutos</option>
                  <option value="km">km</option>
                </select>
              </span>
              <IconButton
                icon="trash"
                label={`Tirar ${item.name || 'atividade'}`}
                onClick={() =>
                  set({ activities: draft.activities.filter((other) => other.id !== item.id) })
                }
              />
            </div>
          ))}
          <RatsButton
            tone="secondary"
            onClick={() =>
              set({
                activities: [
                  ...draft.activities,
                  {
                    id: crypto.randomUUID(),
                    icon: '⭐',
                    name: '',
                    points: 10,
                    basis: 'checkin',
                    every: 1,
                  },
                ],
              })
            }
          >
            + Adicionar atividade
          </RatsButton>
        </fieldset>
      )}

      <div>
        <Check
          label="Limitar os pontos"
          hint="O aluno pode postar mais, mas o que passar do limite não soma. Os pontos já postados são recalculados."
          checked={showLimits}
          onChange={(checked) => {
            setShowLimits(checked)
            if (!checked) set({ limits: { day: 0, week: 0, month: 0, total: 0 } })
          }}
        />
        {showLimits && (
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {limits.map(([key, label]) => (
              <div key={key} className="text-sm font-medium">
                {label}
                <NumberInput
                  label={`Limite ${label.toLowerCase()} em ${unit}`}
                  placeholder="Sem limite"
                  value={draft.limits[key]}
                  onChange={(value) => set({ limits: { ...draft.limits, [key]: value } })}
                  className="mt-1 block w-full"
                />
                <span className="mt-1 block font-normal text-white/70">{unit}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {(draft.kind === 'clube' || showLimits) && (
        <Field label="A semana recomeça em">
          <select
            className={cx(fieldBase, 'mt-1 block w-full sm:w-60')}
            value={draft.weekStart}
            onChange={(event) => set({ weekStart: Number(event.target.value) })}
          >
            {[
              'Domingo',
              'Segunda-feira',
              'Terça-feira',
              'Quarta-feira',
              'Quinta-feira',
              'Sexta-feira',
              'Sábado',
            ].map((label, index) => (
              <option key={label} value={index}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      )}
    </div>
  )
}

export function CheckinFields({ draft, set }: FieldsProps) {
  const rules = draft.verification
  const setRules = (patch: Partial<GroupDraft['verification']>) =>
    set({ verification: { ...rules, ...patch, mode: 'personalizada' } })
  return (
    <div className="space-y-5">
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">Como o aluno comprova o treino</legend>
        <Choice
          name="verificacao"
          checked={rules.mode === 'padrao'}
          title="Padrão"
          hint={verificationText(verificationPresets.padrao)}
          onPick={() => set({ verification: verificationPresets.padrao })}
        />
        <Choice
          name="verificacao"
          checked={rules.mode === 'rigorosa'}
          title="Rigorosa"
          hint={verificationText(verificationPresets.rigorosa)}
          onPick={() => set({ verification: verificationPresets.rigorosa })}
        />
        <Choice
          name="verificacao"
          checked={rules.mode === 'personalizada'}
          title="Personalizada"
          hint="Você escolhe os dias retroativos e o que vale como prova."
          onPick={() => setRules({})}
        />
        {rules.mode === 'personalizada' && (
          <div className="grid gap-x-6 rounded-2xl bg-[var(--app-card-2)] p-4 sm:grid-cols-2">
            <Field label="Lançar treinos de dias passados">
              <select
                className={fieldClass}
                value={rules.backlogDays}
                onChange={(event) => setRules({ backlogDays: Number(event.target.value) })}
              >
                <option value={0}>Não, só do próprio dia</option>
                {[1, 2, 3, 7, 14].map((days) => (
                  <option key={days} value={days}>
                    Até {days} {days === 1 ? 'dia' : 'dias'} atrás
                  </option>
                ))}
                <option value={-1}>Qualquer dia desde o início</option>
              </select>
            </Field>
            <div className="mt-2 sm:mt-0">
              <Check
                label="Foto da câmera"
                checked={rules.camera}
                onChange={(camera) => setRules({ camera })}
              />
              <Check
                label="Foto da galeria"
                checked={rules.gallery}
                onChange={(gallery) => setRules({ gallery })}
              />
              <Check
                label="Treino registrado no app, sem foto"
                checked={rules.workout}
                onChange={(workout) => setRules({ workout })}
              />
            </div>
          </div>
        )}
      </fieldset>
      <Check
        label="Pose do dia"
        hint="Um emoji por dia que o aluno imita na foto. Não muda a pontuação."
        checked={draft.poseOfDay}
        onChange={(poseOfDay) => set({ poseOfDay })}
      />

      <fieldset className="grid gap-3 border-t border-[var(--app-line)] pt-5 sm:grid-cols-2">
        <legend className="sr-only">Entrada no grupo</legend>
        <Choice
          name="acesso"
          checked={draft.access === 'aberto'}
          title="Entrada livre"
          hint="Com o link ou o código, o aluno entra direto."
          onPick={() => set({ access: 'aberto' })}
        />
        <Choice
          name="acesso"
          checked={draft.access === 'restrito'}
          title="Com aprovação"
          hint="O aluno pede para entrar e a equipe aprova."
          onPick={() => set({ access: 'restrito' })}
        />
      </fieldset>
      <div>
        <Check
          label="Mostrar para todos os alunos no app"
          hint="Desligado, só entra quem receber o convite."
          checked={draft.listed}
          onChange={(listed) => set({ listed })}
        />
        <Check
          label="Equipes"
          hint="Os alunos formam equipes, e a pontuação da equipe é a soma dos integrantes."
          checked={draft.teamsEnabled}
          onChange={(teamsEnabled) => set({ teamsEnabled })}
        />
        <Check
          label="Chat do grupo"
          hint="Todos do grupo leem e escrevem. Não é mensagem direta para o treinador."
          checked={draft.chatEnabled}
          onChange={(chatEnabled) => set({ chatEnabled })}
        />
      </div>

      <div className="space-y-4 border-t border-[var(--app-line)] pt-5">
        <Field label="Regras do grupo (opcional)" hint="Uma por linha.">
          <textarea
            rows={3}
            maxLength={600}
            className={cx(fieldClass, 'resize-none py-2.5')}
            value={draft.rules.join('\n')}
            onChange={(event) => set({ rules: event.target.value.split('\n') })}
          />
        </Field>
        {draft.kind === 'desafio' && (
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Field key={index} label={`Prêmio do ${index + 1}º (opcional)`}>
                <input
                  className={fieldClass}
                  maxLength={80}
                  value={draft.prizes[index] ?? ''}
                  onChange={(event) =>
                    set({
                      prizes: [0, 1, 2].map((other) =>
                        other === index ? event.target.value : (draft.prizes[other] ?? ''),
                      ),
                    })
                  }
                />
              </Field>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
