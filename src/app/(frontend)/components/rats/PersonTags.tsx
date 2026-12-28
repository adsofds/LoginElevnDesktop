'use client'

import type { CSSProperties } from 'react'
import { useRats } from '@/lib/rats/store'
import { tagHex, tagsOf, type TagDraft } from '@/lib/rats/tags'
import { cx } from '../ui/cx'
import { Icon } from '../ui/icons'

/**
 * One tag. Works in the panel and in both app themes: `--tag-ink` is white in the app's
 * dark theme and the panel's ink everywhere else.
 */
export function TagChip({
  tag,
  size = 'sm',
  className,
}: {
  tag: TagDraft
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <span
      style={{ '--tag': tagHex(tag.color) } as CSSProperties}
      className={cx(
        'inline-flex max-w-full min-w-0 items-center rounded-md bg-[color-mix(in_srgb,var(--tag)_14%,transparent)] font-semibold text-[color-mix(in_srgb,var(--tag)_55%,var(--tag-ink,var(--text-primary)))]',
        size === 'sm' ? 'h-5 gap-1 px-1.5 text-xs' : 'h-7 gap-1.5 px-2 text-[13px]',
        className,
      )}
    >
      {tag.icon && (
        <Icon name={tag.icon} className={size === 'sm' ? 'size-3 shrink-0' : 'size-3.5 shrink-0'} />
      )}
      <span className="truncate">{tag.name}</span>
    </span>
  )
}

/**
 * The person's tags, to put next to the name. Lists show the newest one and "+2";
 * the profile passes `max={Infinity}`. Renders nothing for people without tags.
 */
export function PersonTags({
  personId,
  max = 1,
  className,
}: {
  personId: string
  max?: number
  className?: string
}) {
  const tags = tagsOf(personId, useRats())
  if (!tags.length) return null
  const rest = tags.slice(max)
  const others = rest.map((tag) => tag.name).join(', ')
  return (
    <span
      className={cx(
        'flex max-w-full min-w-0 items-center gap-1',
        max > 1 && 'flex-wrap',
        className,
      )}
    >
      <span className="sr-only">Tags:</span>
      {tags.slice(0, max).map((tag) => (
        <TagChip key={tag.id} tag={tag} />
      ))}
      {rest.length > 0 && (
        <span title={others} className="shrink-0 text-xs font-semibold opacity-75">
          <span aria-hidden="true">+{rest.length}</span>
          <span className="sr-only">e {others}</span>
        </span>
      )}
    </span>
  )
}
