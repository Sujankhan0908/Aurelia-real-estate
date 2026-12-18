import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SITE_CONFIG } from '../../config/site'
import { useScrollState } from '../../hooks/useScrollState'

export function Navbar() {
  const { isScrolled } = useScrollState(40)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        isScrolled
          ? 'glass-ivory border-b hairline-champagne py-3.5 shadow-[0_8px_32px_rgba(29,28,26,0.04)]'
          : 'border-b border-transparent bg-transparent py-6'
      }`}
    >
      <nav
        aria-label="Primary Navigation"
        className="container-editorial flex items-center justify-between gap-6"
      >
        {/* Wordmark */}
        <a
          href="#home"
          className="group flex flex-col leading-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500"
        >
          <span className="font-display text-2xl font-medium tracking-[0.22em] text-charcoal-900 sm:text-[1.65rem]">
            {SITE_CONFIG.brand.name}
          </span>
          <span className="mt-1 text-[0.58rem] font-medium tracking-[0.42em] text-champagne-600">
            {SITE_CONFIG.brand.subtitle}
          </span>
        </a>

        {/* Desktop Links */}
        <ul className="hidden items-center gap-8 lg:flex">
          {SITE_CONFIG.navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="relative py-1 text-[0.75rem] font-medium tracking-[0.16em] text-charcoal-700 uppercase transition-colors duration-300 hover:text-charcoal-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500 after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-champagne-500 after:transition-all after:duration-300 hover:after:w-full"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        {/* Desktop CTA + Mobile Toggle */}
        <div className="flex items-center gap-4">
          <a
            href="#residences"
            className="hidden items-center justify-center border border-champagne-500/60 bg-ivory-50/70 px-5 py-2.5 text-[0.7rem] font-medium tracking-[0.18em] text-charcoal-900 uppercase transition-all duration-300 hover:border-champagne-600 hover:bg-champagne-500 hover:text-ivory-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-500 sm:inline-flex"
          >
            {SITE_CONFIG.cta.primary}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center border hairline-champagne bg-ivory-50/80 text-charcoal-900 transition-colors hover:border-champagne-500 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="glass-ivory border-t hairline-champagne lg:hidden"
        >
          <div className="container-editorial flex flex-col gap-5 py-8">
            <ul className="flex flex-col gap-4">
              {SITE_CONFIG.navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="block py-1.5 font-display text-2xl font-normal tracking-wide text-charcoal-900 transition-colors hover:text-champagne-600"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="#residences"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex w-full items-center justify-center border border-champagne-500 bg-charcoal-900 px-6 py-3.5 text-xs font-medium tracking-[0.2em] text-ivory-50 uppercase transition-colors hover:bg-champagne-600"
            >
              {SITE_CONFIG.cta.primary}
            </a>
          </div>
        </div>
      )}
    </header>
  )
}
