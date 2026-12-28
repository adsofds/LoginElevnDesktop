/** Elevn Club tags: recognitions the team creates and gives to people. */

/** Hues only: the chip mixes them with the theme's ink, so text stays readable in both themes. */
export const tagColors = [
  { id: 'oliva', label: 'Oliva', hex: '#7a7038' },
  { id: 'dourado', label: 'Dourado', hex: '#c29a1b' },
  { id: 'laranja', label: 'Laranja', hex: '#dd7419' },
  { id: 'vermelho', label: 'Vermelho', hex: '#d2473f' },
  { id: 'rosa', label: 'Rosa', hex: '#d1468c' },
  { id: 'roxo', label: 'Roxo', hex: '#7f55d8' },
  { id: 'azul', label: 'Azul', hex: '#3272dc' },
  { id: 'ciano', label: 'Ciano', hex: '#1793a8' },
  { id: 'verde', label: 'Verde', hex: '#2f8f50' },
  { id: 'grafite', label: 'Grafite', hex: '#62626e' },
] as const

/** Names from the shared icon set (components/ui/icons.tsx). */
export const tagIcons = [
  { id: 'trophy', label: 'Troféu' },
  { id: 'medal', label: 'Medalha' },
  { id: 'crown', label: 'Coroa' },
  { id: 'star', label: 'Estrela' },
  { id: 'flame', label: 'Chama' },
  { id: 'bolt', label: 'Raio' },
  { id: 'heart', label: 'Coração' },
  { id: 'calendar', label: 'Evento' },
  { id: 'training', label: 'Treino' },
] as const

export type TagColor = (typeof tagColors)[number]['id']
export type TagIcon = (typeof tagIcons)[number]['id']

export type ClubTag = { id: string; name: string; color: TagColor; icon?: TagIcon }
export type TagDraft = Omit<ClubTag, 'id'>

/** Who has tags, newest first. The name is kept so the panel can list people outside groups. */
export type TaggedPerson = { name: string; avatar: string | null; tags: string[] }

export const maxTagName = 40

export const tagHex = (color: TagColor) =>
  (tagColors.find((item) => item.id === color) ?? tagColors[0]).hex

/** For searching and comparing names: no accents, case or extra spaces. */
export const plainText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()

/** Problem with the draft, or null when it can be saved. */
export function tagError(draft: TagDraft, tags: ClubTag[], id?: string) {
  const name = plainText(draft.name)
  if (!name) return 'Dê um nome para a tag.'
  if (tags.some((tag) => tag.id !== id && plainText(tag.name) === name))
    return 'Já existe uma tag com esse nome.'
  return null
}

export const tagsOf = (
  personId: string,
  data: { tags: ClubTag[]; tagged: Record<string, TaggedPerson> } | null,
) =>
  (data?.tagged[personId]?.tags ?? [])
    .map((id) => data!.tags.find((tag) => tag.id === id))
    .filter((tag): tag is ClubTag => Boolean(tag))
