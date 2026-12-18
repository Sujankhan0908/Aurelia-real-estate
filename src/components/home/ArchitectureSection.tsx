import crownImg from '../../assets/aurelia-crown.jpg'

const ARCHITECTURAL_PILLARS = [
  {
    index: '01',
    title: 'Sculptural Interconnected Volumes',
    description:
      'Stepped, interlocking tower forms create private sky-terraces and reduce wind load while giving the silhouette a fluid, asymmetrical poise.',
  },
  {
    index: '02',
    title: 'Flowing Ivory-White Facade',
    description:
      'Continuous horizontal limestone-toned bands wrap the structure in warm daylight reflectance, shifting subtly from morning cream to dusk champagne.',
  },
  {
    index: '03',
    title: 'Curved Glass Balconies',
    description:
      'Panoramic, radiused low-iron glazing frames uninterrupted horizon views while shielding outdoor living terraces.',
  },
  {
    index: '04',
    title: 'Champagne-Metal Details',
    description:
      'Brushed champagne-bronze vertical fins and chamfered mullions articulate the vertical rhythm with quiet metallic precision.',
  },
  {
    index: '05',
    title: 'Distinctive Architectural Crown',
    description:
      'A tapered sculptural crown completes the skyline profile, housing upper-tier sky pavilions and bespoke ambient lighting.',
  },
  {
    index: '06',
    title: 'Landscaped Multi-Level Podium',
    description:
      'Terraced limestone plinths integrate shaded gardens, arrival courts, and serene water basins at the tower’s base.',
  },
] as const

export function ArchitectureSection() {
  return (
    <section
      id="architecture"
      aria-labelledby="architecture-heading"
      className="section-spacing border-t hairline-champagne bg-ivory-200/45"
    >
      <div className="container-editorial">
        <div className="mb-14 max-w-2xl" data-reveal>
          <p className="eyebrow mb-4">02 — Architectural Vision</p>
          <h2
            id="architecture-heading"
            className="font-display text-4xl leading-[1.08] font-light text-charcoal-900 sm:text-5xl"
          >
            Precision in Stone, Glass &amp; Champagne Light
          </h2>
        </div>

        <div className="grid gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
          {/* Sticky Architectural Detail Image */}
          <div className="lg:sticky lg:top-28 lg:col-span-5" data-reveal>
            <div className="overflow-hidden border hairline-champagne bg-ivory-100">
              <div className="aspect-[4/5] w-full overflow-hidden">
                <img
                  src={crownImg}
                  alt="Architectural detail of curved glass balconies and champagne-metal crown"
                  loading="lazy"
                  data-parallax
                  className="h-full w-full object-cover object-center"
                />
              </div>
              <div className="border-t hairline-champagne bg-ivory-50 px-6 py-4">
                <p className="text-[0.68rem] font-medium tracking-[0.2em] text-champagne-600 uppercase">
                  Facade &amp; Crown Study
                </p>
                <p className="mt-1 text-xs leading-relaxed text-taupe-600">
                  Conceptual architectural rendering. Final engineering and facade detailing will
                  accompany the Phase 02 tower model.
                </p>
              </div>
            </div>
          </div>

          {/* Editorial Numbered Index (Non-card layout) */}
          <div className="lg:col-span-7">
            <div className="divide-y hairline-champagne border-y hairline-champagne">
              {ARCHITECTURAL_PILLARS.map((pillar) => (
                <article
                  key={pillar.index}
                  data-reveal
                  className="group grid gap-3 py-7 transition-colors duration-300 hover:bg-ivory-50/60 sm:grid-cols-12 sm:items-baseline sm:px-4"
                >
                  <span className="font-display text-xl text-champagne-600 sm:col-span-2">
                    {pillar.index}
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-2xl font-normal text-charcoal-900 transition-colors group-hover:text-champagne-600">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed font-light text-taupe-600">
                      {pillar.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
