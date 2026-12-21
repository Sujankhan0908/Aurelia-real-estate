// The single owner of everything that changes during the film: camera, FOV, view offset,
// lighting grade, facade dissolve, interior visibility and sky. The tower mesh is never touched.
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { ENTER_FLOOR_CONFIG } from '../config/scenes'
import { FILM_TRANSITION_CONFIG } from '../config/stage'
import { THREE_CONFIG, type EnterSequenceState } from '../config/three'
import { useStableOrbit, type OrbitStageKind } from '../hooks/useStableOrbit'
import type { DissolveUniforms } from './dissolve'
import {
  FilmRig,
  INTERIOR,
  clamp01,
  createPose,
  floorToWorldY,
  interiorGroupY,
  samplePhases,
  type FilmPhases,
} from './film'

export interface FilmLightRefs {
  key: MutableRefObject<THREE.DirectionalLight | null>
  rim: MutableRefObject<THREE.DirectionalLight | null>
  ambient: MutableRefObject<THREE.AmbientLight | null>
  hemi: MutableRefObject<THREE.HemisphereLight | null>
  intA: MutableRefObject<THREE.DirectionalLight | null>
  intB: MutableRefObject<THREE.DirectionalLight | null>
}

interface FilmDirectorProps {
  enterSequenceRef?: MutableRefObject<EnterSequenceState>
  /** Plan -> Great Room push progress (0..1) */
  floorProgressRef?: MutableRefObject<number>
  pausedRef?: MutableRefObject<boolean>
  invalidateRef?: MutableRefObject<(() => void) | null>
  isMobile: boolean
  prefersReducedMotion: boolean
  isUserDraggingRef: MutableRefObject<boolean>
  isFloorDraggingRef: MutableRefObject<boolean>
  suppressFactorRef: MutableRefObject<number>
  lights: FilmLightRefs
  dissolve: DissolveUniforms
  towerGroupRef: MutableRefObject<THREE.Group | null>
  interiorGroupRef: MutableRefObject<THREE.Group | null>
  skyGroupRef: MutableRefObject<THREE.Group | null>
  skyUniformsRef: MutableRefObject<{ uOpacity: { value: number } } | null>
  boundingRadiusRef: MutableRefObject<number>
  floorCenterRef: MutableRefObject<THREE.Vector3>
  towerCenterRef: MutableRefObject<THREE.Vector3>
}

interface DebugOverride {
  u?: number
  post?: number
}

const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

