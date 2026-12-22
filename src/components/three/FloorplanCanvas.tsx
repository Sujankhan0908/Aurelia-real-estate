import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { registerWebGLRenderer, THREE_CONFIG, type QualityTier, type RoomId } from '../../config/three'
import { disposeObject3DResources } from '../../utils/disposeThree'
import { FloorModel } from '../stage/FloorModel'
import { ThreeErrorBoundary } from './SceneLoader'

interface FloorplanCanvasProps {
  modelUrl: string
  qualityTier: QualityTier
  prefersReducedMotion: boolean
  isMobile?: boolean
  pinsVisible?: boolean
  onSelectRoom?: (roomId: RoomId) => void
}

function FloorplanModel({ modelUrl, shadows }: { modelUrl: string; shadows: boolean }) {
  const { scene } = useGLTF(modelUrl, THREE_CONFIG.compression.dracoDecoderPath)

  const { scale, offset } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxSpan = Math.max(size.x, size.z, 1)
    const computedScale = 7.2 / maxSpan
    const computedOffset: [number, number, number] = [
      -center.x * computedScale,
      -box.min.y * computedScale,
      -center.z * computedScale,
    ]

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = shadows
        obj.receiveShadow = shadows
      }
    })

    return { scale: computedScale, offset: computedOffset }
  }, [scene, shadows])

  return <primitive object={scene} scale={scale} position={offset} />
}

export default function FloorplanCanvas({
  modelUrl,
  qualityTier,
  prefersReducedMotion,
  isMobile = false,
  pinsVisible = false,
  onSelectRoom,
}: FloorplanCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const contextCleanupRef = useRef<(() => void) | null>(null)
  const [contextLost, setContextLost] = useState(false)
  const [canvasKey, setCanvasKey] = useState(0)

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
      disposeObject3DResources(sceneRef.current)
      sceneRef.current = null
      if (isMobile) {
        useGLTF.clear(modelUrl)
        glRef.current?.forceContextLoss()
      }
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [isMobile, modelUrl])

  return (
    <div className="relative h-full w-full">
      <Canvas
        key={canvasKey}
        frameloop={isMobile ? 'demand' : 'always'}
        dpr={useDpr}
        shadows={useShadows ? { type: THREE.PCFShadowMap } : false}
        onCreated={({ gl, scene }) => {
          glRef.current = gl
          sceneRef.current = scene
          if (isMobile) gl.domElement.style.touchAction = 'pan-y'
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
          unregisterRendererRef.current = registerWebGLRenderer('FloorplanCanvas')
        }}
        gl={{
          antialias: useAntialias,
          alpha: false,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [6.8, 6.2, 7.6], fov: 34, near: 0.1, far: 100 }}
        className="h-full w-full"
      >
        <color attach="background" args={['#F3EDE3']} />
        <ambientLight intensity={0.45} color="#faf6ee" />
        <hemisphereLight args={['#fffdf8', '#c8bba5', 0.65]} />
        <directionalLight
          position={[8, 12, 8]}
          intensity={1.6}
          color="#fff6e6"
          castShadow={useShadows}
        />

        <Environment resolution={useEnvRes}>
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
            {onSelectRoom ? (
              <FloorModel
                modelUrl={modelUrl}
                shadows={useShadows}
                pinsVisible={pinsVisible}
                isMobile={isMobile}
                prefersReducedMotion={prefersReducedMotion}
                onSelectRoom={onSelectRoom}
              />
            ) : (
              <FloorplanModel modelUrl={modelUrl} shadows={useShadows} />
            )}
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
          enableDamping={!prefersReducedMotion}
          dampingFactor={0.05}
          minPolarAngle={Math.PI * 0.18}
          maxPolarAngle={Math.PI * 0.42}
        />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#F3EDE3]/95 px-6 text-center">
          <p className="text-[14px] text-[#3A3733]">3D floorplan paused to save memory.</p>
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
