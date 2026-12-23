import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  Compass,
  Sun,
} from 'lucide-react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { gsap, registerGsap } from '../../animations/gsapSetup'
import residenceImg from '../../assets/aurelia-residence.jpg'
import { ENTER_FLOOR_CONFIG } from '../../config/scenes'
import {
  FILM_TRANSITION_CONFIG,
  ROOM_STAGE_SCENES,
} from '../../config/stage'
import {
  getFloorInfo,
  selectedFloorStore,
  THREE_CONFIG,
  type EnterSequenceState,
  type RoomId,
  type TowerClickTransitionState,
} from '../../config/three'
import { useDeviceCapability } from '../../hooks/useDeviceCapability'
import { useInViewOnce } from '../../hooks/useInViewOnce'
import { HeroSection } from '../home/HeroSection'
import { PanoramaViewer } from '../three/PanoramaViewer'
import { ProgressRail } from './ProgressRail'

const MobileTowerCanvas = lazy(() => import('../three/MobileTowerCanvas'))
const MobileFloorplanCanvas = lazy(() => import('../three/FloorplanCanvas'))

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function invLerp01(a: number, b: number, x: number): number {
  if (a === b) return 0
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function smoothstepLocal(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / Math.max(b - a, 1e-6))
  return t * t * (3 - 2 * t)
}

function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

interface ScrollFilmProps {
  onDarkStageChange: (isDark: boolean) => void
  onSelectRoom?: (roomId: RoomId) => void
}

