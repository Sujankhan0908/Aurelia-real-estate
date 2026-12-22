import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion, registerGsap } from '../animations/gsapSetup'
import { AmenitiesSection } from '../components/home/AmenitiesSection'
import { ArchitectureSection } from '../components/home/ArchitectureSection'
import { EnquirySection } from '../components/home/EnquirySection'
import { IntroductionSection } from '../components/home/IntroductionSection'
import { LocationSection } from '../components/home/LocationSection'
import { Footer } from '../components/layout/Footer'
import { Navbar } from '../components/layout/Navbar'
import { ScrollFilm } from '../components/stage/ScrollFilm'

export function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null)
  const [isDarkStage, setIsDarkStage] = useState(false)

  useEffect(() => {
    if (prefersReducedMotion() || !pageRef.current) return

    gsap.registerPlugin(ScrollTrigger)
    registerGsap()

    const ctx = gsap.context(() => {
      // Hero entrance stagger
      gsap.from('[data-hero-stagger]', {
        y: 26,
        opacity: 0,
        duration: 0.95,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })

      // Controlled section reveals below the film
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        })
      })

      // Subtle architectural image parallax (desktop/tablet only to keep mobile scrolling light)
      if (window.innerWidth >= 768) {
        gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach((img) => {
          gsap.fromTo(
            img,
            { scale: 1.05, yPercent: -3 },
            {
              scale: 1.05,
              yPercent: 3,
              ease: 'none',
              scrollTrigger: {
                trigger: img,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            },
          )
        })
      }
    }, pageRef)

    ScrollTrigger.refresh()

    return () => ctx.revert()
  }, [])

  return (
    <div ref={pageRef} className="min-h-screen bg-ivory-100 text-charcoal-900">
      <Navbar isDarkStage={isDarkStage} />
      <main>
        <ScrollFilm onDarkStageChange={setIsDarkStage} />
        <IntroductionSection />
        <ArchitectureSection />
        <AmenitiesSection />
        <LocationSection />
        <EnquirySection />
      </main>
      <Footer />
    </div>
  )
}
