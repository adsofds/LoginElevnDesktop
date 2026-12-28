'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { RatsPerson } from '@/lib/rats/model'
import { toggleTag, useRats } from '@/lib/rats/store'
import { plainText, tagsOf } from '@/lib/rats/tags'
import { panelHref } from '../panel/navigation'
import { Button } from '../ui/Button'
import { Icon } from '../ui/icons'
import { TagChip } from './PersonTags'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'

/** Panel only: the tags of one person, with buttons to add and remove them. */
export function PersonTagEditor({ person }: { person: RatsPerson }) {
  const data = useRats()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const mine = tagsOf(person.id, data)
  const all = data?.tags ?? []
  const found = all.filter((tag) => plainText(tag.name).includes(plainText(search)))

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-ink">
      {mine.map((tag) => (
        <span key={tag.id} className="inline-flex max-w-full min-w-0 items-center">
          <TagChip tag={tag} size="md" />
          <button
            type="button"
            aria-label={`Tirar a tag ${tag.name} de ${person.name}`}
            title="Tirar tag"
            onClick={() => toggleTag(person, tag.id)}
            className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-ink-3 hover:bg-subtle hover:text-ink ${focusRing}`}
          >
            <Icon name="close" className="size-3.5" />
          </button>
        </span>
      ))}
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setSearch('')
            setOpen(!open)
          }}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-xs font-semibold text-ink hover:border-ink-3 hover:bg-subtle ${focusRing}`}
        >
          <Icon name="plus" className="size-3.5" /> Adicionar tag
        </button>
        {open && (
          <div
            id={id}
            role="group"
            aria-label={`Tags de ${person.name}`}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.stopPropagation()
              setOpen(false)
              triggerRef.current?.focus()
            }}
            className="absolute top-full left-0 z-40 mt-2 w-72 max-w-[calc(100vw-48px)] rounded-card border border-line bg-surface p-2 shadow-pop"
          >
            {all.length > 0 && (
              <input
                autoFocus
                type="search"
                aria-label="Buscar tag"
                placeholder="Buscar tag"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={`mb-1 h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-3 ${focusRing}`}
              />
            )}
            <ul className="max-h-60 overflow-y-auto">
              {found.map((tag) => (
                <li key={tag.id}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 hover:bg-subtle has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-brand">
                    <input
                      type="checkbox"
                      checked={mine.some((item) => item.id === tag.id)}
                      onChange={() => toggleTag(person, tag.id)}
                      className="size-4 shrink-0 accent-brand outline-none"
                    />
                    <TagChip tag={tag} />
                  </label>
                </li>
              ))}
            </ul>
            {!found.length && (
              <p className="px-2 py-3 text-sm text-ink-2">
                {all.length ? 'Nenhuma tag com esse nome.' : 'Nenhuma tag criada ainda.'}
              </p>
            )}
            <Button
              href={panelHref('/elevn-club', { secao: 'tags' })}
              variant="ghost"
              size="sm"
              className="mt-1 w-full"
            >
              Gerenciar tags
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
