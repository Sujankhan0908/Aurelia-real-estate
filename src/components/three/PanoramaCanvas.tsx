import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type MutableRefObject,
  type RefObject,
} from 'react'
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
  motionDebugRef?: RefObject<HTMLDivElement | null>
  hotspots?: readonly PanoramaHotspot[]
  onNavigateRoom?: (roomId: RoomId) => void
}

function PanoramaSphere({
  imageUrl,
  fallbackImageUrl,
  onReady,
}: {
  imageUrl: string
  fallbackImageUrl: string
  onReady?: (ready: boolean) => void
}) {
  const { camera } = useThree()
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null)

  // Reset camera to face into the newly entered room and update world matrix before hotspots mount
  useEffect(() => {
    camera.position.set(0, 0, 0.1)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld(true)
  }, [imageUrl, camera])

  useEffect(() => {
    let active = true
    onReady?.(false)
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
      camera.updateMatrixWorld(true)
      setTexture(tex)
      onReady?.(true)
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
  }, [imageUrl, fallbackImageUrl, camera, onReady])

  if (!texture) return null

  return (
    <mesh
      scale={[-1, 1, 1]}
      onPointerDown={(e) => {
        pointerDownRef.current = { x: e.clientX, y: e.clientY }
      }}
      onClick={(e) => {
        const down = pointerDownRef.current
        pointerDownRef.current = null
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 8) return
        const dir = e.point.clone().normalize()
        const v = Math.acos(THREE.MathUtils.clamp(dir.y, -1, 1)) / Math.PI
        let phi = Math.atan2(dir.z, dir.x)
        if (phi < 0) phi += Math.PI * 2
        const u = phi / (Math.PI * 2)
        console.info(`[PanoramaUV] u: ${u.toFixed(3)}, v: ${v.toFixed(3)}`)
      }}
    >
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
  const { camera, size } = useThree()
  const [hovered, setHovered] = useState(false)
  const rootGroupRef = useRef<THREE.Group>(null)
  const groupRef = useRef<THREE.Group>(null)
  const pulseRef = useRef<THREE.Mesh>(null)
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const labelRef = useRef<HTMLButtonElement>(null)
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null)
  const camForward = useMemo(() => new THREE.Vector3(), [])

  const chevronGeo = useMemo(() => {
    const shape = new THREE.Shape()
    // Forward-pointing chevron along +Y in local XY plane (lies flat along doorway direction)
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

  // Compute exact 3D position on floor or upright doorway, plus distance for constant screen-space size
  const { posX, posY, posZ, yaw, markerDir, markerDist } = useMemo(() => {
    const phi = hotspot.u * Math.PI * 2
    const theta = THREE.MathUtils.clamp(hotspot.v, 0.1, 0.96) * Math.PI
    const dx = Math.cos(phi) * Math.sin(theta)
    const dy = Math.cos(theta)
    const dz = Math.sin(phi) * Math.sin(theta)

    if (hotspot.upright) {
      const doorDist = 4.2
      const px = dx * doorDist
      const py = dy * doorDist
      const pz = dz * doorDist
      return {
        posX: px,
        posY: py,
        posZ: pz,
        yaw: Math.atan2(dx, -dz),
        markerDir: new THREE.Vector3(px, py, pz).normalize(),
        markerDist: doorDist,
      }
    }

    const floorY = -1.62
    const t = floorY / Math.min(dy, -0.05)
    const px = dx * t
    const pz = dz * t

    let yaw = Math.atan2(dx, -dz)
    if (hotspot.targetU !== undefined && hotspot.targetV !== undefined) {
      const tPhi = hotspot.targetU * Math.PI * 2
      const tTheta = THREE.MathUtils.clamp(hotspot.targetV, 0.1, 0.96) * Math.PI
      const tdx = Math.cos(tPhi) * Math.sin(tTheta)
      const tdy = Math.cos(tTheta)
      const tdz = Math.sin(tPhi) * Math.sin(tTheta)
      const tt = floorY / Math.min(tdy, -0.05)
      const tx = tdx * tt
      const tz = tdz * tt
      const dirX = tx - px
      const dirZ = tz - pz
      if (dirX * dirX + dirZ * dirZ > 1e-6) {
        yaw = Math.atan2(dirX, -dirZ)
      }
    }

    return {
      posX: px,
      posY: floorY,
      posZ: pz,
      yaw,
      markerDir: new THREE.Vector3(px, floorY, pz).normalize(),
      markerDist: Math.hypot(px, floorY, pz),
    }
  }, [hotspot.u, hotspot.v, hotspot.targetU, hotspot.targetV, hotspot.upright])

  useFrame((state, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0), 0.05)
    camera.getWorldDirection(camForward)
    const isInFront = camForward.dot(markerDir) > 0.05

    if (rootGroupRef.current) {
      rootGroupRef.current.visible = isInFront
    }
    if (labelRef.current) {
      labelRef.current.style.opacity = isInFront ? '1' : '0'
      labelRef.current.style.pointerEvents = isInFront ? 'auto' : 'none'
    }
    if (!isInFront) return

    // Constant screen-space width (~70px desktop, ~52px mobile) regardless of distance/position
    const fovDeg = camera instanceof THREE.PerspectiveCamera ? camera.fov : 72
    const vh = Math.max(size.height, 1)
    const worldPerPx = (2 * markerDist * Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5))) / vh
    const targetPx = size.width < 768 ? 52 : 70
    const uniformScale = (targetPx * worldPerPx) / 0.86

    if (groupRef.current) {
      const targetScale = hovered ? uniformScale * 1.15 : uniformScale
      const cur = groupRef.current.scale.x
      const next = prefersReducedMotion ? targetScale : THREE.MathUtils.lerp(cur, targetScale, Math.min(1, dt * 12))
      groupRef.current.scale.setScalar(next)
    }
    if (!prefersReducedMotion && pulseRef.current && pulseMatRef.current) {
      const t = (state.clock.elapsedTime * 0.75) % 1
      const s = 1 + t * 0.55
      pulseRef.current.scale.setScalar(s)
      pulseMatRef.current.opacity = (1 - t) * (hovered ? 0.6 : 0.36)
    }
  })

  const tryTriggerSelect = (clientX: number, clientY: number) => {
    const down = pointerDownRef.current
    pointerDownRef.current = null
    if (down && Math.hypot(clientX - down.x, clientY - down.y) >= 8) return
    document.body.style.cursor = ''
    onSelect(hotspot.targetRoomId)
  }

  return (
    <group ref={rootGroupRef} position={[posX, posY, posZ]}>
      <group
        ref={groupRef}
        scale={size.width < 768 ? 0.42 : 0.5}
        rotation={hotspot.upright ? [0, -yaw, 0] : [-Math.PI / 2, 0, -yaw]}
      >
        {/* Invisible >=48px touch hit area */}
        <mesh
          onPointerDown={(e) => {
            pointerDownRef.current = { x: e.clientX, y: e.clientY }
          }}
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
            tryTriggerSelect(e.clientX, e.clientY)
          }}
        >
          <circleGeometry args={[1.25, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Soft expanding pulse ring */}
        {!prefersReducedMotion && (
          <mesh ref={pulseRef} position={[0, 0, -0.004]} renderOrder={9}>
            <ringGeometry args={[0.42, 0.46, 36]} />
            <meshBasicMaterial
              ref={pulseMatRef}
              color="#C9AF82"
              transparent
              opacity={0.36}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Champagne gold outer ring (consistent clarity across all surfaces) */}
        <mesh position={[0, 0, 0]} renderOrder={10}>
          <ringGeometry args={[0.37, 0.43, 36]} />
          <meshBasicMaterial
            color={hovered ? '#E9B877' : '#C9AF82'}
            transparent
            opacity={hovered ? 1 : 0.95}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>

        {/* Directional ivory chevron arrow */}
        <mesh geometry={chevronGeo} position={[0, -0.02, 0.004]} renderOrder={11}>
          <meshBasicMaterial
            color="#FAF7F2"
            transparent
            opacity={0.98}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Compact floating destination pill above every arrow */}
      <Html center position={[0, hotspot.upright ? 0.3 : 0.25, 0]} zIndexRange={[8, 0]}>
        <button
          ref={labelRef}
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation()
            pointerDownRef.current = { x: e.clientX, y: e.clientY }
          }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={(e) => {
            e.stopPropagation()
            tryTriggerSelect(e.clientX, e.clientY)
          }}
          className={`cursor-pointer rounded-full border border-[#FAF7F2]/25 bg-[#1D1C1A]/90 px-3 py-1 font-sans text-[11px] font-medium tracking-[0.05em] whitespace-nowrap text-[#FAF7F2] shadow-[0_6px_16px_rgba(29,28,26,0.28)] backdrop-blur-sm transition-all duration-200 ${
            hovered ? 'scale-105 border-[#E9B877]/80 bg-[#1D1C1A]' : ''
          }`}
        >
          {hotspot.label}
        </button>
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
  orbitControlsRef,
  motionDebugRef,
  onUnavailable,
}: {
  enabled: boolean
  prefersReducedMotion: boolean
  orbitControlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>
  motionDebugRef?: RefObject<HTMLDivElement | null>
  onUnavailable?: () => void
}) {
  const { camera, gl } = useThree()
  const targetQuatRef = useRef<THREE.Quaternion | null>(null)
  const smoothQuatRef = useRef<THREE.Quaternion | null>(null)
  const hasBaselineRef = useRef(false)
  const wasEnabledRef = useRef(false)
  const baseDeviceYawRef = useRef(0)
  const baseDevicePitchRef = useRef(0)
  const baseCamYawRef = useRef(0)
  const baseCamPitchRef = useRef(0)
  const viewYawRef = useRef(0)
  const viewPitchRef = useRef(0)
  const swipeYawRef = useRef(0)
  const swipePitchRef = useRef(0)
  const rawAnglesRef = useRef<{ beta: number; gamma: number }>({ beta: 0, gamma: 0 })
  const camEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), [])

  useEffect(() => {
    if (!enabled) {
      targetQuatRef.current = null
      smoothQuatRef.current = null
      hasBaselineRef.current = false
      if (wasEnabledRef.current) {
        wasEnabledRef.current = false
        const r = Math.max(camera.position.length(), 0.1)
        const yaw = viewYawRef.current
        camera.position.set(Math.sin(yaw) * r, 0, Math.cos(yaw) * r)
        camera.up.set(0, 1, 0)
        camera.rotation.order = 'YXZ'
        camera.rotation.z = 0
        camera.lookAt(0, 0, 0)
        if (orbitControlsRef.current) {
          orbitControlsRef.current.target.set(0, 0, 0)
          orbitControlsRef.current.update()
        }
      }
      return
    }

    wasEnabledRef.current = true
    const horizLen = Math.hypot(camera.position.x, camera.position.z)
    const initialYaw = horizLen > 1e-4 ? Math.atan2(camera.position.x, camera.position.z) : 0
    camera.rotation.order = 'YXZ'
    camera.rotation.set(0, initialYaw, 0, 'YXZ')

    baseCamYawRef.current = initialYaw
    baseCamPitchRef.current = 0
    viewYawRef.current = initialYaw
    viewPitchRef.current = 0
    swipeYawRef.current = 0
    swipePitchRef.current = 0
    hasBaselineRef.current = false
    targetQuatRef.current = null
    smoothQuatRef.current = null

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
      // Reset device zero point on screen rotation while preserving current view direction
      baseCamYawRef.current = viewYawRef.current
      baseCamPitchRef.current = viewPitchRef.current
      swipeYawRef.current = 0
      swipePitchRef.current = 0
      hasBaselineRef.current = false
      targetQuatRef.current = null
      smoothQuatRef.current = null
    }

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return
      gotSensorReading = true
      rawAnglesRef.current.beta = e.beta
      rawAnglesRef.current.gamma = e.gamma

      const alpha = THREE.MathUtils.degToRad(e.alpha)
      const beta = THREE.MathUtils.degToRad(e.beta)
      const gamma = THREE.MathUtils.degToRad(e.gamma)

      // Standard Three.js DeviceOrientationControls quaternion math
      euler.set(beta, alpha, -gamma, 'YXZ')
      const q = new THREE.Quaternion().setFromEuler(euler)
      q.multiply(q1)
      q.multiply(q0.setFromAxisAngle(zee, -screenOrientRad))
      targetQuatRef.current = q
    }

    // Allow finger swiping additively while OrbitControls is disabled
    const dom = gl.domElement
    const prevTouchAction = dom.style.touchAction
    dom.style.touchAction = 'none'
    let activePointerId: number | null = null
    let lastX = 0
    let lastY = 0

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerId !== null) return
      activePointerId = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId) return
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      const sens = (2 * Math.PI * 0.45) / Math.max(dom.clientHeight, 1)
      swipeYawRef.current += dx * sens
      swipePitchRef.current += dy * sens
    }

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === activePointerId) {
        activePointerId = null
      }
    }

    window.addEventListener('orientationchange', onOrientationChange, { passive: true })
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true })
    dom.addEventListener('pointerdown', onPointerDown, { passive: true })
    dom.addEventListener('pointermove', onPointerMove, { passive: true })
    dom.addEventListener('pointerup', onPointerUp, { passive: true })
    dom.addEventListener('pointercancel', onPointerUp, { passive: true })

    return () => {
      window.clearTimeout(noSensorTimer)
      window.removeEventListener('orientationchange', onOrientationChange)
      window.removeEventListener('deviceorientation', onDeviceOrientation)
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointermove', onPointerMove)
      dom.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('pointercancel', onPointerUp)
      dom.style.touchAction = prevTouchAction
      targetQuatRef.current = null
      smoothQuatRef.current = null
      hasBaselineRef.current = false
    }
  }, [enabled, camera, gl, orbitControlsRef, onUnavailable])

  useFrame((_, rawDelta) => {
    if (!enabled) return

    const targetQ = targetQuatRef.current
    if (targetQ) {
      if (!hasBaselineRef.current || !smoothQuatRef.current) {
        smoothQuatRef.current = targetQ.clone()
        camEuler.setFromQuaternion(smoothQuatRef.current, 'YXZ')
        baseDeviceYawRef.current = camEuler.y
        baseDevicePitchRef.current = camEuler.x
        hasBaselineRef.current = true
      } else {
        const dt = Math.min(Math.max(rawDelta, 0), 0.05)
        if (prefersReducedMotion) {
          smoothQuatRef.current.copy(targetQ)
        } else {
          smoothQuatRef.current.slerp(targetQ, Math.min(1, dt * 10))
        }
      }
    }

    let deltaYaw = 0
    let deltaPitch = 0
    if (hasBaselineRef.current && smoothQuatRef.current) {
      camEuler.setFromQuaternion(smoothQuatRef.current, 'YXZ')
      const rawDYaw = camEuler.y - baseDeviceYawRef.current
      deltaYaw = Math.atan2(Math.sin(rawDYaw), Math.cos(rawDYaw))
      deltaPitch = camEuler.x - baseDevicePitchRef.current
    }

    const nextYaw = baseCamYawRef.current + deltaYaw + swipeYawRef.current
    const nextPitch = THREE.MathUtils.clamp(
      baseCamPitchRef.current + deltaPitch + swipePitchRef.current,
      -Math.PI * 0.48,
      Math.PI * 0.48,
    )

    camera.rotation.order = 'YXZ'
    camera.rotation.set(nextPitch, nextYaw, 0, 'YXZ')
    viewYawRef.current = nextYaw
    viewPitchRef.current = nextPitch

    if (motionDebugRef?.current) {
      const { beta, gamma } = rawAnglesRef.current
      const pitchDeg = THREE.MathUtils.radToDeg(nextPitch)
      motionDebugRef.current.textContent = `beta: ${beta.toFixed(1)}°  gamma: ${gamma.toFixed(1)}°  pitch: ${pitchDeg.toFixed(1)}°`
    }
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
  motionDebugRef,
  hotspots = [],
  onNavigateRoom,
}: PanoramaCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const orbitControlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)
  const stepTargetRef = useRef<RoomId | null>(null)
  const [sphereReady, setSphereReady] = useState(false)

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

      <PanoramaSphere
        imageUrl={imageUrl}
        fallbackImageUrl={fallbackImageUrl}
        onReady={setSphereReady}
      />

      {sphereReady &&
        hotspots.map((spot) => (
          <FloorHotspotMarker
            key={`${spot.targetRoomId}-${spot.u}-${spot.v}`}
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
        orbitControlsRef={orbitControlsRef}
        motionDebugRef={motionDebugRef}
        onUnavailable={onMotionUnavailable}
      />

      <OrbitControls
        ref={orbitControlsRef}
        enabled={!motionEnabled}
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
