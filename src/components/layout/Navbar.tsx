import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Menu, X } from 'lucide-react'
import { useEffect, useState, type MouseEvent } from 'react'
import { SITE_CONFIG } from '../../config/site'
import { useScrollState } from '../../hooks/useScrollState'

interface NavbarProps {
  isDarkStage?: boolean
}

export function Navbar({ isDarkStage = false }: NavbarProps) {
  const { isScrolled } = useScrollState(40)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileOpen(false)

    if (href === '#home') {
      e.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    if (href === '#residences') {
      const st = ScrollTrigger.getById('scroll-film')
      if (st) {
        e.preventDefault()
        const targetY = st.start + (st.end - st.start) * 0.36
        window.scrollTo({ top: targetY, behavior: 'smooth' })
      }
    }
  }

  return (
    <header
      data-nav-tone={isDarkStage ? 'dark' : 'light'}
      style={{
        backgroundColor: isDarkStage
          ? 'transparent'
          : isScrolled
            ? 'var(--nav-glass)'
            : 'transparent',
        borderColor: isDarkStage
          ? 'var(--nav-border)'
          : isScrolled
            ? 'var(--nav-border)'
            : 'transparent',
      }}
      className={`fixed inset-x-0 top-0 z-50 border-b transition-all duration-500 ${
        isScrolled && !isDarkStage ? 'py-3.5 backdrop-blur-md shadow-[0_8px_32px_rgba(29,28,26,0.04)]' : isDarkStage ? 'py-4' : 'py-6'
      }`}
    >
      <nav
        aria-label="Primary Navigation"
        className="container-editorial flex items-center justify-between gap-6"
      >
        {/* Wordmark */}
        <a
          href="#home"
          onClick={(e) => handleNavClick(e, '#home')}
          className="group flex flex-col leading-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--nav-accent)]"
        >
          <span className="font-display text-2xl font-medium tracking-[0.22em] text-[var(--nav-text)] sm:text-[1.65rem]">
            {SITE_CONFIG.brand.name}
          </span>
          <span className="mt-1 text-[0.58rem] font-medium tracking-[0.42em] text-[var(--nav-accent)]">
            {SITE_CONFIG.brand.subtitle}
          </span>
        </a>

        {/* Desktop Links */}
        <ul className="hidden items-center gap-8 lg:flex">
          {SITE_CONFIG.navItems.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
                className="relative py-1 text-[0.75rem] font-medium tracking-[0.16em] text-[var(--nav-muted)] uppercase transition-colors duration-300 hover:text-[var(--nav-text)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--nav-accent)] after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-[var(--nav-accent)] after:transition-all after:duration-300 hover:after:w-full"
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
            onClick={(e) => handleNavClick(e, '#residences')}
            style={{ borderColor: 'var(--nav-border)' }}
            className="hidden items-center justify-center border px-5 py-2.5 text-[0.7rem] font-medium tracking-[0.18em] text-[var(--nav-text)] uppercase transition-all duration-300 hover:border-[var(--nav-accent)] hover:bg-[var(--nav-accent)] hover:text-charcoal-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--nav-accent)] md:inline-flex"
          >
            {SITE_CONFIG.cta.primary}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            style={{ borderColor: 'var(--nav-border)' }}
            className="inline-flex h-11 w-11 items-center justify-center border text-[var(--nav-text)] transition-colors hover:border-[var(--nav-accent)] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Full-Screen Menu (< 768px) & Tablet Drawer (768px-1023px) */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          style={{ backgroundColor: 'var(--nav-glass)', borderColor: 'var(--nav-border)' }}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#FAF7F2] px-6 py-6 md:static md:inset-auto md:border-t md:backdrop-blur-md lg:hidden"
        >
          <div className="flex items-center justify-between md:hidden">
            <a
              href="#home"
              onClick={(e) => handleNavClick(e, '#home')}
              className="flex flex-col leading-none"
            >
              <span className="font-display text-2xl font-medium tracking-[0.22em] text-[#1D1B18]">
                {SITE_CONFIG.brand.name}
              </span>
              <span className="mt-1 text-[0.58rem] font-medium tracking-[0.42em] text-[#A58B62]">
                {SITE_CONFIG.brand.subtitle}
              </span>
            </a>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center border border-[#A58B62]/30 text-[#1D1B18]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-1 flex-col justify-center gap-6 py-6 md:container-editorial md:flex-none md:gap-5 md:py-8">
            <ul className="flex flex-col divide-y divide-[#DED5C6] border-y border-[#DED5C6] md:divide-y-0 md:border-0 md:gap-4">
              {SITE_CONFIG.navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className="flex min-h-[52px] items-center font-display text-3xl font-normal tracking-wide text-[#1D1B18] transition-colors hover:text-[#A58B62] md:min-h-[44px] md:text-2xl md:text-[var(--nav-text)] md:hover:text-[var(--nav-accent)]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="#contact"
              onClick={(e) => handleNavClick(e, '#contact')}
              className="mt-2 inline-flex min-h-[48px] w-full items-center justify-center bg-[#1D1B18] px-6 py-3.5 text-sm font-medium text-[#FAF7F2] transition-colors md:hidden"
            >
              {SITE_CONFIG.cta.consultation}
            </a>
            <a
              href="#residences"
              onClick={(e) => handleNavClick(e, '#residences')}
              style={{ borderColor: 'var(--nav-border)' }}
              className="mt-2 hidden min-h-[48px] w-full items-center justify-center border bg-transparent px-6 py-3.5 text-xs font-medium tracking-[0.2em] text-[var(--nav-text)] uppercase transition-colors hover:bg-[var(--nav-accent)] hover:text-charcoal-900 md:inline-flex"
            >
              {SITE_CONFIG.cta.primary}
            </a>
          </div>
        </div>
      )}
    </header>
  )
}
