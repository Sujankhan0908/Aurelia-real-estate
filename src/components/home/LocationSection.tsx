import { Compass, MapPin } from 'lucide-react'
import { SITE_CONFIG } from '../../config/site'

export function LocationSection() {
  return (
    <section
      id="location"
      aria-labelledby="location-heading"
      className="section-spacing relative z-10 border-t hairline-champagne bg-transparent md:z-auto md:bg-ivory-100"
    >
      <div className="container-editorial">
        <div className="grid items-center gap-8 md:gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Editorial Copy */}
          <div className="lg:col-span-5" data-reveal>
            <p className="eyebrow mb-3 md:mb-4">
              <span className="md:hidden">Location</span>
              <span className="hidden md:inline">05 — Location Preview</span>
            </p>
            <h2
              id="location-heading"
              className="font-display text-4xl leading-[1.08] font-light text-charcoal-900 sm:text-5xl"
            >
              Positioned for Horizon, Culture &amp; Calm
            </h2>

            <p className="mt-5 hidden text-base leading-relaxed font-light text-taupe-600 md:mt-6 md:block">
              The final site selection, district context, and surrounding landmarks for AURELIA
              RESIDENCES are currently forthcoming. This preview is reserved for verified site
              coordinates and neighborhood studies upon formal announcement.
            </p>

            {/* Mobile Card + Register Interest CTA */}
            <div className="mt-8 space-y-4 md:hidden">
              <div className="rounded-xl border hairline-champagne bg-[#FAF7F2]/92 p-5">
                <p className="font-display text-2xl font-normal text-charcoal-900">
                  Orientation &amp; Views
                </p>
                <p className="mt-2 text-[15px] leading-relaxed text-[#4A453D]">
                  Conceptual site plan — interactive neighborhood mapping will be introduced with
                  final site coordinates.
                </p>
              </div>
              <a
                href="#contact"
                className="inline-flex min-h-[48px] w-full items-center justify-center bg-[#1D1B18] px-6 py-3.5 text-[15px] font-medium text-[#FAF7F2]"
              >
                Register interest
              </a>
            </div>

            <div className="mt-8 hidden space-y-4 border-t hairline-champagne pt-6 md:block">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-champagne-600" />
                <div>
                  <p className="text-xs font-medium tracking-[0.16em] text-charcoal-900 uppercase">
                    Site &amp; District
                  </p>
                  <p className="mt-1 text-sm text-taupe-600">
                    {SITE_CONFIG.placeholders.address}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Compass className="mt-0.5 h-4 w-4 shrink-0 text-champagne-600" />
                <div>
                  <p className="text-xs font-medium tracking-[0.16em] text-charcoal-900 uppercase">
                    Orientation &amp; Views
                  </p>
                  <p className="mt-1 text-sm text-taupe-600">
                    Conceptual site plan — interactive neighborhood mapping will be introduced
                    with final site coordinates.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Architectural Placeholder Map (hidden on mobile <768px) */}
          <div className="hidden md:block lg:col-span-7" data-reveal>
            <div className="relative overflow-hidden border hairline-champagne bg-ivory-200/70">
              <div className="relative aspect-[16/10] w-full">
                <svg
                  viewBox="0 0 800 500"
                  className="h-full w-full"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label="Conceptual architectural site map placeholder"
                >
                  <rect width="800" height="500" fill="#F3EDE3" />

                  {/* Subtle topographic / urban grid */}
                  <g stroke="#DED5C6" strokeWidth="1">
                    <path d="M0 95 H800" />
                    <path d="M0 190 H800" />
                    <path d="M0 295 H800" />
                    <path d="M0 395 H800" />
                    <path d="M130 0 V500" />
                    <path d="M275 0 V500" />
                    <path d="M430 0 V500" />
                    <path d="M590 0 V500" />
                    <path d="M710 0 V500" />
                  </g>

                  {/* Curved topographic avenue contour */}
                  <path
                    d="M-20 380 C180 350, 320 260, 480 245 C630 230, 720 150, 820 120"
                    stroke="#C5B9A5"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                  />
                  <path
                    d="M-20 430 C210 395, 360 310, 520 295 C670 280, 745 205, 820 175"
                    stroke="#B89B6A"
                    strokeOpacity="0.35"
                    strokeWidth="1.5"
                  />

                  {/* Architectural site parcel */}
                  <circle cx="430" cy="245" r="78" stroke="#B89B6A" strokeOpacity="0.28" strokeDasharray="4 4" />
                  <circle cx="430" cy="245" r="42" fill="#FAF7F2" fillOpacity="0.8" stroke="#B89B6A" strokeOpacity="0.6" />
                  <circle cx="430" cy="245" r="8" fill="#B89B6A" />

                  {/* Compass rose */}
                  <g transform="translate(725, 70)" stroke="#8C8275" strokeWidth="1">
                    <circle cx="0" cy="0" r="22" strokeOpacity="0.4" />
                    <line x1="0" y1="-26" x2="0" y2="26" strokeOpacity="0.5" />
                    <line x1="-26" y1="0" x2="26" y2="0" strokeOpacity="0.5" />
                    <text
                      x="0"
                      y="-30"
                      textAnchor="middle"
                      fill="#6E655A"
                      fontSize="10"
                      letterSpacing="2"
                      stroke="none"
                    >
                      N
                    </text>
                  </g>
                </svg>

                {/* Overlay Plaque */}
                <div className="glass-ivory absolute bottom-5 left-5 border hairline-champagne px-5 py-3.5">
                  <p className="text-[0.62rem] font-medium tracking-[0.22em] text-champagne-600 uppercase">
                    Conceptual Site Study
                  </p>
                  <p className="mt-0.5 font-display text-lg text-charcoal-900">
                    {SITE_CONFIG.placeholders.address}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
