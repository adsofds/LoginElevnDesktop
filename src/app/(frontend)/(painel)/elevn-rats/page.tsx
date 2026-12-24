import type { Metadata } from 'next'
import { Suspense } from 'react'
import RatsAdmin from '../../components/rats/RatsAdmin'

export const metadata: Metadata = { title: 'Elevn Rats · Elevn' }

// The screen reads ?grupo=/?aba= with useSearchParams; Suspense keeps the route static.
export default function ElevnRatsPage() {
  return (
    <Suspense fallback={null}>
      <RatsAdmin />
    </Suspense>
  )
}
