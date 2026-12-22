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
    /** Early dusk sky & background crossfade (disabled: keep Champagne Ivory & Beige) */
    earlyDusk: { enabled: false, start: 0.4, end: 0.5, exitStart: 0.9, exitEnd: 0.99 },
    /** Shell fade from opaque to dim dusk ghost (u = 0.52..0.64) and out (0.78..0.88) */
    reveal: { start: 0.5, end: 0.64 } satisfies WindowRange,
    /** World grade from ivory daylight to dusk */
    dusk: { start: 0.4, end: 0.5 } satisfies WindowRange,
    /** Interior lights come up by arrival frame */
    interiorLights: { start: 0.48, end: 0.58 } satisfies WindowRange,
    /** Ghost tower fades completely out so only the furnished floor remains for the plan view */
    engulf: { start: 0.78, end: 0.88 } satisfies WindowRange,
  },

  /** Terrace reveal shell fade (Step 3 + Fix 2 near/facade-plane fade) */
  shellFade: {
    fadeInStart: 0.52,
    fadeInEnd: 0.64,
    fadeOutStart: 0.78,
    fadeOutEnd: 0.88,
    ghostOpacity: 0.15,
    duskTintColor: '#1B2A66',
    duskTintAmount: 0,
    nearFadeStart: 1.8,
    nearFadeEnd: 0.9,
    facadePlaneZ: 0.5,
    floorBandHalfH: 0.45,
    floorMargin: 0.4,
  },

  /** Balcony-to-living-room walk route (Step 2) */
  entryRoute: {
    gapCenterX: -1.52,
    eyeLocalY: 0.58,
    balconyZ: 2.25,
    insideZ: 0.35,
    arrivalU: 0.6,
    insideU: 0.78,
  },

  /** Threshold lighting adaptation & optional light haze (Step 5) */
  thresholdLighting: {
    exteriorDimFactor: 0.82,
    maxExposureBoost: 1.06,
    hazeColor: '#EDE6DA',
    hazeDensity: 0,
  },

  flyIn: {
    cameraNear: 0.05,
    cameraFar: 70,
    captionFadeInStart: 0.28,
    captionFadeInEnd: 0.33,
    captionFadeOutStart: 0.36,
    captionFadeOutEnd: 0.4,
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
