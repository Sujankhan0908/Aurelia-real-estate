import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import * as THREE from 'three'
import { registerWebGLRenderer, THREE_CONFIG } from '../../config/three'
import { ThreeErrorBoundary } from './SceneLoader'
import { TowerModel } from './TowerModel'

export interface MobileTowerScrollState {
  opacity: number
  rotY: number
  homeBlend: number
  slotTop: number
  slotHeight: number
}

function TowerScrollRig({
  scrollStateRef,
  wrapperRef,
  invalidateOutRef,
  prefersReducedMotion,
  onModelLoaded,
}: {
  scrollStateRef: MutableRefObject<MobileTowerScrollState>
  wrapperRef: RefObject<HTMLDivElement | null>
  invalidateOutRef?: MutableRefObject<(() => void) | null>
  prefersReducedMotion: boolean
  onModelLoaded?: () => void
}) {
  const { camera, size, invalidate } = useThree()
  const groupRef = useRef<THREE.Group>(null)
  const curOpacityRef = useRef(1)
  const curRotYRef = useRef(0)
  const curHomeBlendRef = useRef(1)

  useEffect(() => {
    if (invalidateOutRef) invalidateOutRef.current = invalidate
    return () => {
      if (invalidateOutRef) invalidateOutRef.current = null
    }
  }, [invalidate, invalidateOutRef])

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    const target = scrollStateRef.current
    const targetRot = prefersReducedMotion ? 0 : target.rotY

    if (prefersReducedMotion) {
      curOpacityRef.current = target.opacity
      curRotYRef.current = 0
      curHomeBlendRef.current = target.homeBlend
    } else {
      curOpacityRef.current = THREE.MathUtils.damp(curOpacityRef.current, target.opacity, 12, dt)
      curRotYRef.current = THREE.MathUtils.damp(curRotYRef.current, targetRot, 12, dt)
      curHomeBlendRef.current = THREE.MathUtils.damp(curHomeBlendRef.current, target.homeBlend, 12, dt)
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const vw = Math.max(size.width, 1)
      const vh = Math.max(size.height, 1)
      const aspect = Math.max(vw / vh, 0.35)
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))

      const bgDist = Math.max((8.4 * 1.24) / (2 * tanHalf), (5.8 * 1.18) / (2 * tanHalf * aspect))

      const slotH = target.slotHeight > 40 ? target.slotHeight : vh * 0.42
      const visHomeH = (8.4 * vh) / (0.86 * slotH)
      const homeDist = Math.max(visHomeH / (2 * tanHalf), (5.8 * 1.15) / (2 * tanHalf * aspect))

      const blend = curHomeBlendRef.current
      const dist = THREE.MathUtils.lerp(bgDist, homeDist, blend)
      const slotCenterY = target.slotTop + slotH * 0.5
      const offsetY = (vh * 0.5 - slotCenterY) * blend

      camera.position.set(0, 3.65, dist)
      camera.lookAt(0, 3.65, 0)
      if (Math.abs(offsetY) > 0.25) {
        camera.setViewOffset(vw, vh, 0, offsetY, vw, vh)
      } else {
        camera.clearViewOffset()
      }
      camera.updateProjectionMatrix()
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = curRotYRef.current
    }
    if (wrapperRef.current) {
      wrapperRef.current.style.opacity = curOpacityRef.current.toFixed(3)
    }

    if (
      !prefersReducedMotion &&
      (Math.abs(target.opacity - curOpacityRef.current) > 0.002 ||
        Math.abs(targetRot - curRotYRef.current) > 0.0008 ||
        Math.abs(target.homeBlend - curHomeBlendRef.current) > 0.002)
    ) {
      invalidate()
    }
  })

  return (
    <group ref={groupRef}>
      <TowerModel
        modelUrl={THREE_CONFIG.towerMobileModelUrl}
        shadows={false}
        isMobile={true}
        prefersReducedMotion={prefersReducedMotion}
        onModelLoaded={onModelLoaded}
      />
    </group>
  )
}

interface MobileTowerCanvasProps {
  scrollStateRef: MutableRefObject<MobileTowerScrollState>
  invalidateOutRef?: MutableRefObject<(() => void) | null>
  paused: boolean
  prefersReducedMotion?: boolean
  onModelLoaded?: () => void
}

export default function MobileTowerCanvas({
  scrollStateRef,
  invalidateOutRef,
  paused,
  prefersReducedMotion = false,
  onModelLoaded,
}: MobileTowerCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const contextCleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      contextCleanupRef.current?.()
      contextCleanupRef.current = null
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [])

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 will-change-[opacity]"
    >
      <Canvas
        frameloop={paused ? 'never' : 'demand'}
        dpr={1}
        shadows={false}
        onCreated={({ gl }) => {
          glRef.current = gl
          contextCleanupRef.current?.()
          const onLost = (e: Event) => {
            e.preventDefault()
          }
          const onRestored = () => {
            invalidateOutRef?.current?.()
          }
          gl.domElement.addEventListener('webglcontextlost', onLost, false)
          gl.domElement.addEventListener('webglcontextrestored', onRestored, false)
          contextCleanupRef.current = () => {
            gl.domElement.removeEventListener('webglcontextlost', onLost, false)
            gl.domElement.removeEventListener('webglcontextrestored', onRestored, false)
          }
          unregisterRendererRef.current?.()
          unregisterRendererRef.current = registerWebGLRenderer('MobileTowerCanvas')
        }}
        gl={{
          antialias: false,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [0, 3.65, 22], fov: 34, near: 0.1, far: 100 }}
        className="h-full w-full"
      >
        <ambientLight intensity={0.35} color="#faf6ee" />
        <hemisphereLight args={['#fffdf8', '#b8ab96', 0.55]} />
        <directionalLight position={[12, 18, 10]} intensity={2.0} color="#fff6e6" />
        <directionalLight position={[-11, 9, -10]} intensity={1.2} color="#C9AF82" />
        <Environment resolution={32}>
          <Lightformer
            form="rect"
            intensity={2.0}
            color="#fffaf0"
            position={[9, 10, 9]}
            scale={[11, 12, 1]}
            target={[0, 3.5, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            color="#C9AF82"
            position={[-10, 7, -6]}
            scale={[9, 10, 1]}
            target={[0, 3.5, 0]}
          />
        </Environment>
        <ThreeErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <TowerScrollRig
              scrollStateRef={scrollStateRef}
              wrapperRef={wrapperRef}
              invalidateOutRef={invalidateOutRef}
              prefersReducedMotion={prefersReducedMotion}
              onModelLoaded={onModelLoaded}
            />
          </Suspense>
        </ThreeErrorBoundary>
      </Canvas>
    </div>
  )
}
