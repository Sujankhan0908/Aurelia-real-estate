export interface OrbitTargetLimits {
  minPolarDeg: number
  maxPolarDeg: number
  minAzimuth: number
  maxAzimuth: number
}

/**
 * Shared stable-orbit configuration used identically by both the Hero Tower and Floor Plan stages.
 */
export const STABLE_ORBIT_CONFIG = {
  enablePan: false,
  enableZoom: false,
  enableDamping: true,
  dampingFactor: 0.08,
  rotateSpeed: 0.5,
  autoRotate: false,
  /** Damped blend duration (seconds) back to scripted camera once scroll moves after drag release */
  blendDurationSec: 0.6,
  /** Hover / pin / readout fade timings around drag */
  dragFadeOutSec: 0.15,
  dragSettleDelaySec: 0.25,
  dragFadeInSec: 0.2,
  /** Minimum pointer travel (px) to treat interaction as a drag rather than a click */
  dragClickThresholdPx: 6,
  /** Minimum clearance from model bounding center when clamping interior orbit offsets */
  orbitClearance: 0.45,
  tower: {
    minPolarDeg: 70,
    maxPolarDeg: 95,
    minAzimuth: -Infinity,
    maxAzimuth: Infinity,
  } satisfies OrbitTargetLimits,
  floor: {
    minPolarDeg: 45,
    maxPolarDeg: 70,
    minAzimuth: -Infinity,
    maxAzimuth: Infinity,
  } satisfies OrbitTargetLimits,
} as const
