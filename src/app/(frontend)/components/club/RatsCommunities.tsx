'use client'

import { useState, type FormEvent } from 'react'
import {
  initialRatsCommunities, publishRatsCommunityPost, updateRatsDemo, useRatsCommunityPosts, useRatsDemo,
} from '@/lib/elevn-rats-demo'
import { FormSheet } from './ClubEditors'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b72b21]'
const button = `min-h-11 rounded-lg bg-[#b72b21] px-4 text-sm font-semibold text-[#fff] hover:bg-[#98241c] ${focus}`
const field = `mt-1 block min-h-11 w-full rounded-lg border border-[#c9c9c6] bg-[#fff] px-3 text-sm text-[#242424] ${focus}`
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function RatsCommunityWall({ communityId, author }: { communityId: string; author: string }) {
  const posts = useRatsCommunityPosts(communityId)
  const [text, setText] = useState('')
  const [published, setPublished] = useState(false)

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (publishRatsCommunityPost(communityId, author, text)) {
      setText('')
      setPublished(true)
    }
  }

  return (
    <section aria-label="Mural da comunidade" className="space-y-3 text-[#242424]">
      <h3 className="text-base font-bold">Mural</h3>
      <form className="space-y-2" onSubmit={publish}>
        <label className="block text-sm font-semibold">
          Escreva uma publicação
          <textarea className={`${field} py-2 font-normal`} rows={2} maxLength={500} required value={text}
            onChange={(event) => { setText(event.target.value); setPublished(false) }} />
        </label>
        <button type="submit" className={`${button} disabled:bg-[#e0e0de] disabled:text-[#555]`} disabled={!text.trim()}>Publicar</button>
        <span role="status" className="ml-2 text-sm">{published ? 'Publicado no mural.' : ''}</span>
      </form>
      {posts.length ? (
        <ul className="divide-y divide-[#dededb] rounded-xl bg-[#fff] px-4">
          {posts.map((post) => (
            <li key={post.id} className="space-y-1 py-3 text-sm [overflow-wrap:anywhere]">
              <p className="font-semibold">{post.author}</p>
              {post.postedAt && <time className="block text-[#545454]" dateTime={post.postedAt}>{date.format(new Date(post.postedAt))}</time>}
              <p className="whitespace-pre-wrap">{post.text}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm">Ainda não há publicações.</p>}
    </section>
  )
}

export function RatsCommunitiesAdmin() {
  const demo = useRatsDemo()
  const communities = demo.communities ?? initialRatsCommunities
  const [selectedId, setSelectedId] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const active = communities.find((item) => item.id === selectedId) ?? communities[0]

  return (
    <section className="space-y-5 px-4 py-5 sm:px-6" aria-label="Comunidades">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="min-w-0 flex-1 text-sm font-semibold sm:max-w-md">
          Comunidade
          <select className={`${field} font-normal`} value={active?.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>
            {!communities.length && <option value="">Nenhuma comunidade</option>}
            {communities.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button type="button" className={button} onClick={() => { setError(''); setCreating(true) }}>+ Nova comunidade</button>
      </div>
      {active && (
        <>
          <div className="[overflow-wrap:anywhere]">
            <h3 className="text-lg font-bold">{active.name}</h3>
            {active.description && <p className="mt-1 text-sm">{active.description}</p>}
          </div>
          <RatsCommunityWall key={active.id} communityId={active.id} author="Equipe Elevn" />
        </>
      )}
      <FormSheet open={creating} title="Nova comunidade" description="Um mural sem data de término e sem ranking."
        onClose={() => setCreating(false)} submitLabel="Criar comunidade" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const name = String(data.get('name') ?? '').trim()
          const description = String(data.get('description') ?? '').trim()
          if (!name) { setError('Informe o nome da comunidade.'); return }
          const community = { id: `comunidade-${crypto.randomUUID()}`, name, description }
          updateRatsDemo((current) => ({ ...current, communities: [community, ...(current.communities ?? initialRatsCommunities)] }))
          setSelectedId(community.id)
          setCreating(false)
        }}>
        {creating && <>
          <label className="block text-sm font-semibold">Nome <input className={field} name="name" maxLength={80} required /></label>
          <label className="block text-sm font-semibold">Descrição (opcional) <textarea className={`${field} py-2`} name="description" rows={2} maxLength={250} /></label>
          {error && <p role="alert" className="text-sm text-[#b72b21]">{error}</p>}
        </>}
      </FormSheet>
    </section>
  )
}
