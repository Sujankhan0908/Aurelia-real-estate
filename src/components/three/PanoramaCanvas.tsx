import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import {
  registerWebGLRenderer,
  THREE_CONFIG,
  type PanoramaHotspot,
  type QualityTier,
  type RoomId,
} from '../../config/three'

interface PanoramaCanvasProps {
  imageUrl: string
  fallbackImageUrl: string
  qualityTier: QualityTier
  prefersReducedMotion: boolean
  lookDown?: boolean
  motionEnabled?: boolean
  onMotionUnavailable?: () => void
  hotspots?: readonly PanoramaHotspot[]
  onNavigateRoom?: (roomId: RoomId) => void
}

function PanoramaSphere({
  imageUrl,
  fallbackImageUrl,
}: {
  imageUrl: string
  fallbackImageUrl: string
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let active = true
    const loader = new THREE.TextureLoader()
    let loadedTex: THREE.Texture | null = null

    const applyTexture = (tex: THREE.Texture) => {
      if (!active) {
        tex.dispose()
        return
      }
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      tex.needsUpdate = true
      loadedTex = tex
      setTexture(tex)
    }

    loader.load(
      imageUrl,
      applyTexture,
      undefined,
      () => {
        if (!active) return
        loader.load(fallbackImageUrl, applyTexture)
      },
    )

    return () => {
      active = false
      if (loadedTex) {
        loadedTex.dispose()
      }
    }
  }, [imageUrl, fallbackImageUrl])

  if (!texture) return null

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 60, 40]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  )
}

function StepTransitionRig({
  stepTargetRef,
  prefersReducedMotion,
  onCompleteStep,
}: {
  stepTargetRef: MutableRefObject<RoomId | null>
  prefersReducedMotion: boolean
  onCompleteStep: (roomId: RoomId) => void
}) {
  const { camera } = useThree()
  const progressRef = useRef(0)
  const resettingRef = useRef(false)

  useFrame((_, rawDelta) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    const targetRoom = stepTargetRef.current

    if (targetRoom) {
      if (prefersReducedMotion) {
        stepTargetRef.current = null
        onCompleteStep(targetRoom)
        return
      }
      progressRef.current = Math.min(1, progressRef.current + dt / 0.22)
      const ease = progressRef.current * progressRef.current * (3 - 2 * progressRef.current)
      camera.fov = THREE.MathUtils.lerp(72, 56, ease)
      camera.updateProjectionMatrix()
      if (progressRef.current >= 1) {
        stepTargetRef.current = null
        progressRef.current = 0
        resettingRef.current = true
        onCompleteStep(targetRoom)
      }
    } else if (resettingRef.current) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, 72, Math.min(1, dt * 10))
      camera.updateProjectionMatrix()
      if (Math.abs(camera.fov - 72) < 0.15) {
        camera.fov = 72
        camera.updateProjectionMatrix()
        resettingRef.current = false
      }
    }
  })

  return null
}

