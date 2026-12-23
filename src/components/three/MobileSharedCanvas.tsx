import { Environment, Lightformer, OrbitControls, PerspectiveCamera, View } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import * as THREE from 'three'
import { registerWebGLRenderer, THREE_CONFIG, type RoomId } from '../../config/three'
import { FloorModel } from '../stage/FloorModel'
import { ThreeErrorBoundary } from './SceneLoader'
import { TowerModel } from './TowerModel'

function ScrollInvalidate({ invalidateRef }: { invalidateRef: MutableRefObject<(() => void) | null> }) {
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    invalidateRef.current = invalidate
    const onScroll = () => invalidate()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      invalidateRef.current = null
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [invalidate, invalidateRef])

  return null
}

interface MobileSharedCanvasProps {
  eventSourceRef: RefObject<HTMLDivElement | null>
  towerTrackRef: RefObject<HTMLDivElement | null>
  floorTrackRef: RefObject<HTMLDivElement | null>
  paused: boolean
  floorVisible: boolean
  onTowerLoaded?: () => void
  onSelectRoom: (roomId: RoomId) => void
}

export default function MobileSharedCanvas({
  eventSourceRef,
  towerTrackRef,
  floorTrackRef,
  paused,
  floorVisible,
  onTowerLoaded,
  onSelectRoom,
}: MobileSharedCanvasProps) {
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const invalidateRef = useRef<(() => void) | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const contextCleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    console.info('[Mobile3D] Shared canvas mounted')
    return () => {
      console.info('[Mobile3D] Shared canvas unmounted')
      contextCleanupRef.current?.()
      contextCleanupRef.current = null
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [])

  const handleTowerLoaded = useCallback(() => {
    console.info('[Mobile3D] Tower model loaded:', THREE_CONFIG.towerMobileModelUrl)
    onTowerLoaded?.()
  }, [onTowerLoaded])

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      <Canvas
        frameloop={paused ? 'never' : 'demand'}
        dpr={1}
        shadows={false}
        eventSource={eventSourceRef as RefObject<HTMLElement>}
        eventPrefix="client"
        onCreated={({ gl }) => {
          glRef.current = gl
          console.info('[Mobile3D] WebGL context created')
          contextCleanupRef.current?.()
          const onLost = (e: Event) => {
            e.preventDefault()
            console.warn('[Mobile3D] webglcontextlost (preventDefault called, waiting for auto-restore)')
          }
          const onRestored = () => {
            console.info('[Mobile3D] webglcontextrestored')
            invalidateRef.current?.()
          }
          gl.domElement.addEventListener('webglcontextlost', onLost, false)
          gl.domElement.addEventListener('webglcontextrestored', onRestored, false)
          contextCleanupRef.current = () => {
            gl.domElement.removeEventListener('webglcontextlost', onLost, false)
            gl.domElement.removeEventListener('webglcontextrestored', onRestored, false)
          }
          unregisterRendererRef.current?.()
          unregisterRendererRef.current = registerWebGLRenderer('MobileSharedCanvas')
        }}
        gl={{
          antialias: false,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        className="h-full w-full"
      >
        <ScrollInvalidate invalidateRef={invalidateRef} />

        {/* Shared View 1: Mobile Hero Tower */}
        <View track={towerTrackRef as RefObject<HTMLElement>}>
          <PerspectiveCamera makeDefault position={[7.8, 3.65, 14.5]} fov={32} near={0.1} far={100} />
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
              <TowerModel
                modelUrl={THREE_CONFIG.towerMobileModelUrl}
                shadows={false}
                prefersReducedMotion
                onModelLoaded={handleTowerLoaded}
              />
            </Suspense>
          </ThreeErrorBoundary>
          <OrbitControls
            target={[0, 3.65, 0]}
            enableRotate
            autoRotate={false}
            enableZoom={false}
            enablePan={false}
            enableDamping={false}
            minPolarAngle={Math.PI * 0.32}
            maxPolarAngle={Math.PI * 0.55}
          />
        </View>

        {/* Shared View 2: Mobile Residence Floorplan */}
        <View track={floorTrackRef as RefObject<HTMLElement>}>
          <color attach="background" args={['#F3EDE3']} />
          <PerspectiveCamera makeDefault position={[6.8, 6.2, 7.6]} fov={34} near={0.1} far={100} />
          <ambientLight intensity={0.45} color="#faf6ee" />
          <hemisphereLight args={['#fffdf8', '#c8bba5', 0.65]} />
          <directionalLight position={[8, 12, 8]} intensity={1.6} color="#fff6e6" />
          <Environment resolution={32}>
            <Lightformer
              form="rect"
              intensity={1.8}
              color="#fffaf0"
              position={[6, 8, 6]}
              scale={[10, 10, 1]}
              target={[0, 0, 0]}
            />
          </Environment>
          <ThreeErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <FloorModel
                modelUrl={THREE_CONFIG.floorplanMobileModelUrl}
                shadows={false}
                pinsVisible={floorVisible}
                isMobile
                prefersReducedMotion
                htmlPortalRef={floorTrackRef}
                onSelectRoom={onSelectRoom}
              />
            </Suspense>
          </ThreeErrorBoundary>
          <OrbitControls
            target={[0, 0.4, 0]}
            enableRotate
            autoRotate={false}
            minAzimuthAngle={-Infinity}
            maxAzimuthAngle={Infinity}
            enableZoom={false}
            enablePan={false}
            enableDamping={false}
            minPolarAngle={Math.PI * 0.18}
            maxPolarAngle={Math.PI * 0.42}
          />
        </View>

        <View.Port />
      </Canvas>
    </div>
  )
}
