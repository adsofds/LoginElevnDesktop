import type { Metadata, Viewport } from 'next'
import StudentAppFullScreen from '../components/student-app/StudentAppFullScreen'

export const metadata: Metadata = {
  title: 'Elevn · App do aluno (demonstração)',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  // --elevn-canvas-bg; StudentAppFullScreen changes it when the student picks the dark theme.
  themeColor: '#f7f5f0',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

/** The student app full screen, to open on a phone during reviews. Demo data only. */
export default function AlunoPage() {
  return <StudentAppFullScreen />
}
