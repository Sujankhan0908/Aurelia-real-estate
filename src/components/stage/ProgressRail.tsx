import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { JOURNEY_WAYPOINTS } from '../../config/stage'

interface ProgressRailProps {
  visible: boolean
  activeWaypointId: string
}

export function ProgressRail({ visible, activeWaypointId }: ProgressRailProps) {
  const handleSelect = (progress: number) => {
    const st = ScrollTrigger.getById('scroll-film')
    if (!st) return
    const targetY = st.start + (st.end - st.start) * progress
    window.scrollTo({ top: targetY, behavior: 'smooth' })
  }

  return (
    <nav
      aria-label="Architectural Journey Progress"
      className={`fixed top-1/2 right-3 z-40 flex -translate-y-1/2 flex-col items-end gap-3 transition-opacity duration-500 sm:right-6 ${
        visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      {JOURNEY_WAYPOINTS.map((wp) => {
        const isActive = wp.id === activeWaypointId
        return (
          <button
            key={wp.id}
            type="button"
            onClick={() => handleSelect(wp.progress)}
            aria-label={`Jump to ${wp.label}`}
            aria-current={isActive ? 'step' : undefined}
            className="group flex items-center gap-3 rounded-full py-1 pl-2 pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-500"
          >
            <span
              className={`glass-ivory hidden rounded-full border hairline-champagne px-2.5 py-0.5 text-[0.58rem] font-medium tracking-[0.18em] text-charcoal-900 uppercase transition-opacity duration-300 sm:inline ${
                isActive
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              }`}
            >
              {wp.label}
            </span>
            <span
              className={`block rounded-full border transition-all duration-300 ${
                isActive
                  ? 'h-3 w-3 border-champagne-500 bg-champagne-500 shadow-[0_0_0_4px_rgba(184,155,106,0.22)]'
                  : 'h-2 w-2 border-champagne-500/70 bg-ivory-50/60 group-hover:scale-125 group-hover:border-champagne-500'
              }`}
            />
          </button>
        )
      })}
    </nav>
  )
}
