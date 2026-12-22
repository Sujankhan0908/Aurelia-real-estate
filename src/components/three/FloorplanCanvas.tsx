import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { registerWebGLRenderer, THREE_CONFIG, type QualityTier, type RoomId } from '../../config/three'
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
  const unregisterRendererRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [])

  return (
    <Canvas
      frameloop={isMobile ? 'demand' : 'always'}
      dpr={quality.dpr}
      shadows={quality.shadows ? { type: THREE.PCFShadowMap } : false}
      onCreated={({ gl }) => {
        glRef.current = gl
        if (isMobile) gl.domElement.style.touchAction = 'pan-y'
        unregisterRendererRef.current?.()
        unregisterRendererRef.current = registerWebGLRenderer('FloorplanCanvas')
      }}
      gl={{
        antialias: quality.antialias,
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
        castShadow={quality.shadows}
      />

      <Environment resolution={quality.envResolution}>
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
              shadows={quality.shadows}
              pinsVisible={pinsVisible}
              isMobile={isMobile}
              prefersReducedMotion={prefersReducedMotion}
              onSelectRoom={onSelectRoom}
            />
          ) : (
            <FloorplanModel modelUrl={modelUrl} shadows={quality.shadows} />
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
  )
}
