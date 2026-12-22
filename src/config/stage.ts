import { ENTER_FLOOR_CONFIG } from './scenes'
import type { RoomId } from './three'

export interface FloorCameraKeyframe {
  p: number
  position: [number, number, number]
  target: [number, number, number]
  rotationY: number
}

/**
 * Editable transition, blur, scale, darkening, offset, and timing config for the unified scroll film.
 */
export const FILM_TRANSITION_CONFIG = {
  totalScrollEnd: ENTER_FLOOR_CONFIG.totalScrollVh,
  /** Single scroll smoothing source (ScrollTrigger scrub) */
  scrollSmoothness: 0.8,
  scrub: 0.8,
  /** Balanced viewport margin around the floor oval so it fills the right showcase generously */
  floorFitMargin: 0.07,
  /** Horizontal frustum shift for FloorStage so the 3D diorama clears the left detail column without clipping right */
  floorViewOffsetX: -0.17,
  /** Vertical frustum shift for FloorStage */
  floorViewOffsetY: -0.08,
  /** Isometric-inspired 3D cutaway elevation angle (degrees down) */
  floorCameraAngleDeg: 38,
  /** Slow scroll-driven Y rotation (radians, ~40 deg) across the floor stage */
  floorScrollRotationRad: (40 * Math.PI) / 180,
  /** Champagne Ivory & Beige vertical gradient for the floor stage */
  floorStageBackground: {
    gradientTop: '#FAF7F2',
    gradientBottom: '#EBE3D5',
  },
  /** Stagger delay (ms) between room pins fading in */
  pinStaggerMs: 120,
  /** Screen-space X threshold (NDC) below which pins are hidden so they don't overlap the left panel */
  pinPanelAvoidNdcX: -0.28,
  segments: {
    /** Hero camera dolly (0 -> heroEnd) */
    heroEnd: 0.18,
    /** Short 12% Tower -> Floor transition window */
    towerToFloorStart: 0.16,
    towerFadeOutEnd: 0.23,
    bgFadeStart: 0.19,
    bgFadeEnd: 0.25,
    floorFadeInStart: 0.22,
    towerToFloorEnd: 0.28,
    /** Floor cutaway active window */
    floorEnd: 0.58,
    /** Last 15% of floor stage: zoom/blur dissolve into Great Room */
    floorToRoomStart: 0.48,
    floorToRoomEnd: 0.60,
  },
  blur: {
    towerExitPx: 10,
    floorEntryPx: 10,
    floorExitPx: 10,
    roomEntryPx: 10,
    roomCrossfadePeakPx: 8,
  },
  scale: {
    towerExit: 1.5,
    floorEntryStart: 0.7,
    floorExit: 1.18,
    roomEntryStart: 1.15,
    roomOutgoing: 1.3,
    roomIncoming: 0.9,
    roomPushIn: 1.08,
  },
  /** Tower dusk darkening floor (1.0 = full brightness, 0.22 = dusk grade) */
  towerDuskMinIntensity: 0.22,
  driftPercent: 6,
  /** Eye-level Great Room composition at the end of the floor-plan descent */
  greatRoomTarget: {
    position: [1.65, 0.62, 2.15] as [number, number, number],
    target: [0.55, 0.44, -0.35] as [number, number, number],
    rotationY: 1.56,
  },
} as const

/** Editable camera & Y-rotation keyframes over Floor segment progress (0 -> 1) */
export const FLOOR_CAMERA_KEYFRAMES: readonly FloorCameraKeyframe[] = [
  {
    p: 0.0,
    position: [0.0, 10.6, 7.4], // Wide margin showing full oval at ~55 deg down
    target: [0.0, 0.2, 0.0],
    rotationY: 0.0,
  },
  {
    p: 0.35,
    position: [0.0, 7.4, 5.2],
    target: [0.0, 0.25, 0.0],
    rotationY: 1.22,
  },
  {
    p: 0.7,
    position: [1.5, 3.6, 4.4],
    target: [0.55, 0.35, 0.2],
    rotationY: 1.44,
  },
  {
    p: 1.0,
    position: FILM_TRANSITION_CONFIG.greatRoomTarget.position,
    target: FILM_TRANSITION_CONFIG.greatRoomTarget.target,
    rotationY: FILM_TRANSITION_CONFIG.greatRoomTarget.rotationY,
  },
] as const