function FloorHotspotMarker({
  hotspot,
  prefersReducedMotion,
  onSelect,
}: {
  hotspot: PanoramaHotspot
  prefersReducedMotion: boolean
  onSelect: (roomId: RoomId) => void
}) {
  const [hovered, setHovered] = useState(false)
  const groupRef = useRef<THREE.Group>(null)
  const pulseRef = useRef<THREE.Mesh>(null)
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const chevronGeo = useMemo(() => {
    const shape = new THREE.Shape()
    // Forward-pointing chevron along +Y in local XY plane (lies flat along -Z after X/Z rotation)
    shape.moveTo(0, 0.22)
    shape.lineTo(0.2, 0.0)
    shape.lineTo(0.12, -0.07)
    shape.lineTo(0, 0.07)
    shape.lineTo(-0.12, -0.07)
    shape.lineTo(-0.2, 0.0)
    shape.closePath()
    return new THREE.ShapeGeometry(shape)
  }, [])

  useEffect(() => {
    return () => {
      chevronGeo.dispose()
      document.body.style.cursor = ''
    }
  }, [chevronGeo])

  const rad = (hotspot.azimuthDeg * Math.PI) / 180
  const dist = hotspot.distance ?? 4.5
  const posY = hotspot.y ?? -1.62
  const posX = Math.sin(rad) * dist
  const posZ = -Math.cos(rad) * dist

  useFrame((state, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    if (groupRef.current) {
      const targetScale = hovered ? 1.18 : 1.0
      const cur = groupRef.current.scale.x
      const next = prefersReducedMotion ? targetScale : THREE.MathUtils.lerp(cur, targetScale, Math.min(1, dt * 12))
      groupRef.current.scale.setScalar(next)
    }
    if (!prefersReducedMotion && pulseRef.current && pulseMatRef.current) {
      const t = (state.clock.elapsedTime * 0.75) % 1
      const s = 1 + t * 0.55
      pulseRef.current.scale.setScalar(s)
      pulseMatRef.current.opacity = (1 - t) * (hovered ? 0.55 : 0.3)
    }
  })

  return (
    <group position={[posX, posY, posZ]}>
      <group ref={groupRef} rotation={[-Math.PI / 2, 0, -rad]}>
        {/* Invisible comfortable hit area */}
        <mesh
          onPointerOver={(e) => {
            e.stopPropagation()
            setHovered(true)
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={(e) => {
            e.stopPropagation()
            setHovered(false)
            document.body.style.cursor = ''
          }}
          onClick={(e) => {
            e.stopPropagation()
            document.body.style.cursor = ''
            onSelect(hotspot.targetRoomId)
          }}
        >
          <circleGeometry args={[0.72, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Soft expanding pulse ring */}
        {!prefersReducedMotion && (
          <mesh ref={pulseRef} position={[0, 0, -0.004]}>
            <ringGeometry args={[0.42, 0.46, 36]} />
            <meshBasicMaterial
              ref={pulseMatRef}
              color="#C9AF82"
              transparent
              opacity={0.3}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Champagne gold outer ring */}
        <mesh position={[0, 0, 0]}>
          <ringGeometry args={[0.38, 0.43, 36]} />
          <meshBasicMaterial
            color={hovered ? '#E9B877' : '#C9AF82'}
            transparent
            opacity={hovered ? 0.98 : 0.82}
            depthWrite={false}
          />
        </mesh>

        {/* Directional ivory chevron arrow */}
        <mesh geometry={chevronGeo} position={[0, -0.02, 0.004]}>
          <meshBasicMaterial color="#FAF7F2" transparent opacity={0.96} depthWrite={false} />
        </mesh>
      </group>

      {/* Compact floating destination pill above the floor disc */}
      <Html center position={[0, 0.36, 0]} zIndexRange={[15, 0]}>
        <div
          className={`pointer-events-none rounded-full border border-[#FAF7F2]/20 bg-[#1D1C1A]/90 px-2.5 py-1 font-sans text-[10.5px] font-medium tracking-[0.06em] whitespace-nowrap text-[#FAF7F2] shadow-[0_6px_16px_rgba(29,28,26,0.28)] backdrop-blur-sm transition-all duration-200 ${
            hovered ? 'scale-105 border-[#C9AF82]/70 opacity-100' : 'opacity-80'
          }`}
        >
          {hotspot.label}
        </div>
      </Html>
    </group>
  )
}

function LookDownRig({
  lookDown,
  prefersReducedMotion,
}: {
  lookDown: boolean
  prefersReducedMotion: boolean
}) {
  const { camera } = useThree()
  const prevPosRef = useRef<THREE.Vector3 | null>(null)
  const targetPosRef = useRef<THREE.Vector3 | null>(null)
  const wasLookDownRef = useRef(false)

  useEffect(() => {
    if (lookDown && !wasLookDownRef.current) {
      prevPosRef.current = camera.position.clone()
      // Preserve current horizontal azimuth while tilting ~45 deg down toward the floor
      const r = Math.max(camera.position.length(), 0.1)
      const horiz = new THREE.Vector2(camera.position.x, camera.position.z)
      const hLen = horiz.length()
      const nx = hLen > 1e-4 ? horiz.x / hLen : 0
      const nz = hLen > 1e-4 ? horiz.y / hLen : 1
      const tilt = Math.PI * 0.26
      targetPosRef.current = new THREE.Vector3(
        nx * Math.cos(tilt) * r,
        Math.sin(tilt) * r,
        nz * Math.cos(tilt) * r,
      )
    } else if (!lookDown && wasLookDownRef.current) {
      targetPosRef.current = prevPosRef.current ? prevPosRef.current.clone() : null
    }
    wasLookDownRef.current = lookDown
  }, [lookDown, camera])

  useFrame((_, rawDelta) => {
    const target = targetPosRef.current
    if (!target) return
    if (prefersReducedMotion) {
      camera.position.copy(target)
      camera.lookAt(0, 0, 0)
      targetPosRef.current = null
      return
    }
    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    camera.position.lerp(target, Math.min(1, dt * 8))
    camera.lookAt(0, 0, 0)
    if (camera.position.distanceTo(target) < 0.001) {
      camera.position.copy(target)
      camera.lookAt(0, 0, 0)
      targetPosRef.current = null
    }
  })

  return null
}

function DeviceOrientationRig({
  enabled,
  prefersReducedMotion,
  onUnavailable,
}: {
  enabled: boolean
  prefersReducedMotion: boolean
  onUnavailable?: () => void
}) {
  const { camera } = useThree()
  const targetQuatRef = useRef<THREE.Quaternion | null>(null)
  const smoothQuatRef = useRef<THREE.Quaternion | null>(null)
  const lastAppliedQuatRef = useRef<THREE.Quaternion | null>(null)

  useEffect(() => {
    if (!enabled) {
      targetQuatRef.current = null
      smoothQuatRef.current = null
      lastAppliedQuatRef.current = null
      return
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      onUnavailable?.()
      return
    }

    const zee = new THREE.Vector3(0, 0, 1)
    const euler = new THREE.Euler()
    const q0 = new THREE.Quaternion()
    const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5))

    const getScreenOrientRad = () => {
      const angle =
        window.screen?.orientation?.angle ??
        (window as unknown as { orientation?: number }).orientation ??
        0
      return THREE.MathUtils.degToRad(Number(angle) || 0)
    }

    let screenOrientRad = getScreenOrientRad()
    let gotSensorReading = false

    const noSensorTimer = window.setTimeout(() => {
      if (!gotSensorReading) {
        onUnavailable?.()
      }
    }, 1200)

    const onOrientationChange = () => {
      screenOrientRad = getScreenOrientRad()
      // Reset baseline on screen rotation so portrait <-> landscape never jumps
      lastAppliedQuatRef.current = null
      smoothQuatRef.current = null
    }

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return
      gotSensorReading = true
      const alpha = THREE.MathUtils.degToRad(e.alpha)
      const beta = THREE.MathUtils.degToRad(e.beta)
      const gamma = THREE.MathUtils.degToRad(e.gamma)

      euler.set(beta, alpha, -gamma, 'YXZ')
      const q = new THREE.Quaternion().setFromEuler(euler)
      q.multiply(q1)
      q.multiply(q0.setFromAxisAngle(zee, -screenOrientRad))
      targetQuatRef.current = q
    }

    window.addEventListener('orientationchange', onOrientationChange, { passive: true })
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true })

    return () => {
      window.clearTimeout(noSensorTimer)
      window.removeEventListener('orientationchange', onOrientationChange)
      window.removeEventListener('deviceorientation', onDeviceOrientation)
      targetQuatRef.current = null
      smoothQuatRef.current = null
      lastAppliedQuatRef.current = null
    }
  }, [enabled, onUnavailable])

  useFrame((_, rawDelta) => {
    if (!enabled || !targetQuatRef.current) return
    const targetQ = targetQuatRef.current

    if (!smoothQuatRef.current || !lastAppliedQuatRef.current) {
      smoothQuatRef.current = targetQ.clone()
      lastAppliedQuatRef.current = targetQ.clone()
      return
    }

    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    if (prefersReducedMotion) {
      smoothQuatRef.current.copy(targetQ)
    } else {
      smoothQuatRef.current.slerp(targetQ, Math.min(1, dt * 10))
    }

    // Apply incremental rotation delta additively to camera.position so finger swipe still works
    const deltaQ = smoothQuatRef.current
      .clone()
      .multiply(lastAppliedQuatRef.current.clone().invert())

    // Guard tiny sensor jitter
    const angle = 2 * Math.acos(Math.min(1, Math.abs(deltaQ.w)))
    if (angle < 0.0003) return

    // Rotate camera position on sphere around (0,0,0): keep horizontal yaw, invert vertical pitch
    const r = Math.max(camera.position.length(), 0.1)
    const prevDir = camera.position.clone().divideScalar(r)
    const nextDir = prevDir.clone().applyQuaternion(deltaQ).normalize()
    const prevPitch = Math.asin(THREE.MathUtils.clamp(prevDir.y, -1, 1))
    const rawNextPitch = Math.asin(THREE.MathUtils.clamp(nextDir.y, -1, 1))
    const fixedPitch = THREE.MathUtils.clamp(
      prevPitch - (rawNextPitch - prevPitch),
      -Math.PI * 0.48,
      Math.PI * 0.48,
    )
    const nextYaw = Math.atan2(nextDir.x, nextDir.z)
    const cosP = Math.cos(fixedPitch)
    camera.position.set(
      Math.sin(nextYaw) * cosP * r,
      Math.sin(fixedPitch) * r,
      Math.cos(nextYaw) * cosP * r,
    )
    camera.lookAt(0, 0, 0)
    lastAppliedQuatRef.current.copy(smoothQuatRef.current)
  })

  return null
}

