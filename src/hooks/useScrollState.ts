import { useEffect, useState } from 'react'

export function useScrollState(threshold = 48) {
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    let rafId = 0

    const update = () => {
      rafId = 0
      const scrolled = window.scrollY > threshold
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev))
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [threshold])

  return { isScrolled }
}
