import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion, registerGsap } from '../animations/gsapSetup'
import { AmenitiesSection } from '../components/home/AmenitiesSection'
import { ArchitectureSection } from '../components/home/ArchitectureSection'
import { EnquirySection } from '../components/home/EnquirySection'
import { HeroSection } from '../components/home/HeroSection'
import { IntroductionSection } from '../components/home/IntroductionSection'
import { LocationSection } from '../components/home/LocationSection'
import { ResidencesSection } from '../components/home/ResidencesSection'
import { Footer } from '../components/layout/Footer'
import { Navbar } from '../components/layout/Navbar'

export function HomePage() {
  const pageRef = useRef<HTMLDivElement>(null)
  const scrollProgressRef = useRef(0)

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

      // Scroll-driven 3D camera progress (0..1 across hero scroll)
      ScrollTrigger.create({
        trigger: '#home',
        start: 'top top',
        end: 'bottom top',
        scrub: 0.8,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress
        },
      })

      // Smoothly fade hero typography between 30% and 70% scroll progress
      gsap.fromTo(
        '[data-hero-fade]',
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: '#home',
            start: '30% top',
            end: '70% top',
            scrub: true,
          },
        },
      )

      // Controlled section reveals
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

      // Subtle architectural image parallax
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
    }, pageRef)

    ScrollTrigger.refresh()

    return () => ctx.revert()
  }, [])

  return (
    <div ref={pageRef} className="min-h-screen bg-ivory-100 text-charcoal-900">
      <Navbar />
      <main>
        <HeroSection scrollProgressRef={scrollProgressRef} />
        <IntroductionSection />
        <ArchitectureSection />
        <ResidencesSection />
        <AmenitiesSection />
        <LocationSection />
        <EnquirySection />
      </main>
      <Footer />
    </div>
  )
}
