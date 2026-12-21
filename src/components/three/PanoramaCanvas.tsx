import { OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { registerWebGLRenderer, THREE_CONFIG, type QualityTier } from '../../config/three'

interface PanoramaCanvasProps {
  imageUrl: string
  fallbackImageUrl: string
  qualityTier: QualityTier
  prefersReducedMotion: boolean
}

function PanoramaSphere({
  imageUrl,
  fallbackImageUrl,
}: {
  imageUrl: string
  fallbackImageUrl: string
}) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let active = true
    const loader = new THREE.TextureLoader()
    let loadedTex: THREE.Texture | null = null

    const applyTexture = (tex: THREE.Texture) => {
      if (!active) {
        tex.dispose()
        return
      }
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      tex.needsUpdate = true
      loadedTex = tex
      setTexture(tex)
    }

    loader.load(
      imageUrl,
      applyTexture,
      undefined,
      () => {
        if (!active) return
        loader.load(fallbackImageUrl, applyTexture)
      },
    )

    return () => {
      active = false
      if (loadedTex) {
        loadedTex.dispose()
      }
    }
  }, [imageUrl, fallbackImageUrl])

  if (!texture) return null

  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[500, 60, 40]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  )
}

export default function PanoramaCanvas({
  imageUrl,
  fallbackImageUrl,
  qualityTier,
  prefersReducedMotion,
}: PanoramaCanvasProps) {
  const quality = THREE_CONFIG.quality[qualityTier]
  const glRef = useRef<THREE.WebGLRenderer | null>(null)
  const unregisterRendererRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      unregisterRendererRef.current?.()
      unregisterRendererRef.current = null
      glRef.current?.dispose()
      glRef.current = null
    }
  }, [])

  return (
    <Canvas
      dpr={quality.dpr}
      onCreated={({ gl }) => {
        glRef.current = gl
        unregisterRendererRef.current?.()
        unregisterRendererRef.current = registerWebGLRenderer('PanoramaCanvas')
      }}
      gl={{
        antialias: quality.antialias,
        alpha: false,
        powerPreference: 'high-performance',
      }}
      camera={{ position: [0, 0, 0.1], fov: 72, near: 0.1, far: 1000 }}
      className="h-full w-full cursor-grab active:cursor-grabbing"
    >
      <color attach="background" args={['#FAF7F2']} />

      <PanoramaSphere imageUrl={imageUrl} fallbackImageUrl={fallbackImageUrl} />

      <OrbitControls
        enableZoom
        minDistance={0.1}
        maxDistance={120}
        enablePan={false}
        enableDamping={!prefersReducedMotion}
        dampingFactor={0.05}
        rotateSpeed={-0.45}
      />
    </Canvas>
  )
}
