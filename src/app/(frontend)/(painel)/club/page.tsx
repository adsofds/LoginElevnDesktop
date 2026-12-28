import { Suspense } from 'react'
import { MovedTo } from '../../components/panel/MovedTo'

/** Old address of Elevn Club. */
export default function OldElevnClubPage() {
  return (
    <Suspense fallback={null}>
      <MovedTo href="/elevn-club" />
    </Suspense>
  )
}
