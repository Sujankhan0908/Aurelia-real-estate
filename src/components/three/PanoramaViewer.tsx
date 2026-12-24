import { ArrowDown, ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Compass, Smartphone, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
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
  const [panelHidden, setPanelHidden] = useState(false)
  const [lookDown, setLookDown] = useState(false)
  const [motionEnabled, setMotionEnabled] = useState(false)
  const [motionNotice, setMotionNotice] = useState<string | null>(null)
  const motionDebugRef = useRef<HTMLDivElement | null>(null)
  const [isTouchDevice] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: none) and (pointer: coarse)').matches,
  )

  const handleToggleMotion = useCallback(async () => {
    if (motionEnabled) {
      setMotionEnabled(false)
      setMotionNotice(null)
      return
    }
    setMotionNotice(null)

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setMotionNotice('Motion sensor unavailable — swipe to look around.')
      return
    }

    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>
    }
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission()
        if (res !== 'granted') {
          setMotionNotice('Motion permission denied — swipe to look around.')
          return
        }
      } catch {
        setMotionNotice('Motion permission denied — swipe to look around.')
        return
      }
    }

    setMotionEnabled(true)
  }, [motionEnabled])

  const handleMotionUnavailable = useCallback(() => {
    setMotionEnabled(false)
    setMotionNotice('Motion sensor unavailable — swipe to look around.')
  }, [])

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
              lookDown={lookDown}
              motionEnabled={motionEnabled}
              onMotionUnavailable={handleMotionUnavailable}
              motionDebugRef={motionDebugRef}
              hotspots={THREE_CONFIG.panoramaHotspots[activeRoom.id]}
              onNavigateRoom={onRoomChange}
            />
          </Suspense>
        </ThreeErrorBoundary>
      </div>

      {/* Temporary motion debug readout (beta, gamma, pitch) */}
      {motionEnabled && (
        <div
          ref={motionDebugRef}
          className="pointer-events-none fixed left-5 top-20 z-20 rounded-full bg-[#1D1B18]/85 px-3 py-1 font-mono text-[11px] text-[#FAF7F2] shadow-md md:left-8 md:top-24"
        >
          beta: --  gamma: --  pitch: --
        </div>
      )}

      {/* Top Floating HUD — Mobile (<768px) */}
      <div className="pointer-events-none relative z-10 flex flex-col gap-2 p-5 md:hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#FAF7F2]/95 px-4 py-2 font-sans text-sm font-medium text-[#1D1B18] shadow-[0_6px_20px_rgba(29,27,24,0.16)]"
          >
            <ArrowLeft className="h-4 w-4 text-[#A58B62]" />
            <span>Floorplan</span>
          </button>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLookDown((v) => !v)}
              aria-pressed={lookDown}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 font-sans text-sm font-medium shadow-[0_6px_20px_rgba(29,27,24,0.16)] transition-colors ${
                lookDown
                  ? 'bg-[#1D1B18] text-[#FAF7F2]'
                  : 'bg-[#FAF7F2]/95 text-[#1D1B18]'
              }`}
            >
              <ArrowDown className={`h-4 w-4 transition-transform ${lookDown ? 'rotate-180 text-[#C9AF82]' : 'text-[#A58B62]'}`} />
              <span>Look down</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close 360° tour"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2]/95 text-[#1D1B18] shadow-[0_6px_20px_rgba(29,27,24,0.16)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {isTouchDevice && (
          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={handleToggleMotion}
              aria-pressed={motionEnabled}
              className={`pointer-events-auto inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-xs font-medium shadow-[0_6px_20px_rgba(29,27,24,0.16)] transition-colors ${
                motionEnabled
                  ? 'bg-[#1D1B18] text-[#FAF7F2]'
                  : 'bg-[#FAF7F2]/95 text-[#1D1B18]'
              }`}
            >
              <Smartphone className={`h-3.5 w-3.5 ${motionEnabled ? 'text-[#C9AF82]' : 'text-[#A58B62]'}`} />
              <span>Move device to look</span>
            </button>

            {motionNotice && (
              <p className="pointer-events-auto rounded-full bg-[#1D1B18]/90 px-3 py-1 font-sans text-xs text-[#FAF7F2] shadow-md">
                {motionNotice}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Top Floating HUD — Desktop/Tablet (>=768px) */}
      <div className="pointer-events-none relative z-10 hidden flex-wrap items-start justify-between gap-4 p-5 sm:p-8 md:flex">
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="glass-ivory inline-flex items-center gap-2.5 rounded-full border hairline-champagne px-5 py-2.5 text-[0.7rem] font-medium tracking-[0.18em] text-charcoal-900 uppercase transition-colors hover:border-champagne-500 hover:bg-ivory-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-champagne-600" />
              <span>Back to Floorplan</span>
            </button>

            {isTouchDevice && (
              <button
                type="button"
                onClick={handleToggleMotion}
                aria-pressed={motionEnabled}
                className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-[0.7rem] font-medium tracking-[0.14em] uppercase transition-colors ${
                  motionEnabled
                    ? 'border-[#1D1B18] bg-[#1D1B18] text-[#FAF7F2]'
                    : 'glass-ivory hairline-champagne text-charcoal-900 hover:border-champagne-500'
                }`}
              >
                <Smartphone className={`h-3.5 w-3.5 ${motionEnabled ? 'text-[#C9AF82]' : 'text-champagne-600'}`} />
                <span>Move device to look</span>
              </button>
            )}
          </div>

          {isTouchDevice && motionNotice && (
            <p className="rounded-full bg-[#1D1B18]/90 px-3.5 py-1.5 font-sans text-xs text-[#FAF7F2] shadow-md">
              {motionNotice}
            </p>
          )}
        </div>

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

      {/* Bottom Compact Sheet / Show Rooms Pill — Mobile (<768px) */}
      {panelHidden ? (
        <div className="pointer-events-none relative z-10 flex justify-center pb-6 md:hidden">
          <button
            type="button"
            onClick={() => setPanelHidden(false)}
            className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#FAF7F2]/95 px-5 py-2.5 font-sans text-sm font-medium text-[#1D1B18] shadow-[0_8px_24px_rgba(29,27,24,0.18)]"
          >
            <ChevronUp className="h-4 w-4 text-[#6E655A]" />
            <span>Show rooms</span>
          </button>
        </div>
      ) : (
        <div className="pointer-events-auto relative z-10 rounded-t-2xl bg-[#FAF7F2] px-6 pt-3 pb-6 shadow-[0_-10px_30px_rgba(29,27,24,0.14)] md:hidden">
          <div className="flex justify-center border-b border-[#DED5C6] pb-2.5">
            <button
              type="button"
              onClick={() => setPanelHidden(true)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 px-3 font-sans text-sm font-medium text-[#3A3733]"
            >
              <ChevronDown className="h-4 w-4 text-[#6E655A]" />
              <span>Hide panel</span>
            </button>
          </div>

          <p className="mt-3 font-display text-3xl leading-tight font-light text-[#1D1B18]">
            {activeRoom.label}
          </p>
          <p className="mt-1 text-[15px] leading-snug text-[#6E655A]">
            {activeRoom.subtitle}. Swipe to look around.
          </p>

          <nav
            aria-label="Residence Room Switcher"
            className="mt-4 flex flex-wrap items-center gap-2"
          >
            {rooms.map((room) => {
              const isActive = room.id === activeRoom.id
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onRoomChange(room.id)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 py-2 font-sans text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-[#1D1B18] bg-[#1D1B18] text-[#FAF7F2]'
                      : 'border-[#DED5C6] bg-[#FAF7F2] text-[#1D1B18]'
                  }`}
                >
                  {room.label}
                </button>
              )
            })}
          </nav>
        </div>
      )}

      {/* Bottom Floating Room Switcher — Desktop/Tablet (>=768px) */}
      <div className="pointer-events-none relative z-10 hidden flex-col items-center gap-3 p-5 sm:p-8 md:flex">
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
