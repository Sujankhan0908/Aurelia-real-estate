import * as THREE from 'three'

export interface DissolveUniforms {
  uDissolveOn: { value: number }
  uDissolveCenter: { value: THREE.Vector3 }
  uDissolveRadii: { value: THREE.Vector3 }
  uDissolveEdge: { value: THREE.Color }
  uDissolveGlow: { value: number }
}

export function createDissolveUniforms(): DissolveUniforms {
  return {
    uDissolveOn: { value: 0 },
    uDissolveCenter: { value: new THREE.Vector3() },
    uDissolveRadii: { value: new THREE.Vector3(1, 1, 1) },
    uDissolveEdge: { value: new THREE.Color('#E9B877') },
    uDissolveGlow: { value: 1.6 },
  }
}

/**
 * Patches a standard material so fragments inside a world-space ellipsoid dissolve away with a
 * noisy, champagne-lit edge. The mesh itself never moves: the facade simply opens around the
 * selected residence, revealing the furnished floor placed inside the tower volume.
 */
export function patchDissolveMaterial(material: THREE.Material, u: DissolveUniforms) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDissolveWP;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvDissolveWP = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vDissolveWP;
uniform float uDissolveOn;
uniform vec3 uDissolveCenter;
uniform vec3 uDissolveRadii;
uniform vec3 uDissolveEdge;
uniform float uDissolveGlow;
float dsHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dsNoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dsHash(i), dsHash(i + vec3(1,0,0)), f.x), mix(dsHash(i + vec3(0,1,0)), dsHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dsHash(i + vec3(0,0,1)), dsHash(i + vec3(1,0,1)), f.x), mix(dsHash(i + vec3(0,1,1)), dsHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float dsD = 9.0;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if (uDissolveOn > 0.5) {
  vec3 dsQ = (vDissolveWP - uDissolveCenter) / max(uDissolveRadii, vec3(0.001));
  float dsN = dsNoise(vDissolveWP * 7.0) * 0.6 + dsNoise(vDissolveWP * 21.0) * 0.4;
  dsD = length(dsQ) + (dsN - 0.5) * 0.11;
  if (dsD < 1.0) discard;
}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uDissolveOn > 0.5) {
  float dsG = 1.0 - smoothstep(0.0, 0.1, dsD - 1.0);
  totalEmissiveRadiance += uDissolveEdge * dsG * dsG * uDissolveGlow;
}`,
      )
  }
  material.customProgramCacheKey = () => 'tower-dissolve-v1'
  material.needsUpdate = true
}
