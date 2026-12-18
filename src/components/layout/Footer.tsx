import { SITE_CONFIG } from '../../config/site'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t hairline-champagne bg-ivory-200/60 py-14 text-charcoal-700">
      <div className="container-editorial">
        <div className="grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <div className="flex flex-col leading-none">
              <span className="font-display text-2xl font-medium tracking-[0.22em] text-charcoal-900">
                {SITE_CONFIG.brand.name}
              </span>
              <span className="mt-1 text-[0.6rem] font-medium tracking-[0.42em] text-champagne-600">
                {SITE_CONFIG.brand.subtitle}
              </span>
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-taupe-600">
              {SITE_CONFIG.placeholders.notice}
            </p>
          </div>

          <nav aria-label="Footer Navigation" className="md:col-span-7 md:flex md:justify-end">
            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              {SITE_CONFIG.navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-[0.7rem] font-medium tracking-[0.18em] text-taupe-600 uppercase transition-colors hover:text-charcoal-900"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-4 border-t hairline-champagne pt-6 text-[0.7rem] tracking-wider text-taupe-500 sm:flex-row sm:items-center">
          <p>&copy; {currentYear} {SITE_CONFIG.brand.fullName}. All rights reserved.</p>
          <p>{SITE_CONFIG.placeholders.galleryHours}</p>
        </div>
      </div>
    </footer>
  )
}