export interface FloorplanSpec {
  label: string
  value: string
}

export const FLOORPLAN_SPECS: readonly FloorplanSpec[] = [
  { label: 'Unit', value: 'Sky Pavilion — Concept' },
  { label: 'Bedrooms', value: 'Forthcoming' },
  { label: 'Bathrooms', value: 'Forthcoming' },
  { label: 'Interior Area', value: 'To Be Announced' },
  { label: 'Price', value: 'Upon Private Request' },
] as const

export interface FloorplanPin3D {
  id: RoomId
  label: string
  featured?: boolean
  /** Editable 3D anchor position in normalized FloorModel space (off the central core) */
  position3d: [number, number, number]
}

export const pinPositions: Record<RoomId, [number, number, number]> = {
  'great-room': [-0.55, 0.52, -0.35],
  'primary-suite': [1.75, 0.52, 1.55],
  'kitchen-dining': [1.45, 0.52, -1.15],
  terrace: [-1.55, 0.48, 1.95],
}

export const FLOORPLAN_PINS_3D: readonly FloorplanPin3D[] = [
  { id: 'great-room', label: 'Great Room', featured: true, position3d: pinPositions['great-room'] },
  { id: 'primary-suite', label: 'Primary Suite', position3d: pinPositions['primary-suite'] },
  { id: 'kitchen-dining', label: 'Kitchen & Dining', position3d: pinPositions['kitchen-dining'] },
  { id: 'terrace', label: 'Terrace', position3d: pinPositions.terrace },
] as const

export interface RoomStageScene {
  id: string
  index: number
  title: string
  caption: string
  origin: string
  initialXPercent: number
  imageUrl: string
  roomId: RoomId
}

export const ROOM_STAGE_SCENES: readonly RoomStageScene[] = [
  {
    id: 'great-room',
    index: 0,
    title: 'Great Room',
    caption:
      'Honed travertine floors and panoramic low-iron glazing anchor the main entertaining pavilion.',
    origin: '54% 52%',
    initialXPercent: 62,
    imageUrl: '/panoramas/great-room.webp',
    roomId: 'great-room',
  },
  {
    id: 'primary-suite',
    index: 1,
    title: 'Primary Suite',
    caption:
      'A private corner sanctuary with acoustic calm, soft morning light, and direct terrace access.',
    origin: '48% 50%',
    initialXPercent: 52,
    imageUrl: '/panoramas/primary-suite.webp',
    roomId: 'primary-suite',
  },
  {
    id: 'kitchen-dining',
    index: 2,
    title: 'Kitchen & Dining',
    caption:
      'Sculpted stone island, concealed champagne-bronze joinery, and effortless flow toward the horizon.',
    origin: '52% 50%',
    initialXPercent: 54,
    imageUrl: '/panoramas/kitchen-dining.webp',
    roomId: 'kitchen-dining',
  },
  {
    id: 'terrace',
    index: 3,
    title: 'Terrace',
    caption:
      'Sheltered outdoor living framed by curved glass balustrades and warm limestone soffits.',
    origin: '50% 50%',
    initialXPercent: 50,
    imageUrl: '/panoramas/terrace.webp',
    roomId: 'terrace',
  },
] as const

export interface JourneyWaypoint {
  id: string
  label: string
  progress: number
}

export const JOURNEY_WAYPOINTS: readonly JourneyWaypoint[] = [
  { id: 'hero', label: 'Tower', progress: 0.0 },
  { id: 'facade', label: 'Facade', progress: 0.13 },
  { id: 'floor', label: 'Floor Plan', progress: 0.36 },
  { id: 'great-room', label: 'Great Room', progress: 0.62 },
  { id: 'primary-suite', label: 'Primary Suite', progress: 0.74 },
  { id: 'kitchen-dining', label: 'Kitchen & Dining', progress: 0.87 },
  { id: 'terrace', label: 'Terrace', progress: 0.98 },
] as const