export function FilmDirector({
  enterSequenceRef,
  floorProgressRef,
  pausedRef,
  invalidateRef,
  isMobile,
  prefersReducedMotion,
  isUserDraggingRef,
  isFloorDraggingRef,
  suppressFactorRef,
  lights,
  dissolve,
  towerGroupRef,
  interiorGroupRef,
  skyGroupRef,
  skyUniformsRef,
  boundingRadiusRef,
  floorCenterRef,
  towerCenterRef,
}: FilmDirectorProps) {
  const { camera, size, scene, invalidate } = useThree()
  const orbit = useStableOrbit({
    prefersReducedMotion,
    isUserDraggingRef,
    isFloorDraggingRef,
    suppressFactorRef,
  })
  const s = useMemo(
    () => ({
      rig: null as FilmRig | null,
      sig: '',
      pose: createPose(),
      phases: { reveal: 0, engulf: 0, dusk: 0, interior: 0 } as FilmPhases,
      q: new THREE.Quaternion(),
      dir: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      camRight: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      sU: 0,
      sPost: 0,
      fy: 0,
      init: false,
      wasPaused: false,
      lastOffX: 1e9,
      lastOffY: 1e9,
      pivotWorld: new THREE.Vector3(),
    }),
    [],
  )

  // Expose synchronous invalidate handle & wake demand frameloop on scroll/resize
  useEffect(() => {
    if (invalidateRef) invalidateRef.current = invalidate
    const wake = () => invalidate()
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', wake, { passive: true })
    return () => {
      if (invalidateRef && invalidateRef.current === invalidate) invalidateRef.current = null
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', wake)
    }
  }, [invalidate, invalidateRef])

  useEffect(() => {
    return () => {
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.clearViewOffset()
        camera.updateProjectionMatrix()
      }
    }
  }, [camera])

  useFrame((_, rawDelta) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    if (pausedRef?.current) {
      s.wasPaused = true
      return
    }
    const dt = Number.isFinite(rawDelta) ? Math.min(Math.max(rawDelta, 0), 0.05) : 0.016
    const seq = enterSequenceRef?.current
    let u = seq && Number.isFinite(seq.u) ? clamp01(seq.u) : 0
    let post = floorProgressRef ? clamp01(floorProgressRef.current) : 0
    const floor = seq && Number.isFinite(seq.floor) ? seq.floor : THREE_CONFIG.towerFloors.featured
    if (import.meta.env.DEV) {
      const o = (window as unknown as { __film?: DebugOverride }).__film
      if (o?.u !== undefined) u = o.u
      if (o?.post !== undefined) post = o.post
    }

    // Single smoothing source (ScrollTrigger scrub 0.8); snap immediately on init or wake from pause
    const wokeFromPause = s.wasPaused
    if (!s.init || wokeFromPause) {
      if (wokeFromPause && ENTER_FLOOR_CONFIG.enterDebug) {
        console.warn('[FilmDirector] Snapped damped state on wake-up', { u, post })
      }
      s.wasPaused = false
      s.sU = u
      s.sPost = post
      s.fy = floorToWorldY(floor)
    } else {
      const k = damp(ENTER_FLOOR_CONFIG.cameraDamp, dt)
      s.sU += (u - s.sU) * k
      s.sPost += (post - s.sPost) * k
      if (Math.abs(u - s.sU) < 1e-5) s.sU = u
      if (Math.abs(post - s.sPost) < 1e-5) s.sPost = post
      s.fy += (floorToWorldY(floor) - s.fy) * k
    }

    const aspect = size.width / Math.max(size.height, 1)
    const radius = Number.isFinite(boundingRadiusRef.current) ? boundingRadiusRef.current : 3.35
    const sig = `${s.fy.toFixed(3)}|${aspect.toFixed(2)}|${isMobile}|${radius.toFixed(2)}`
    if (!s.rig || sig !== s.sig) {
      s.sig = sig
      s.rig = new FilmRig({ fy: s.fy, aspect, isMobile, floorRadius: radius })
    }

    const w = s.sU + s.sPost
    const pose = s.pose
    s.rig.sample(w, pose)
    s.rig.orientation(pose, s.q)

    // Keep demand frameloop alive while light jitter-damp settles
    if (Math.abs(u - s.sU) > 1e-4 || Math.abs(post - s.sPost) > 1e-4) {
      invalidate()
    }

    const stageKind: OrbitStageKind | null =
      u <= 0.02 ? 'tower' : u >= 0.99 && post <= 0.35 ? 'floor' : null
    if (stageKind === 'tower') {
      s.pivotWorld.copy(towerCenterRef.current)
    } else if (stageKind === 'floor') {
      s.pivotWorld.set(0, interiorGroupY(s.fy) + floorCenterRef.current.y * INTERIOR.scale, 0)
    }

    const orbitRes = orbit.step({
      dt,
      scrollW: w,
      stageKind,
      pivotWorld: s.pivotWorld,
      scriptedPos: pose.position,
      scriptedQuat: s.q,
      camera,
    })

    if (orbitRes.owner === 'director') {
      camera.position.copy(orbitRes.blendedPos)
      camera.quaternion.copy(orbitRes.blendedQuat)
    }

    if (Math.abs(camera.fov - pose.fov) > 0.01 || s.lastOffX !== pose.offsetX || s.lastOffY !== pose.offsetY || !s.init) {
      camera.fov = pose.fov
      if (Math.abs(pose.offsetX) > 0.0005 || Math.abs(pose.offsetY) > 0.0005) {
        camera.setViewOffset(
          size.width,
          size.height,
          size.width * pose.offsetX,
          size.height * pose.offsetY,
          size.width,
          size.height,
        )
      } else {
        camera.clearViewOffset()
      }
      s.lastOffX = pose.offsetX
      s.lastOffY = pose.offsetY
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    s.init = true

    // Phases & group visibility are a pure function of CURRENT target u (never damped state)
    const ph = samplePhases(u, s.phases)
    const lightScale = THREE.MathUtils.lerp(1, 0.38, ph.dusk)
    s.dir.set(0, 0, -1).applyQuaternion(camera.quaternion)
    s.camRight.crossVectors(s.up, s.dir).normalize()
    s.camUp.crossVectors(s.dir, s.camRight).normalize()
    // camera-relative key & rim lights (every side of the tower reads richly lit)
    const focus = s.pose.target
    if (lights.key.current) {
      lights.key.current.position
        .copy(focus)
        .addScaledVector(s.camRight, -12)
        .addScaledVector(s.up, 11)
        .addScaledVector(s.dir, -10)
      lights.key.current.intensity = 2.1 * lightScale
    }
    if (lights.rim.current) {
      lights.rim.current.position
        .copy(focus)
        .addScaledVector(s.camRight, 11)
        .addScaledVector(s.up, 5)
        .addScaledVector(s.dir, 9)
      lights.rim.current.intensity = 1.35 * lightScale
    }
    if (lights.ambient.current) lights.ambient.current.intensity = 0.28 * lightScale + 0.1 * ph.interior
    if (lights.hemi.current) lights.hemi.current.intensity = 0.45 * lightScale + 0.1 * ph.interior
    if (lights.intA.current) lights.intA.current.intensity = 1.65 * ph.interior
    if (lights.intB.current) lights.intB.current.intensity = 1.15 * ph.interior
    scene.environmentIntensity = THREE.MathUtils.lerp(1, 0.6, ph.dusk)

    // Facade dissolve around the selected residence
    const du = dissolve
    const on = ph.reveal > 0.001 && ph.engulf < 0.999
    du.uDissolveOn.value = on ? 1 : 0
    du.uDissolveCenter.value.set(0, s.fy, 0.4)
    const e = Math.pow(ph.engulf, 1.5)
    du.uDissolveRadii.value.set(
      THREE.MathUtils.lerp(3.0 * ph.reveal, 14, e),
      THREE.MathUtils.lerp(0.55 * ph.reveal, 14, e),
      THREE.MathUtils.lerp(2.7 * ph.reveal, 14, e),
    )
    du.uDissolveGlow.value = 1.6 * (1 - ph.engulf)
    if (towerGroupRef.current) towerGroupRef.current.visible = ph.engulf < 0.999

    // Interior is always positioned inside the tower at the selected floor
    const ig = interiorGroupRef.current
    if (ig) {
      ig.visible = ph.reveal > 0.001 || ph.interior > 0.001
      ig.position.set(0, interiorGroupY(s.fy), 0)
      ig.scale.setScalar(INTERIOR.scale)
    }

    // Dusk sky follows the camera (no parallax), fades in with the grade
    const sg = skyGroupRef.current
    if (sg) {
      sg.visible = ph.dusk > 0.005
      sg.position.copy(camera.position)
    }
    if (skyUniformsRef.current) skyUniformsRef.current.uOpacity.value = ph.dusk
  })

  return <OrbitControls ref={orbit.controlsRef} {...orbit.controlsProps} />
}

