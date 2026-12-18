// 3D & Panorama configuration
import type { MutableRefObject } from 'react'

export type QualityTier = 'low' | 'medium' | 'high'

export type TowerCameraPreset = 'hero' | 'crown' | 'podium' | 'elevation'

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

export interface TowerCompressionConfig {
  /** Path to Draco WASM/JS decoder directory when final GLB is integrated */
  dracoDecoderPath: string
  /** Path to KTX2 Basis Universal transcoder directory */
  ktx2TranscoderPath: string
  /** Enable Meshopt decoder for compressed geometry buffers */
  meshoptEnabled: boolean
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
  /** Future interactive floor selection state (unused in Phase 01 placeholder) */
  selectedFloorId?: string | null
  /** Future floor selection callback */
  onFloorSelect?: (floorId: string | null) => void
  /** Future exploded-tower animation factor (0 = assembled, 1 = exploded) */
  explodedFactor?: number
  /** Future individual floor cutaway target */
  cutawayFloorId?: string | null
}

export const THREE_CONFIG = {
  defaultModelUrl: '/models/tower.glb',
  floorplanModelUrl: '/models/floorplan.glb',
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
      dpr: [1, 1.5] as [number, number],
      shadows: false,
      antialias: true,
      envResolution: 128,
    },
    high: {
      dpr: [1, 2] as [number, number],
      shadows: true,
      antialias: true,
      envResolution: 256,
    },
  },
  cameraPresets: {
    hero: { position: [8.8, 4.6, 15.6] as [number, number, number], target: [-3.0, 3.6, 0] as [number, number, number], fov: 35 },
    heroMobile: { position: [9.8, 4.6, 17.5] as [number, number, number], target: [-0.2, 3.5, 0] as [number, number, number], fov: 38 },
    crown: { position: [6.0, 9.2, 8.5] as [number, number, number], target: [0, 7.6, 0] as [number, number, number], fov: 32 },
    podium: { position: [8.0, 2.2, 10.0] as [number, number, number], target: [0, 1.2, 0] as [number, number, number], fov: 38 },
    elevation: { position: [0, 4.5, 16.5] as [number, number, number], target: [0, 3.8, 0] as [number, number, number], fov: 34 },
  },
} as const
