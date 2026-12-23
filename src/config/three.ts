// 3D, Floor Scanner & Panorama configuration
import type { MutableRefObject } from 'react'

export type QualityTier = 'low' | 'medium' | 'high'

export type TowerCameraPreset = 'hero' | 'heroToFloor' | 'crown' | 'podium' | 'elevation'

export type RoomId = 'great-room' | 'primary-suite' | 'kitchen-dining' | 'terrace'

export interface PanoramaRoom {
  id: RoomId
  label: string
  subtitle: string
  /** Equirectangular 360° panorama path in public/panoramas/ */
  imageUrl: string
  /** Interactive pin coordinates (% from top-left) on the floorplan visual */
  pinPosition: { x: number; y: number }
}

export interface PanoramaHotspot {
  targetRoomId: RoomId
  label: string
  /** Horizontal azimuth in degrees around the viewer (0 = forward -Z, -90 = left, +90 = right, 180 = behind) */
  azimuthDeg: number
  /** Radial distance on the floor plane inside the 360° sphere */
  distance?: number
  /** Vertical offset inside the 360° sphere (default -1.62) */
  y?: number
}

export interface TowerCompressionConfig {
  /** Path to Draco WASM/JS decoder directory when final GLB is integrated */
  dracoDecoderPath: string
  /** Path to KTX2 Basis Universal transcoder directory */
  ktx2TranscoderPath: string
  /** Enable Meshopt decoder for compressed geometry buffers */
  meshoptEnabled: boolean
}

export interface TowerFloorEntry {
  floor: number
  label: string
  bedrooms: number
  areaM2: number
  price: string
}

export interface TowerClickTransitionState {
  active: boolean
  floor: number
  /** 0..1 progress of the 1.4s click-in move */
  progress: number
}

export interface EnterSequenceState {
  /** Normalized combined hero+floor sequence progress (0..1) */
  u: number
  /** Selected target floor (1..40) */
  floor: number
}

export interface BandScreenRect {
  topPx: number
  bottomPx: number
  leftPx: number
  rightPx: number
  centerX: number
  centerY: number
  widthPx: number
  valid: boolean
}

export interface TowerScannerDomRefs {
  levelEl: HTMLSpanElement | null
  markerEl: HTMLSpanElement | null
  liveEl: HTMLSpanElement | null
  sliderEl: HTMLDivElement | null
}

export interface TowerSceneContract {
  /** Future GLB asset URL; when omitted, renders the architectural TowerPlaceholder */
  modelUrl?: string
  /** Camera framing preset, ready for ScrollTrigger camera choreography */
  cameraPreset?: TowerCameraPreset
  /** Normalized scroll progress (0..1) for future scroll-driven camera & exploded views */
  scrollProgress?: number
  /** Mutable scroll progress ref (0..1) read inside useFrame without React re-renders */
  scrollProgressRef?: MutableRefObject<number>
  /** Mutable dusk darkening factor (0 = bright ivory, 1 = dusk grade) during tower exit */
  duskFactorRef?: MutableRefObject<number>
  /** Mutable combined "enter the floor" sequence state */
  enterSequenceRef?: MutableRefObject<EnterSequenceState>
  /** Plan -> Great Room push progress (0..1) */
  floorProgressRef?: MutableRefObject<number>
  /** Show interior room pins */
  pinsVisible?: boolean
  /** Open a room panorama from an interior pin */
  onSelectRoom?: (roomId: RoomId) => void
  /** Fired once the furnished floor is loaded and warmed up */
  onInteriorLoaded?: () => void
  /** Future interactive floor selection state */
  selectedFloorId?: string | null
  /** Future floor selection callback */
  onFloorSelect?: (floorId: string | null) => void
  /** Future exploded-tower animation factor (0 = assembled, 1 = exploded) */
  explodedFactor?: number
  /** Future individual floor cutaway target */
  cutawayFloorId?: string | null
  /** Optional callback fired once the GLB model has mounted and been measured */
  onModelLoaded?: () => void
  /** Pause R3F frameloop when tower canvas is hidden */
  paused?: boolean
  /** Imperative pause ref checked inside useFrame so frameloop stays 'demand' */
  pausedRef?: MutableRefObject<boolean>
  /** Imperative invalidate handle populated by the 3D scene for same-tick scroll wake-up */
  invalidateRef?: MutableRefObject<(() => void) | null>
  /** Currently hovered or keyboard-focused floor (1..40) */
  activeFloor?: number | null
  /** Mutable click-in transition state (1.4s move into clicked floor) */
  clickTransitionRef?: MutableRefObject<TowerClickTransitionState>
  /** Imperative DOM refs for zero-rerender readout updates */
  scannerDomRefs?: MutableRefObject<TowerScannerDomRefs>
  /** Callback when pointer hovers a floor (null when left) */
  onFloorHover?: (floor: number | null) => void
  /** Callback when user clicks/taps a floor on the 3D tower */
  onFloorClick?: (floor: number) => void
}