/** Dusk gradient dome with horizon lights; opacity driven by the director. */
export function DuskSky({
  groupRef,
  uniformsRef,
}: {
  groupRef: MutableRefObject<THREE.Group | null>
  uniformsRef: MutableRefObject<{ uOpacity: { value: number } } | null>
}) {
  const { shader, starGeo } = useMemo(() => {
    const { skyGradient } = ENTER_FLOOR_CONFIG.insideFloor
    const uniforms = {
      uTop: { value: new THREE.Color(skyGradient.top) },
      uMid: { value: new THREE.Color(skyGradient.mid) },
      uHorizon: { value: new THREE.Color(skyGradient.horizon) },
      uBottom: { value: new THREE.Color(FILM_TRANSITION_CONFIG.floorStageBackground.gradientBottom) },
      uOpacity: { value: 0 },
    }
    const sh = {
      uniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uBottom; uniform float uOpacity;
        varying vec3 vDir;
        void main() {
          float dirY = vDir.y;
          float above = smoothstep(-0.04, 0.06, dirY);
          float h = clamp(dirY * 1.6, 0.0, 1.0);
          vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uTop, smoothstep(0.28, 0.85, h));
          gl_FragColor = vec4(mix(uBottom, sky, above), uOpacity);
          #include <colorspace_fragment>
        }`,
    }
    const count = ENTER_FLOOR_CONFIG.insideFloor.skyGradient.horizonLightsCount
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.21
      const radius = 26 + (i % 5) * 1.2
      positions[i * 3] = Math.cos(angle) * radius
      positions[i * 3 + 1] = -0.3 + ((i * 7) % 10) * 0.18
      positions[i * 3 + 2] = Math.sin(angle) * radius
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { shader: sh, starGeo: geo }
  }, [])

  useEffect(() => {
    uniformsRef.current = shader.uniforms
    return () => {
      uniformsRef.current = null
      starGeo.dispose()
    }
  }, [shader, starGeo, uniformsRef])

  return (
    <group ref={groupRef} visible={false}>
      <mesh renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[34, 32, 20]} />
        <shaderMaterial args={[shader]} side={THREE.BackSide} transparent depthWrite={false} />
      </mesh>
      <points geometry={starGeo} renderOrder={-9} frustumCulled={false}>
        <pointsMaterial color="#F7C97E" size={0.22} sizeAttenuation transparent opacity={0.6} depthWrite={false} />
      </points>
    </group>
  )
}
