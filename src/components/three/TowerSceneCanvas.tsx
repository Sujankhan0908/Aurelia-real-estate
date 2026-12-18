// Clean full-bleed 3D canvas without ground planes
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { THREE_CONFIG, type QualityTier, type TowerSceneContract } from '../../config/three'
import { ThreeErrorBoundary } from './SceneLoader'
import { TowerModel } from './TowerModel'
import { TowerPlaceholder } from './TowerPlaceholder'

interface TowerSceneCanvasProps extends TowerSceneContract {
  qualityTier: QualityTier
  prefersReducedMotion: boolean
  isMobile: boolean
}

interface CameraRigProps {
  basePosition: readonly [number, number, number]
  baseTarget: readonly [number, number, number]
  scrollProgressRef?: MutableRefObject<number>
  prefersReducedMotion: boolean
  isMobile: boolean
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function CameraRig({
  basePosition,
  baseTarget,
  scrollProgressRef,
  prefersReducedMotion,
  isMobile,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const lastProgressRef = useRef(0)
  const isAnimatingScrollRef = useRef(false)
  const isUserDraggingRef = useRef(false)
  const { camera } = useThree()

  const keyframes = useMemo(() => {
    const startPos = new THREE.Vector3(...basePosition)
    const startTarget = new THREE.Vector3(...baseTarget)

    // 0%-55%: dolly closer & orbit slightly around upper curved residences
    const midPos = isMobile
      ? new THREE.Vector3(7.0, 6.2, 12.0)
      : new THREE.Vector3(6.0, 6.2, 10.4)
    const midTarget = isMobile
      ? new THREE.Vector3(-0.1, 4.9, 0)
      : new THREE.Vector3(-0.8, 5.1, 0)

    // 55%-100%: hold at elevated architectural angle
    const endPos = isMobile
      ? new THREE.Vector3(4.8, 7.5, 12.8)
      : new THREE.Vector3(3.8, 7.7, 11.2)
    const endTarget = new THREE.Vector3(0, 5.6, 0)

    return {
      startPos,
      startTarget,
      midPos,
      midTarget,
      endPos,
      endTarget,
      desiredPos: new THREE.Vector3(),
      desiredTarget: new THREE.Vector3(),
    }
  }, [basePosition, baseTarget, isMobile])

  useFrame((_, delta) => {
    const controls = controlsRef.current
    if (!controls || prefersReducedMotion || !scrollProgressRef || isUserDraggingRef.current) return

    const p = scrollProgressRef.current
    if (Math.abs(p - lastProgressRef.current) > 0.0002) {
      isAnimatingScrollRef.current = true
      lastProgressRef.current = p
    }

    if (!isAnimatingScrollRef.current) return

    // 0%-55%: immediate smooth dolly & orbit; 55%-100%: elevated architectural angle
    if (p <= 0.55) {
      const t = smoothstep(0.0, 0.55, p)
      keyframes.desiredPos.lerpVectors(keyframes.startPos, keyframes.midPos, t)
      keyframes.desiredTarget.lerpVectors(keyframes.startTarget, keyframes.midTarget, t)
    } else {
      const t = smoothstep(0.55, 1.0, p)
      keyframes.desiredPos.lerpVectors(keyframes.midPos, keyframes.endPos, t)
      keyframes.desiredTarget.lerpVectors(keyframes.midTarget, keyframes.endTarget, t)
    }

    const alpha = 1 - Math.exp(-7 * Math.min(delta, 0.05))
    camera.position.lerp(keyframes.desiredPos, alpha)
    controls.target.lerp(keyframes.desiredTarget, alpha)
    controls.update()

    if (
      camera.position.distanceToSquared(keyframes.desiredPos) < 0.0004 &&
      controls.target.distanceToSquared(keyframes.desiredTarget) < 0.0004
    ) {
      isAnimatingScrollRef.current = false
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      target={keyframes.startTarget}
      onStart={() => {
        isUserDraggingRef.current = true
        isAnimatingScrollRef.current = false
      }}
      onEnd={() => {
        isUserDraggingRef.current = false
      }}
      enableZoom={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.05}
      minPolarAngle={Math.PI * 0.22}
      maxPolarAngle={Math.PI * 0.52}
    />
  )
}

export default function TowerSceneCanvas({
  modelUrl,
  cameraPreset = 'hero',
  scrollProgressRef,
  qualityTier,
  prefersReducedMotion,
  isMobile,
}: TowerSceneCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const resolvedPreset = cameraPreset === 'hero' && isMobile ? 'heroMobile' : cameraPreset
  const cam = THREE_CONFIG.cameraPresets[resolvedPreset]

  return (
    <Canvas
      dpr={quality.dpr}
      shadows={quality.shadows ? { type: THREE.PCFShadowMap } : false}
      gl={{
        antialias: quality.antialias,
        alpha: false,
        powerPreference: 'high-performance',
      }}
      camera={{ position: cam.position, fov: cam.fov, near: 0.1, far: 100 }}
      className="h-full w-full"
    >
      {/* Seamless Champagne Ivory backdrop */}
      <color attach="background" args={['#FAF7F2']} />

      {/* Crisp architectural lighting with natural shadow contrast */}
      <ambientLight intensity={0.28} color="#faf6ee" />
      <hemisphereLight args={['#fffdf8', '#b8ab96', 0.45]} />
      <directionalLight
        position={[12, 18, 10]}
        intensity={2.1}
        color="#fff6e6"
        castShadow={quality.shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      {/* Champagne-gold directional rim light grazing curved fins */}
      <directionalLight position={[-11, 9, -10]} intensity={1.35} color="#C9AF82" />
      <directionalLight position={[0, 4, 14]} intensity={0.22} color="#fff9ef" />

      {/* Local procedural Lightformers for crisp glass reflections & champagne bronze highlights */}
      <Environment resolution={quality.envResolution}>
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
          intensity={1.0}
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

      {/* Render GLB model when provided, falling back to procedural placeholder if missing */}
      {modelUrl ? (
        <ThreeErrorBoundary fallback={<TowerPlaceholder prefersReducedMotion={prefersReducedMotion} />}>
          <Suspense fallback={<TowerPlaceholder prefersReducedMotion={prefersReducedMotion} />}>
            <TowerModel
              modelUrl={modelUrl}
              prefersReducedMotion={prefersReducedMotion}
              shadows={quality.shadows}
            />
          </Suspense>
        </ThreeErrorBoundary>
      ) : (
        <TowerPlaceholder prefersReducedMotion={prefersReducedMotion} />
      )}

      <CameraRig
        basePosition={cam.position}
        baseTarget={cam.target}
        scrollProgressRef={scrollProgressRef}
        prefersReducedMotion={prefersReducedMotion}
        isMobile={isMobile}
      />
    </Canvas>
  )
}