export const THREE_CONFIG = {
  /** Selectable tower model variants (keep tower.glb untouched as full-res backup) */
  towerModelVariants: {
    lite: '/models/tower-lite.glb',
    full: '/models/tower.glb',
  } as const,
  /** Active tower GLB URL (defaults to decimated tower-lite.glb) */
  towerModelUrl: '/models/tower-lite.glb',
  /** Phone-only decimated tower GLB (~512k tris, 1024px textures) */
  towerMobileModelUrl: '/models/tower-mobile.glb',
  defaultModelUrl: '/models/tower-lite.glb',
  floorplanModelUrl: '/models/floor-lite.glb',
  /** Phone-only decimated floorplan GLB (~515k tris, 1024px textures) */
  floorplanMobileModelUrl: '/models/floor-mobile.glb',
  panoramaRooms: [
    {
      id: 'great-room',
      label: 'Great Room',
      subtitle: 'Corner Living Pavilion & Panoramic Glazing',
      imageUrl: '/panoramas/great-room.png',
      pinPosition: { x: 46, y: 48 },
    },
    {
      id: 'primary-suite',
      label: 'Primary Suite',
      subtitle: 'Private Sanctuary & Curved Plaster Threshold',
      imageUrl: '/panoramas/primary-suite.png',
      pinPosition: { x: 24, y: 36 },
    },
    {
      id: 'kitchen-dining',
      label: 'Kitchen & Dining',
      subtitle: 'Travertine Island & Entertaining Salon',
      imageUrl: '/panoramas/kitchen-dining.png',
      pinPosition: { x: 65, y: 38 },
    },
    {
      id: 'terrace',
      label: 'Terrace',
      subtitle: 'Cantilevered Sky Balcony & Horizon Deck',
      imageUrl: '/panoramas/terrace.png',
      pinPosition: { x: 74, y: 66 },
    },
  ] satisfies readonly PanoramaRoom[],
  /** Sequential forward + back floor arrows per room matching the slide bar order */
  panoramaHotspots: {
    'great-room': [
      { targetRoomId: 'primary-suite', label: 'Primary Suite', azimuthDeg: 90, distance: 4.3 },
      { targetRoomId: 'terrace', label: 'Terrace', azimuthDeg: -90, distance: 3.75, y: -1.9 },
    ],
    'primary-suite': [
      { targetRoomId: 'kitchen-dining', label: 'Kitchen & Dining', azimuthDeg: -14, distance: 3.9, y: -1.85 },
      { targetRoomId: 'great-room', label: 'Great Room', azimuthDeg: 155, distance: 2.1, y: -2.5 },
    ],
    'kitchen-dining': [
      { targetRoomId: 'terrace', label: 'Terrace', azimuthDeg: -90, distance: 3.1, y: -2.0 },
      { targetRoomId: 'primary-suite', label: 'Primary Suite', azimuthDeg: 8, distance: 2.9, y: -2.08 },
    ],
    terrace: [
      { targetRoomId: 'great-room', label: 'Great Room', azimuthDeg: -84, distance: 3.4, y: -1.95 },
      { targetRoomId: 'kitchen-dining', label: 'Kitchen & Dining', azimuthDeg: 8, distance: 3.4, y: -1.95 },
    ],
  } satisfies Record<RoomId, readonly PanoramaHotspot[]>,
  compression: {
    dracoDecoderPath: '/draco/',
    ktx2TranscoderPath: '/basis/',
    meshoptEnabled: true,
  } satisfies TowerCompressionConfig,
  quality: {
    low: {
      dpr: [1, 1] as [number, number],
      shadows: false,
      antialias: false,
      envResolution: 64,
    },
    medium: {
      dpr: [1, 1.25] as [number, number],
      shadows: false,
      antialias: true,
      envResolution: 128,
    },
    high: {
      dpr: [1, 1.5] as [number, number],
      shadows: false,
      antialias: true,
      envResolution: 256,
    },
  },
  cameraPresets: {
    hero: { position: [8.8, 4.6, 15.6] as [number, number, number], target: [0, 3.6, 0] as [number, number, number], fov: 35 },
    heroMobile: { position: [9.8, 4.6, 17.5] as [number, number, number], target: [0, 3.5, 0] as [number, number, number], fov: 38 },
    heroToFloor: { position: [5.4, 4.4, 8.6] as [number, number, number], target: [0, 4.1, 0] as [number, number, number], fov: 32 },
    heroToFloorMobile: { position: [6.4, 4.4, 10.2] as [number, number, number], target: [0, 4.0, 0] as [number, number, number], fov: 35 },
    crown: { position: [6.0, 9.2, 8.5] as [number, number, number], target: [0, 7.6, 0] as [number, number, number], fov: 32 },
    podium: { position: [8.0, 2.2, 10.0] as [number, number, number], target: [0, 1.2, 0] as [number, number, number], fov: 38 },
    elevation: { position: [0, 4.5, 16.5] as [number, number, number], target: [0, 3.8, 0] as [number, number, number], fov: 34 },
  },
  /** Horizontal frustum shift (fraction of viewport width) so tower frames right while OrbitControls target stays at x=0 */
  heroViewOffsetX: -0.18,
  heroReleaseEaseSeconds: 1.5,
  towerFloors: {
    min: 1,
    max: 40,
    featured: 24,
    /** World-space Y of lowest usable residential floor above podium (base at -0.55) */
    towerBaseY: 0.85,
    /** World-space Y of highest usable residential floor below crown (crown top at 7.85) */
    towerTopY: 6.9,
    /** World-space Y of the crown accent glow */
    crownY: 7.45,
    /** Screen-space bounding box expansion in px for hover detection */
    hoverMarginPx: 24,
    /** Hysteresis delay in ms before hiding after pointer leaves expanded rect */
    hoverLeaveDelayMs: 500,
    /** Frame-rate independent smoothing factor per 60fps frame */
    hoverLerpAt60Fps: 0.35,
    /** Draw expanded screen rect & log mapped floor for verification */
    hoverDebug: false,
  },
  floors: [
    { floor: 1, label: 'Garden Terrace Residence (Placeholder)', bedrooms: 2, areaM2: 185, price: 'Upon Request' },
    { floor: 10, label: 'Horizon Corner Residence (Placeholder)', bedrooms: 3, areaM2: 240, price: 'Upon Request' },
    { floor: 20, label: 'Half-Floor Sky Residence (Placeholder)', bedrooms: 3, areaM2: 310, price: 'Upon Request' },
    { floor: 24, label: 'Featured Sky Pavilion (Placeholder)', bedrooms: 4, areaM2: 365, price: 'Upon Request' },
    { floor: 32, label: 'Full-Floor Residence (Placeholder)', bedrooms: 4, areaM2: 440, price: 'Upon Request' },
    { floor: 38, label: 'Upper Crown Residence (Placeholder)', bedrooms: 4, areaM2: 495, price: 'Upon Request' },
    { floor: 40, label: 'Sky Penthouse (Placeholder)', bedrooms: 5, areaM2: 580, price: 'Upon Private Inquiry' },
  ] satisfies readonly TowerFloorEntry[],
} as const

