import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { THREE_CONFIG } from '../../config/three'

interface TowerModelProps {
  modelUrl: string
  prefersReducedMotion: boolean
  shadows: boolean
  /** Optional callback exposing all preserved separate meshes by name for future floor selection */
  onMeshesReady?: (meshes: Map<string, THREE.Mesh>) => void
}

const TARGET_HEIGHT = 8.4

export function TowerModel({
  modelUrl,
  shadows,
  onMeshesReady,
}: TowerModelProps) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene } = useGLTF(modelUrl, THREE_CONFIG.compression.dracoDecoderPath)

  // Compute centering & uniform scale while preserving all separate mesh objects and names
  const { scale, offset, meshMap } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const computedScale = size.y > 0 ? TARGET_HEIGHT / size.y : 1
    const computedOffset: [number, number, number] = [
      -center.x * computedScale,
      -box.min.y * computedScale,
      -center.z * computedScale,
    ]

    const discoveredMeshes = new Map<string, THREE.Mesh>()
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.userData.originalMaterial) {
          obj.material = obj.userData.originalMaterial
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
        if (obj.name) {
          discoveredMeshes.set(obj.name, obj)
        }
      }
    })

    return {
      scale: computedScale,
      offset: computedOffset,
      meshMap: discoveredMeshes,
    }
  }, [scene, shadows])

  useEffect(() => {
    onMeshesReady?.(meshMap)
  }, [meshMap, onMeshesReady])

  return (
    <group ref={groupRef} position={[0, -0.55, 0]}>
      <primitive object={scene} scale={scale} position={offset} />
    </group>
  )
}
