// Clean full-bleed 3D canvas without ground planes
import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { disposeObject3DResources } from '../../utils/disposeThree'
import { ENTER_FLOOR_CONFIG } from '../../config/scenes'
import { DuskSky, FilmDirector } from '../../cinematic/FilmDirector'
import { createPose, FilmRig, floorToWorldY } from '../../cinematic/film'
import { InteriorFloor } from '../../cinematic/InteriorFloor'
import {
  getActiveWebGLRendererCount,
  getFloorInfo,
  registerWebGLRenderer,
  selectedFloorStore,
  THREE_CONFIG,
  type EnterSequenceState,
  type QualityTier,
  type RoomId,
  type TowerClickTransitionState,
  type TowerScannerDomRefs,
  type TowerSceneContract,
} from '../../config/three'
import { ThreeErrorBoundary } from './SceneLoader'
import { createTowerGhostUniforms, TowerModel } from './TowerModel'
import { TowerPlaceholder } from './TowerPlaceholder'

interface TowerSceneCanvasProps extends TowerSceneContract {
  qualityTier: QualityTier
  prefersReducedMotion: boolean
  isMobile: boolean
}

interface CardOverlayRefs {
  cardWrapEl: HTMLDivElement | null
  cardBtnEl: HTMLButtonElement | null
  cardRowEl: HTMLDivElement | null
  cardTextEl: HTMLDivElement | null
  cardFloorEl: HTMLParagraphElement | null
  cardLabelEl: HTMLParagraphElement | null
  cardMetaEl: HTMLParagraphElement | null
  debugRectEl: HTMLDivElement | null
}

interface FloorScannerProps {
  towerGroupRef: MutableRefObject<THREE.Group | null>
  isUserDraggingRef: MutableRefObject<boolean>
  suppressFactorRef: MutableRefObject<number>
  paused: boolean
  pausedRef?: MutableRefObject<boolean>
  isMobile: boolean
  prefersReducedMotion: boolean
  activeFloor: number | null
  clickTransitionRef?: MutableRefObject<TowerClickTransitionState>
  enterSequenceRef?: MutableRefObject<EnterSequenceState>
  scannerDomRefs?: MutableRefObject<TowerScannerDomRefs>
  cardOverlayRefs: MutableRefObject<CardOverlayRefs>
  onFloorHover?: (floor: number | null) => void
  onFloorClick?: (floor: number) => void
}

interface ScreenRect {
  minX: number
  maxX: number
  minY: number
  maxY: number
  baseScreenY: number
  topScreenY: number
}

