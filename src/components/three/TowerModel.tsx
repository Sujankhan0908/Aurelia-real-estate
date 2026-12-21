import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { THREE_CONFIG } from '../../config/three'
import { patchDissolveMaterial, type DissolveUniforms } from '../../cinematic/dissolve'

interface TowerModelProps {
  modelUrl: string
  prefersReducedMotion: boolean
  shadows: boolean
  /** Optional callback exposing all preserved separate meshes by name for future floor selection */
  onMeshesReady?: (meshes: Map<string, THREE.Mesh>) => void
  /** Optional callback fired once the GLB has loaded and been processed */
  onModelLoaded?: () => void
  /** Shared uniforms driving the facade dissolve (cinematic interior reveal) */
  dissolveUniforms?: DissolveUniforms
  /** World-space Box3 center of the scaled tower group */
  towerCenterRef?: MutableRefObject<THREE.Vector3>
}

const TARGET_HEIGHT = 8.4

useGLTF.preload(THREE_CONFIG.defaultModelUrl, THREE_CONFIG.compression.dracoDecoderPath)

export function TowerModel({
  modelUrl,
  shadows,
  onMeshesReady,
  onModelLoaded,
  dissolveUniforms,
  towerCenterRef,
}: TowerModelProps) {
  const groupRef = useRef<THREE.Group>(null)
  const { scene } = useGLTF(modelUrl, THREE_CONFIG.compression.dracoDecoderPath)

  // Compute centering & uniform scale while preserving all separate mesh objects and names
  const { scale, offset, centerY, meshMap, triangleCount, texturePromises } = useMemo(() => {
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
    const computedCenterY = size.y * computedScale * 0.5 - 0.55

    let tris = 0
    const texturePromises: Promise<void>[] = []
    const discoveredMeshes = new Map<string, THREE.Mesh>()
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const geo = obj.geometry as THREE.BufferGeometry
        if (geo.index) {
          tris += Math.round(geo.index.count / 3)
        } else if (geo.attributes.position) {
          tris += Math.round(geo.attributes.position.count / 3)
        }

        if (obj.userData.originalMaterial) {
          obj.material = obj.userData.originalMaterial
        }
        const mat = obj.material
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.envMapIntensity = 1.15
          const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap]
          for (const tex of maps) {
            if (!tex) continue
            tex.anisotropy = 8
            const img = tex.image as HTMLImageElement | ImageBitmap | undefined
            if (img && 'decode' in img && typeof img.decode === 'function') {
              texturePromises.push(img.decode().catch(() => {}))
            }
          }
          if (dissolveUniforms) patchDissolveMaterial(mat, dissolveUniforms)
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
      centerY: computedCenterY,
      meshMap: discoveredMeshes,
      triangleCount: tris,
      texturePromises,
    }
  }, [scene, shadows, dissolveUniforms])

  useEffect(() => {
    if (towerCenterRef && Number.isFinite(centerY)) {
      towerCenterRef.current.set(0, centerY, 0)
    }
  }, [towerCenterRef, centerY])

  useEffect(() => {
    let active = true
    Promise.all(texturePromises).then(() => {
      if (!active) return
      console.info(`[TowerModel] Loaded ${modelUrl} | Triangles: ${triangleCount.toLocaleString()}`)
      onMeshesReady?.(meshMap)
      onModelLoaded?.()
    })
    return () => {
      active = false
    }
  }, [modelUrl, meshMap, triangleCount, texturePromises, onMeshesReady, onModelLoaded])

  return (
    <group ref={groupRef} position={[0, -0.55, 0]}>
      <primitive object={scene} scale={scale} position={offset} />
    </group>
  )
}
