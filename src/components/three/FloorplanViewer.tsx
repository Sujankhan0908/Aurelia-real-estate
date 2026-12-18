import { Eye } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { THREE_CONFIG, type PanoramaRoom, type RoomId } from '../../config/three'
import { useDeviceCapability } from '../../hooks/useDeviceCapability'
import { useInViewOnce } from '../../hooks/useInViewOnce'
import { ThreeErrorBoundary } from './SceneLoader'

const FloorplanCanvas = lazy(() => import('./FloorplanCanvas'))

export interface FloorplanViewerProps {
  modelUrl?: string
  fallbackImageUrl: string
  rooms: readonly PanoramaRoom[]
  activeRoomId: RoomId | null
  onSelectRoom: (roomId: RoomId) => void
}

function FloorplanImageFallback({ imageUrl }: { imageUrl: string }) {
  return (
    <img
      src={imageUrl}
      alt="Bright luxury residence living pavilion with travertine floors and curved panoramic glass"
      loading="lazy"
      data-parallax
      className="h-full w-full object-cover object-center"
    />
  )
}

export function FloorplanViewer({
  modelUrl,
  fallbackImageUrl,
  rooms,
  activeRoomId,
  onSelectRoom,
}: FloorplanViewerProps) {
  const safeRooms = rooms ?? THREE_CONFIG.panoramaRooms ?? []
  const { qualityTier, prefersReducedMotion } = useDeviceCapability()
  const { ref, hasEntered } = useInViewOnce<HTMLDivElement>('120px')
  const [hasGlb, setHasGlb] = useState(false)

  useEffect(() => {
    if (!modelUrl || !hasEntered) return
    let active = true

    fetch(modelUrl, { method: 'HEAD' })
      .then((res) => {
        if (!active) return
        const contentType = res.headers.get('content-type') ?? ''
        // Vite returns text/html for missing public files; only mount 3D canvas for real GLB responses
        const isBinaryModel =
          res.ok && !contentType.includes('text/html') && contentType.length > 0
        setHasGlb(isBinaryModel)
      })
      .catch(() => {
        if (active) setHasGlb(false)
      })

    return () => {
      active = false
    }
  }, [modelUrl, hasEntered])

  return (
    <div
      ref={ref}
      className="relative overflow-hidden border hairline-champagne bg-ivory-200"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        {hasGlb && modelUrl ? (
          <ThreeErrorBoundary fallback={<FloorplanImageFallback imageUrl={fallbackImageUrl} />}>
            <Suspense fallback={<FloorplanImageFallback imageUrl={fallbackImageUrl} />}>
              <FloorplanCanvas
                modelUrl={modelUrl}
                qualityTier={qualityTier}
                prefersReducedMotion={prefersReducedMotion}
              />
            </Suspense>
          </ThreeErrorBoundary>
        ) : (
          <FloorplanImageFallback imageUrl={fallbackImageUrl} />
        )}

        {/* Soft architectural vignette for pin legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-charcoal-900/15 via-transparent to-transparent"
        />

        {/* Interactive Room Pins */}
        <div className="absolute inset-0 z-10">
          {safeRooms.map((room) => {
            const isSelected = activeRoomId === room.id
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                style={{
                  left: `${room.pinPosition.x}%`,
                  top: `${room.pinPosition.y}%`,
                }}
                aria-label={`Open 360° tour of ${room.label}`}
                className={`group glass-ivory absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.62rem] font-medium tracking-[0.14em] uppercase shadow-[0_8px_24px_rgba(29,28,26,0.1)] transition-all duration-300 hover:scale-105 hover:border-champagne-500 hover:bg-ivory-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500 sm:px-3.5 sm:py-2 sm:text-[0.66rem] ${
                  isSelected
                    ? 'border-champagne-500 bg-ivory-50 text-charcoal-900'
                    : 'hairline-champagne text-charcoal-900'
                }`}
              >
                <span className="relative flex h-2 w-2 items-center justify-center">
                  {!prefersReducedMotion && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-champagne-500/60" />
                  )}
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-champagne-500" />
                </span>
                <span className="whitespace-nowrap">{room.label}</span>
                <Eye className="hidden h-3 w-3 text-champagne-600 opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:inline" />
              </button>
            )
          })}
        </div>

        {/* Bottom-left subtle explorer hint */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden sm:block">
          <span className="glass-ivory inline-flex items-center gap-2 rounded-full border hairline-champagne px-3.5 py-1.5 text-[0.6rem] font-medium tracking-[0.2em] text-charcoal-700 uppercase">
            Select a Room Pin for 360° Tour
          </span>
        </div>
      </div>
    </div>
  )
}
