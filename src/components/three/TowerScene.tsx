import { lazy, Suspense } from 'react'
import type { TowerSceneContract } from '../../config/three'
import { useDeviceCapability } from '../../hooks/useDeviceCapability'
import { useInViewOnce } from '../../hooks/useInViewOnce'
import { ThreeErrorBoundary, TowerPosterFallback } from './SceneLoader'

const TowerSceneCanvas = lazy(() => import('./TowerSceneCanvas'))

export function TowerScene(props: TowerSceneContract) {
  const { qualityTier, prefersReducedMotion, isMobile } = useDeviceCapability()
  const { ref, hasEntered } = useInViewOnce<HTMLDivElement>('120px')

  return (
    <div ref={ref} className="relative h-full w-full">
      {!hasEntered ? (
        <TowerPosterFallback isLoading={false} />
      ) : (
        <ThreeErrorBoundary fallback={<TowerPosterFallback isLoading={false} />}>
          <Suspense fallback={<TowerPosterFallback isLoading={true} />}>
            <TowerSceneCanvas
              {...props}
              qualityTier={qualityTier}
              prefersReducedMotion={prefersReducedMotion}
              isMobile={isMobile}
            />
          </Suspense>
        </ThreeErrorBoundary>
      )}
    </div>
  )
}
