import { useThree } from '@react-three/fiber'
import { useCallback, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { RoomId } from '../config/three'
import { FloorModel } from '../components/stage/FloorModel'

interface InteriorFloorProps {
  groupRef: MutableRefObject<THREE.Group | null>
  modelUrl: string
  shadows: boolean
  pinsVisible: boolean
  isMobile: boolean
  prefersReducedMotion?: boolean
  suppressFactorRef?: MutableRefObject<number>
  boundingRadiusRef: MutableRefObject<number>
  floorCenterRef?: MutableRefObject<THREE.Vector3>
  onSelectRoom: (roomId: RoomId) => void
  onLoaded?: () => void
}

/**
 * The furnished floor-lite.glb, placed inside the tower volume at the selected residence level.
 * Placement (position/scale) is driven by FilmDirector so it always matches the exterior floor.
 * Shaders and textures are warmed once so the reveal never hitches.
 */
export function InteriorFloor({
  groupRef,
  modelUrl,
  shadows,
  pinsVisible,
  isMobile,
  prefersReducedMotion,
  suppressFactorRef,
  boundingRadiusRef,
  floorCenterRef,
  onSelectRoom,
  onLoaded,
}: InteriorFloorProps) {
  const { gl, scene, camera } = useThree()

  const handleLoaded = useCallback(() => {
    const g = groupRef.current
    if (g) {
      const wasVisible = g.visible
      g.visible = true
      try {
        gl.compile(scene, camera)
        g.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const m = o.material as THREE.MeshStandardMaterial
            for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap]) {
              if (t) gl.initTexture(t)
            }
          }
        })
      } catch {
        /* warmup is best-effort */
      }
      g.visible = wasVisible
    }
    onLoaded?.()
  }, [gl, scene, camera, groupRef, onLoaded])

  return (
    <group ref={groupRef} visible={false}>
      <FloorModel
        modelUrl={modelUrl}
        shadows={shadows}
        pinsVisible={pinsVisible}
        isMobile={isMobile}
        prefersReducedMotion={prefersReducedMotion}
        suppressFactorRef={suppressFactorRef}
        boundingRadiusRef={boundingRadiusRef}
        floorCenterRef={floorCenterRef}
        onSelectRoom={onSelectRoom}
        onLoaded={handleLoaded}
      />
    </group>
  )
}
