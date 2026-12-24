import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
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

export interface TowerPbrUniforms {
  uGlassBase: { value: THREE.Texture }
  uGlassRough: { value: THREE.Texture }
  uGlassNorm: { value: THREE.Texture }
  uIvoryDiff: { value: THREE.Texture }
  uIvoryRough: { value: THREE.Texture }
  uBronzeBase: { value: THREE.Texture }
  uBronzeRough: { value: THREE.Texture }
  uBronzeNorm: { value: THREE.Texture }
}

function patchTowerGhostMaterial(
  material: THREE.Material,
  u: TowerGhostUniforms,
  pbr?: TowerPbrUniforms,
) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    if (pbr) Object.assign(shader.uniforms, pbr)

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vTowerWP;\nvarying vec3 vTowerWN;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTowerWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTowerWN = normalize(mat3(modelMatrix) * objectNormal);',
      )

    const pbrHeader = pbr
      ? `
varying vec3 vTowerWN;
uniform sampler2D uGlassBase;
uniform sampler2D uGlassRough;
uniform sampler2D uGlassNorm;
uniform sampler2D uIvoryDiff;
uniform sampler2D uIvoryRough;
uniform sampler2D uBronzeBase;
uniform sampler2D uBronzeRough;
uniform sampler2D uBronzeNorm;

vec3 sampleTriplanar(sampler2D tex, vec3 wp, vec3 w, float scale) {
  vec3 cx = texture2D(tex, wp.zy * scale).rgb;
  vec3 cy = texture2D(tex, wp.xz * scale).rgb;
  vec3 cz = texture2D(tex, wp.xy * scale).rgb;
  return cx * w.x + cy * w.y + cz * w.z;
}
`
      : ''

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
uniform float uFloorMargin;${pbrHeader}`,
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

    if (pbr) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
vec3 tNormW = normalize(vTowerWN);
vec3 triW = pow(abs(tNormW), vec3(4.0));
triW /= max(triW.x + triW.y + triW.z, 1e-4);

float atlasLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
float greenness = smoothstep(0.0, 0.035, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) * 0.96);
float nonGreen = 1.0 - greenness;
float verticality = 1.0 - smoothstep(0.55, 0.85, abs(tNormW.y));

// 1. Confident glass: cool blue-grey, low-mid luminance, predominantly vertical facade
float glassCool = smoothstep(0.04, 0.11, diffuseColor.b - diffuseColor.r);
float glassLum = smoothstep(0.08, 0.16, atlasLum) * (1.0 - smoothstep(0.42, 0.55, atlasLum));
float glassMask = glassCool * glassLum * verticality * nonGreen * (1.0 - smoothstep(0.30, 0.50, metalnessFactor));

// 2. Confident ivory balconies/ribbon: bright warm limestone, low metallic
float ivoryBright = smoothstep(0.48, 0.62, atlasLum);
float ivoryWarm = smoothstep(-0.015, 0.025, diffuseColor.r - diffuseColor.b);
float ivoryMask = ivoryBright * ivoryWarm * nonGreen * (1.0 - smoothstep(0.18, 0.35, metalnessFactor));

// 3. Confident champagne-bronze metal: high metallic or warm metallic trim
float highMetal = smoothstep(0.44, 0.68, metalnessFactor);
float warmTrim = smoothstep(0.06, 0.14, diffuseColor.r - diffuseColor.b)
  * smoothstep(0.24, 0.34, atlasLum) * (1.0 - smoothstep(0.52, 0.66, atlasLum))
  * smoothstep(0.22, 0.38, metalnessFactor);
float bronzeMask = max(highMetal, warmTrim) * nonGreen;

if (glassMask > 0.005) {
  vec3 gBase = sampleTriplanar(uGlassBase, vTowerWP, triW, 0.55);
  float gRough = sampleTriplanar(uGlassRough, vTowerWP, triW, 0.55).g;
  vec3 navyGlass = gBase * vec3(0.42, 0.58, 0.88);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, navyGlass, 0.34), glassMask);
  roughnessFactor = mix(roughnessFactor, mix(0.08, 0.22, gRough), glassMask);
  metalnessFactor = mix(metalnessFactor, 0.18, glassMask);
}

if (ivoryMask > 0.005) {
  vec3 iDiff = sampleTriplanar(uIvoryDiff, vTowerWP, triW, 0.85);
  float iRough = sampleTriplanar(uIvoryRough, vTowerWP, triW, 0.85).g;
  vec3 warmIvory = iDiff * vec3(1.02, 0.99, 0.95);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, warmIvory, 0.28), ivoryMask);
  roughnessFactor = mix(roughnessFactor, mix(0.64, 0.82, iRough), ivoryMask);
}

if (bronzeMask > 0.005) {
  vec3 bBase = sampleTriplanar(uBronzeBase, vTowerWP, triW, 1.25);
  float bRough = sampleTriplanar(uBronzeRough, vTowerWP, triW, 1.25).g;
  vec3 champagneBronze = bBase * vec3(0.90, 0.82, 0.70);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, champagneBronze, 0.36), bronzeMask);
  roughnessFactor = mix(roughnessFactor, mix(0.28, 0.44, bRough), bronzeMask);
  metalnessFactor = mix(metalnessFactor, 0.78, bronzeMask);
}`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
if (glassMask > 0.005 || bronzeMask > 0.005) {
  vec3 gN = sampleTriplanar(uGlassNorm, vTowerWP, triW, 0.55) * 2.0 - 1.0;
  vec3 bN = sampleTriplanar(uBronzeNorm, vTowerWP, triW, 1.25) * 2.0 - 1.0;
  vec3 localDetail = gN * (glassMask * 0.14) + bN * (bronzeMask * 0.12);
  vec3 viewDetail = (viewMatrix * vec4(localDetail, 0.0)).xyz;
  normal = normalize(normal + viewDetail);
}`,
        )
    }
  }
  material.customProgramCacheKey = () => (pbr ? 'tower-ghost-pbr-v1' : 'tower-ghost-near-v1')
  material.needsUpdate = true
}

interface TowerModelProps {
  modelUrl: string
  prefersReducedMotion: boolean
  shadows: boolean
  isMobile?: boolean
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
  isMobile = false,
  onMeshesReady,
  onModelLoaded,
  towerCenterRef,
  ghostUniforms,
}: TowerModelProps) {
  const { gl } = useThree()
  const groupRef = useRef<THREE.Group>(null)
  const { scene } = useGLTF(modelUrl, THREE_CONFIG.compression.dracoDecoderPath)

  const pbrUniforms = useMemo<TowerPbrUniforms | undefined>(() => {
    if (isMobile) return undefined
    const maxAnisotropy = Math.max(1, gl.capabilities.getMaxAnisotropy())
    const loader = new THREE.TextureLoader()
    const loadMap = (url: string, isColor: boolean) => {
      const tex = loader.load(url)
      tex.wrapS = THREE.RepeatWrapping
      tex.wrapT = THREE.RepeatWrapping
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
      tex.anisotropy = maxAnisotropy
      return tex
    }
    return {
      uGlassBase: { value: loadMap('/textures/glass/daylight-blue-grey-office-curtain-wall_BaseColor.png', true) },
      uGlassRough: { value: loadMap('/textures/glass/daylight-blue-grey-office-curtain-wall_Roughness.png', false) },
      uGlassNorm: { value: loadMap('/textures/glass/daylight-blue-grey-office-curtain-wall_NormalGL.png', false) },
      uIvoryDiff: { value: loadMap('/textures/ivory/textures/beige_wall_001_diff_2k.jpg', true) },
      uIvoryRough: { value: loadMap('/textures/ivory/textures/beige_wall_001_rough_2k.jpg', false) },
      uBronzeBase: { value: loadMap('/textures/bronze/satin-brushed-champagne-brass-hardware_BaseColor.png', true) },
      uBronzeRough: { value: loadMap('/textures/bronze/satin-brushed-champagne-brass-hardware_Roughness.png', false) },
      uBronzeNorm: { value: loadMap('/textures/bronze/satin-brushed-champagne-brass-hardware_NormalGL.png', false) },
    }
  }, [isMobile, gl])

  useEffect(() => {
    if (!pbrUniforms) return
    return () => {
      Object.values(pbrUniforms).forEach((u) => {
        u.value.dispose()
      })
    }
  }, [pbrUniforms])

  // Compute centering & uniform scale while preserving all separate mesh objects and names
  const { scale, offset, centerY, meshMap, triangleCount, texturePromises } = useMemo(() => {
    const maxAnisotropy = isMobile ? 8 : Math.max(1, gl.capabilities.getMaxAnisotropy())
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
          mat.envMapIntensity = isMobile ? 1.15 : 0.95
          mat.side = THREE.FrontSide
          const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap]
          for (const tex of maps) {
            if (!tex) continue
            tex.anisotropy = maxAnisotropy
            tex.needsUpdate = true
            const img = tex.image as HTMLImageElement | ImageBitmap | undefined
            if (img && 'decode' in img && typeof img.decode === 'function') {
              texturePromises.push(img.decode().catch(() => {}))
            }
          }
          if (ghostUniforms) patchTowerGhostMaterial(mat, ghostUniforms, pbrUniforms)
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
  }, [scene, shadows, isMobile, gl, ghostUniforms, pbrUniforms])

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