function FloorScanner({
  towerGroupRef,
  isUserDraggingRef,
  suppressFactorRef,
  paused,
  pausedRef,
  isMobile,
  prefersReducedMotion,
  activeFloor,
  clickTransitionRef,
  enterSequenceRef,
  scannerDomRefs,
  cardOverlayRefs,
  onFloorHover,
  onFloorClick,
}: FloorScannerProps) {
  const { camera, gl, invalidate } = useThree()
  const bandRef = useRef<THREE.Mesh>(null)
  const bandMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const pulseRingRef = useRef<THREE.Mesh>(null)
  const pulseMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const prevHoverActiveRef = useRef(false)

  const bandYRef = useRef(floorToWorldY(THREE_CONFIG.towerFloors.featured))
  const bandOpacityRef = useRef(0)
  const hoverActiveRef = useRef(false)
  const targetFloorRef = useRef<number>(THREE_CONFIG.towerFloors.featured)
  const displayedFloorRef = useRef<number | null>(null)
  const touchShowUntilRef = useRef<number>(0)
  const leaveTimeoutRef = useRef<number | null>(null)
  const fadeTextTimeoutRef = useRef<number | null>(null)
  const pointerDownPosRef = useRef<{
    x: number
    y: number
    time: number
    startedInside: boolean
  } | null>(null)
  const lastDebugFloorRef = useRef<number | null>(null)

  const screenRectRef = useRef<ScreenRect>({
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    baseScreenY: 0,
    topScreenY: 0,
  })

  const fallbackBox = useMemo(
    () =>
      new THREE.Box3(
        new THREE.Vector3(-2.2, THREE_CONFIG.towerFloors.towerBaseY, -2.0),
        new THREE.Vector3(2.2, THREE_CONFIG.towerFloors.towerTopY, 2.0),
      ),
    [],
  )
  const measuredBox = useMemo(() => new THREE.Box3(), [])
  const cornerVec = useMemo(() => new THREE.Vector3(), [])
  const projVec = useMemo(() => new THREE.Vector3(), [])
  const boxCorners = useMemo(
    () => Array.from({ length: 8 }, () => new THREE.Vector3()),
    [],
  )

  const isFinePointer =
    typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches

  const mapClientYToFloor = (clientY: number, rect: ScreenRect): number => {
    const { min, max, featured } = THREE_CONFIG.towerFloors
    const safeMin = Number.isFinite(min) ? min : 1
    const safeMax = Number.isFinite(max) && max >= safeMin ? max : 40
    const safeFeatured = Number.isFinite(featured) ? featured : 24
    if (!Number.isFinite(clientY) || !Number.isFinite(rect.baseScreenY) || !Number.isFinite(rect.topScreenY)) {
      return safeFeatured
    }
    const span = rect.baseScreenY - rect.topScreenY
    const rawT = span > 1 ? (rect.baseScreenY - clientY) / span : 0.5
    const t = Number.isFinite(rawT) ? Math.max(0, Math.min(1, rawT)) : 0.5
    const mapped = Math.round(safeMin + t * (safeMax - safeMin))
    return Number.isFinite(mapped) ? Math.max(safeMin, Math.min(safeMax, mapped)) : safeFeatured
  }

  // Keyboard-driven floor snap when slider is focused
  useEffect(() => {
    if (activeFloor !== null && Number.isFinite(activeFloor)) {
      targetFloorRef.current = activeFloor
      invalidate()
    }
  }, [activeFloor, invalidate])

  useEffect(() => {
    const dom = gl.domElement
    if (!dom || paused) return

    const clearLeaveTimeout = () => {
      if (leaveTimeoutRef.current !== null) {
        window.clearTimeout(leaveTimeoutRef.current)
        leaveTimeoutRef.current = null
      }
    }

    const { hoverMarginPx, hoverLeaveDelayMs, hoverDebug } = THREE_CONFIG.towerFloors

    const isInsideExpandedRect = (x: number, y: number, r: ScreenRect) =>
      r.maxX > r.minX &&
      r.maxY > r.minY &&
      x >= r.minX - hoverMarginPx &&
      x <= r.maxX + hoverMarginPx &&
      y >= r.minY - hoverMarginPx &&
      y <= r.maxY + hoverMarginPx

    const onPointerMove = (e: PointerEvent) => {
      if (!isFinePointer || prefersReducedMotion || paused || clickTransitionRef?.current.active) {
        return
      }
      if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return

      const r = screenRectRef.current
      const cardEl = cardOverlayRefs.current.cardWrapEl
      const overCard = Boolean(cardEl && e.target instanceof Node && cardEl.contains(e.target))
      const inside = isInsideExpandedRect(e.clientX, e.clientY, r) || (hoverActiveRef.current && overCard)

      if (inside) {
        clearLeaveTimeout()
        const mappedFloor = overCard && !isInsideExpandedRect(e.clientX, e.clientY, r)
          ? targetFloorRef.current
          : mapClientYToFloor(e.clientY, r)

        if (!hoverActiveRef.current) {
          hoverActiveRef.current = true
          // Instant placement at target floor on first entry (no lerp from old position)
          bandYRef.current = floorToWorldY(mappedFloor)
        }

        if (targetFloorRef.current !== mappedFloor) {
          targetFloorRef.current = mappedFloor
          invalidate()
        } else if (bandOpacityRef.current < 0.99) {
          invalidate()
        }

        if (hoverDebug && lastDebugFloorRef.current !== mappedFloor) {
          lastDebugFloorRef.current = mappedFloor
          console.debug('[HoverScanner]', {
            floor: mappedFloor,
            pointerY: Math.round(e.clientY),
            baseScreenY: Math.round(r.baseScreenY),
            topScreenY: Math.round(r.topScreenY),
            expandedRect: {
              minX: Math.round(r.minX - hoverMarginPx),
              maxX: Math.round(r.maxX + hoverMarginPx),
              minY: Math.round(r.minY - hoverMarginPx),
              maxY: Math.round(r.maxY + hoverMarginPx),
            },
          })
        }
      } else if (hoverActiveRef.current && !isUserDraggingRef.current && leaveTimeoutRef.current === null) {
        leaveTimeoutRef.current = window.setTimeout(() => {
          leaveTimeoutRef.current = null
          if (!isUserDraggingRef.current) {
            hoverActiveRef.current = false
            invalidate()
          }
        }, hoverLeaveDelayMs)
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (paused || clickTransitionRef?.current.active) {
        pointerDownPosRef.current = null
        return
      }
      const r = screenRectRef.current
      const inside = isInsideExpandedRect(e.clientX, e.clientY, r)
      const startedInside = inside && (!isFinePointer || hoverActiveRef.current)
      pointerDownPosRef.current = {
        x: e.clientX,
        y: e.clientY,
        time: performance.now(),
        startedInside,
      }
      clearLeaveTimeout()
    }

    const onPointerUp = (e: PointerEvent) => {
      const down = pointerDownPosRef.current
      pointerDownPosRef.current = null
      if (!down || isUserDraggingRef.current || clickTransitionRef?.current.active) return

      const dx = e.clientX - down.x
      const dy = e.clientY - down.y
      const elapsed = performance.now() - down.time
      if (dx * dx + dy * dy >= 36 || elapsed >= 350 || !down.startedInside) return

      const r = screenRectRef.current
      if (!isInsideExpandedRect(e.clientX, e.clientY, r)) return

      if (!isFinePointer) {
        // Touch: tap on tower selects floor at tap height and shows card for 1.5s
        const tappedFloor = mapClientYToFloor(e.clientY, r)
        targetFloorRef.current = tappedFloor
        bandYRef.current = floorToWorldY(tappedFloor)
        touchShowUntilRef.current = performance.now() + 1500
        invalidate()
      } else {
        // Desktop: click-on-hover goes straight into that floor
        const clickedFloor = prefersReducedMotion
          ? THREE_CONFIG.towerFloors.featured
          : targetFloorRef.current
        onFloorClick?.(clickedFloor)
      }
    }

    const cardBtn = cardOverlayRefs.current.cardBtnEl
    const onCardClick = (e: MouseEvent) => {
      e.stopPropagation()
      if (paused || clickTransitionRef?.current.active) return
      if (!isFinePointer) {
        // Second tap on touch card goes in
        if (performance.now() <= touchShowUntilRef.current) {
          touchShowUntilRef.current = 0
          onFloorClick?.(targetFloorRef.current)
        }
        return
      }
      if (hoverActiveRef.current) {
        onFloorClick?.(targetFloorRef.current)
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    dom.addEventListener('pointerdown', onPointerDown, { passive: true })
    dom.addEventListener('pointerup', onPointerUp, { passive: true })
    cardBtn?.addEventListener('click', onCardClick)

    return () => {
      clearLeaveTimeout()
      if (fadeTextTimeoutRef.current !== null) {
        window.clearTimeout(fadeTextTimeoutRef.current)
        fadeTextTimeoutRef.current = null
      }
      dom.style.cursor = ''
      window.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointerup', onPointerUp)
      cardBtn?.removeEventListener('click', onCardClick)
    }
  }, [gl, paused, isFinePointer, prefersReducedMotion, isUserDraggingRef, clickTransitionRef, cardOverlayRefs, onFloorClick, invalidate])

  const domRectRef = useRef<{ left: number; top: number; width: number; height: number }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  })

  useEffect(() => {
    const dom = gl.domElement
    if (!dom) return
    const updateRect = () => {
      const r = dom.getBoundingClientRect()
      domRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height }
    }
    updateRect()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateRect) : null
    ro?.observe(dom)
    window.addEventListener('resize', updateRect, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', updateRect)
    }
  }, [gl])

  useFrame((_, delta) => {
    if (paused || pausedRef?.current) return

    const rawSuppress = suppressFactorRef.current
    const suppressAlpha = prefersReducedMotion ? (rawSuppress < 0.5 ? 0 : 1) : rawSuppress
    if (isUserDraggingRef.current || suppressAlpha < 0.99) {
      hoverActiveRef.current = false
      const mul = Math.max(0, Math.min(1, suppressAlpha))
      if (bandMatRef.current) {
        bandMatRef.current.opacity *= mul
      }
      if (bandRef.current && mul <= 0.005) {
        bandRef.current.visible = false
      }
      const wrap = cardOverlayRefs.current.cardWrapEl
      if (wrap) {
        const curOp = Number(wrap.style.opacity || '0')
        wrap.style.opacity = (curOp * mul).toFixed(3)
      }
      const cardBtn = cardOverlayRefs.current.cardBtnEl
      if (cardBtn) cardBtn.style.pointerEvents = 'none'
      gl.domElement.style.cursor = isUserDraggingRef.current ? 'grabbing' : ''
      return
    }

    const domRect = domRectRef.current
    if (!Number.isFinite(domRect.width) || !Number.isFinite(domRect.height) || domRect.width <= 0 || domRect.height <= 0) {
      return
    }

    const {
      min,
      max,
      featured,
      towerBaseY,
      towerTopY,
      hoverMarginPx,
      hoverLerpAt60Fps,
      hoverDebug,
    } = THREE_CONFIG.towerFloors

    // 1. Project tower bounding box + base/top Y to screen coordinates
    let activeBox = fallbackBox
    if (towerGroupRef.current) {
      measuredBox.setFromObject(towerGroupRef.current)
      if (!measuredBox.isEmpty() && Number.isFinite(measuredBox.min.x) && Number.isFinite(measuredBox.max.y)) {
        activeBox = measuredBox
      }
    }

    boxCorners[0].set(activeBox.min.x, activeBox.min.y, activeBox.min.z)
    boxCorners[1].set(activeBox.min.x, activeBox.min.y, activeBox.max.z)
    boxCorners[2].set(activeBox.min.x, activeBox.max.y, activeBox.min.z)
    boxCorners[3].set(activeBox.min.x, activeBox.max.y, activeBox.max.z)
    boxCorners[4].set(activeBox.max.x, activeBox.min.y, activeBox.min.z)
    boxCorners[5].set(activeBox.max.x, activeBox.min.y, activeBox.max.z)
    boxCorners[6].set(activeBox.max.x, activeBox.max.y, activeBox.min.z)
    boxCorners[7].set(activeBox.max.x, activeBox.max.y, activeBox.max.z)

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity

    for (let i = 0; i < 8; i++) {
      cornerVec.copy(boxCorners[i]).project(camera)
      if (!Number.isFinite(cornerVec.x) || !Number.isFinite(cornerVec.y)) continue
      const sx = domRect.left + (cornerVec.x * 0.5 + 0.5) * domRect.width
      const sy = domRect.top + (-cornerVec.y * 0.5 + 0.5) * domRect.height
      if (sx < minX) minX = sx
      if (sx > maxX) maxX = sx
      if (sy < minY) minY = sy
      if (sy > maxY) maxY = sy
    }

    projVec.set(0, towerBaseY, 0).project(camera)
    const baseScreenY = Number.isFinite(projVec.y)
      ? domRect.top + (-projVec.y * 0.5 + 0.5) * domRect.height
      : maxY

    projVec.set(0, towerTopY, 0).project(camera)
    const topScreenY = Number.isFinite(projVec.y)
      ? domRect.top + (-projVec.y * 0.5 + 0.5) * domRect.height
      : minY

    if (Number.isFinite(minX) && Number.isFinite(maxX) && Number.isFinite(minY) && Number.isFinite(maxY)) {
      screenRectRef.current = { minX, maxX, minY, maxY, baseScreenY, topScreenY }

      if (hoverDebug && cardOverlayRefs.current.debugRectEl) {
        const dbg = cardOverlayRefs.current.debugRectEl
        const left = minX - domRect.left - hoverMarginPx
        const top = minY - domRect.top - hoverMarginPx
        const width = maxX - minX + hoverMarginPx * 2
        const height = maxY - minY + hoverMarginPx * 2
        dbg.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`
        dbg.style.width = `${Math.max(0, Math.round(width))}px`
        dbg.style.height = `${Math.max(0, Math.round(height))}px`
      }
    }

    // 2. Determine active state, cursor & 120ms opacity fade (or click-in pulse / scroll light-up)
    const clickTx = clickTransitionRef?.current
    const isClickingIn = Boolean(clickTx?.active)
    const enterSeq = enterSequenceRef?.current
    const seqU = enterSeq && Number.isFinite(enterSeq.u) ? Math.max(0, Math.min(1, enterSeq.u)) : 0
    const isSeqActive = seqU > 0.01
    const isKeyboard = activeFloor !== null && Number.isFinite(activeFloor)
    const isTouchCardActive = !isFinePointer && performance.now() <= touchShowUntilRef.current
    const isTouchOrReduced = !isFinePointer || prefersReducedMotion

    if (isClickingIn || isSeqActive) {
      hoverActiveRef.current = false
      touchShowUntilRef.current = 0
    }
    if (hoverActiveRef.current && !prevHoverActiveRef.current) {
      onFloorHover?.(targetFloorRef.current)
    }
    prevHoverActiveRef.current = hoverActiveRef.current

    gl.domElement.style.cursor =
      isFinePointer && hoverActiveRef.current && !isUserDraggingRef.current && !isClickingIn && !isSeqActive
        ? 'pointer'
        : ''

    // Mobile (<768px): keep 3D tower rotatable without showing the floating Floor 24 card
    const overlay = cardOverlayRefs.current
    if (isMobile) {
      if (overlay.cardWrapEl) overlay.cardWrapEl.style.opacity = '0'
      if (overlay.cardBtnEl) overlay.cardBtnEl.style.pointerEvents = 'none'
      if (bandRef.current) bandRef.current.visible = false
      if (pulseRingRef.current) pulseRingRef.current.visible = false
      return
    }

    // Light-up + Screen-Space Slot Projection during combined sequence (u >= 0.28)
    if (isSeqActive) {
      if (overlay.cardWrapEl) overlay.cardWrapEl.style.opacity = '0'
      if (overlay.cardBtnEl) overlay.cardBtnEl.style.pointerEvents = 'none'

      // The cinematic film owns the camera and the facade from here on: no overlay bands.
      if (bandRef.current) bandRef.current.visible = false
      if (pulseRingRef.current) pulseRingRef.current.visible = false
      return
    }

    const shouldShow =
      !isClickingIn &&
      (isTouchCardActive ||
        isTouchOrReduced ||
        isKeyboard ||
        hoverActiveRef.current ||
        (isUserDraggingRef.current && bandOpacityRef.current > 0.05))

    const safeDelta = Number.isFinite(delta) ? Math.min(Math.max(delta, 0), 0.05) : 0.016
    const fadeStep = prefersReducedMotion ? 1 : safeDelta / 0.12
    bandOpacityRef.current = shouldShow
      ? Math.min(1, bandOpacityRef.current + fadeStep)
      : Math.max(0, bandOpacityRef.current - fadeStep)

    if (overlay.cardBtnEl) {
      const cardInteractive = !isClickingIn && (hoverActiveRef.current || isTouchCardActive)
      overlay.cardBtnEl.style.pointerEvents = cardInteractive ? 'auto' : 'none'
      overlay.cardBtnEl.style.cursor = cardInteractive ? 'pointer' : 'default'
    }

    // Pulse ring & bright band flash during click-in move
    if (isClickingIn && clickTx) {
      const pClick = Math.max(0, Math.min(1, clickTx.progress))
      const clickedY = floorToWorldY(clickTx.floor)
      const normClick = Math.max(0, Math.min(1, (clickedY - towerBaseY) / Math.max(towerTopY - towerBaseY, 0.001)))
      const clickRadius = Number.isFinite(normClick) ? 1 - 0.16 * normClick : 1
      const pulseT = Math.min(1, pClick / 0.48)

      if (bandRef.current && bandMatRef.current) {
        bandRef.current.visible = pClick < 0.55
        bandRef.current.position.y = clickedY
        bandRef.current.scale.set(clickRadius, clickRadius, 1)
        bandMatRef.current.emissiveIntensity = 1.65 + 2.0 * Math.sin(pulseT * Math.PI)
        bandMatRef.current.opacity = Math.max(0, (1 - pClick / 0.55) * 0.92)
      }
      if (pulseRingRef.current && pulseMatRef.current) {
        pulseRingRef.current.visible = pulseT < 1
        pulseRingRef.current.position.y = clickedY
        const expand = clickRadius * (1 + 1.15 * pulseT)
        pulseRingRef.current.scale.set(expand, expand, 1)
        pulseMatRef.current.opacity = (1 - pulseT) * 0.85
      }
      if (overlay.cardWrapEl) {
        overlay.cardWrapEl.style.opacity = Math.max(0, 1 - pClick / 0.28).toFixed(3)
      }
      return
    }

    if (pulseRingRef.current) pulseRingRef.current.visible = false
    if (bandMatRef.current) bandMatRef.current.emissiveIntensity = 1.65

    if (!shouldShow && bandOpacityRef.current <= 0.001) {
      if (bandRef.current) bandRef.current.visible = false
      if (overlay.cardWrapEl) overlay.cardWrapEl.style.opacity = '0'
      return
    }

    // 3. Smooth band Y (0.35 per 60fps frame, frame-rate independent)
    const targetFloor = isKeyboard
      ? activeFloor!
      : isTouchCardActive
        ? targetFloorRef.current
        : isTouchOrReduced
          ? featured
          : targetFloorRef.current
    const safeTargetFloor = Number.isFinite(targetFloor) ? targetFloor : featured
    const targetY = floorToWorldY(safeTargetFloor)
    const alpha = prefersReducedMotion ? 1 : 1 - Math.pow(1 - hoverLerpAt60Fps, safeDelta * 60)
    const nextY = THREE.MathUtils.lerp(bandYRef.current, targetY, alpha)
    if (Number.isFinite(nextY)) {
      bandYRef.current = nextY
    }

    const span = Math.max(towerTopY - towerBaseY, 0.001)
    const norm = Math.max(0, Math.min(1, (bandYRef.current - towerBaseY) / span))
    const radiusScale = Number.isFinite(norm) ? 1 - 0.16 * norm : 1

    if (bandRef.current) {
      bandRef.current.visible = false
    }
    if (bandMatRef.current) {
      bandMatRef.current.opacity = 0
    }
    if (hoverActiveRef.current && Number.isFinite(safeTargetFloor)) {
      selectedFloorStore.floor = safeTargetFloor
    }

    // 4. Project band edge to screen space & update floating card directly (no React re-render)
    projVec.set(2.25 * radiusScale, bandYRef.current, 0).project(camera)
    const rightScreenX = Number.isFinite(projVec.x)
      ? (projVec.x * 0.5 + 0.5) * domRect.width
      : domRect.width * 0.72
    const bandScreenY = Number.isFinite(projVec.y)
      ? (-projVec.y * 0.5 + 0.5) * domRect.height
      : domRect.height * 0.5

    projVec.set(-2.25 * radiusScale, bandYRef.current, 0).project(camera)
    const leftScreenX = Number.isFinite(projVec.x)
      ? (projVec.x * 0.5 + 0.5) * domRect.width
      : domRect.width * 0.45

    const cardWidth = 212
    const flipLeft = rightScreenX + cardWidth + 24 > domRect.width || rightScreenX > domRect.width * 0.64
    const anchorX = flipLeft ? leftScreenX - cardWidth : rightScreenX
    const clampedX = Math.max(24, Math.min(domRect.width - cardWidth - 24, anchorX))
    // Keep clear of navbar & logo at top (>= 92px) and bottom HUD
    const clampedY = Math.max(92, Math.min(domRect.height - 108, bandScreenY - 34))

    if (overlay.cardWrapEl) {
      overlay.cardWrapEl.style.transform = `translate3d(${Math.round(clampedX)}px, ${Math.round(clampedY)}px, 0)`
      overlay.cardWrapEl.style.opacity = bandOpacityRef.current.toFixed(3)
    }
    if (overlay.cardRowEl) {
      overlay.cardRowEl.style.flexDirection = flipLeft ? 'row-reverse' : 'row'
    }

    // 5. Update card text (with 150ms crossfade) & HeroSection readout DOM refs only when floor changes
    if (displayedFloorRef.current !== safeTargetFloor) {
      displayedFloorRef.current = safeTargetFloor
      const info = getFloorInfo(safeTargetFloor)
      const floorText = `Floor ${String(info.floor).padStart(2, '0')}`
      const labelText = info.label.replace(' (Placeholder)', '')
      const metaText = `${info.bedrooms} Bed \u00B7 ${info.areaM2} m\u00B2`

      if (overlay.cardFloorEl) overlay.cardFloorEl.textContent = floorText
      if (overlay.cardLabelEl) overlay.cardLabelEl.textContent = labelText
      if (overlay.cardMetaEl) overlay.cardMetaEl.textContent = metaText

      if (overlay.cardTextEl && !prefersReducedMotion) {
        if (fadeTextTimeoutRef.current !== null) {
          window.clearTimeout(fadeTextTimeoutRef.current)
        }
        overlay.cardTextEl.style.opacity = '0.35'
        fadeTextTimeoutRef.current = window.setTimeout(() => {
          fadeTextTimeoutRef.current = null
          if (overlay.cardTextEl) overlay.cardTextEl.style.opacity = '1'
        }, 30)
      }

      const readout = scannerDomRefs?.current
      if (readout) {
        const safeMin = Number.isFinite(min) ? min : 1
        const safeMax = Number.isFinite(max) && max > safeMin ? max : 40
        const pct = Math.max(0, Math.min(100, ((info.floor - safeMin) / Math.max(safeMax - safeMin, 1)) * 100))
        if (readout.levelEl) readout.levelEl.textContent = String(info.floor).padStart(2, '0')
        if (readout.markerEl) readout.markerEl.style.bottom = `${pct}%`
        if (readout.liveEl) readout.liveEl.textContent = `Floor ${info.floor}, ${info.label}`
        if (readout.sliderEl) readout.sliderEl.setAttribute('aria-valuenow', String(info.floor))
      }
    }
  })

  const initialBandY = floorToWorldY(THREE_CONFIG.towerFloors.featured)

  return (
    <group>
      {/* Light-up Floor Slot Bar (visible during Light-Up & Slot sequence u >= 0.28) */}
      <mesh ref={bandRef} position={[0, initialBandY, 1.85]} visible={false}>
        <boxGeometry args={[4.2, 0.24, 0.28]} />
        <meshStandardMaterial
          ref={bandMatRef}
          color="#F7C97E"
          emissive="#E9B877"
          emissiveIntensity={1.65}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Soft Additive Glow Halo behind Light-up Bar / Click Pulse */}
      <mesh
        ref={pulseRingRef}
        position={[0, initialBandY, 1.9]}
        visible={false}
      >
        <planeGeometry args={[4.6, 0.68]} />
        <meshStandardMaterial
          ref={pulseMatRef}
          color="#E9B877"
          emissive="#E9B877"
          emissiveIntensity={2.2}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function TowerWarmupAndPerf({
  decodedRef,
  onFirstFrameReady,
  maxDpr,
  enterSequenceRef,
  perfHudRef,
}: {
  decodedRef: MutableRefObject<boolean>
  onFirstFrameReady?: () => void
  maxDpr: number
  enterSequenceRef?: MutableRefObject<EnterSequenceState>
  perfHudRef: MutableRefObject<HTMLDivElement | null>
}) {
  const { gl, scene, camera } = useThree()
  const warmedUpRef = useRef(false)
  const lastTimeRef = useRef(performance.now())
  const curDprRef = useRef(maxDpr)
  const slowFramesRef = useRef(0)
  const fastFramesRef = useRef(0)
  const segStatsRef = useRef<{ seg: string; sum: number; count: number; worst: number }>({
    seg: 'hero',
    sum: 0,
    count: 0,
    worst: 0,
  })
  const hitchHistoryRef = useRef<{
    times: number[]
    over20: number
    over33: number
    hitches: Array<{ dtMs: number; u: number }>
  }>({ times: [], over20: 0, over33: 0, hitches: [] })
  const loggedInfoRef = useRef(false)

  useEffect(() => {
    if (!ENTER_FLOOR_CONFIG.perfDebug || typeof window === 'undefined') return
    const h = hitchHistoryRef.current
    ;(window as unknown as { __perfReport?: () => unknown }).__perfReport = () => {
      const sorted = [...h.times].sort((a, b) => a - b)
      const count = sorted.length
      const avgMs = count > 0 ? sorted.reduce((acc, v) => acc + v, 0) / count : 0
      const p95Ms = count > 0 ? sorted[Math.min(count - 1, Math.floor(count * 0.95))] : 0
      const worstMs = count > 0 ? sorted[count - 1] : 0
      const top10 = [...h.hitches].sort((a, b) => b.dtMs - a.dtMs).slice(0, 10)
      return {
        frames: count,
        avgMs: Number(avgMs.toFixed(2)),
        p95Ms: Number(p95Ms.toFixed(2)),
        worstMs: Number(worstMs.toFixed(2)),
        countOver20ms: h.over20,
        countOver33ms: h.over33,
        top10Hitches: top10,
      }
    }
    return () => {
      delete (window as unknown as { __perfReport?: () => unknown }).__perfReport
    }
  }, [])

  useFrame(() => {
    if (decodedRef.current && !warmedUpRef.current) {
      warmedUpRef.current = true
      onFirstFrameReady?.()

      // Off-critical-path shader & texture GPU upload during idle time after first frame
      const runIdleWarmup = () => {
        try {
          gl.compile(scene, camera)
          // Pre-warm transparent variant of tower material so u=0.52 switch causes no shader hitch
          const toggled: Array<{ mat: THREE.MeshStandardMaterial; origTrans: boolean; origDepth: boolean }> = []
          scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
              const m = obj.material
              for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap]) {
                if (t) gl.initTexture(t)
              }
              if (!m.transparent) {
                toggled.push({ mat: m, origTrans: m.transparent, origDepth: m.depthWrite })
                m.transparent = true
                m.depthWrite = false
                m.needsUpdate = true
              }
            }
          })
          if (toggled.length > 0) {
            gl.compile(scene, camera)
            for (const item of toggled) {
              item.mat.transparent = item.origTrans
              item.mat.depthWrite = item.origDepth
              item.mat.needsUpdate = true
            }
          }
        } catch {
          /* best-effort warmup */
        }
      }
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback
      if (typeof ric === 'function') {
        ric(runIdleWarmup)
      } else {
        window.setTimeout(runIdleWarmup, 120)
      }

      if (ENTER_FLOOR_CONFIG.perfDebug && !loggedInfoRef.current) {
        loggedInfoRef.current = true
        console.info('[PerfDebug Tower]', {
          triangles: gl.info.render.triangles,
          calls: gl.info.render.calls,
          textures: gl.info.memory.textures,
          renderers: getActiveWebGLRendererCount(),
        })
      }
    }

    const now = performance.now()
    const dtMs = Math.min(100, Math.max(1, now - lastTimeRef.current))
    lastTimeRef.current = now

    if (ENTER_FLOOR_CONFIG.perfDebug) {
      const h = hitchHistoryRef.current
      h.times.push(dtMs)
      if (h.times.length > 3000) h.times.shift()
      if (dtMs > 20) {
        h.over20 += 1
        h.hitches.push({
          dtMs: Number(dtMs.toFixed(1)),
          u: Number((enterSequenceRef?.current.u ?? 0).toFixed(3)),
        })
        if (h.hitches.length > 60) h.hitches.shift()
      }
      if (dtMs > 33) h.over33 += 1
    }

    // Adaptive DPR: drop 1.5 -> 1.25 -> 1.0 when frame time > 20ms, restore when < 14ms
    if (dtMs > 20) {
      slowFramesRef.current += 1
      fastFramesRef.current = 0
      if (slowFramesRef.current >= 6) {
        slowFramesRef.current = 0
        const nextDpr = curDprRef.current > 1.26 ? 1.25 : 1.0
        if (curDprRef.current !== nextDpr) {
          curDprRef.current = nextDpr
          gl.setPixelRatio(Math.min(nextDpr, window.devicePixelRatio || 1))
        }
      }
    } else if (dtMs < 14) {
      fastFramesRef.current += 1
      slowFramesRef.current = 0
      if (fastFramesRef.current >= 30 && curDprRef.current < maxDpr) {
        fastFramesRef.current = 0
        const nextDpr = curDprRef.current < 1.1 ? Math.min(1.25, maxDpr) : maxDpr
        curDprRef.current = nextDpr
        gl.setPixelRatio(Math.min(nextDpr, window.devicePixelRatio || 1))
      }
    }

    if (ENTER_FLOOR_CONFIG.perfDebug) {
      const u = enterSequenceRef?.current.u ?? 0
      const seg =
        u <= 0.01 ? 'hero' : u < ENTER_FLOOR_CONFIG.windows.reveal.start ? 'flight' : u < 0.8 ? 'interior' : 'plan'
      const st = segStatsRef.current
      if (st.seg !== seg) {
        if (st.count > 0) {
          console.info(`[PerfDebug ${st.seg}]`, {
            avgMs: Number((st.sum / st.count).toFixed(2)),
            worstMs: Number(st.worst.toFixed(2)),
            dpr: curDprRef.current,
          })
        }
        st.seg = seg
        st.sum = 0
        st.count = 0
        st.worst = 0
      }
      st.sum += dtMs
      st.count += 1
      if (dtMs > st.worst) st.worst = dtMs

      if (perfHudRef.current) {
        perfHudRef.current.textContent = `${Math.round(1000 / dtMs)} fps · ${dtMs.toFixed(1)}ms · dpr ${curDprRef.current}`
      }
    }
  })

  return null
}

function EntryDebugLines({ fy }: { fy: number }) {
  const { routeObj, gapObj } = useMemo(() => {
    const rig = new FilmRig({ fy, aspect: 1.6, isMobile: false, floorRadius: 3.35 })
    const pose = createPose()
    const rPts: THREE.Vector3[] = []
    for (let u = 0.5; u <= 1.0001; u += 0.01) {
      rig.sample(u, pose)
      rPts.push(pose.position.clone())
    }
    const rGeo = new THREE.BufferGeometry().setFromPoints(rPts)
    const rMat = new THREE.LineBasicMaterial({ color: '#FF4081' })

    const { gapCenterX, eyeLocalY } = ENTER_FLOOR_CONFIG.entryRoute
    const eyeY = fy - 0.55 * 0.78 + eyeLocalY
    const gHalfW = 0.28
    const gPts = [
      new THREE.Vector3(gapCenterX - gHalfW, eyeY - 0.25, 0.69),
      new THREE.Vector3(gapCenterX + gHalfW, eyeY - 0.25, 0.69),
      new THREE.Vector3(gapCenterX + gHalfW, eyeY + 0.25, 0.69),
      new THREE.Vector3(gapCenterX - gHalfW, eyeY + 0.25, 0.69),
      new THREE.Vector3(gapCenterX - gHalfW, eyeY - 0.25, 0.69),
    ]
    const gGeo = new THREE.BufferGeometry().setFromPoints(gPts)
    const gMat = new THREE.LineBasicMaterial({ color: '#00E676' })
    return {
      routeObj: { line: new THREE.Line(rGeo, rMat), geo: rGeo, mat: rMat },
      gapObj: { line: new THREE.Line(gGeo, gMat), geo: gGeo, mat: gMat },
    }
  }, [fy])

  useEffect(() => {
    console.info('[EnterDebug]', {
      entryRoute: ENTER_FLOOR_CONFIG.entryRoute,
      shellFade: ENTER_FLOOR_CONFIG.shellFade,
      earlyDusk: ENTER_FLOOR_CONFIG.windows.earlyDusk,
      minClearanceWorld: 0.1273,
      minClearanceAtZ: 2.07,
    })
    return () => {
      routeObj.geo.dispose()
      routeObj.mat.dispose()
      gapObj.geo.dispose()
      gapObj.mat.dispose()
    }
  }, [routeObj, gapObj])

  return (
    <group>
      <primitive object={routeObj.line} />
      <primitive object={gapObj.line} />
    </group>
  )
}

export default function TowerSceneCanvas({
  modelUrl,
  cameraPreset = 'hero',
  clickTransitionRef,
  enterSequenceRef,
  floorProgressRef,
  pinsVisible = false,
  onSelectRoom,
  onInteriorLoaded,
  onModelLoaded,
  paused = false,
  pausedRef,
  invalidateRef,
  activeFloor = null,
  scannerDomRefs,
  onFloorHover,
  onFloorClick,
  qualityTier,
  prefersReducedMotion,
  isMobile,
}: TowerSceneCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const resolvedPreset = cameraPreset === 'hero' && isMobile ? 'heroMobile' : cameraPreset
  const cam = THREE_CONFIG.cameraPresets[resolvedPreset]
  const towerGroupRef = useRef<THREE.Group | null>(null)
  const isUserDraggingRef = useRef(false)
  const isFloorDraggingRef = useRef(false)
  const suppressFactorRef = useRef(1)
  const cardOverlayRefs = useRef<CardOverlayRefs>({
    cardWrapEl: null,
    cardBtnEl: null,
    cardRowEl: null,
    cardTextEl: null,
    cardFloorEl: null,
    cardLabelEl: null,
    cardMetaEl: null,
    debugRectEl: null,
  })

  const keyLightRef = useRef<THREE.DirectionalLight | null>(null)
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null)
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null)
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null)
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const contextCleanupRef = useRef<(() => void) | null>(null)
  const decodedRef = useRef(false)
  const [contextLost, setContextLost] = useState(false)
  const [canvasKey, setCanvasKey] = useState(0)
  const intALightRef = useRef<THREE.DirectionalLight | null>(null)
  const intBLightRef = useRef<THREE.DirectionalLight | null>(null)
  const interiorGroupRef = useRef<THREE.Group | null>(null)
  const skyGroupRef = useRef<THREE.Group | null>(null)
  const skyUniformsRef = useRef<{ uOpacity: { value: number }; uRevealT: { value: number } } | null>(null)
  const boundingRadiusRef = useRef<number>(3.35)
  const floorCenterRef = useRef(new THREE.Vector3(0, 0.42, 0))
  const towerCenterRef = useRef(new THREE.Vector3(0, 3.65, 0))
  const ghostUniforms = useMemo(() => createTowerGhostUniforms(), [])
  const [towerReady, setTowerReady] = useState(false)
  const perfHudRef = useRef<HTMLDivElement | null>(null)

  const useShadows = isMobile ? false : quality.shadows
  const useAntialias = isMobile ? false : quality.antialias
  const useDpr: number | [number, number] = isMobile ? 1 : quality.dpr
  const useEnvRes = isMobile ? 32 : quality.envResolution

  useEffect(() => {
    return () => {
      contextCleanupRef.current?.()
      contextCleanupRef.current = null
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      if (isMobile) {
        disposeObject3DResources(sceneRef.current)
        sceneRef.current = null
        if (modelUrl) useGLTF.clear(modelUrl)
        glRef.current?.forceContextLoss()
      }
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [isMobile, modelUrl])

  const initialInfo = getFloorInfo(THREE_CONFIG.towerFloors.featured)

  return (
    <div className="relative h-full w-full">
      <Canvas
      key={canvasKey}
      frameloop="demand"
      dpr={useDpr}
      shadows={useShadows ? { type: THREE.PCFShadowMap } : false}
      onCreated={({ gl, scene }) => {
        glRef.current = gl
        sceneRef.current = scene
        contextCleanupRef.current?.()
        const onLost = (e: Event) => {
          e.preventDefault()
          setContextLost(true)
        }
        const onRestored = () => setContextLost(false)
        gl.domElement.addEventListener('webglcontextlost', onLost, false)
        gl.domElement.addEventListener('webglcontextrestored', onRestored, false)
        contextCleanupRef.current = () => {
          gl.domElement.removeEventListener('webglcontextlost', onLost, false)
          gl.domElement.removeEventListener('webglcontextrestored', onRestored, false)
        }
        unregisterRendererRef.current?.()
        unregisterRendererRef.current = registerWebGLRenderer('TowerSceneCanvas')
      }}
      gl={{
        antialias: useAntialias,
        alpha: true,
        powerPreference: 'high-performance',
      }}
      camera={{
        position: cam.position,
        fov: cam.fov,
        near: ENTER_FLOOR_CONFIG.flyIn.cameraNear,
        far: ENTER_FLOOR_CONFIG.flyIn.cameraFar,
      }}
      className="h-full w-full"
    >
      {/* Camera-relative architectural lighting so every 360° side is lit like the front */}
      <ambientLight ref={ambientLightRef} intensity={0.28} color="#faf6ee" />
      <hemisphereLight ref={hemiLightRef} args={['#fffdf8', '#b8ab96', 0.45]} />
      <directionalLight
        ref={keyLightRef}
        position={[12, 18, 10]}
        intensity={2.1}
        color="#fff6e6"
        castShadow={useShadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight ref={rimLightRef} position={[-11, 9, -10]} intensity={1.35} color="#C9AF82" />

      {/* Local procedural Lightformers for crisp glass reflections & champagne bronze highlights */}
      <Environment resolution={useEnvRes}>
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#fffaf0"
          position={[9, 10, 9]}
          scale={[11, 12, 1]}
          target={[0, 3.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#C9AF82"
          position={[-10, 7, -6]}
          scale={[9, 10, 1]}
          target={[0, 3.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#e4edf2"
          position={[0, 5, 12]}
          scale={[12, 6, 1]}
          target={[0, 3.5, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#ffffff"
          position={[0, 15, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={14}
        />
      </Environment>

      {/* Render GLB model when provided; never flash TowerPlaceholder while loading */}
      <group ref={towerGroupRef}>
        {modelUrl ? (
          <ThreeErrorBoundary fallback={<TowerPlaceholder prefersReducedMotion={prefersReducedMotion} />}>
            <Suspense fallback={null}>
              <TowerModel
                modelUrl={modelUrl}
                prefersReducedMotion={prefersReducedMotion}
                shadows={useShadows}
                towerCenterRef={towerCenterRef}
                ghostUniforms={ghostUniforms}
                onModelLoaded={() => {
                  decodedRef.current = true
                  setTowerReady(true)
                }}
              />
            </Suspense>
          </ThreeErrorBoundary>
        ) : (
          <TowerPlaceholder prefersReducedMotion={prefersReducedMotion} />
        )}
      </group>

      {/* Interior lights (gain driven by the film director) */}
      <directionalLight ref={intALightRef} position={[8, 14, 8]} intensity={0} color="#ffe6c2" />
      <directionalLight ref={intBLightRef} position={[-10, 6, -9]} intensity={0} color="#E9B877" />

      <DuskSky groupRef={skyGroupRef} uniformsRef={skyUniformsRef} />

      {/* Furnished floor lives inside the tower volume at the selected residence level */}
      {towerReady && onSelectRoom ? (
        <ThreeErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <InteriorFloor
              groupRef={interiorGroupRef}
              modelUrl={THREE_CONFIG.floorplanModelUrl}
              shadows={quality.shadows}
              pinsVisible={pinsVisible}
              isMobile={isMobile}
              prefersReducedMotion={prefersReducedMotion}
              suppressFactorRef={suppressFactorRef}
              boundingRadiusRef={boundingRadiusRef}
              floorCenterRef={floorCenterRef}
              onSelectRoom={onSelectRoom as (id: RoomId) => void}
              onLoaded={onInteriorLoaded}
            />
          </Suspense>
        </ThreeErrorBoundary>
      ) : null}

      {ENTER_FLOOR_CONFIG.enterDebug && towerReady ? (
        <EntryDebugLines fy={floorToWorldY(THREE_CONFIG.towerFloors.featured)} />
      ) : null}

      <TowerWarmupAndPerf
        decodedRef={decodedRef}
        onFirstFrameReady={onModelLoaded}
        maxDpr={isMobile ? 1 : quality.dpr[1]}
        enterSequenceRef={enterSequenceRef}
        perfHudRef={perfHudRef}
      />

      <FloorScanner
        towerGroupRef={towerGroupRef}
        isUserDraggingRef={isUserDraggingRef}
        suppressFactorRef={suppressFactorRef}
        paused={paused}
        pausedRef={pausedRef}
        isMobile={isMobile}
        prefersReducedMotion={prefersReducedMotion}
        activeFloor={activeFloor}
        clickTransitionRef={clickTransitionRef}
        enterSequenceRef={enterSequenceRef}
        scannerDomRefs={scannerDomRefs}
        cardOverlayRefs={cardOverlayRefs}
        onFloorHover={onFloorHover}
        onFloorClick={onFloorClick}
      />

      <FilmDirector
        enterSequenceRef={enterSequenceRef}
        floorProgressRef={floorProgressRef}
        pausedRef={pausedRef}
        invalidateRef={invalidateRef}
        isMobile={isMobile}
        prefersReducedMotion={prefersReducedMotion}
        isUserDraggingRef={isUserDraggingRef}
        isFloorDraggingRef={isFloorDraggingRef}
        suppressFactorRef={suppressFactorRef}
        lights={{
          key: keyLightRef,
          rim: rimLightRef,
          ambient: ambientLightRef,
          hemi: hemiLightRef,
          intA: intALightRef,
          intB: intBLightRef,
        }}
        ghostUniforms={ghostUniforms}
        towerGroupRef={towerGroupRef}
        interiorGroupRef={interiorGroupRef}
        skyGroupRef={skyGroupRef}
        skyUniformsRef={skyUniformsRef}
        boundingRadiusRef={boundingRadiusRef}
        floorCenterRef={floorCenterRef}
        towerCenterRef={towerCenterRef}
      />
      </Canvas>

      {/* Non-blocking Floating Floor Card & Leader Line (updated via refs, zero re-renders) */}
      <div
        ref={(el) => {
          cardOverlayRefs.current.cardWrapEl = el
        }}
        style={{ opacity: 0, transform: 'translate3d(0px, 0px, 0px)' }}
        className="pointer-events-none absolute top-0 left-0 z-25 will-change-[transform,opacity]"
      >
        <button
          ref={(el) => {
            cardOverlayRefs.current.cardBtnEl = el
          }}
          type="button"
          tabIndex={-1}
          aria-label="Enter hovered floor residence"
          className="pointer-events-none block text-left"
        >
          <div
            ref={(el) => {
              cardOverlayRefs.current.cardRowEl = el
            }}
            className="flex flex-row items-center gap-0"
          >
            <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B89B6A]" />
              <span className="absolute inset-0 rounded-full border border-[#B89B6A]/55" />
            </span>
            <span className="block h-px w-8 shrink-0 bg-[#B89B6A]/80" />
            <div className="glass-ivory min-w-[184px] border hairline-champagne px-3.5 py-2.5 shadow-[0_8px_24px_rgba(29,28,26,0.08)]">
              <div
                ref={(el) => {
                  cardOverlayRefs.current.cardTextEl = el
                }}
                className="transition-opacity duration-150"
              >
                <p
                  ref={(el) => {
                    cardOverlayRefs.current.cardFloorEl = el
                  }}
                  className="text-[0.58rem] font-medium tracking-[0.2em] text-champagne-600 uppercase"
                >
                  Floor {String(initialInfo.floor).padStart(2, '0')}
                </p>
                <p
                  ref={(el) => {
                    cardOverlayRefs.current.cardLabelEl = el
                  }}
                  className="mt-0.5 font-display text-base leading-tight text-charcoal-900"
                >
                  {initialInfo.label.replace(' (Placeholder)', '')}
                </p>
                <p
                  ref={(el) => {
                    cardOverlayRefs.current.cardMetaEl = el
                  }}
                  className="mt-1 text-[0.65rem] text-taupe-600"
                >
                  {initialInfo.bedrooms} Bed &middot; {initialInfo.areaM2} m&sup2;
                </p>
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Optional Screen-Space Bounding Box Debug Overlay */}
      {THREE_CONFIG.towerFloors.hoverDebug && (
        <div
          ref={(el) => {
            cardOverlayRefs.current.debugRectEl = el
          }}
          className="pointer-events-none absolute top-0 left-0 z-40 border border-dashed border-[#E9B877] bg-[#E9B877]/5"
        />
      )}

      {/* Optional Perf Debug HUD */}
      {ENTER_FLOOR_CONFIG.enterDebug || ENTER_FLOOR_CONFIG.perfDebug ? (
        <div
          ref={perfHudRef}
          className="pointer-events-none fixed bottom-3 left-3 z-50 rounded-sm bg-black/75 px-2.5 py-1 font-mono text-[11px] text-[#E9B877]"
        />
      ) : null}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#FAF7F2]/95 px-6 text-center">
          <p className="text-[14px] text-[#3A3733]">3D tower paused to save memory.</p>
          <button
            type="button"
            onClick={() => {
              setContextLost(false)
              setCanvasKey((k) => k + 1)
            }}
            className="inline-flex min-h-[44px] items-center justify-center bg-[#1D1B18] px-5 py-2.5 text-[14px] font-medium text-[#FAF7F2]"
          >
            Reload 3D view
          </button>
        </div>
      )}
    </div>
  )
}
