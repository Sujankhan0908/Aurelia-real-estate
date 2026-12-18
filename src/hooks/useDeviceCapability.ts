import { useEffect, useState } from 'react'
import type { QualityTier } from '../config/three'

interface DeviceCapability {
  qualityTier: QualityTier
  prefersReducedMotion: boolean
  isMobile: boolean
}

function detectQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'medium'

  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean }
  }

  if (nav.connection?.saveData) return 'low'

  const cores = nav.hardwareConcurrency ?? 4
  const memory = nav.deviceMemory ?? 4
  const isSmallScreen = window.innerWidth < 768

  if (cores <= 2 || memory <= 2) return 'low'
  if (isSmallScreen || cores <= 4 || memory <= 4) return 'medium'
  return 'high'
}

export function useDeviceCapability(): DeviceCapability {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.innerWidth < 768
  })

  const [qualityTier, setQualityTier] = useState<QualityTier>(() => detectQualityTier())

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    motionQuery.addEventListener('change', onMotionChange)

    const onResize = () => {
      setIsMobile(window.innerWidth < 768)
      setQualityTier(detectQualityTier())
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      motionQuery.removeEventListener('change', onMotionChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return { qualityTier, prefersReducedMotion, isMobile }
}
