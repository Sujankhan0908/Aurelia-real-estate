// Editable configuration for the unified cinematic film (tower exterior -> floor interior -> plan).
//
// All values in `windows` are expressed in `u`: the film progress 0..1 that ScrollFilm derives from
// scroll (p / floorToRoomStart). The camera path itself (stations, speeds) lives in
// src/cinematic/film.ts so the choreography has exactly one source of truth.

export interface WindowRange {
  start: number
  end: number
}

export const ENTER_FLOOR_CONFIG = {
  /** Total ScrollTrigger pin length across the unified film */
  totalScrollVh: '+=1200%',
  /** Very light camera jitter-absorption damp (>= 30; ScrollTrigger scrub 0.8 is the single smoothing stage) */
  cameraDamp: 36,
  /** Film progress u threshold below which a clicked floor selection resets back to featured */
  clickResetU: 0.05,

  windows: {
    /** Facade dissolves open around the selected floor (champagne-lit edge) */
    reveal: { start: 0.5, end: 0.7 } satisfies WindowRange,
    /** World grade from ivory daylight to dusk while the camera crosses the glazing line */
    dusk: { start: 0.56, end: 0.8 } satisfies WindowRange,
    /** Interior lights come up as the facade opens */
    interiorLights: { start: 0.52, end: 0.74 } satisfies WindowRange,
    /** Dissolve engulfs the remaining tower so only the furnished floor remains for the plan view */
    engulf: { start: 0.82, end: 0.97 } satisfies WindowRange,
  },

  flyIn: {
    cameraNear: 0.05,
    cameraFar: 70,
    captionFadeInStart: 0.3,
    captionFadeInEnd: 0.36,
    captionFadeOutStart: 0.52,
    captionFadeOutEnd: 0.58,
  },

  /** Interior eye / plan optics */
  insideFloor: {
    eyeFov: 44,
    planFov: 36,
    skyGradient: {
      top: '#0A1678',
      mid: '#23326e',
      horizon: '#D99B5A',
      horizonLightsCount: 38,
    },
  },

  /** Panel & pin reveal thresholds inside u (0..1) */
  riseAndTilt: {
    panelFadeInStart: 0.9,
    panelFadeInEnd: 0.98,
    pinsFadeInStart: 0.95,
  },

  /** Debug flags (off by default) */
  enterDebug: false,
  perfDebug: false,
} as const
