import { useEffect, useState } from 'react'
import { getPublicCms } from '@/services/lawService'
import type { PublicCms } from '@/types/site'

export function usePublicCms() {
  const [cms, setCms] = useState<PublicCms | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    getPublicCms()
      .then((data) => {
        if (!alive) return
        setCms(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : 'Unable to load website content')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  return { cms, loading, error }
}