export const selectedFloorStore: { floor: number; fromInteraction: boolean } = {
  floor: THREE_CONFIG.towerFloors.featured,
  fromInteraction: false,
}

export function getFloorInfo(floorNumber: number): TowerFloorEntry {
  const { min, max, featured } = THREE_CONFIG.towerFloors
  const safeMin = Number.isFinite(min) ? min : 1
  const safeMax = Number.isFinite(max) && max >= safeMin ? max : 40
  const safeFeatured = Number.isFinite(featured) ? featured : 24
  const validInput = Number.isFinite(floorNumber) ? floorNumber : safeFeatured
  const clamped = Math.max(safeMin, Math.min(safeMax, Math.round(validInput)))
  const table = THREE_CONFIG.floors

  const exact = table.find((entry) => entry.floor === clamped)
  if (exact) return exact

  let lower = table[0]
  let upper = table[table.length - 1]
  for (let i = 0; i < table.length - 1; i++) {
    if (clamped >= table[i].floor && clamped <= table[i + 1].floor) {
      lower = table[i]
      upper = table[i + 1]
      break
    }
  }

  const span = upper.floor - lower.floor
  const rawT = span > 0 ? (clamped - lower.floor) / span : 0
  const t = Number.isFinite(rawT) ? Math.max(0, Math.min(1, rawT)) : 0
  const rawBeds = Math.round(lower.bedrooms + (upper.bedrooms - lower.bedrooms) * t)
  const rawArea = Math.round(lower.areaM2 + (upper.areaM2 - lower.areaM2) * t)
  const bedrooms = Number.isFinite(rawBeds) ? rawBeds : lower.bedrooms
  const areaM2 = Number.isFinite(rawArea) ? rawArea : lower.areaM2
  const label =
    clamped >= 31
      ? 'Full-Floor Residence (Placeholder)'
      : clamped >= 18
        ? 'Sky Residence (Placeholder)'
        : 'Horizon Residence (Placeholder)'

  return {
    floor: clamped,
    label,
    bedrooms,
    areaM2,
    price: upper.price,
  }
}

const activeWebGLRenderers = new Map<string, number>()

export function getActiveWebGLRendererCount(): number {
  return Array.from(activeWebGLRenderers.values()).reduce((sum, count) => sum + count, 0)
}

export function registerWebGLRenderer(label: string): () => void {
  const prev = activeWebGLRenderers.get(label) ?? 0
  activeWebGLRenderers.set(label, prev + 1)
  const total = Array.from(activeWebGLRenderers.values()).reduce((sum, count) => sum + count, 0)
  console.info(`[WebGL] Mounted "${label}". Active renderers: ${total}`)

  let cleaned = false
  return () => {
    if (cleaned) return
    cleaned = true
    const current = activeWebGLRenderers.get(label) ?? 0
    if (current <= 1) {
      activeWebGLRenderers.delete(label)
    } else {
      activeWebGLRenderers.set(label, current - 1)
    }
    const remaining = Array.from(activeWebGLRenderers.values()).reduce((sum, count) => sum + count, 0)
    console.info(`[WebGL] Disposed "${label}". Active renderers: ${remaining}`)
  }
}