export default function PanoramaCanvas({
  imageUrl,
  fallbackImageUrl,
  qualityTier,
  prefersReducedMotion,
  lookDown = false,
  motionEnabled = false,
  onMotionUnavailable,
  hotspots = [],
  onNavigateRoom,
}: PanoramaCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const stepTargetRef = useRef<RoomId | null>(null)

  useEffect(() => {
    return () => {
      document.body.style.cursor = ''
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [])

  const handleHotspotSelect = (roomId: RoomId) => {
    if (!onNavigateRoom) return
    if (prefersReducedMotion) {
      onNavigateRoom(roomId)
      return
    }
    stepTargetRef.current = roomId
  }

  return (
    <Canvas
      dpr={quality.dpr}
      onCreated={({ gl }) => {
        glRef.current = gl
        unregisterRendererRef.current?.()
        unregisterRendererRef.current = registerWebGLRenderer('PanoramaCanvas')
      }}
      gl={{
        antialias: quality.antialias,
        alpha: false,
        powerPreference: 'high-performance',
      }}
      camera={{ position: [0, 0, 0.1], fov: 72, near: 0.1, far: 1000 }}
      className="h-full w-full cursor-grab active:cursor-grabbing"
    >
      <color attach="background" args={['#FAF7F2']} />

      <PanoramaSphere imageUrl={imageUrl} fallbackImageUrl={fallbackImageUrl} />

      {hotspots.map((spot) => (
        <FloorHotspotMarker
          key={`${spot.targetRoomId}-${spot.azimuthDeg}`}
          hotspot={spot}
          prefersReducedMotion={prefersReducedMotion}
          onSelect={handleHotspotSelect}
        />
      ))}

      {onNavigateRoom && (
        <StepTransitionRig
          stepTargetRef={stepTargetRef}
          prefersReducedMotion={prefersReducedMotion}
          onCompleteStep={onNavigateRoom}
        />
      )}

      <LookDownRig lookDown={lookDown} prefersReducedMotion={prefersReducedMotion} />
      <DeviceOrientationRig
        enabled={motionEnabled}
        prefersReducedMotion={prefersReducedMotion}
        onUnavailable={onMotionUnavailable}
      />

      <OrbitControls
        enableZoom
        minDistance={0.1}
        maxDistance={120}
        enablePan={false}
        enableDamping={!prefersReducedMotion}
        dampingFactor={0.05}
        rotateSpeed={-0.45}
        touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
    </Canvas>
  )
}
