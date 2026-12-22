import amenityImg from '../../assets/aurelia-amenity.jpg'

const AMENITY_PREVIEWS = [
  {
    chapter: 'Design Concept 01',
    title: 'Daylit Thermal & Pool Sanctuary',
    note: 'Design concept only — not a confirmed facility. Final amenity program to be announced.',
  },
  {
    chapter: 'Design Concept 02',
    title: 'Private Resident Salon & Library',
    note: 'Design concept only — subject to final architectural and operational specification.',
  },
  {
    chapter: 'Design Concept 03',
    title: 'Landscaped Podium & Sky Terraces',
    note: 'Design concept only — botanical stonework and shaded walks under study.',
  },
] as const

export function AmenitiesSection() {
  return (
    <section
      id="amenities"
      aria-labelledby="amenities-heading"
      className="section-spacing border-t hairline-champagne bg-ivory-200/40"
    >
      <div className="container-editorial">
        <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end" data-reveal>
          <div className="max-w-xl">
            <p className="eyebrow mb-4">04 — Amenities Preview</p>
            <h2
              id="amenities-heading"
              className="font-display text-4xl leading-[1.08] font-light text-charcoal-900 sm:text-5xl"
            >
              Spaces Dedicated to Calm &amp; Ritual
            </h2>
          </div>
          <p className="max-w-sm text-[15px] leading-relaxed text-taupe-600 md:text-xs">
            Every shared sanctuary extends the quiet materiality of the residences—honed stone,
            filtered daylight, and discreet concierge hospitality.
          </p>
        </div>

        {/* Asymmetric Visual Grid */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Primary Feature Visual */}
          <div className="lg:col-span-7" data-reveal>
            <div className="group relative h-full overflow-hidden border hairline-champagne bg-ivory-100">
              <div className="aspect-[16/11] w-full overflow-hidden lg:aspect-auto lg:h-full lg:min-h-[460px]">
                <img
                  src={amenityImg}
                  alt="Travertine limestone wellness sanctuary with calm mineral pool"
                  loading="lazy"
                  data-parallax
                  className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
                />
              </div>
              <div className="border-t hairline-champagne bg-ivory-50/95 px-6 py-4 lg:absolute lg:inset-x-6 lg:bottom-6 lg:border">
                <p className="text-[0.8125rem] font-medium tracking-[0.04em] text-[#A58B62] md:text-[0.65rem] md:tracking-[0.22em] md:text-champagne-600 md:uppercase">
                  Design concept, not a confirmed facility
                </p>
                <p className="mt-1 font-display text-xl text-charcoal-900">
                  Travertine Colonnade &amp; Natural Skylight Study
                </p>
              </div>
            </div>
          </div>

          {/* Staggered Editorial Pillars */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            {AMENITY_PREVIEWS.map((item, idx) => (
              <article
                key={item.chapter}
                data-reveal
                className="flex flex-1 flex-col justify-between border hairline-champagne bg-ivory-50/85 p-7 transition-colors duration-300 hover:border-champagne-500/70"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[0.65rem] font-medium tracking-[0.22em] text-champagne-600 uppercase">
                    {item.chapter}
                  </span>
                  <span className="font-display text-lg text-taupe-400">0{idx + 1}</span>
                </div>
                <div className="mt-5">
                  <h3 className="font-display text-2xl font-normal text-charcoal-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-taupe-600 md:text-xs md:text-taupe-500">
                    {item.note}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
