import introImg from '../../assets/aurelia-intro.jpg'

export function IntroductionSection() {
  return (
    <section
      id="introduction"
      aria-labelledby="intro-heading"
      className="section-spacing relative bg-ivory-100"
    >
      <div className="container-editorial">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Asymmetric Editorial Copy */}
          <div className="lg:col-span-5" data-reveal>
            <p className="eyebrow mb-4">01 — The Concept</p>
            <h2
              id="intro-heading"
              className="font-display text-4xl leading-[1.08] font-light text-charcoal-900 sm:text-5xl lg:text-[3.4rem]"
            >
              An Architectural Sanctuary Above the Horizon
            </h2>

            <div className="my-8 h-px w-20 bg-champagne-400/70" />

            <p className="text-base leading-relaxed font-light text-taupe-600">
              AURELIA RESIDENCES departs from conventional high-rise typology. Rather than a sheer
              glass monolith, the tower is composed as a sequence of luminous, curving stone
              volumes that soften the skyline and invite natural daylight deep into every terrace.
            </p>
            <p className="mt-5 text-sm leading-relaxed font-light text-taupe-500">
              Designed around proportion, calm materiality, and acoustic privacy, each elevation
              balances sculptural presence with intimate residential scale.
            </p>
          </div>

          {/* Large Architectural Visual */}
          <div className="lg:col-span-7" data-reveal>
            <div className="relative overflow-hidden border hairline-champagne bg-ivory-200">
              <div className="aspect-[16/11] w-full overflow-hidden">
                <img
                  src={introImg}
                  alt="Conceptual Champagne Ivory architectural facade of Aurelia Residences"
                  loading="lazy"
                  data-parallax
                  className="h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center justify-between border-t hairline-champagne bg-ivory-50/90 px-6 py-3.5">
                <span className="text-[0.65rem] font-medium tracking-[0.2em] text-taupe-600 uppercase">
                  Material Palette — Honed Limestone &amp; Champagne Metal
                </span>
                <span className="text-[0.65rem] tracking-[0.18em] text-champagne-600 uppercase">
                  Visual Study
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
