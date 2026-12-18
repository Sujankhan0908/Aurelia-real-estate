import { ArrowUpRight, Compass } from 'lucide-react'
import { useState } from 'react'
import residenceImg from '../../assets/aurelia-residence.jpg'
import { SITE_CONFIG } from '../../config/site'
import { THREE_CONFIG, type RoomId } from '../../config/three'
import { FloorplanViewer } from '../three/FloorplanViewer'
import { PanoramaViewer } from '../three/PanoramaViewer'

export function ResidencesSection() {
  const [activeRoomId, setActiveRoomId] = useState<RoomId | null>(null)

  return (
    <section
      id="residences"
      aria-labelledby="residences-heading"
      className="section-spacing relative bg-ivory-100"
    >
      <div className="container-editorial">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Interactive Floorplan & Room Pin Explorer */}
          <div className="lg:col-span-8" data-reveal>
            <FloorplanViewer
              modelUrl={THREE_CONFIG.floorplanModelUrl}
              fallbackImageUrl={residenceImg}
              rooms={THREE_CONFIG.panoramaRooms}
              activeRoomId={activeRoomId}
              onSelectRoom={setActiveRoomId}
            />
          </div>

          {/* Overlapping Editorial Ivory Block */}
          <div
            className="relative z-10 mt-4 border hairline-champagne bg-ivory-50/95 p-7 shadow-[0_24px_60px_rgba(29,28,26,0.06)] backdrop-blur-md sm:p-10 lg:-ml-20 lg:mt-0 lg:col-span-5 lg:p-11"
            data-reveal
          >
            <p className="eyebrow mb-4">03 — The Residences</p>
            <h2
              id="residences-heading"
              className="font-display text-3xl leading-[1.1] font-light text-charcoal-900 sm:text-4xl"
            >
              Quiet Proportions, Panoramic Daylight
            </h2>

            <p className="mt-5 text-sm leading-relaxed font-light text-taupe-600">
              Each residence is conceived as a private sky pavilion—defined by honed travertine
              surfaces, curved plaster thresholds, and expansive terraces oriented for natural
              cross-light.
            </p>

            <div className="mt-6 border-t hairline-champagne pt-5">
              <p className="text-[0.68rem] font-medium tracking-[0.2em] text-champagne-600 uppercase">
                Interactive 360° Interior Study
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-taupe-500">
                Select any room pin on the residence plan—or launch the tour below—to explore the
                Great Room, Primary Suite, Kitchen &amp; Dining, and Terrace.
              </p>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setActiveRoomId('great-room')}
                className="group inline-flex w-full items-center justify-between border border-charcoal-900 bg-charcoal-900 px-6 py-4 text-[0.72rem] font-medium tracking-[0.2em] text-ivory-50 uppercase transition-all duration-300 hover:border-champagne-600 hover:bg-champagne-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Compass className="h-4 w-4 text-champagne-300" />
                  <span>Explore 360° Residence</span>
                </span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <a
                href="#contact"
                className="inline-flex w-full items-center justify-between border hairline-champagne bg-ivory-100/70 px-6 py-3.5 text-[0.68rem] font-medium tracking-[0.18em] text-charcoal-900 uppercase transition-colors duration-300 hover:border-champagne-500 hover:bg-ivory-200/70"
              >
                <span>{SITE_CONFIG.cta.consultation}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-champagne-600" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 360° Panorama Room Viewer Modal */}
      {activeRoomId !== null && (
        <PanoramaViewer
          rooms={THREE_CONFIG.panoramaRooms}
          activeRoomId={activeRoomId}
          onRoomChange={setActiveRoomId}
          onClose={() => setActiveRoomId(null)}
          fallbackImageUrl={residenceImg}
        />
      )}
    </section>
  )
}
