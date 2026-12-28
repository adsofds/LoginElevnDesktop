'use client'

import { useCallback, useState, type CSSProperties, type FormEvent } from 'react'
import { deleteTag, saveTag, useRats } from '@/lib/rats/store'
import {
  maxTagName,
  plainText,
  tagColors,
  tagError,
  tagHex,
  tagIcons,
  type ClubTag,
  type TagDraft,
  type TaggedPerson,
} from '@/lib/rats/tags'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { TagChip } from './PersonTags'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
const field = `h-11 w-full rounded-control border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-3 ${focusRing}`

const peopleText = (people: TaggedPerson[]) =>
  people.length === 0
    ? 'Ninguém ainda'
    : people.length <= 2
      ? people.map((person) => person.name).join(' e ')
      : `${people[0].name} e mais ${people.length - 1}`

/** Tag management: list, search, create, edit and delete. `creating` comes from the URL. */
export function TagsAdmin({
  creating,
  onCreate,
  onCloseCreate,
}: {
  creating: boolean
  onCreate: () => void
  onCloseCreate: () => void
}) {
  const data = useRats()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ClubTag | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const close = useCallback(() => {
    setEditing(null)
    onCloseCreate()
  }, [onCloseCreate])

  const tags = data?.tags ?? []
  const people = Object.values(data?.tagged ?? {})
  const found = tags
    .filter((tag) => plainText(tag.name).includes(plainText(search)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const open = creating || editing !== null

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm leading-6 text-ink-2">
        Reconhecimentos que aparecem ao lado do nome da pessoa no Elevn Club. Para dar uma tag, abra
        a ficha do aluno ou o perfil dele em um grupo.
      </p>
      {notice && (
        <p role="status" className="rounded-control bg-brand-soft px-3 py-2.5 text-sm text-ink">
          {notice}
        </p>
      )}
      {tags.length > 0 && (
        <input
          type="search"
          aria-label="Buscar tag"
          placeholder="Buscar tag"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={cx(field, 'max-w-sm')}
        />
      )}
      {found.length > 0 ? (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {found.map((tag) => {
            const holders = people.filter((person) => person.tags.includes(tag.id))
            return (
              <li key={tag.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="flex min-w-0 flex-[1_1_240px]">
                    <TagChip tag={tag} size="md" />
                  </span>
                  <span
                    className="min-w-0 flex-[1_1_180px] truncate text-sm text-ink-2"
                    title={holders.map((person) => person.name).join(', ') || undefined}
                  >
                    {peopleText(holders)}
                  </span>
                  <span className="flex gap-2">
                    <Button
                      size="sm"
                      aria-label={`Editar ${tag.name}`}
                      onClick={() => {
                        setNotice('')
                        setDeletingId(null)
                        setEditing(tag)
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Excluir ${tag.name}`}
                      aria-expanded={deletingId === tag.id}
                      onClick={() => setDeletingId(deletingId === tag.id ? null : tag.id)}
                    >
                      Excluir
                    </Button>
                  </span>
                </div>
                {deletingId === tag.id && (
                  <div
                    role="alert"
                    className="mt-3 flex flex-wrap items-center gap-2 rounded-control bg-danger-soft px-3 py-2.5 text-sm text-ink"
                  >
                    <p className="min-w-0 flex-[1_1_260px]">
                      {holders.length
                        ? `Excluir a tag? Ela sai do perfil de ${holders.length} ${holders.length === 1 ? 'pessoa' : 'pessoas'}.`
                        : 'Excluir a tag? Ninguém está com ela.'}
                    </p>
                    <Button size="sm" onClick={() => setDeletingId(null)}>
                      Cancelar
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        deleteTag(tag.id)
                        setDeletingId(null)
                        setNotice(`Tag "${tag.name}" excluída.`)
                      }}
                    >
                      Excluir tag
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="rounded-card border border-dashed border-line px-4 py-12 text-center text-sm text-ink-2">
          {tags.length ? (
            `Nenhuma tag encontrada para "${search.trim()}".`
          ) : (
            <>
              <p className="mb-3">Nenhuma tag ainda. Crie a primeira para reconhecer alguém.</p>
              <Button variant="primary" onClick={onCreate}>
                Nova tag
              </Button>
            </>
          )}
        </div>
      )}
      <Sheet
        open={open}
        onClose={close}
        label={editing ? 'Editar tag' : 'Nova tag'}
        className="w-[min(440px,100vw)] bg-surface text-ink"
      >
        {open && (
          <TagForm
            key={editing?.id ?? 'nova'}
            tag={editing}
            tags={tags}
            onClose={close}
            onSaved={(name) => {
              setNotice(editing ? `Tag "${name}" atualizada.` : `Tag "${name}" criada.`)
              setSearch('')
              close()
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

const optionClass =
  'relative grid cursor-pointer place-items-center rounded-control border border-line text-ink-2 hover:border-ink-3 has-checked:border-ink has-checked:bg-subtle has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand'

function TagForm({
  tag,
  tags,
  onClose,
  onSaved,
}: {
  tag: ClubTag | null
  tags: ClubTag[]
  onClose: () => void
  onSaved: (name: string) => void
}) {
  const [draft, setDraft] = useState<TagDraft>(
    tag ? { name: tag.name, color: tag.color, icon: tag.icon } : { name: '', color: 'dourado' },
  )
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<TagDraft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setError(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = tagError(draft, tags, tag?.id)
    if (problem) return setError(problem)
    const name = draft.name.trim().replace(/\s+/g, ' ')
    saveTag({ ...draft, name }, tag?.id)
    onSaved(name)
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
        <h2 className="text-lg font-semibold">{tag ? 'Editar tag' : 'Nova tag'}</h2>
        <Button size="icon" variant="ghost" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" className="size-4" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
        <div>
          <label htmlFor="tag-nome" className="mb-1.5 block text-sm font-medium">
            Nome
          </label>
          <input
            id="tag-nome"
            autoFocus
            maxLength={maxTagName}
            value={draft.name}
            placeholder="Ex.: Ganhador do Primeiro Desafio"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'tag-erro' : undefined}
            onChange={(event) => set({ name: event.target.value })}
            className={field}
          />
          {error && (
            <p id="tag-erro" role="alert" className="mt-1.5 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            Cor: {tagColors.find((item) => item.id === draft.color)?.label}
          </legend>
          <div className="grid grid-cols-5 gap-2">
            {tagColors.map((item) => (
              <label key={item.id} title={item.label} className={cx(optionClass, 'h-11')}>
                <input
                  type="radio"
                  name="tag-cor"
                  aria-label={item.label}
                  checked={draft.color === item.id}
                  onChange={() => set({ color: item.id })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                <span
                  style={{ '--tag': tagHex(item.id) } as CSSProperties}
                  className="size-5 rounded-full bg-[var(--tag)]"
                />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Ícone (opcional)</legend>
          <div className="grid grid-cols-5 gap-2">
            {[{ id: undefined, label: 'Sem ícone' }, ...tagIcons].map((item) => (
              <label
                key={item.id ?? 'nenhum'}
                title={item.label}
                className={cx(optionClass, 'h-11')}
              >
                <input
                  type="radio"
                  name="tag-icone"
                  aria-label={item.label}
                  checked={draft.icon === item.id}
                  onChange={() => set({ icon: item.id })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                {item.id ? (
                  <Icon name={item.id} className="size-5" />
                ) : (
                  <span className="text-xs font-medium">Sem</span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <p className="mb-2 text-sm font-medium">Como aparece no Elevn Club</p>
          <div className="space-y-1 rounded-card border border-line bg-canvas p-4 text-sm">
            <p className="font-semibold">Nome da pessoa</p>
            <TagChip tag={{ ...draft, name: draft.name.trim() || 'Nome da tag' }} />
          </div>
        </div>
      </div>
      <footer className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <Button onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="primary">
          {tag ? 'Salvar' : 'Criar tag'}
        </Button>
      </footer>
    </form>
  )
}
