'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'

/** Sends an old address to the new one, keeping the query (?grupo=, ?aba=). */
export function MovedTo({ href }: { href: string }) {
  const router = useRouter()
  const query = useSearchParams().toString()
  useEffect(() => {
    router.replace(query ? `${href}?${query}` : href)
  }, [router, href, query])
  return null
}