export function ScrollFilm({ onDarkStageChange }: ScrollFilmProps) {
  const filmRef = useRef<HTMLElement>(null)
  const bgRef = useRef<HTMLDivElement>(null)
  const towerLayerRef = useRef<HTMLDivElement>(null)
  const floorLayerRef = useRef<HTMLDivElement>(null)
  const floorPanelRef = useRef<HTMLDivElement>(null)
  const roomLayerRefs = useRef<(HTMLDivElement | null)[]>([])
  const roomImgRefs = useRef<(HTMLImageElement | null)[]>([])

  const heroProgressRef = useRef(0)
  const duskFactorRef = useRef(0)
  const floorProgressRef = useRef(0)
  const enterSequenceRef = useRef<EnterSequenceState>({
    u: 0,
    floor: THREE_CONFIG.towerFloors.featured,
  })
  const clickTransitionRef = useRef<TowerClickTransitionState>({
    active: false,
    floor: THREE_CONFIG.towerFloors.featured,
    progress: 0,
  })
  const clickCleanupRef = useRef<(() => void) | null>(null)
  const hasClickedFloorRef = useRef(false)

  const { qualityTier, prefersReducedMotion } = useDeviceCapability()
  const [webglSupported] = useState<boolean>(() => hasWebGLSupport())
  const isLowTierOrNoWebGL = qualityTier === 'low' || !webglSupported
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches,
  )
  const { ref: mobileFloorRef, hasEntered: mobileFloorEntered } = useInViewOnce<HTMLDivElement>('250px')
  const mobileHomeSlotRef = useRef<HTMLDivElement>(null)
  const mobileTowerStateRef = useRef({
    opacity: 1,
    rotY: 0,
    homeBlend: 1,
    slotTop: 180,
    slotHeight: 320,
  })
  const mobileTowerInvalidateRef = useRef<(() => void) | null>(null)
  const [mobileFloorVisible, setMobileFloorVisible] = useState(false)

  useEffect(() => {
    if (!isMobileViewport || typeof window === 'undefined') return

    const updateTowerScroll = () => {
      const vh = Math.max(window.innerHeight, 1)
      const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1)
      const scrollP = clamp01(window.scrollY / maxScroll)

      const slotEl = mobileHomeSlotRef.current
      const slotH = slotEl ? slotEl.offsetHeight : vh * 0.42
      const slotTopAtZero = slotEl ? slotEl.getBoundingClientRect().top + window.scrollY : 180

      // Finish fading to 18% before description & button overlap the solid tower
      const fadeEndScroll = Math.max(slotH * 0.35, 85)
      const fadeOutT = invLerp01(0, fadeEndScroll, window.scrollY)
      const opacity = 1 - 0.82 * fadeOutT

      // Smoothly transition from Home slot position/size to centered background pose
      const moveEndScroll = Math.max(slotH * 0.72, 175)
      const homeBlend = 1 - invLerp01(0, moveEndScroll, window.scrollY)

      mobileTowerStateRef.current.opacity = opacity
      mobileTowerStateRef.current.rotY = scrollP * Math.PI * 2
      mobileTowerStateRef.current.homeBlend = homeBlend
      mobileTowerStateRef.current.slotTop = slotTopAtZero
      mobileTowerStateRef.current.slotHeight = slotH
      mobileTowerInvalidateRef.current?.()
    }

    updateTowerScroll()
    window.addEventListener('scroll', updateTowerScroll, { passive: true })
    window.addEventListener('resize', updateTowerScroll, { passive: true })

    if (!('IntersectionObserver' in window)) {
      return () => {
        window.removeEventListener('scroll', updateTowerScroll)
        window.removeEventListener('resize', updateTowerScroll)
      }
    }

    const floorEl = mobileFloorRef.current
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === floorEl) {
            setMobileFloorVisible(entry.isIntersecting)
          }
        }
      },
      { rootMargin: '80px 0px', threshold: 0.01 },
    )
    if (floorEl) observer.observe(floorEl)
    return () => {
      window.removeEventListener('scroll', updateTowerScroll)
      window.removeEventListener('resize', updateTowerScroll)
      observer.disconnect()
    }
  }, [isMobileViewport, mobileFloorRef])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = () => setIsMobileViewport(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const [towerLoaded, setTowerLoaded] = useState(false)
  const towerPausedRef = useRef(false)
  const invalidateRef = useRef<(() => void) | null>(null)
  const pendingProgressRef = useRef<number | null>(null)
  const rafBatchRef = useRef<number | null>(null)
  const [floorActive, setFloorActive] = useState(false)
  const [floorLoadFailed] = useState(false)
  const [pinsVisible, setPinsVisible] = useState(false)
  const [railVisible, setRailVisible] = useState(true)
  const [activeWaypointId, setActiveWaypointId] = useState('hero')
  const [activeRoomIndex, setActiveRoomIndex] = useState(0)
  const [fallbackImageExists, setFallbackImageExists] = useState<boolean | null>(null)
  const [activePanoramaRoomId, setActivePanoramaRoomId] = useState<RoomId | null>(null)
  const [selectedFloor, setSelectedFloor] = useState<number>(THREE_CONFIG.towerFloors.featured)

  const selectedFloorRef = useRef(selectedFloor)
  selectedFloorRef.current = selectedFloor
  const prefersReducedMotionRef = useRef(prefersReducedMotion)
  prefersReducedMotionRef.current = prefersReducedMotion
  const floorLoadFailedRef = useRef(floorLoadFailed)
  floorLoadFailedRef.current = floorLoadFailed
  const isLowTierOrNoWebGLRef = useRef(isLowTierOrNoWebGL)
  isLowTierOrNoWebGLRef.current = isLowTierOrNoWebGL
  const [fontsReady, setFontsReady] = useState<boolean>(
    () => typeof document === 'undefined' || !('fonts' in document),
  )
  const [coverTimedOut, setCoverTimedOut] = useState(false)
  const [coverHidden, setCoverHidden] = useState(false)

  const coverReady = (fontsReady && (towerLoaded || isLowTierOrNoWebGL || isMobileViewport)) || coverTimedOut

  // Check if /images/floor-plan.png exists for low-tier / no-WebGL fallback
  useEffect(() => {
    let active = true
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready
        .then(() => {
          if (active) setFontsReady(true)
        })
        .catch(() => {
          if (active) setFontsReady(true)
        })
    }
    const maxWaitTimer = window.setTimeout(() => {
      if (active) setCoverTimedOut(true)
    }, 6000)
    return () => {
      active = false
      window.clearTimeout(maxWaitTimer)
    }
  }, [])

  // Check if /images/floor-plan.png exists for low-tier / no-WebGL fallback
  useEffect(() => {
    if (!coverReady) return
    const fadeTimer = window.setTimeout(() => {
      setCoverHidden(true)
    }, 520)
    return () => window.clearTimeout(fadeTimer)
  }, [coverReady])

  const selectedFloorInfo = getFloorInfo(selectedFloor)
  const floorSqFt = Math.round(selectedFloorInfo.areaM2 * 10.7639).toLocaleString()

  const handleHeroFloorClick = useCallback(
    (floor: number) => {
      if (clickTransitionRef.current.active || clickCleanupRef.current) return
      const safeFloor = Number.isFinite(floor) ? floor : THREE_CONFIG.towerFloors.featured
      hasClickedFloorRef.current = true
      selectedFloorStore.floor = safeFloor
      setSelectedFloor(safeFloor)

      const st = ScrollTrigger.getById('scroll-film')
      if (!st) return
      const endU = 0.985
      const targetY = st.start + (st.end - st.start) * FILM_TRANSITION_CONFIG.segments.floorToRoomStart * endU

      if (prefersReducedMotion) {
        window.scrollTo({ top: targetY, behavior: 'auto' })
        return
      }

      // The camera is a pure function of scroll, so a eased scroll tween IS the cinematic flight
      // from the tower into the chosen residence (reverse scrolling retraces it exactly).
      const fromY = window.scrollY
      const durationMs = 5200
      const startTime = performance.now()
      let rafId = 0

      const cleanup = () => {
        window.cancelAnimationFrame(rafId)
        window.removeEventListener('wheel', cleanup)
        window.removeEventListener('touchstart', cleanup)
        window.removeEventListener('keydown', onKeyDown)
        clickCleanupRef.current = null
        clickTransitionRef.current.active = false
        clickTransitionRef.current.progress = 0
      }
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') cleanup()
      }
      window.addEventListener('wheel', cleanup, { passive: true })
      window.addEventListener('touchstart', cleanup, { passive: true })
      window.addEventListener('keydown', onKeyDown)
      clickCleanupRef.current = cleanup

      // Acknowledge the click with the scanner's band flash during the first moments only
      clickTransitionRef.current = { active: true, floor: safeFloor, progress: 0 }
      const step = (now: number) => {
        const t = clamp01((now - startTime) / durationMs)
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
        window.scrollTo(0, fromY + (targetY - fromY) * e)
        const ack = clamp01((now - startTime) / 700)
        if (ack >= 1) clickTransitionRef.current.active = false
        else clickTransitionRef.current.progress = ack
        if (t >= 1) {
          cleanup()
          return
        }
        rafId = window.requestAnimationFrame(step)
      }
      rafId = window.requestAnimationFrame(step)
    },
    [prefersReducedMotion],
  )

  const handleTowerLoaded = useCallback(() => {
    setTowerLoaded(true)
    ScrollTrigger.refresh()
  }, [])

  // Off-critical-path idle pre-decode for room panorama images after hero tower has loaded (desktop only)
  useEffect(() => {
    if (!towerLoaded || isMobileViewport) return
    let cancelled = false
    const predecodeRooms = () => {
      if (cancelled) return
      for (const scene of ROOM_STAGE_SCENES) {
        const img = new Image()
        img.decoding = 'async'
        ;(img as unknown as { fetchPriority?: string }).fetchPriority = 'low'
        img.src = scene.imageUrl
        img.decode?.().catch(() => {})
      }
    }
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback
    if (typeof ric === 'function') {
      ric(predecodeRooms)
    } else {
      const tid = window.setTimeout(predecodeRooms, 250)
      return () => {
        cancelled = true
        window.clearTimeout(tid)
      }
    }
    return () => {
      cancelled = true
    }
  }, [towerLoaded, isMobileViewport])
  // Check if /images/floor-plan.png exists for low-tier / no-WebGL fallback
  useEffect(() => {
    if (!isLowTierOrNoWebGL) return
    let active = true
    fetch('/images/floor-plan.png', { method: 'HEAD' })
      .then((res) => {
        if (!active) return
        const ct = res.headers.get('content-type') ?? ''
        setFallbackImageExists(res.ok && !ct.includes('text/html'))
      })
      .catch(() => {
        if (active) setFallbackImageExists(false)
      })
    return () => {
      active = false
    }
  }, [isLowTierOrNoWebGL])

  const handleHeroFloorHover = useCallback((floor: number | null) => {
    if (floor !== null && enterSequenceRef.current.u < ENTER_FLOOR_CONFIG.clickResetU && hasClickedFloorRef.current) {
      hasClickedFloorRef.current = false
      selectedFloorStore.floor = THREE_CONFIG.towerFloors.featured
      selectedFloorStore.fromInteraction = false
      if (selectedFloorRef.current !== THREE_CONFIG.towerFloors.featured) {
        selectedFloorRef.current = THREE_CONFIG.towerFloors.featured
        setSelectedFloor(THREE_CONFIG.towerFloors.featured)
      }
    }
  }, [])

  const applyFilmProgress = useCallback(
    (rawP: number) => {
      const p = Number.isFinite(rawP) ? clamp01(rawP) : 0
      const { segments, blur, scale, driftPercent } = FILM_TRANSITION_CONFIG
      const { windows, flyIn, riseAndTilt, clickResetU } = ENTER_FLOOR_CONFIG
      const reducedMotion = prefersReducedMotionRef.current
      const fallbackOnly = reducedMotion || floorLoadFailedRef.current || isLowTierOrNoWebGLRef.current

      // Film progress u (0 -> 1 across p = 0 -> segments.floorToRoomStart)
      const u = clamp01(p / Math.max(segments.floorToRoomStart, 0.001))
      const activeFloor = Number.isFinite(selectedFloorStore.floor)
        ? selectedFloorStore.floor
        : THREE_CONFIG.towerFloors.featured
      enterSequenceRef.current.u = u
      enterSequenceRef.current.floor = activeFloor

      if (u < clickResetU && hasClickedFloorRef.current && !clickCleanupRef.current) {
        hasClickedFloorRef.current = false
        selectedFloorStore.floor = THREE_CONFIG.towerFloors.featured
        selectedFloorStore.fromInteraction = false
        if (selectedFloorRef.current !== THREE_CONFIG.towerFloors.featured) {
          selectedFloorRef.current = THREE_CONFIG.towerFloors.featured
          setSelectedFloor(THREE_CONFIG.towerFloors.featured)
        }
      } else if (u >= clickResetU && selectedFloorStore.floor !== selectedFloorRef.current) {
        selectedFloorRef.current = selectedFloorStore.floor
        setSelectedFloor(selectedFloorStore.floor)
      }

      // Post-plan push into the Great Room (3D camera) + panorama dissolve
      const floorPostP = clamp01(
        (p - segments.floorToRoomStart) /
          Math.max(segments.floorToRoomEnd - segments.floorToRoomStart, 0.001),
      )
      floorProgressRef.current = floorPostP

      // Wake 3D canvas synchronously in the same tick that progress changes
      const willPauseTower = !reducedMotion && floorPostP >= 0.999
      towerPausedRef.current = willPauseTower
      if (!willPauseTower) {
        invalidateRef.current?.()
      }

      // 1. Page background: Champagne Ivory (#FAF7F2) -> Warm Beige (#EBE3D5) for plan -> Room Dark (#11100F)
      const roomBgT = smoothstepLocal(0.55, 1.0, floorPostP)
      if (bgRef.current) {
        bgRef.current.style.backgroundImage = 'none'
        const stageBgT = smoothstepLocal(0.85, 0.98, u)
        const stageR = 250 + (235 - 250) * stageBgT
        const stageG = 247 + (227 - 247) * stageBgT
        const stageB = 242 + (213 - 242) * stageBgT
        const r = Math.round(stageR + (17 - stageR) * roomBgT)
        const g = Math.round(stageG + (16 - stageG) * roomBgT)
        const b = Math.round(stageB + (15 - stageB) * roomBgT)
        bgRef.current.style.backgroundColor = `rgb(${r}, ${g}, ${b})`
      }
      onDarkStageChange(p >= segments.floorToRoomStart + 0.03)

      // 2. 3D film layer: one canvas carries exterior, interior and plan; fades only as panoramas take over
      heroProgressRef.current = u

      const towerEl = towerLayerRef.current
      if (towerEl) {
        const uiOpacity = clamp01(1 - (u - 0.02) / 0.1).toFixed(4)
        if (!clickTransitionRef.current.active) {
          towerEl.querySelectorAll<HTMLElement>('[data-hero-fade]').forEach((el) => {
            el.style.opacity = uiOpacity
          })
          const sliderEl = towerEl.querySelector<HTMLElement>('[role="slider"]')
          if (sliderEl) sliderEl.style.opacity = uiOpacity
        }

        const captionEl = towerEl.querySelector<HTMLElement>('[data-hero-caption]')
        if (captionEl) {
          const capIn = clamp01(
            (u - flyIn.captionFadeInStart) /
              Math.max(flyIn.captionFadeInEnd - flyIn.captionFadeInStart, 0.001),
          )
          const capOut = clamp01(
            1 -
              (u - flyIn.captionFadeOutStart) /
                Math.max(flyIn.captionFadeOutEnd - flyIn.captionFadeOutStart, 0.001),
          )
          captionEl.style.opacity = (capIn * capOut).toFixed(4)
        }

        duskFactorRef.current = 0
        // Keep 3D floor model fully visible during descent into Great Room; crossfade only as panorama dissolves in
        const towerOpacity = reducedMotion ? 1 : 1 - smoothstepLocal(0.6, 1.0, floorPostP)
        towerEl.style.opacity = towerOpacity.toFixed(4)
        towerEl.style.transform = 'none'
        towerEl.style.filter = 'none'
        towerEl.style.visibility = towerOpacity <= 0.001 ? 'hidden' : 'visible'
        towerEl.style.pointerEvents =
          (u < 0.02 || (u >= 0.85 && floorPostP < 0.45)) && towerOpacity > 0.35 ? 'auto' : 'none'
      }

      // 3. Floor info panel (DOM overlay above the single 3D canvas) + pins
      const floorEl = floorLayerRef.current
      if (floorEl) {
        const panelIn = clamp01(
          (u - riseAndTilt.panelFadeInStart) /
            Math.max(riseAndTilt.panelFadeInEnd - riseAndTilt.panelFadeInStart, 0.001),
        )
        const panelOut = 1 - clamp01(floorPostP / 0.45)
        const layerOpacity = fallbackOnly
          ? clamp01((u - windows.reveal.start) / 0.12) * (1 - floorPostP)
          : panelIn * panelOut
        if (floorPanelRef.current) floorPanelRef.current.style.opacity = (fallbackOnly ? 1 : panelIn * panelOut).toFixed(4)
        floorEl.style.opacity = layerOpacity.toFixed(4)
        floorEl.style.visibility = layerOpacity <= 0.001 ? 'hidden' : 'visible'
        floorEl.style.pointerEvents = 'none'

        const isFloorVis = layerOpacity > 0.001
        setFloorActive((prev) => (prev !== isFloorVis ? isFloorVis : prev))

        const settledPins = u >= riseAndTilt.pinsFadeInStart && floorPostP < 0.35
        setPinsVisible((prev) => (prev !== settledPins ? settledPins : prev))
      }

      // 4. Part C: 4 Room Panoramas (floorToRoomStart -> 1.0)
      const roomCount = ROOM_STAGE_SCENES.length
      const roomSpan = 1.0 - segments.floorToRoomEnd // 0.40
      const roomNorm = (p - segments.floorToRoomEnd) / roomSpan // < 0 during floorToRoom transition, 0..1 across rooms

      for (let i = 0; i < roomCount; i++) {
        const roomEl = roomLayerRefs.current[i]
        const roomImg = roomImgRefs.current[i]
        const sceneCfg = ROOM_STAGE_SCENES[i]
        if (!roomEl) continue

        let opacity = 0
        let sc = 1
        let bl = 0

        if (i === 0 && p < segments.floorToRoomEnd) {
          // Great Room entry dissolve once camera reaches eye level (floorPostP 0.60 -> 1.00)
          const entryT = smoothstepLocal(0.6, 1.0, floorPostP)
          opacity = entryT
          sc = scale.roomEntryStart + (1.0 - scale.roomEntryStart) * entryT
          bl = blur.roomEntryPx * (1 - entryT)
        } else {
          const rU = roomNorm * (roomCount - 1) - i
          const absU = Math.abs(rU)
          opacity = clamp01((0.75 - absU) / 0.45)
          sc =
            rU < 0
              ? 1 + (1 - scale.roomIncoming) * rU // 0.9 -> 1.0
              : 1 + (scale.roomOutgoing - 1) * rU // 1.0 -> 1.3
          // Blur peak of ~8px at crossfade midpoint (|rU| ~ 0.45)
          const midProximity = clamp01(1 - Math.abs(absU - 0.45) / 0.35)
          bl = absU > 0.12 && opacity > 0 ? blur.roomCrossfadePeakPx * midProximity : 0
        }

        roomEl.style.opacity = opacity.toFixed(4)
        roomEl.style.transform = `scale(${sc.toFixed(4)})`
        roomEl.style.filter = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : 'none'
        roomEl.style.willChange = opacity > 0.001 ? 'opacity, transform, filter' : 'auto'
        roomEl.style.visibility = opacity <= 0.001 ? 'hidden' : 'visible'
        roomEl.style.pointerEvents = opacity > 0.35 ? 'auto' : 'none'

        // Sideways drift (~6%) + push-in (1.0 -> 1.08) while current
        if (roomImg && opacity > 0) {
          const rU = roomNorm * (roomCount - 1) - i
          const pushT = clamp01((rU + 0.75) / 1.5)
          const pushScale = 1 + (scale.roomPushIn - 1) * pushT
          const driftX = sceneCfg.initialXPercent - driftPercent * pushT
          roomImg.style.transform = `scale(${pushScale.toFixed(4)})`
          roomImg.style.objectPosition = `${driftX.toFixed(2)}% 50%`
        }
      }

      // 5. Safety nets at exact boundary endpoints (p <= 0.01 and p >= 0.99)
      if (p <= 0.01) {
        enterSequenceRef.current.u = 0
        floorProgressRef.current = 0
        heroProgressRef.current = 0
        duskFactorRef.current = 0
        towerPausedRef.current = false
        if (bgRef.current) {
          bgRef.current.style.backgroundImage = 'none'
          bgRef.current.style.backgroundColor = '#FAF7F2'
        }
        onDarkStageChange(false)
        if (towerEl) {
          towerEl.style.opacity = '1'
          towerEl.style.visibility = 'visible'
          towerEl.style.pointerEvents = 'auto'
          if (!clickTransitionRef.current.active) {
            towerEl.querySelectorAll<HTMLElement>('[data-hero-fade]').forEach((el) => {
              el.style.opacity = '1'
            })
            const sliderEl = towerEl.querySelector<HTMLElement>('[role="slider"]')
            if (sliderEl) sliderEl.style.opacity = '1'
          }
          const captionEl = towerEl.querySelector<HTMLElement>('[data-hero-caption]')
          if (captionEl) captionEl.style.opacity = '0'
        }
        if (floorEl) {
          floorEl.style.opacity = '0'
          floorEl.style.visibility = 'hidden'
        }
        if (floorPanelRef.current) floorPanelRef.current.style.opacity = '0'
        for (let i = 0; i < roomCount; i++) {
          const rEl = roomLayerRefs.current[i]
          if (rEl) {
            rEl.style.opacity = '0'
            rEl.style.visibility = 'hidden'
            rEl.style.pointerEvents = 'none'
          }
        }
        invalidateRef.current?.()
      } else if (p >= 0.99) {
        enterSequenceRef.current.u = 1
        floorProgressRef.current = 1
        towerPausedRef.current = !reducedMotion
        if (bgRef.current) {
          bgRef.current.style.backgroundImage = 'none'
          bgRef.current.style.backgroundColor = '#11100F'
        }
        onDarkStageChange(true)
        if (towerEl && !reducedMotion) {
          towerEl.style.opacity = '0'
          towerEl.style.visibility = 'hidden'
          towerEl.style.pointerEvents = 'none'
        }
        if (floorEl) {
          floorEl.style.opacity = '0'
          floorEl.style.visibility = 'hidden'
        }
      }

      // Discrete waypoint & lazy-load updates
      const nearestRoom = Math.max(
        0,
        Math.min(roomCount - 1, Math.round(Math.max(0, roomNorm) * (roomCount - 1))),
      )
      setActiveRoomIndex((prev) => (prev !== nearestRoom ? nearestRoom : prev))

      let wp = 'hero'
      if (p >= segments.floorToRoomEnd - 0.02) {
        wp = ROOM_STAGE_SCENES[nearestRoom].id
      } else if (u >= 0.7) {
        wp = 'floor'
      } else if (u >= 0.28) {
        wp = 'facade'
      }
      setActiveWaypointId((prev) => (prev !== wp ? wp : prev))
    },
    [onDarkStageChange],
  )

  // Check if /images/floor-plan.png exists for low-tier / no-WebGL fallback
  useEffect(() => {
    if (isMobileViewport) {
      onDarkStageChange(false)
      return
    }
    const filmEl = filmRef.current
    if (!filmEl) return

    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const raw = new URLSearchParams(window.location.search).get('progress')
      if (raw !== null) {
        const parsed = Number(raw)
        if (Number.isFinite(parsed)) {
          const frozenP = clamp01(parsed)
          applyFilmProgress(frozenP)
          const tId = window.setTimeout(() => {
            applyFilmProgress(frozenP)
            invalidateRef.current?.()
          }, 80)
          return () => window.clearTimeout(tId)
        }
      }
    }

    registerGsap()
    gsap.registerPlugin(ScrollTrigger)

    if (prefersReducedMotion) {
      const ctx = gsap.context(() => {
        ScrollTrigger.create({
          id: 'scroll-film',
          trigger: filmEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        })
      }, filmRef)
      ScrollTrigger.refresh()
      return () => ctx.revert()
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        id: 'scroll-film',
        trigger: filmEl,
        start: 'top top',
        end: FILM_TRANSITION_CONFIG.totalScrollEnd,
        pin: true,
        scrub: FILM_TRANSITION_CONFIG.scrollSmoothness,
        anticipatePin: 1,
        onEnter: () => setRailVisible(true),
        onEnterBack: () => setRailVisible(true),
        onLeave: () => {
          setRailVisible(false)
          onDarkStageChange(false)
        },
        onLeaveBack: () => {
          setRailVisible(true)
          onDarkStageChange(false)
        },
        onUpdate: (self) => {
          const safeProgress = Number.isFinite(self.progress) ? self.progress : 0
          // Update 3D progress & wake canvas synchronously in the same tick; coalesce DOM writes into 1 rAF
          const { segments } = FILM_TRANSITION_CONFIG
          const uNow = clamp01(safeProgress / Math.max(segments.floorToRoomStart, 0.001))
          const postNow = clamp01(
            (safeProgress - segments.floorToRoomStart) /
              Math.max(segments.floorToRoomEnd - segments.floorToRoomStart, 0.001),
          )
          enterSequenceRef.current.u = uNow
          floorProgressRef.current = postNow
          if (prefersReducedMotionRef.current || postNow < 0.999) {
            towerPausedRef.current = false
            invalidateRef.current?.()
          }

          pendingProgressRef.current = safeProgress
          if (rafBatchRef.current === null) {
            rafBatchRef.current = window.requestAnimationFrame(() => {
              rafBatchRef.current = null
              const nextP = pendingProgressRef.current
              if (nextP !== null) applyFilmProgress(nextP)
            })
          }
        },
      })
    }, filmRef)

    applyFilmProgress(0)
    ScrollTrigger.refresh()

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => {})
    }

    return () => {
      if (rafBatchRef.current !== null) {
        window.cancelAnimationFrame(rafBatchRef.current)
        rafBatchRef.current = null
      }
      clickCleanupRef.current?.()
      onDarkStageChange(false)
      ctx.revert()
    }
  }, [prefersReducedMotion, applyFilmProgress, onDarkStageChange, isMobileViewport])

  // Mobile (<768px): one fixed full-screen tower behind content + floorplan in its own canvas
  if (isMobileViewport) {
    const towerPaused = Boolean(activePanoramaRoomId)

    return (
      <div id="scroll-film" className="relative text-[#1D1B18]">
        {webglSupported && (
          <Suspense fallback={null}>
            <MobileTowerCanvas
              scrollStateRef={mobileTowerStateRef}
              invalidateOutRef={mobileTowerInvalidateRef}
              paused={towerPaused}
              prefersReducedMotion={prefersReducedMotion}
              onModelLoaded={handleTowerLoaded}
            />
          </Suspense>
        )}

        {/* Mobile Home */}
        <section
          id="home"
          aria-label="Aurelia Residences Hero"
          className="relative z-10 bg-transparent px-6 pt-20 pb-8"
        >
          <h1 className="font-display text-[2.75rem] leading-[1.03] font-light tracking-[-0.015em] text-[#1D1B18]">
            Sculpted Light.
            <span className="mt-0.5 block italic text-[#A58B62]">Elevated Living.</span>
          </h1>

          <div
            ref={mobileHomeSlotRef}
            className="mt-4 h-[44svh] min-h-[240px] max-h-[380px] w-full"
          />

          <p className="mt-4 text-[15px] leading-relaxed font-normal text-[#1D1B18]/85">
            An ultra-luxury residential tower in warm ivory limestone, curved glass and brushed
            champagne metal.
          </p>

          <div className="mt-5">
            <a
              href="#residences"
              className="inline-flex min-h-[48px] w-full items-center justify-center whitespace-nowrap bg-[#1D1B18] px-4 py-3 text-[15px] font-medium text-[#FAF7F2]"
            >
              Explore residences
            </a>
          </div>
        </section>

        {/* Mobile Residence (solid ivory, tower passes behind it) */}
        <section
          id="residences"
          aria-label="Residence Floorplan"
          className="relative z-20 border-t hairline-champagne bg-[#FAF7F2] px-6 py-12"
        >
          <p className="font-sans text-[0.875rem] font-medium text-[#A58B62]">
            Level {selectedFloorInfo.floor}, Sky Residence
          </p>
          <h2 className="mt-1 font-display text-[2.5rem] leading-none font-light text-[#1D1B18]">
            Residence {selectedFloorInfo.floor}
          </h2>

          <div
            ref={mobileFloorRef}
            className="relative -mx-6 mt-5 h-[290px] w-[calc(100%+3rem)] overflow-hidden bg-[#F3EDE3]"
          >
            {mobileFloorEntered && webglSupported ? (
              <Suspense
                fallback={
                  <img
                    src={residenceImg}
                    alt="Aurelia Residences floor plan"
                    className="h-full w-full object-cover"
                  />
                }
              >
                <MobileFloorplanCanvas
                  modelUrl={THREE_CONFIG.floorplanMobileModelUrl}
                  qualityTier={qualityTier}
                  prefersReducedMotion
                  isMobile
                  paused={!mobileFloorVisible || Boolean(activePanoramaRoomId)}
                  pinsVisible
                  onSelectRoom={setActivePanoramaRoomId}
                />
              </Suspense>
            ) : (
              <img
                src={residenceImg}
                alt="Aurelia Residences floor plan"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex min-h-[36px] items-center rounded-full bg-[#1D1B18] px-4 py-1.5 text-[14px] font-medium text-[#FAF7F2]">
              {selectedFloorInfo.bedrooms} BHK
            </span>
            <span className="inline-flex min-h-[36px] items-center rounded-full border border-[#DED5C6] bg-[#FAF7F2] px-4 py-1.5 text-[14px] font-medium text-[#1D1B18]">
              {floorSqFt} sq.ft.
            </span>
            <span className="inline-flex min-h-[36px] items-center rounded-full border border-[#DED5C6] bg-[#FAF7F2] px-4 py-1.5 text-[14px] text-[#3A3733]">
              {selectedFloorInfo.areaM2} m&sup2;
            </span>
          </div>

          <p className="mt-5 text-[15px] leading-relaxed text-[#3A3733]">
            Sculpted corner living pavilion with wrap-around limestone terraces and panoramic
            daylight.
          </p>

          <ul className="mt-5 divide-y divide-[#DED5C6] border-y border-[#DED5C6] text-[15px] text-[#1D1B18]">
            <li className="py-3">{selectedFloorInfo.bedrooms} bedrooms</li>
            <li className="py-3">{selectedFloorInfo.bedrooms} bathrooms</li>
            <li className="py-3">Living and dining</li>
            <li className="py-3">Private balcony</li>
            <li className="py-3">Panoramic view</li>
          </ul>

          <button
            type="button"
            onClick={() => setActivePanoramaRoomId('great-room')}
            className="mt-6 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center bg-[#1D1B18] px-6 py-3.5 text-[15px] font-medium text-[#FAF7F2]"
          >
            Step inside in 360°
          </button>
        </section>

        {activePanoramaRoomId !== null && (
          <PanoramaViewer
            rooms={THREE_CONFIG.panoramaRooms}
            activeRoomId={activePanoramaRoomId}
            onRoomChange={setActivePanoramaRoomId}
            onClose={() => setActivePanoramaRoomId(null)}
            fallbackImageUrl={residenceImg}
          />
        )}
      </div>
    )
  }

  // Reduced motion: simple stacked sections with no blur, no scale, no pin
  if (prefersReducedMotion) {
    return (
      <div id="scroll-film">
        <HeroSection
          scrollProgressRef={heroProgressRef}
          onModelLoaded={handleTowerLoaded}
          paused={false}
          onFloorClick={handleHeroFloorClick}
        />

        {(!isLowTierOrNoWebGL || fallbackImageExists) && (
          <section
            id="residences"
            aria-label="Sky Pavilion Floor Cutaway"
            style={{
              background: `var(--floor-stage-bg, linear-gradient(180deg, ${FILM_TRANSITION_CONFIG.floorStageBackground.gradientTop} 0%, ${FILM_TRANSITION_CONFIG.floorStageBackground.gradientBottom} 100%))`,
            }}
            className="min-h-[100svh] py-16 text-charcoal-900"
          >
            <div className="container-editorial grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4 text-charcoal-900">
                <a
                  href="#home"
                  className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-taupe-600 transition-colors hover:text-charcoal-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Tower</span>
                </a>
                <h2 className="mt-3 font-display text-4xl leading-none font-light sm:text-5xl">
                  Residence {selectedFloorInfo.floor}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <span className="rounded-full bg-gradient-to-r from-[#C9AF82] to-[#A6895B] px-4 py-1.5 font-sans text-xs font-medium text-ivory-50 shadow-sm">
                    {selectedFloorInfo.bedrooms} BHK
                  </span>
                  <span className="rounded-full border border-champagne-500/35 bg-ivory-50/80 px-4 py-1.5 font-sans text-xs font-medium text-charcoal-900">
                    {floorSqFt} sq.ft.
                  </span>
                </div>

                <ul className="mt-6 space-y-3 font-sans text-sm text-charcoal-700">
                  <li className="flex items-center gap-3">
                    <BedDouble className="h-4 w-4 text-champagne-600" />
                    <span>{selectedFloorInfo.bedrooms} Bedrooms</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Bath className="h-4 w-4 text-champagne-600" />
                    <span>{selectedFloorInfo.bedrooms} Bathrooms</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Armchair className="h-4 w-4 text-champagne-600" />
                    <span>Living &amp; Dining</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Sun className="h-4 w-4 text-champagne-600" />
                    <span>Private Balcony</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Compass className="h-4 w-4 text-champagne-600" />
                    <span>Panoramic View</span>
                  </li>
                </ul>

                <a
                  href="#contact"
                  className="mt-7 inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#C9AF82] to-[#A6895B] px-6 py-3 font-sans text-xs font-medium tracking-[0.06em] text-ivory-50 shadow-[0_8px_20px_rgba(154,126,80,0.28)] transition-transform duration-200 hover:scale-[1.02]"
                >
                  <span>Enquire Now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="lg:col-span-8">
                <img
                  src={fallbackImageExists ? '/images/floor-plan.png' : residenceImg}
                  alt="Aurelia Residences floor plan"
                  loading="lazy"
                  className="aspect-[16/10] w-full object-contain"
                />
              </div>
            </div>
          </section>
        )}

        {ROOM_STAGE_SCENES.map((scene) => (
          <section key={scene.id} className="relative min-h-[100svh] w-full overflow-hidden">
            <img
              src={scene.imageUrl}
              alt={scene.title}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="relative z-10 container-editorial flex min-h-[100svh] items-end pb-12">
              <div className="glass-ivory max-w-md border hairline-champagne p-6 text-charcoal-900">
                <p className="eyebrow mb-2">0{scene.index + 3} — Interior Perspective</p>
                <h2 className="font-display text-3xl font-light">{scene.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-taupe-600">{scene.caption}</p>
                <button
                  type="button"
                  onClick={() => setActivePanoramaRoomId(scene.roomId)}
                  className="mt-4 inline-flex items-center gap-2 bg-charcoal-900 px-5 py-2.5 text-[0.68rem] font-medium tracking-[0.18em] text-ivory-50 uppercase"
                >
                  <Compass className="h-3.5 w-3.5 text-champagne-300" />
                  <span>Look around</span>
                </button>
              </div>
            </div>
          </section>
        ))}

        {activePanoramaRoomId !== null && (
          <PanoramaViewer
            rooms={THREE_CONFIG.panoramaRooms}
            activeRoomId={activePanoramaRoomId}
            onRoomChange={setActivePanoramaRoomId}
            onClose={() => setActivePanoramaRoomId(null)}
            fallbackImageUrl={residenceImg}
          />
        )}
      </div>
    )
  }

  return (
    <>
      <section
        id="scroll-film"
        ref={filmRef}
        aria-label="Aurelia Residences Architectural Film"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        className="relative h-[100svh] min-h-[580px] w-full overflow-hidden bg-[var(--color-stage-dark)]"
      >
        {/* Smoothly interpolated background (#FAF7F2 -> #11100f) */}
        <div
          ref={bgRef}
          aria-hidden="true"
          style={{ backgroundColor: '#FAF7F2' }}
          className="absolute inset-0 h-full w-full"
        />

        {/* Layer 0: Hero + Tower (3D) */}
        {/* Layer 0: Hero 3D Tower (scales & blurs behind the opening floor window during Slot) */}
        <div
          ref={towerLayerRef}
          data-tower-wrapper
          style={{ transformOrigin: '50% 50%', zIndex: 14 }}
          className="absolute inset-0 h-full w-full will-change-[opacity]"
        >
          <HeroSection
            scrollProgressRef={heroProgressRef}
            duskFactorRef={duskFactorRef}
            clickTransitionRef={clickTransitionRef}
            enterSequenceRef={enterSequenceRef}
            floorProgressRef={floorProgressRef}
            pinsVisible={pinsVisible}
            onSelectRoom={setActivePanoramaRoomId}
            onModelLoaded={handleTowerLoaded}
            pausedRef={towerPausedRef}
            invalidateRef={invalidateRef}
            transparentBg
            onFloorHover={handleHeroFloorHover}
            onFloorClick={handleHeroFloorClick}
          />
        </div>

        {/* Layer 1: 3D Floor Cutaway (warmed up at opacity 0, opens from lit facade rectangle in front of blurred tower) */}
        {(!isLowTierOrNoWebGL || fallbackImageExists) && (
          <div
            id="residences"
            ref={floorLayerRef}
            style={{
              transformOrigin: '52% 52%',
              opacity: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              zIndex: 16,
            }}
            className="absolute inset-0 h-full w-full will-change-[opacity,transform,filter,clip-path]"
          >
            {(isLowTierOrNoWebGL || floorLoadFailed) && (
              <div
                style={{
                  background: `linear-gradient(180deg, ${FILM_TRANSITION_CONFIG.floorStageBackground.gradientTop} 0%, ${FILM_TRANSITION_CONFIG.floorStageBackground.gradientBottom} 100%)`,
                }}
                className="absolute inset-0 h-full w-full"
              >
                {fallbackImageExists ? (
                  <img
                    src="/images/floor-plan.png"
                    alt="Aurelia Residences floor plan"
                    loading="lazy"
                    className="h-full w-full object-contain p-8"
                  />
                ) : null}
              </div>
            )}

            {/* Left Editorial Apartment Detail Column (paired beside the large 3D cutaway inside container-editorial) */}
            <div
              ref={floorPanelRef}
              style={{ opacity: 0 }}
              className="pointer-events-none container-editorial relative z-10 flex h-full items-start pt-28 pb-6 md:items-center md:pt-16 md:pb-8"
            >
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })}
                className="pointer-events-auto absolute top-20 left-[var(--container-px)] inline-flex min-h-[44px] w-fit items-center gap-2 font-sans text-xs font-medium text-taupe-600 transition-colors hover:text-charcoal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500 sm:top-24"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-champagne-600" />
                <span>Back to Tower</span>
              </button>

              <div className="pointer-events-none flex w-full max-w-[340px] flex-col text-charcoal-900 sm:max-w-[380px] md:pointer-events-auto">
                <p className="font-sans text-[0.65rem] font-medium tracking-[0.22em] text-champagne-600 uppercase">
                  Level {selectedFloorInfo.floor} &middot; {selectedFloorInfo.label.replace(' (Placeholder)', '')}
                </p>
                <h2 className="mt-1.5 font-display text-4xl leading-none font-light sm:text-5xl lg:text-[3.5rem]">
                  Residence {selectedFloorInfo.floor}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-5">
                  <span className="rounded-full bg-gradient-to-r from-[#C9AF82] to-[#A6895B] px-4 py-1.5 font-sans text-xs font-medium text-ivory-50 shadow-sm">
                    {selectedFloorInfo.bedrooms} BHK
                  </span>
                  <span className="rounded-full border border-champagne-500/35 bg-ivory-50/85 px-4 py-1.5 font-sans text-xs font-medium text-charcoal-900">
                    {floorSqFt} sq.ft.
                  </span>
                  <span className="rounded-full border border-champagne-500/25 bg-ivory-50/60 px-3.5 py-1.5 font-sans text-xs text-taupe-600">
                    {selectedFloorInfo.areaM2} m&sup2;
                  </span>
                </div>

                <p className="mt-4 hidden font-sans text-xs leading-relaxed text-taupe-600 sm:text-[0.82rem] md:block">
                  Sculpted corner living pavilion with wrap-around limestone terraces and panoramic
                  daylight.
                </p>

                <ul className="mt-5 hidden space-y-2.5 font-sans text-sm text-charcoal-700 sm:mt-6 md:block">
                  <li className="flex items-center gap-3">
                    <BedDouble className="h-4 w-4 shrink-0 text-champagne-600" />
                    <span>{selectedFloorInfo.bedrooms} Bedrooms</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Bath className="h-4 w-4 shrink-0 text-champagne-600" />
                    <span>{selectedFloorInfo.bedrooms} Bathrooms</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Armchair className="h-4 w-4 shrink-0 text-champagne-600" />
                    <span>Living &amp; Dining</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Sun className="h-4 w-4 shrink-0 text-champagne-600" />
                    <span>Private Balcony</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Compass className="h-4 w-4 shrink-0 text-champagne-600" />
                    <span>Panoramic View</span>
                  </li>
                </ul>
              </div>

              <div className="pointer-events-auto absolute bottom-6 left-[var(--container-px)] flex w-full max-w-[340px] items-center justify-between gap-4 border-t border-champagne-500/25 pt-4 sm:bottom-8 sm:max-w-[380px]">
                <div>
                  <p className="font-sans text-[0.65rem] tracking-[0.14em] text-taupe-600 uppercase">
                    Offering
                  </p>
                  <p className="font-display text-xl leading-tight font-light text-charcoal-900">
                    {selectedFloorInfo.price}
                  </p>
                </div>

                <a
                  href="#contact"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C9AF82] to-[#A6895B] px-6 py-3 font-sans text-xs font-medium tracking-[0.06em] text-ivory-50 shadow-[0_8px_20px_rgba(154,126,80,0.28)] transition-transform duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
                >
                  <span>Enquire Now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Layers 2-5: 4 Full-Bleed WebP Room Panoramas */}
        {ROOM_STAGE_SCENES.map((scene, idx) => {
          const shouldMount = floorActive || activeRoomIndex >= idx - 1
          return (
            <div
              key={scene.id}
              ref={(el) => {
                roomLayerRefs.current[idx] = el
              }}
              style={{
                transformOrigin: scene.origin,
                opacity: 0,
                visibility: 'hidden',
                pointerEvents: 'none',
                zIndex: 20 + idx,
              }}
              className="absolute inset-0 h-full w-full will-change-[opacity,transform,filter]"
            >
              {shouldMount && (
                <img
                  ref={(el) => {
                    roomImgRefs.current[idx] = el
                  }}
                  src={scene.imageUrl}
                  alt={scene.title}
                  width={1920}
                  height={1080}
                  decoding="async"
                  loading="lazy"
                  style={{ objectPosition: `${scene.initialXPercent}% 50%` }}
                  className="h-full w-full object-cover will-change-transform"
                />
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20"
              />

              <div className="container-editorial pointer-events-none absolute inset-x-0 bottom-8 z-10 pr-12 sm:bottom-12 sm:pr-16">
                <div className="glass-ivory pointer-events-auto max-w-md border hairline-champagne p-6 text-charcoal-900 sm:p-8">
                  <p className="eyebrow mb-2">0{idx + 3} — Interior Perspective</p>
                  <h2 className="font-display text-3xl font-light sm:text-4xl">{scene.title}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-taupe-600 sm:text-sm">
                    {scene.caption}
                  </p>

                  <button
                    type="button"
                    onClick={() => setActivePanoramaRoomId(scene.roomId)}
                    className="group mt-5 inline-flex items-center gap-2.5 bg-charcoal-900 px-5 py-3 text-[0.68rem] font-medium tracking-[0.18em] text-ivory-50 uppercase transition-colors hover:bg-champagne-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500"
                  >
                    <Compass className="h-3.5 w-3.5 text-champagne-300" />
                    <span>Look around</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}

      </section>

      <ProgressRail
        visible={railVisible && activePanoramaRoomId === null}
        activeWaypointId={activeWaypointId}
      />

      {activePanoramaRoomId !== null && (
        <PanoramaViewer
          rooms={THREE_CONFIG.panoramaRooms}
          activeRoomId={activePanoramaRoomId}
          onRoomChange={setActivePanoramaRoomId}
          onClose={() => setActivePanoramaRoomId(null)}
          fallbackImageUrl={residenceImg}
        />
      )}

      {/* Full-screen Ivory Cover: stays opaque until fonts + tower GLB/textures + 1st frame are ready (6s cap) */}
      {!coverHidden && (
        <div
          aria-hidden={coverReady}
          style={{ opacity: coverReady ? 0 : 1 }}
          className="pointer-events-none fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#FAF7F2] transition-opacity duration-500"
        >
          <span className="font-display text-xl font-medium tracking-[0.26em] text-[#1D1C1A] uppercase sm:text-2xl">
            AURELIA
          </span>
          <span className="mt-1.5 font-sans text-[0.55rem] font-medium tracking-[0.44em] text-[#9A7E50] uppercase">
            RESIDENCES
          </span>
        </div>
      )}
    </>
  )
}
