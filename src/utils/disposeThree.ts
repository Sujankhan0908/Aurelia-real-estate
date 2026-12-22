import * as THREE from 'three'

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
  'lightMap',
  'specularMap',
] as const

function disposeMaterial(mat: THREE.Material): void {
  const rec = mat as unknown as Record<string, unknown>
  for (const key of TEXTURE_KEYS) {
    const val = rec[key]
    if (val instanceof THREE.Texture) {
      val.dispose()
    }
  }
  mat.dispose()
}

/**
 * Traverses an Object3D subtree and disposes all geometries, materials, and textures
 * to immediately release GPU memory when unmounting a WebGL canvas.
 */
export function disposeObject3DResources(root: THREE.Object3D | null | undefined): void {
  if (!root) return
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose()
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) {
          if (m) disposeMaterial(m)
        }
      } else if (obj.material) {
        disposeMaterial(obj.material)
      }
    }
  })
}
