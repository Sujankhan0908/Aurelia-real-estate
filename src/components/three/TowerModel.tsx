import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { ENTER_FLOOR_CONFIG } from '../../config/scenes'
import { THREE_CONFIG } from '../../config/three'

export interface TowerGhostUniforms {
  uGhostFadeOn: { value: number }
  uNearFadeStart: { value: number }
  uNearFadeEnd: { value: number }
  uFacadePlaneZ: { value: number }
  uFloorY: { value: number }
  uFloorBandHalfH: { value: number }
  uFloorMargin: { value: number }
}

export function createTowerGhostUniforms(): TowerGhostUniforms {
  const { shellFade } = ENTER_FLOOR_CONFIG
  return {
    uGhostFadeOn: { value: 0 },
    uNearFadeStart: { value: shellFade.nearFadeStart },
    uNearFadeEnd: { value: shellFade.nearFadeEnd },
    uFacadePlaneZ: { value: shellFade.facadePlaneZ },
    uFloorY: { value: 4.4 },
    uFloorBandHalfH: { value: shellFade.floorBandHalfH },
    uFloorMargin: { value: shellFade.floorMargin },
  }
}

function patchTowerGhostMaterial(material: THREE.Material, u: TowerGhostUniforms) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTowerWP;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTowerWP = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTowerWP;
uniform float uGhostFadeOn;
uniform float uNearFadeStart;
uniform float uNearFadeEnd;
uniform float uFacadePlaneZ;
uniform float uFloorY;
uniform float uFloorBandHalfH;
uniform float uFloorMargin;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (uGhostFadeOn > 0.5) {
  float camDist = distance(vTowerWP, cameraPosition);
  float nearFade = smoothstep(uNearFadeEnd, uNearFadeStart, camDist);
  float inBandY = 1.0 - smoothstep(uFloorBandHalfH, uFloorBandHalfH + uFloorMargin, abs(vTowerWP.y - uFloorY));
  float inFrontZ = smoothstep(uFacadePlaneZ - 0.15, uFacadePlaneZ + 0.05, vTowerWP.z);
  float frontMask = 1.0 - inBandY * inFrontZ;
  diffuseColor.a *= nearFade * frontMask;
  if (diffuseColor.a < 0.005) discard;
}`,
      )
  }
  material.customProgramCacheKey = () => 'tower-ghost-near-v1'
  material.needsUpdate = true
}

interface TowerModelProps {
  modelUrl: string
  prefersReducedMotion: boolean
  shadows: boolean
  /** Optional callback exposing all preserved separate meshes by name for future floor selection */
  onMeshesReady?: (meshes: Map<string, THREE.Mesh>) => void
  /** Optional callback fired once the GLB has loaded and been processed */
  onModelLoaded?: () => void
  /** World-space Box3 center of the scaled tower group */
  towerCenterRef?: MutableRefObject<THREE.Vector3>
  /** Shared uniforms for near/facade-plane ghost fade (u = 0.52..0.88) */
  ghostUniforms?: TowerGhostUniforms
}

const TARGET_HEIGHT = 8.4

if (typeof window !== 'undefined' && window.innerWidth >= 768) {
  useGLTF.preload(THREE_CONFIG.towerModelUrl, THREE_CONFIG.compression.dracoDecoderPath)
}

export function TowerModel({
  modelUrl,
  shadows,
  onMeshesReady,
  onModelLoaded,
  towerCenterRef,
  ghostUniforms,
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
          if (!mat.userData.originalColor) {
            mat.userData.originalColor = mat.color.clone()
          }
          if (mat.userData.originalTransparent === undefined) {
            mat.userData.originalTransparent = mat.transparent
          }
          mat.envMapIntensity = 1.15
          mat.side = THREE.FrontSide
          const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap]
          for (const tex of maps) {
            if (!tex) continue
            tex.anisotropy = 8
            const img = tex.image as HTMLImageElement | ImageBitmap | undefined
            if (img && 'decode' in img && typeof img.decode === 'function') {
              texturePromises.push(img.decode().catch(() => {}))
            }
          }
          if (ghostUniforms) patchTowerGhostMaterial(mat, ghostUniforms)
          mat.needsUpdate = true
        }
        obj.renderOrder = 2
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
  }, [scene, shadows, ghostUniforms])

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
