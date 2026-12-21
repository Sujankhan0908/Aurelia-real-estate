import { useThree } from '@react-three/fiber'
import { useCallback, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { STABLE_ORBIT_CONFIG } from '../config/orbit'
import { ENTER_FLOOR_CONFIG } from '../config/scenes'

export type OrbitStageKind = 'tower' | 'floor'
export type OrbitMode = 'scripted' | 'holding' | 'blending'

interface UseStableOrbitOptions {
  prefersReducedMotion: boolean
  isUserDraggingRef: MutableRefObject<boolean>
  isFloorDraggingRef: MutableRefObject<boolean>
  suppressFactorRef: MutableRefObject<number>
}

export interface StableOrbitStepParams {
  dt: number
  scrollW: number
  stageKind: OrbitStageKind | null
  pivotWorld: THREE.Vector3
  scriptedPos: THREE.Vector3
  scriptedQuat: THREE.Quaternion
  camera: THREE.PerspectiveCamera
}

export interface StableOrbitStepResult {
  /** 'orbit' means OrbitControls owns camera.position & quaternion; 'director' means FilmDirector owns them */
  owner: 'orbit' | 'director'
  blendedPos: THREE.Vector3
  blendedQuat: THREE.Quaternion
}

/**
 * Shared stable-orbit controller for both the Hero Tower and the Floor Plan stage.
 * Guarantees only one controller writes camera.position / controls.target per frame,
 * locks distance (minDistance === maxDistance) around the Box3 center, and coordinates
 * overlay suppression (150ms out, 250ms settle, 200ms in) and 600ms scroll handoff.
 */
export function useStableOrbit({
  prefersReducedMotion,
  isUserDraggingRef,
  isFloorDraggingRef,
  suppressFactorRef,
}: UseStableOrbitOptions) {
  const { invalidate } = useThree()
  const controlsRef = useRef<OrbitControlsImpl | null>(null)

  const state = useMemo(
    () => ({
      mode: 'scripted' as OrbitMode,
      activeKind: null as OrbitStageKind | null,
      fitDist: 10,
      dragScrollW: 0,
      blendElapsed: 0,
      blendStartPos: new THREE.Vector3(),
      blendStartQuat: new THREE.Quaternion(),
      blendedPos: new THREE.Vector3(),
      blendedQuat: new THREE.Quaternion(),
      wasDragging: false,
      releaseElapsed: 1,
      dragLastTime: 0,
      dragSum: 0,
      dragCount: 0,
      dragWorst: 0,
      currentKindForLog: 'tower' as OrbitStageKind,
    }),
    [],
  )

  const onStart = useCallback(() => {
    const kind: OrbitStageKind = state.activeKind ?? 'tower'
    state.currentKindForLog = kind
    state.mode = 'holding'
    state.wasDragging = true
    state.releaseElapsed = 0
    state.dragLastTime = 0
    state.dragSum = 0
    state.dragCount = 0
    state.dragWorst = 0

    isUserDraggingRef.current = true
    if (kind === 'floor') {
      isFloorDraggingRef.current = true
    }
    invalidate()
  }, [invalidate, isFloorDraggingRef, isUserDraggingRef, state])

  const onEnd = useCallback(() => {
    isUserDraggingRef.current = false
    isFloorDraggingRef.current = false

    if (ENTER_FLOOR_CONFIG.perfDebug && state.dragCount > 0) {
      const label = state.currentKindForLog === 'tower' ? 'TowerDrag' : 'FloorDrag'
      console.info(`[PerfDebug ${label}]`, {
        avgMs: Number((state.dragSum / state.dragCount).toFixed(2)),
        worstMs: Number(state.dragWorst.toFixed(2)),
        fps: Math.round(1000 / Math.max(1, state.dragSum / state.dragCount)),
        frames: state.dragCount,
      })
    }
    invalidate()
  }, [invalidate, isFloorDraggingRef, isUserDraggingRef, state])

  const onChange = useCallback(() => {
    if (state.mode === 'holding') invalidate()
  }, [invalidate, state])

  const step = useCallback(
    ({
      dt,
      scrollW,
      stageKind,
      pivotWorld,
      scriptedPos,
      scriptedQuat,
      camera,
    }: StableOrbitStepParams): StableOrbitStepResult => {
      const s = state
      s.activeKind = stageKind
      const controls = controlsRef.current
      const dragging = isUserDraggingRef.current || isFloorDraggingRef.current

      // 1. Update overlay suppression factor (150ms out, 250ms settle, 200ms in; instant if reduced motion)
      if (prefersReducedMotion) {
        suppressFactorRef.current = dragging ? 0 : 1
      } else if (dragging) {
        s.wasDragging = true
        s.releaseElapsed = 0
        if (suppressFactorRef.current > 0) {
          suppressFactorRef.current = Math.max(0, suppressFactorRef.current - dt / STABLE_ORBIT_CONFIG.dragFadeOutSec)
          invalidate()
        }
      } else if (s.wasDragging) {
        s.releaseElapsed += dt
        if (s.releaseElapsed < STABLE_ORBIT_CONFIG.dragSettleDelaySec) {
          invalidate()
        } else if (suppressFactorRef.current < 1) {
          suppressFactorRef.current = Math.min(1, suppressFactorRef.current + dt / STABLE_ORBIT_CONFIG.dragFadeInSec)
          invalidate()
        } else {
          s.wasDragging = false
        }
      } else if (suppressFactorRef.current < 1) {
        suppressFactorRef.current = Math.min(1, suppressFactorRef.current + dt / STABLE_ORBIT_CONFIG.dragFadeInSec)
        invalidate()
      }

      // 2. Compute locked distance & polar limits for the active stage
      if (stageKind && s.mode === 'scripted') {
        const d = scriptedPos.distanceTo(pivotWorld)
        if (Number.isFinite(d) && d > 0.5) {
          s.fitDist = d
        }
      }

      if (controls && stageKind) {
        const lim = STABLE_ORBIT_CONFIG[stageKind]
        controls.minPolarAngle = (lim.minPolarDeg * Math.PI) / 180
        controls.maxPolarAngle = (lim.maxPolarDeg * Math.PI) / 180
        controls.minAzimuthAngle = lim.minAzimuth
        controls.maxAzimuthAngle = lim.maxAzimuth
        controls.minDistance = s.fitDist
        controls.maxDistance = s.fitDist
        controls.target.copy(pivotWorld)
      }

      // 3. State machine: holding <-> blending <-> scripted
      if (s.mode === 'holding') {
        if (dragging) {
          s.dragScrollW = scrollW
        }
        const scrollMoved = Math.abs(scrollW - s.dragScrollW) > 0.004
        if (!dragging && (scrollMoved || !stageKind)) {
          s.mode = 'blending'
          s.blendElapsed = 0
          s.blendStartPos.copy(camera.position)
          s.blendStartQuat.copy(camera.quaternion)
          if (controls) controls.enabled = false
          invalidate()
        } else if (controls) {
          controls.enabled = true
          controls.update()
          if (dragging && ENTER_FLOOR_CONFIG.perfDebug) {
            const now = performance.now()
            if (s.dragLastTime > 0) {
              const dtMs = Math.min(100, Math.max(1, now - s.dragLastTime))
              s.dragSum += dtMs
              s.dragCount += 1
              if (dtMs > s.dragWorst) s.dragWorst = dtMs
            }
            s.dragLastTime = now
          }
          return { owner: 'orbit', blendedPos: s.blendedPos, blendedQuat: s.blendedQuat }
        }
      }

      if (controls) {
        controls.enabled = stageKind !== null && s.mode !== 'blending'
      }

      if (s.mode === 'blending') {
        s.blendElapsed += dt
        const bt = prefersReducedMotion
          ? 1
          : Math.max(0, Math.min(1, s.blendElapsed / STABLE_ORBIT_CONFIG.blendDurationSec))
        const easeBt = 1 - Math.pow(1 - bt, 3)
        s.blendedPos.lerpVectors(s.blendStartPos, scriptedPos, easeBt)
        s.blendedQuat.slerpQuaternions(s.blendStartQuat, scriptedQuat, easeBt)
        if (bt >= 1) {
          s.mode = 'scripted'
        } else {
          invalidate()
        }
        return { owner: 'director', blendedPos: s.blendedPos, blendedQuat: s.blendedQuat }
      }

      s.blendedPos.copy(scriptedPos)
      s.blendedQuat.copy(scriptedQuat)
      return { owner: 'director', blendedPos: s.blendedPos, blendedQuat: s.blendedQuat }
    },
    [invalidate, isFloorDraggingRef, isUserDraggingRef, prefersReducedMotion, state, suppressFactorRef],
  )

  const controlsProps = useMemo(
    () => ({
      makeDefault: false,
      enabled: false,
      enablePan: STABLE_ORBIT_CONFIG.enablePan,
      enableZoom: STABLE_ORBIT_CONFIG.enableZoom,
      enableDamping: !prefersReducedMotion && STABLE_ORBIT_CONFIG.enableDamping,
      dampingFactor: STABLE_ORBIT_CONFIG.dampingFactor,
      rotateSpeed: STABLE_ORBIT_CONFIG.rotateSpeed,
      autoRotate: STABLE_ORBIT_CONFIG.autoRotate,
      touches: { ONE: THREE.TOUCH.ROTATE, TWO: undefined as unknown as THREE.TOUCH },
      onStart,
      onEnd,
      onChange,
    }),
    [onChange, onEnd, onStart, prefersReducedMotion],
  )

  return {
    controlsRef,
    controlsProps,
    step,
  }
}
