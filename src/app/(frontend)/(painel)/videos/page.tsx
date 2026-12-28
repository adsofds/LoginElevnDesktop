import type { Metadata } from 'next'
import { ComingSoon } from '../../components/panel/ComingSoon'

export const metadata: Metadata = { title: 'Vídeos · Elevn' }

// Videos (aulas, playlists, trilhas) are paused while the core of the panel is built. This page
// was called Elevn Club; that name now belongs to the groups with check-in and ranking.
// Its code stays in components/CreationWorkspace.tsx and components/club/ — to bring it back,
// render <ClubView /> inside <Suspense> here and drop `comingSoon` from the Vídeos entry in
// components/panel/navigation.ts.
export default function VideosPage() {
  return (
    <ComingSoon
      icon="creation"
      title="Vídeos"
      description="A área de aulas, playlists e trilhas em vídeo está em construção. Por enquanto o foco é o essencial do painel: alunos, check-ins e treinos."
    />
  )
}
