import { ArrowDown, ArrowUpRight } from 'lucide-react'
import type { MutableRefObject } from 'react'
import { SITE_CONFIG } from '../../config/site'
import { THREE_CONFIG } from '../../config/three'
import { TowerScene } from '../three/TowerScene'

interface HeroSectionProps {
  scrollProgressRef?: MutableRefObject<number>
}

export function HeroSection({ scrollProgressRef }: HeroSectionProps) {
  return (
    <section
      id="home"
      aria-label="Aurelia Residences Hero"
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-ivory-100"
    >
      {/* Full-Bleed 3D Architectural Canvas (100vw x 100vh) */}
      <div className="absolute inset-0 h-full w-full">
        <TowerScene
          modelUrl={THREE_CONFIG.defaultModelUrl}
          cameraPreset="hero"
          scrollProgressRef={scrollProgressRef}
        />
      </div>

      {/* Soft Champagne Ivory readability feather behind left-side typography */}
      <div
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

      {/* Minimal Floating Bottom-Corner HUD */}
      <div className="pointer-events-none container-editorial relative z-10 flex items-center justify-between pb-7">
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
