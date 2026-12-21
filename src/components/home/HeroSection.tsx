import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type MutableRefObject } from 'react'
import { SITE_CONFIG } from '../../config/site'
import {
  getFloorInfo,
  THREE_CONFIG,
  type EnterSequenceState,
  type RoomId,
  type TowerClickTransitionState,
  type TowerScannerDomRefs,
} from '../../config/three'
import { TowerScene } from '../three/TowerScene'

interface HeroSectionProps {
  scrollProgressRef?: MutableRefObject<number>
  duskFactorRef?: MutableRefObject<number>
  clickTransitionRef?: MutableRefObject<TowerClickTransitionState>
  enterSequenceRef?: MutableRefObject<EnterSequenceState>
  floorProgressRef?: MutableRefObject<number>
  pinsVisible?: boolean
  onSelectRoom?: (roomId: RoomId) => void
  onModelLoaded?: () => void
  paused?: boolean
  pausedRef?: MutableRefObject<boolean>
  invalidateRef?: MutableRefObject<(() => void) | null>
  transparentBg?: boolean
  onFloorHover?: (floor: number | null) => void
  onFloorClick?: (floor: number) => void
}

const TICK_INDICES = Array.from({ length: 20 }, (_, i) => i)

export function HeroSection({
  scrollProgressRef,
  duskFactorRef,
  clickTransitionRef,
  enterSequenceRef,
  floorProgressRef,
  pinsVisible,
  onSelectRoom,
  onModelLoaded,
  paused = false,
  pausedRef,
  invalidateRef,
  transparentBg = false,
  onFloorHover,
  onFloorClick,
}: HeroSectionProps) {
  const [keyboardFloor, setKeyboardFloor] = useState<number>(THREE_CONFIG.towerFloors.featured)
  const [isScaleFocused, setIsScaleFocused] = useState(false)
  const scannerDomRefs = useRef<TowerScannerDomRefs>({
    levelEl: null,
    markerEl: null,
    liveEl: null,
    sliderEl: null,
  })

  const { min, max, featured } = THREE_CONFIG.towerFloors
  const safeMin = Number.isFinite(min) ? min : 1
  const safeMax = Number.isFinite(max) && max > safeMin ? max : 40
  const safeFeatured = Number.isFinite(featured) ? featured : 24
  const rawDisplayFloor = isScaleFocused ? keyboardFloor : safeFeatured
  const displayFloor = Number.isFinite(rawDisplayFloor)
    ? Math.max(safeMin, Math.min(safeMax, Math.round(rawDisplayFloor)))
    : safeFeatured
  const floorInfo = getFloorInfo(displayFloor)
  const rawMarkerPercent = ((displayFloor - safeMin) / Math.max(safeMax - safeMin, 1)) * 100
  const markerPercent = Number.isFinite(rawMarkerPercent)
    ? Math.max(0, Math.min(100, rawMarkerPercent))
    : 50

  const handleScaleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault()
      setKeyboardFloor((prev) => Math.min(max, prev + 1))
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setKeyboardFloor((prev) => Math.max(min, prev - 1))
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (scannerDomRefs.current.liveEl) {
        scannerDomRefs.current.liveEl.textContent = `Opening floor ${keyboardFloor}`
      }
      onFloorClick?.(keyboardFloor)
    }
  }

  return (
    <section
      id="home"
      aria-label="Aurelia Residences Hero"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
      className={`relative flex h-[100svh] min-h-[580px] w-full flex-col justify-between overflow-hidden ${
        transparentBg ? 'bg-transparent' : 'bg-ivory-100'
      }`}
    >
      {/* Full-Bleed 3D Architectural Canvas (100vw x 100vh) */}
      <div className="absolute inset-0 h-full w-full">
        <TowerScene
          modelUrl={THREE_CONFIG.defaultModelUrl}
          cameraPreset="hero"
          scrollProgressRef={scrollProgressRef}
          duskFactorRef={duskFactorRef}
          clickTransitionRef={clickTransitionRef}
          enterSequenceRef={enterSequenceRef}
          floorProgressRef={floorProgressRef}
          pinsVisible={pinsVisible}
          onSelectRoom={onSelectRoom}
          onModelLoaded={onModelLoaded}
          paused={paused}
          pausedRef={pausedRef}
          invalidateRef={invalidateRef}
          activeFloor={isScaleFocused ? keyboardFloor : null}
          scannerDomRefs={scannerDomRefs}
          onFloorHover={onFloorHover}
          onFloorClick={onFloorClick}
        />
      </div>

      {/* Soft Champagne Ivory readability feather behind left-side typography */}
      <div
        data-hero-fade
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ivory-100/75 via-ivory-100/20 to-ivory-100/55 lg:bg-gradient-to-r lg:from-ivory-100/85 lg:via-ivory-100/35 lg:to-transparent"
      />

      {/* Floating Editorial Foreground */}
      <div
        data-hero-fade
        className="pointer-events-none container-editorial relative z-10 my-auto flex flex-1 items-center pt-28 pb-20"
      >
        <div className="flex max-w-xl flex-col items-start">
          <p className="eyebrow mb-5" data-hero-stagger>
            {SITE_CONFIG.brand.fullName} — Architectural Monograph
          </p>

          <h1
            className="font-display text-5xl leading-[1.02] font-light tracking-[-0.015em] text-charcoal-900 sm:text-6xl lg:text-[4.5rem] xl:text-[5.25rem]"
            data-hero-stagger
          >
            Sculpted Light.
            <span className="mt-1 block italic text-champagne-600">Elevated Living.</span>
          </h1>

          <p
            className="mt-7 max-w-md text-base leading-relaxed font-light text-taupe-600 sm:text-[1.0625rem]"
            data-hero-stagger
          >
            An ultra-luxury residential tower conceived in warm ivory limestone, curved glass, and
            brushed champagne metal—composed as quiet architecture above the horizon.
          </p>

          <div className="pointer-events-auto mt-10 flex flex-wrap items-center gap-4" data-hero-stagger>
            <a
              href="#residences"
              className="group inline-flex items-center gap-3 bg-charcoal-900 px-7 py-4 text-[0.72rem] font-medium tracking-[0.2em] text-ivory-50 uppercase transition-all duration-300 hover:bg-champagne-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
            >
              <span>{SITE_CONFIG.cta.primary}</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>

            <a
              href="#architecture"
              className="glass-ivory inline-flex items-center gap-2 border hairline-champagne px-7 py-4 text-[0.72rem] font-medium tracking-[0.2em] text-charcoal-900 uppercase transition-all duration-300 hover:border-champagne-500 hover:bg-ivory-200/80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
            >
              <span>{SITE_CONFIG.cta.secondary}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Right-Edge Floor Readout & Vertical Tick Scale (keyboard-focusable) */}
      <div
        ref={(el) => {
          scannerDomRefs.current.sliderEl = el
        }}
        role="slider"
        tabIndex={0}
        aria-label="Tower floor selector"
        aria-valuemin={safeMin}
        aria-valuemax={safeMax}
        aria-valuenow={displayFloor}
        onFocus={() => setIsScaleFocused(true)}
        onBlur={() => setIsScaleFocused(false)}
        onKeyDown={handleScaleKeyDown}
        className="pointer-events-auto absolute top-1/2 right-20 z-20 hidden -translate-y-1/2 flex-col items-end gap-2 rounded-sm p-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500 sm:right-24 md:flex"
      >
        <span className="pointer-events-none text-[0.58rem] font-medium tracking-[0.22em] text-taupe-500 uppercase">
          Level
        </span>
        <span
          ref={(el) => {
            scannerDomRefs.current.levelEl = el
          }}
          className="pointer-events-none font-display text-3xl leading-none font-light text-charcoal-900"
        >
          {String(displayFloor).padStart(2, '0')}
        </span>

        {/* Thin vertical tick scale */}
        <div className="pointer-events-none relative mt-2 flex h-40 w-6 flex-col justify-between py-1">
          {TICK_INDICES.map((tick) => (
            <span
              key={tick}
              className={`ml-auto block h-px bg-champagne-500/45 ${
                tick % 5 === 0 ? 'w-4' : 'w-2'
              }`}
            />
          ))}
          {/* Moving marker */}
          <span
            ref={(el) => {
              scannerDomRefs.current.markerEl = el
            }}
            style={{ bottom: `${markerPercent}%` }}
            className="absolute right-0 h-0.5 w-6 bg-champagne-600 transition-[bottom] duration-75"
          />
        </div>

        <span
          ref={(el) => {
            scannerDomRefs.current.liveEl = el
          }}
          aria-live="polite"
          className="sr-only"
        >
          Floor {floorInfo.floor}, {floorInfo.label}
        </span>
      </div>

      {/* Facade Caption (fades in between progress 0.5 and 0.9) */}
      <div
        data-hero-caption
        style={{ opacity: 0 }}
        className="pointer-events-none container-editorial absolute inset-x-0 bottom-20 z-10 sm:bottom-24"
      >
        <div className="glass-ivory max-w-md border hairline-champagne p-6 sm:p-8">
          <p className="eyebrow mb-2">01 — Facade Study</p>
          <h2 className="font-display text-3xl font-light text-charcoal-900 sm:text-4xl">
            Glass, stone and light
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-taupe-600 sm:text-sm">
            Cantilevered ivory limestone terraces and radiused low-iron glazing wrap every residence
            in panoramic daylight.
          </p>
        </div>
      </div>

      {/* Minimal Floating Bottom-Corner HUD */}
      <div
        data-hero-fade
        className="pointer-events-none container-editorial relative z-10 flex items-center justify-between pb-7"
      >
        <a
          href="#introduction"
          className="pointer-events-auto group inline-flex items-center gap-3 text-[0.68rem] font-medium tracking-[0.24em] text-taupe-600 uppercase transition-colors hover:text-charcoal-900"
        >
          <span className="glass-ivory flex h-7 w-7 items-center justify-center rounded-full border hairline-champagne transition-transform duration-300 group-hover:translate-y-0.5">
            <ArrowDown className="h-3 w-3 text-champagne-600" />
          </span>
          <span>Scroll to Explore</span>
        </a>

        <span className="glass-ivory rounded-full border hairline-champagne px-3.5 py-1.5 text-[0.62rem] font-medium tracking-[0.2em] text-champagne-600 uppercase">
          Drag to Orbit
        </span>
      </div>
    </section>
  )
}
