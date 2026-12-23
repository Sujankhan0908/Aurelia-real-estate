import { SITE_CONFIG } from '../../config/site'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="relative z-20 border-t hairline-champagne bg-[#FAF7F2] py-10 text-[#1D1B18] md:z-auto md:bg-ivory-200/60 md:py-14 md:text-charcoal-700">
      <div className="container-editorial">
        <div className="grid gap-8 md:grid-cols-12 md:items-end md:gap-10">
          <div className="text-center md:col-span-5 md:text-left">
            <div className="flex flex-col items-center leading-none md:items-start">
              <span className="font-display text-2xl font-medium tracking-[0.22em] text-charcoal-900">
                {SITE_CONFIG.brand.name}
              </span>
              <span className="mt-1 text-[0.6rem] font-medium tracking-[0.42em] text-champagne-600">
                {SITE_CONFIG.brand.subtitle}
              </span>
            </div>
            <p className="mt-4 hidden max-w-sm text-xs leading-relaxed text-taupe-600 md:block">
              {SITE_CONFIG.placeholders.notice}
            </p>
          </div>

          <nav aria-label="Footer Navigation" className="md:col-span-7 md:flex md:justify-end">
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2.5 md:justify-end md:gap-x-8 md:gap-y-3">
              {SITE_CONFIG.navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-[0.75rem] font-medium tracking-[0.14em] text-[#1D1B18]/85 transition-colors hover:text-charcoal-900 md:text-[0.7rem] md:tracking-[0.18em] md:text-taupe-600 md:uppercase"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-3 border-t hairline-champagne pt-6 text-center text-[0.75rem] tracking-wider text-[#1D1B18]/80 sm:flex-row sm:items-center md:mt-10 md:text-left md:text-[0.7rem] md:text-taupe-500">
          <p>&copy; {currentYear} {SITE_CONFIG.brand.fullName}. All rights reserved.</p>
          <p className="hidden md:block">{SITE_CONFIG.placeholders.galleryHours}</p>
        </div>
      </div>
    </footer>
  )
}
