import { useMemo, useRef } from 'react'
import * as THREE from 'three'

interface TowerPlaceholderProps {
  prefersReducedMotion: boolean
}

// Organic asymmetric floor plan via harmonic super-ellipse modulation
function createOrganicFloorShape(rx: number, rz: number, skewX = 0, skewZ = 0): THREE.Shape {
  const shape = new THREE.Shape()
  const N = 48
  for (let i = 0; i <= N; i++) {
    const θ = (i / N) * Math.PI * 2
    const mod =
      1 +
      0.17 * Math.cos(θ * 2 - 0.5) +
      0.08 * Math.sin(θ * 3 + 0.3) +
      0.04 * Math.cos(θ * 5 + 1.1)
    const x = Math.cos(θ) * rx * mod + Math.sin(θ) * skewX
    const y = Math.sin(θ) * rz * mod + Math.cos(θ) * skewZ
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

// Wide architectural ribbon band along a Catmull-Rom spline.
// Width direction = tangent × worldUp, creating ribbons that sweep around the facade.
function createRibbonGeo(pts: THREE.Vector3[], width: number, segments = 56): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
  const worldUp = new THREE.Vector3(0, 1, 0)
  const fallback = new THREE.Vector3(1, 0, 0)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const pt = curve.getPoint(t)
    const tangent = curve.getTangentAt(t).normalize()
    const binormal = new THREE.Vector3().crossVectors(tangent, worldUp).normalize()
    if (binormal.lengthSq() < 0.001) binormal.copy(fallback)

    const h = width * 0.5
    pos.push(pt.x - binormal.x * h, pt.y - binormal.y * h, pt.z - binormal.z * h)
    pos.push(pt.x + binormal.x * h, pt.y + binormal.y * h, pt.z + binormal.z * h)
    uv.push(0, t, 1, t)
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/**
 * Procedural architectural massing study for AURELIA RESIDENCES.
 *
 * Renders two organic interconnected towers with:
 * - Wide flowing ivory facade ribbon bands (not thin wires)
 * - Cantilevered asymmetric limestone floor plates
 * - Champagne-metal vertical spine fins
 * - Sculptural asymmetric crown
 * - Skybridge with mullion grid
 * - Three-level landscaped podium with trees and water feature
 */
export function TowerPlaceholder(_props: TowerPlaceholderProps) {
  const groupRef = useRef<THREE.Group>(null)

  const mats = useMemo(() => {
    const ivory = new THREE.MeshStandardMaterial({ color: '#f4ede2', roughness: 0.55, metalness: 0.04 })
    const warmStone = new THREE.MeshStandardMaterial({ color: '#e3d9cc', roughness: 0.70, metalness: 0.03 })
    const champagne = new THREE.MeshStandardMaterial({ color: '#c09a68', roughness: 0.22, metalness: 0.88 })
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#dfe8e5',
      roughness: 0.08,
      metalness: 0.06,
      transmission: 0.52,
      transparent: true,
      opacity: 0.72,
      ior: 1.45,
    })
    const ivoryRibbon = new THREE.MeshStandardMaterial({
      color: '#f0e8da',
      roughness: 0.52,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
    const champagneRibbon = new THREE.MeshStandardMaterial({
      color: '#c4a06a',
      roughness: 0.28,
      metalness: 0.82,
      side: THREE.DoubleSide,
    })
    const landscape = new THREE.MeshStandardMaterial({ color: '#bfc7b2', roughness: 0.88, metalness: 0.0 })
    const water = new THREE.MeshStandardMaterial({ color: '#c8d4d2', roughness: 0.12, metalness: 0.42 })
    const foliage = new THREE.MeshStandardMaterial({ color: '#8fa882', roughness: 0.80, metalness: 0.0 })
    return { ivory, warmStone, champagne, glass, ivoryRibbon, champagneRibbon, landscape, water, foliage }
  }, [])

  const geos = useMemo(() => {
    // Shared floor plate base shapes (geometry is reused across all tiers via transforms)
    const primaryFloor = new THREE.ExtrudeGeometry(
      createOrganicFloorShape(1.12, 0.88, 0.14, 0.05),
      { depth: 0.06, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.016, bevelSegments: 2, curveSegments: 24 },
    )
    primaryFloor.rotateX(Math.PI / 2)

    const secondaryFloor = new THREE.ExtrudeGeometry(
      createOrganicFloorShape(0.80, 0.68, -0.08, 0.04),
      { depth: 0.055, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.013, bevelSegments: 2, curveSegments: 20 },
    )
    secondaryFloor.rotateX(Math.PI / 2)

    // Three-level stepped organic podium
    const podiumBase = new THREE.ExtrudeGeometry(
      createOrganicFloorShape(3.55, 2.72, 0.22, 0.08),
      { depth: 0.28, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.04, bevelSegments: 2, curveSegments: 28 },
    )
    podiumBase.rotateX(Math.PI / 2)

    const podiumMid = new THREE.ExtrudeGeometry(
      createOrganicFloorShape(2.85, 2.18, 0.16, 0.06),
      { depth: 0.25, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.032, bevelSegments: 2, curveSegments: 24 },
    )
    podiumMid.rotateX(Math.PI / 2)

    const podiumTop = new THREE.ExtrudeGeometry(
      createOrganicFloorShape(2.1, 1.65, 0.12, 0.04),
      { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.026, bevelSegments: 2, curveSegments: 20 },
    )
    podiumTop.rotateX(Math.PI / 2)

    // ── Wide Architectural Facade Ribbon Bands ──
    // These are the defining visual feature: sweeping ivory bands that wind
    // around the tower faces. Width ~0.5–0.65 units (10× wider than thin tubes).

    // Ribbon A: sweeps from lower-right of primary tower up to crown area (ivory)
    const ribbonA = createRibbonGeo(
      [
        new THREE.Vector3(0.72, 1.0, 0.75),
        new THREE.Vector3(0.42, 2.6, 1.08),
        new THREE.Vector3(-0.28, 4.3, 1.0),
        new THREE.Vector3(-0.88, 6.1, 0.38),
        new THREE.Vector3(-0.68, 7.6, -0.22),
      ],
      0.62,
      60,
    )

    // Ribbon B: opposite face of primary tower, sweeps lower-left to upper-right (champagne)
    const ribbonB = createRibbonGeo(
      [
        new THREE.Vector3(-1.38, 1.8, -0.65),
        new THREE.Vector3(-1.0, 3.4, -1.0),
        new THREE.Vector3(-0.2, 5.2, -0.9),
        new THREE.Vector3(0.3, 7.0, -0.3),
      ],
      0.52,
      52,
    )

    // Ribbon C: sweeps around the secondary tower (ivory)
    const ribbonC = createRibbonGeo(
      [
        new THREE.Vector3(1.75, 1.0, 1.1),
        new THREE.Vector3(1.5, 2.2, 1.3),
        new THREE.Vector3(0.95, 3.5, 1.0),
        new THREE.Vector3(0.6, 4.6, 0.5),
      ],
      0.45,
      44,
    )

    // Ribbon D: horizontal connecting band linking both towers (ivory)
    const ribbonD = createRibbonGeo(
      [
        new THREE.Vector3(-0.1, 3.0, 0.1),
        new THREE.Vector3(0.42, 3.3, 0.28),
        new THREE.Vector3(0.9, 3.0, 0.5),
      ],
      0.42,
      32,
    )

    return { primaryFloor, secondaryFloor, podiumBase, podiumMid, podiumTop, ribbonA, ribbonB, ribbonC, ribbonD }
  }, [])

  // 28 primary tower tiers with gently twisted, cantilevered floor plates
  const primaryTiers = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const t = i / 27
        const taper = 1.0 - t * 0.26 + 0.06 * Math.sin(t * Math.PI)
        const rotY = t * 0.38 + 0.04 * Math.sin(t * Math.PI * 2.4)
        const offsetX = Math.sin(t * Math.PI * 1.7 + 0.3) * 0.13
        const offsetZ = Math.cos(t * Math.PI * 1.4) * 0.09
        return { y: 0.85 + i * 0.267, taper, rotY, offsetX, offsetZ }
      }),
    [],
  )

  // 16 secondary tower tiers
  const secondaryTiers = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const t = i / 15
        const taper = 1.0 - t * 0.20 + 0.04 * Math.sin(t * Math.PI)
        const rotY = -t * 0.26 + 0.03 * Math.cos(t * Math.PI * 2)
        const offsetX = Math.cos(t * Math.PI * 1.3 + 0.2) * 0.09
        return { y: 0.85 + i * 0.26, taper, rotY, offsetX }
      }),
    [],
  )

  // Crown fin definitions
  const crownFins: Array<{
    pos: [number, number, number]
    sz: [number, number, number]
    rot: [number, number, number]
  }> = useMemo(
    () => [
      { pos: [-0.38, 0.55, 0.0], sz: [0.09, 1.08, 0.72], rot: [0, 0.0, 0.12] },
      { pos: [-0.18, 0.72, 0.08], sz: [0.08, 1.38, 0.86], rot: [0, 0.1, 0.07] },
      { pos: [0.0, 0.82, 0.12], sz: [0.085, 1.65, 0.95], rot: [0, 0.2, 0.0] },
      { pos: [0.18, 0.72, 0.1], sz: [0.082, 1.38, 0.82], rot: [0, 0.3, -0.07] },
      { pos: [0.36, 0.52, 0.06], sz: [0.08, 0.98, 0.65], rot: [0, 0.4, -0.14] },
    ],
    [],
  )

  // Podium trees (position, height scale)
  const treePositions: [number, number, number][] = useMemo(
    () => [
      [-1.8, 0.62, 0.9],
      [-1.5, 0.62, -0.6],
      [1.6, 0.62, -0.5],
      [-0.4, 0.62, -1.6],
      [0.8, 0.62, 1.4],
      [-2.2, 0.62, 0.0],
    ],
    [],
  )

  // Champagne fins for primary tower
  const primaryFinAngles = useMemo(() => [0.22, 1.42, 2.78, 4.12, 5.46], [])
  // Champagne fins for secondary tower
  const secondaryFinAngles = useMemo(() => [0.48, 2.18, 4.18], [])

  // Skybridge mullion X positions
  const bridgeMullions = useMemo(() => [-0.4, -0.13, 0.13, 0.4], [])

  return (
    <group ref={groupRef} position={[0, -0.6, 0]}>

      {/* ── Three-Level Landscaped Podium ── */}
      <group>
        <mesh position={[0, 0.30, 0]} geometry={geos.podiumBase} material={mats.warmStone} receiveShadow />
        <mesh position={[-0.12, 0.56, 0.08]} geometry={geos.podiumMid} material={mats.ivory} receiveShadow />
        <mesh position={[-0.18, 0.80, 0.1]} geometry={geos.podiumTop} material={mats.ivory} receiveShadow />

        {/* Landscaped terrace surface */}
        <mesh position={[-0.18, 1.025, 0.1]} material={mats.landscape} receiveShadow>
          <cylinderGeometry args={[2.0, 2.1, 0.03, 36]} />
        </mesh>

        {/* Reflective water feature */}
        <mesh position={[1.52, 0.60, 1.0]} material={mats.water}>
          <cylinderGeometry args={[0.88, 0.88, 0.025, 32]} />
        </mesh>

        {/* Trees: green foliage sphere + limestone trunk */}
        {treePositions.map((treePos, i) => (
          <group key={`tree-${i}`} position={treePos}>
            <mesh material={mats.foliage} castShadow>
              <sphereGeometry args={[0.14, 10, 8]} />
            </mesh>
            <mesh position={[0, -0.18, 0]} material={mats.warmStone}>
              <cylinderGeometry args={[0.025, 0.028, 0.35, 8]} />
            </mesh>
          </group>
        ))}

        {/* Champagne-metal arrival canopy */}
        <mesh position={[-2.1, 0.86, 1.6]} rotation={[0, 0.42, 0]} material={mats.champagne}>
          <boxGeometry args={[1.42, 0.03, 0.78]} />
        </mesh>
        <mesh position={[-2.42, 0.72, 1.62]} material={mats.champagne}>
          <cylinderGeometry args={[0.016, 0.016, 0.28, 8]} />
        </mesh>
        <mesh position={[-1.78, 0.72, 1.58]} material={mats.champagne}>
          <cylinderGeometry args={[0.016, 0.016, 0.28, 8]} />
        </mesh>
      </group>

      {/* ── Primary Sculptural Tower (West Spire) ── */}
      <group position={[-0.42, 0, -0.12]}>
        {/* Tapered glass curtain wall core */}
        <mesh position={[0, 4.4, 0]} material={mats.glass} castShadow>
          <cylinderGeometry args={[0.68, 1.02, 7.1, 36]} />
        </mesh>

        {/* 28 cantilevered asymmetric limestone floor plates */}
        {primaryTiers.map((tier, i) => (
          <mesh
            key={`pf-${i}`}
            name={`Tower_A_Floor_${String(i + 1).padStart(2, '0')}`}
            position={[tier.offsetX, tier.y, tier.offsetZ]}
            rotation={[0, tier.rotY, 0]}
            scale={[tier.taper, 1, tier.taper]}
            geometry={geos.primaryFloor}
            material={mats.ivory}
            castShadow
            receiveShadow
          />
        ))}

        {/* Champagne-metal vertical spine fins */}
        {primaryFinAngles.map((angle, i) => (
          <mesh
            key={`pfin-${i}`}
            position={[Math.cos(angle) * 0.96, 4.2, Math.sin(angle) * 0.82]}
            rotation={[0, -angle, 0]}
            material={mats.champagne}
            castShadow
          >
            <boxGeometry args={[0.025, 6.6, 0.082]} />
          </mesh>
        ))}

        {/* ── Sculptural Crown ── */}
        <group position={[0.06, 7.65, 0.04]}>
          {crownFins.map((fin, i) => (
            <mesh
              key={`crown-fin-${i}`}
              position={fin.pos}
              rotation={fin.rot}
              material={mats.ivory}
              castShadow
            >
              <boxGeometry args={fin.sz} />
            </mesh>
          ))}
          {/* Champagne crown crest arc ring */}
          <mesh position={[0, 1.25, 0.06]} rotation={[Math.PI / 2 - 0.18, 0.15, 0]} material={mats.champagne}>
            <torusGeometry args={[0.52, 0.022, 10, 48]} />
          </mesh>
          {/* Slender crown spire needle */}
          <mesh position={[0.04, 1.85, 0.08]} material={mats.champagne} castShadow>
            <cylinderGeometry args={[0.010, 0.048, 1.12, 10]} />
          </mesh>
        </group>
      </group>

      {/* ── Secondary Tower (East Wing) ── */}
      <group position={[0.95, 0, 0.42]}>
        {/* Glass curtain wall core */}
        <mesh position={[0, 2.9, 0]} material={mats.glass} castShadow>
          <cylinderGeometry args={[0.52, 0.72, 4.1, 28]} />
        </mesh>

        {/* 16 limestone floor plates */}
        {secondaryTiers.map((tier, i) => (
          <mesh
            key={`sf-${i}`}
            name={`Tower_B_Floor_${String(i + 1).padStart(2, '0')}`}
            position={[tier.offsetX, tier.y, 0]}
            rotation={[0, tier.rotY, 0]}
            scale={[tier.taper, 1, tier.taper]}
            geometry={geos.secondaryFloor}
            material={mats.ivory}
            castShadow
            receiveShadow
          />
        ))}

        {/* Secondary wing champagne vertical fins */}
        {secondaryFinAngles.map((angle, i) => (
          <mesh
            key={`sfin-${i}`}
            position={[Math.cos(angle) * 0.72, 2.9, Math.sin(angle) * 0.60]}
            rotation={[0, -angle, 0]}
            material={mats.champagne}
          >
            <boxGeometry args={[0.020, 4.15, 0.068]} />
          </mesh>
        ))}

        {/* Secondary tower crown crest + fin */}
        <mesh position={[0, 4.72, 0]} rotation={[0.09, 0.28, -0.1]} material={mats.champagne}>
          <torusGeometry args={[0.54, 0.019, 10, 36]} />
        </mesh>
        <mesh position={[0.08, 4.88, 0.04]} material={mats.ivory} castShadow>
          <boxGeometry args={[0.07, 0.72, 0.52]} />
        </mesh>
      </group>

      {/* ── Skybridge Atrium (connects both towers at mid-height) ── */}
      <group position={[0.28, 3.1, 0.18]} rotation={[0, -0.35, 0]}>
        {/* Main glass bridge body */}
        <mesh material={mats.glass}>
          <boxGeometry args={[1.22, 0.44, 0.52]} />
        </mesh>
        {/* Top champagne metal coping band */}
        <mesh position={[0, 0.24, 0]} material={mats.champagne}>
          <boxGeometry args={[1.28, 0.04, 0.58]} />
        </mesh>
        {/* Bottom champagne metal sill */}
        <mesh position={[0, -0.24, 0]} material={mats.champagne}>
          <boxGeometry args={[1.28, 0.04, 0.58]} />
        </mesh>
        {/* Vertical mullions */}
        {bridgeMullions.map((x, i) => (
          <mesh key={`mull-${i}`} position={[x, 0, 0]} material={mats.champagne}>
            <boxGeometry args={[0.016, 0.44, 0.52]} />
          </mesh>
        ))}
      </group>

      {/* ── Wide Architectural Facade Ribbon Bands ──
            THE key feature: broad flowing ivory bands that sweep around the towers.
            Created as custom ribbon BufferGeometry — 0.42–0.62 units wide.           */}
      {/* Primary tower main sweep (ivory limestone) */}
      <mesh geometry={geos.ribbonA} material={mats.ivoryRibbon} castShadow />
      {/* Primary tower opposite-face sweep (champagne accent) */}
      <mesh geometry={geos.ribbonB} material={mats.champagneRibbon} />
      {/* Secondary tower wrap (ivory) */}
      <mesh geometry={geos.ribbonC} material={mats.ivoryRibbon} castShadow />
      {/* Inter-tower connecting band (ivory) */}
      <mesh geometry={geos.ribbonD} material={mats.ivoryRibbon} />
    </group>
  )
}
