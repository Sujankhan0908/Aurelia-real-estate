import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ThreeErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.warn('3D scene fallback engaged:', error, info.componentStack)
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

interface TowerPosterFallbackProps {
  isLoading?: boolean
}

/**
 * Lightweight architectural silhouette poster rendered before WebGL hydrates
 * or when WebGL is unavailable on low-capability devices.
 */
export function TowerPosterFallback({ isLoading = false }: TowerPosterFallbackProps) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-ivory-50 via-ivory-100 to-ivory-200/80"
      aria-label="Aurelia Residences architectural massing study"
    >
      {/* Subtle architectural elevation SVG */}
      <svg
        viewBox="0 0 420 620"
        className="h-[78%] w-auto opacity-85"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="towerIvory" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FCFAF7" />
            <stop offset="60%" stopColor="#EBE3D5" />
            <stop offset="100%" stopColor="#D6C9B4" />
          </linearGradient>
          <linearGradient id="champagneLine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9AF82" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#9A7E50" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Podium */}
        <rect x="65" y="515" width="290" height="36" rx="4" fill="#E6DDD0" stroke="#B89B6A" strokeOpacity="0.35" />
        <rect x="95" y="485" width="230" height="32" rx="4" fill="#EFE8DC" stroke="#B89B6A" strokeOpacity="0.35" />

        {/* Secondary lower volume */}
        <path
          d="M125 485 L125 220 C125 196 165 182 210 182 L210 485 Z"
          fill="url(#towerIvory)"
          stroke="#B89B6A"
          strokeOpacity="0.45"
        />

        {/* Primary sculpted volume */}
        <path
          d="M168 485 L168 95 C168 72 252 72 252 95 L252 485 Z"
          fill="url(#towerIvory)"
          stroke="#B89B6A"
          strokeOpacity="0.55"
        />

        {/* Crown */}
        <path d="M182 95 L210 42 L238 95" stroke="url(#champagneLine)" strokeWidth="1.5" />
        <line x1="210" y1="42" x2="210" y2="485" stroke="url(#champagneLine)" strokeWidth="1" />

        {/* Horizontal floor slab rhythm */}
        {Array.from({ length: 14 }).map((_, i) => {
          const y = 130 + i * 24
          return (
            <line
              key={i}
              x1="170"
              y1={y}
              x2="250"
              y2={y}
              stroke="#B89B6A"
              strokeOpacity="0.28"
              strokeWidth="0.9"
            />
          )
        })}
      </svg>

      {isLoading && (
        <div className="pointer-events-none absolute bottom-6 right-6 flex items-center gap-2 rounded-full border hairline-champagne bg-ivory-50/80 px-3.5 py-1.5 backdrop-blur-md">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne-500" />
          <span className="text-[10px] font-medium tracking-[0.2em] text-taupe-600 uppercase">
            Preparing 3D Study
          </span>
        </div>
      )}
    </div>
  )
}
