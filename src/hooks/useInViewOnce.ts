import { useEffect, useRef, useState } from 'react'

export function useInViewOnce<T extends HTMLElement = HTMLDivElement>(rootMargin = '200px') {
  const ref = useRef<T | null>(null)
  const [hasEntered, setHasEntered] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (hasEntered) return

    const el = ref.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEntered(true)
          observer.disconnect()
        }
      },
      { rootMargin },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [hasEntered, rootMargin])

  return { ref, hasEntered }
}
