import { Html, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import * as THREE from 'three'
import { FILM_TRANSITION_CONFIG, FLOORPLAN_PINS_3D } from '../../config/stage'
import { THREE_CONFIG, type RoomId } from '../../config/three'

interface FloorModelProps {
  modelUrl: string
  shadows: boolean
  pinsVisible: boolean
  isMobile: boolean
  prefersReducedMotion?: boolean
  htmlPortalRef?: RefObject<HTMLElement | null>
  suppressFactorRef?: MutableRefObject<number>
  boundingRadiusRef?: MutableRefObject<number>
  floorCenterRef?: MutableRefObject<THREE.Vector3>
  onSelectRoom: (roomId: RoomId) => void
  onLoaded?: () => void
}

const TARGET_SPAN = 6.2

export function FloorModel({
  modelUrl,
  shadows,
  pinsVisible,
  isMobile,
  prefersReducedMotion = false,
  htmlPortalRef,
  suppressFactorRef,
  boundingRadiusRef,
  floorCenterRef,
  onSelectRoom,
  onLoaded,
}: FloorModelProps) {
  const { scene } = useGLTF(modelUrl, THREE_CONFIG.compression.dracoDecoderPath)
  const { camera, size: viewportSize, invalidate } = useThree()
  const pinGroupRefs = useRef<(THREE.Group | null)[]>([])
  const pinButtonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const projVec = useMemo(() => new THREE.Vector3(), [])
  const worldPos = useMemo(() => new THREE.Vector3(), [])

  const { scale, offset, triangleCount, sphereRadius, centerY } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    const sphere = new THREE.Sphere()
    box.getSize(size)
    box.getCenter(center)
    box.getBoundingSphere(sphere)

    const maxSpan = Math.max(size.x, size.z, 1)
    const computedScale = TARGET_SPAN / maxSpan
    const computedOffset: [number, number, number] = [
      -center.x * computedScale,
      -box.min.y * computedScale,
      -center.z * computedScale,
    ]
    const computedRadius = Number.isFinite(sphere.radius) ? sphere.radius * computedScale : 3.35
    const computedCenterY = Number.isFinite(size.y) ? size.y * computedScale * 0.5 : 0.42

    let tris = 0
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const geo = obj.geometry as THREE.BufferGeometry
        if (geo.index) {
          tris += Math.round(geo.index.count / 3)
        } else if (geo.attributes.position) {
          tris += Math.round(geo.attributes.position.count / 3)
        }

        const mat = obj.material
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.envMapIntensity = 1.15
          if (mat.map) mat.map.anisotropy = 8
          if (mat.normalMap) mat.normalMap.anisotropy = 8
          if (mat.roughnessMap) mat.roughnessMap.anisotropy = 8
          if (mat.metalnessMap) mat.metalnessMap.anisotropy = 8
          mat.needsUpdate = true
        }
        obj.castShadow = shadows
        obj.receiveShadow = shadows
      }
    })

    return {
      scale: computedScale,
      offset: computedOffset,
      triangleCount: tris,
      sphereRadius: computedRadius,
      centerY: computedCenterY,
    }
  }, [scene, shadows])

  useEffect(() => {
    if (boundingRadiusRef && Number.isFinite(sphereRadius)) {
      boundingRadiusRef.current = sphereRadius
    }
    if (floorCenterRef && Number.isFinite(centerY)) {
      floorCenterRef.current.set(0, centerY, 0)
    }
  }, [boundingRadiusRef, floorCenterRef, sphereRadius, centerY])

  useEffect(() => {
    let active = true
    fetch(modelUrl, { method: 'HEAD' })
      .then((res) => {
        if (!active) return
        const bytes = Number(res.headers.get('content-length') ?? 0)
        const sizeText = bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : 'unknown size'
        console.info(
          `[FloorModel] Loaded ${modelUrl} | Size: ${sizeText} | Triangles: ${triangleCount.toLocaleString()}`,
        )
      })
      .catch(() => {
        if (active) {
          console.info(`[FloorModel] Loaded ${modelUrl} | Triangles: ${triangleCount.toLocaleString()}`)
        }
      })

    onLoaded?.()
    return () => {
      active = false
    }
  }, [modelUrl, triangleCount, onLoaded])

  // Wake demand frameloop whenever pin visibility toggles, and hide immediately when off-screen
  useEffect(() => {
    if (!pinsVisible) {
      for (const btn of pinButtonRefs.current) {
        if (btn) {
          btn.style.opacity = '0'
          btn.style.pointerEvents = 'none'
        }
      }
    }
    invalidate()
  }, [pinsVisible, invalidate])

  // Single-opacity pin visibility driven by shared suppressFactorRef and >=40px tag gap
  useFrame(() => {
    const rawAlpha = suppressFactorRef ? suppressFactorRef.current : 1
    const alpha = prefersReducedMotion ? (rawAlpha < 0.5 ? 0 : 1) : rawAlpha

    const placedLabels: Array<{ x0: number; x1: number; y0: number; y1: number }> = []
    const vw = viewportSize.width || 1440
    const vh = viewportSize.height || 900

    FLOORPLAN_PINS_3D.forEach((_pin, idx) => {
      const grp = pinGroupRefs.current[idx]
      const btn = pinButtonRefs.current[idx]
      if (!grp || !btn) return

      if (!pinsVisible || alpha <= 0.005) {
        btn.style.opacity = '0'
        btn.style.pointerEvents = 'none'
        return
      }

      grp.getWorldPosition(worldPos)
      projVec.copy(worldPos).project(camera)
      const inView =
        Number.isFinite(projVec.x) &&
        Number.isFinite(projVec.y) &&
        projVec.z >= -1 &&
        projVec.z <= 1 &&
        Math.abs(projVec.x) <= 0.94 &&
        Math.abs(projVec.y) <= 0.9
      const overlapsPanel = !isMobile && projVec.x < FILM_TRANSITION_CONFIG.pinPanelAvoidNdcX && projVec.y > -0.1

      const sx = (projVec.x * 0.5 + 0.5) * vw
      const sy = (-projVec.y * 0.5 + 0.5) * vh
      // 40px minimum separation between tags (20px buffer around each tag half-box)
      const box = { x0: sx - 74, x1: sx + 74, y0: sy - 33, y1: sy + 33 }
      const collides = placedLabels.some(
        (b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1),
      )

      const visible = inView && !overlapsPanel && !collides
      btn.style.opacity = visible ? alpha.toFixed(3) : '0'
      btn.style.pointerEvents = visible && alpha > 0.35 ? 'auto' : 'none'
      if (visible) {
        placedLabels.push(box)
      }
    })

    if (pinsVisible && alpha > 0.005 && alpha < 0.99) {
      invalidate()
    }
  })

  return (
    <group>
      <primitive object={scene} scale={scale} position={offset} />

      {/* Luxury dark charcoal pill labels anchored to actual 3D room coordinates */}
      {FLOORPLAN_PINS_3D.map((pin, idx) => (
        <group
          key={pin.id}
          ref={(el) => {
            pinGroupRefs.current[idx] = el
          }}
          position={pin.position3d}
        >
          <Html
            center
            zIndexRange={[20, 0]}
            portal={htmlPortalRef ? (htmlPortalRef as MutableRefObject<HTMLElement>) : undefined}
          >
            <button
              ref={(el) => {
                pinButtonRefs.current[idx] = el
              }}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                onSelectRoom(pin.id)
              }}
              aria-label={`Open 360° tour of ${pin.label}`}
              style={{
                opacity: 0,
                pointerEvents: 'none',
              }}
              className="group/pin inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#FAF7F2]/18 bg-[#1D1C1A]/90 px-3 py-1.5 font-sans text-[11px] font-medium tracking-[0.06em] whitespace-nowrap text-[#FAF7F2] shadow-[0_8px_20px_rgba(29,28,26,0.22)] backdrop-blur-sm transition-all duration-200 hover:scale-105 hover:border-[#C9AF82]/65 hover:bg-[#1D1C1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9AF82]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#B89B6A] shadow-[0_0_6px_rgba(184,155,106,0.65)] transition-transform duration-200 group-hover/pin:scale-125 group-hover/pin:bg-[#C9AF82]" />
              <span>{pin.label}</span>
            </button>
          </Html>
        </group>
      ))}
    </group>
  )
}
