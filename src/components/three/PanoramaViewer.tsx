import { ArrowLeft, ChevronLeft, ChevronRight, Compass, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { THREE_CONFIG, type PanoramaRoom, type RoomId } from '../../config/three'
import { useDeviceCapability } from '../../hooks/useDeviceCapability'
import { ThreeErrorBoundary } from './SceneLoader'

const PanoramaCanvas = lazy(() => import('./PanoramaCanvas'))

export interface PanoramaViewerProps {
  rooms: readonly PanoramaRoom[]
  activeRoomId: RoomId
  onRoomChange: (roomId: RoomId) => void
  onClose: () => void
  fallbackImageUrl: string
}

function PanoramaFallback({ imageUrl, alt }: { imageUrl: string; alt: string }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-ivory-100">
      <img src={imageUrl} alt={alt} className="h-full w-full object-cover object-center" />
      <div className="pointer-events-none absolute inset-0 bg-ivory-100/15" />
    </div>
  )
}

export function PanoramaViewer({
  rooms,
  activeRoomId,
  onRoomChange,
  onClose,
  fallbackImageUrl,
}: PanoramaViewerProps) {
  const { qualityTier, prefersReducedMotion } = useDeviceCapability()
  const [entered, setEntered] = useState(prefersReducedMotion)

  const activeIndex = Math.max(
    0,
    rooms.findIndex((room) => room.id === activeRoomId),
  )
  const activeRoom = rooms[activeIndex] ?? rooms[0]
  const prevRoom = rooms[(activeIndex - 1 + rooms.length) % rooms.length]
  const nextRoom = rooms[(activeIndex + 1) % rooms.length]

  useEffect(() => {
    if (!prefersReducedMotion) {
      const id = window.requestAnimationFrame(() => setEntered(true))
      return () => window.cancelAnimationFrame(id)
    }
  }, [prefersReducedMotion])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      } else if (e.key === 'ArrowLeft') {
        onRoomChange(prevRoom.id)
      } else if (e.key === 'ArrowRight') {
        onRoomChange(nextRoom.id)
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose, onRoomChange, prevRoom.id, nextRoom.id])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`360° Interior Tour — ${activeRoom.label}`}
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-ivory-100 transition-opacity ${
        prefersReducedMotion ? 'duration-0' : 'duration-500'
      } ${entered ? 'opacity-100' : 'opacity-0'}`}
    >
      {/* 360° Equirectangular Canvas */}
      <div className="absolute inset-0 h-full w-full">
        <ThreeErrorBoundary
          fallback={<PanoramaFallback imageUrl={fallbackImageUrl} alt={activeRoom.label} />}
        >
          <Suspense
            fallback={<PanoramaFallback imageUrl={fallbackImageUrl} alt={activeRoom.label} />}
          >
            <PanoramaCanvas
              imageUrl={activeRoom.imageUrl}
              fallbackImageUrl={fallbackImageUrl}
              qualityTier={qualityTier}
              prefersReducedMotion={prefersReducedMotion}
              hotspots={THREE_CONFIG.panoramaHotspots[activeRoom.id]}
              onNavigateRoom={onRoomChange}
            />
          </Suspense>
        </ThreeErrorBoundary>
      </div>

      {/* Top Floating HUD */}
      <div className="pointer-events-none relative z-10 flex flex-wrap items-start justify-between gap-4 p-5 sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto glass-ivory inline-flex items-center gap-2.5 rounded-full border hairline-champagne px-5 py-2.5 text-[0.7rem] font-medium tracking-[0.18em] text-charcoal-900 uppercase transition-colors hover:border-champagne-500 hover:bg-ivory-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-champagne-600" />
          <span>Back to Floorplan</span>
        </button>

        <div className="pointer-events-auto flex items-start gap-2.5">
          <div className="glass-ivory rounded-sm border hairline-champagne px-5 py-3 text-right">
            <div className="flex items-center justify-end gap-2">
              <Compass className="h-3.5 w-3.5 text-champagne-600" />
              <span className="text-[0.62rem] font-medium tracking-[0.22em] text-champagne-600 uppercase">
                360° Residence Preview
              </span>
            </div>
            <p className="mt-1 font-display text-2xl font-light text-charcoal-900">
              {activeRoom.label}
            </p>
            <p className="mt-0.5 text-[0.7rem] text-taupe-600">{activeRoom.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 360° tour"
            className="glass-ivory flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border hairline-champagne text-charcoal-900 transition-colors hover:border-champagne-500 hover:bg-ivory-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Room Switcher with Previous / Next Navigation */}
      <div className="pointer-events-none relative z-10 flex flex-col items-center gap-3 p-5 sm:p-8">
        <nav
          aria-label="Residence Room Switcher"
          className="pointer-events-auto glass-ivory flex flex-wrap items-center justify-center gap-1.5 rounded-full border hairline-champagne p-1.5 shadow-[0_12px_32px_rgba(29,28,26,0.08)]"
        >
          <button
            type="button"
            onClick={() => onRoomChange(prevRoom.id)}
            aria-label={`Previous room: ${prevRoom.label}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-charcoal-700 transition-colors hover:bg-ivory-200/70 hover:text-charcoal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {rooms.map((room) => {
            const isActive = room.id === activeRoom.id
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onRoomChange(room.id)}
                aria-pressed={isActive}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[0.68rem] font-medium tracking-[0.16em] uppercase transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500 ${
                  isActive
                    ? 'bg-charcoal-900 text-ivory-50'
                    : 'text-charcoal-700 hover:bg-ivory-200/70 hover:text-charcoal-900'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isActive ? 'bg-champagne-400' : 'bg-champagne-500/70'
                  }`}
                />
                <span>{room.label}</span>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => onRoomChange(nextRoom.id)}
            aria-label={`Next room: ${nextRoom.label}`}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-charcoal-700 transition-colors hover:bg-ivory-200/70 hover:text-charcoal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>

        <span className="text-[0.62rem] font-medium tracking-[0.22em] text-taupe-600 uppercase">
          Drag to Look Around &middot; ESC to Close
        </span>
      </div>
    </div>
  )
}
