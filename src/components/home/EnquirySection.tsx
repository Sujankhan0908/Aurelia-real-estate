import { ArrowUpRight, CheckCircle2, Mail, Phone } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { SITE_CONFIG } from '../../config/site'

export function EnquirySection() {
  const [submitted, setSubmitted] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [interest, setInterest] = useState('Private Residence')
  const [notes, setNotes] = useState('')

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) return
    setSubmitted(true)
  }

  return (
    <section
      id="contact"
      aria-labelledby="enquiry-heading"
      className="section-spacing relative z-10 border-t hairline-champagne bg-transparent md:z-auto md:bg-ivory-200/55"
    >
      <div className="container-editorial">
        <div className="grid gap-8 md:gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Editorial Invitation */}
          <div className="lg:col-span-5" data-reveal>
            <p className="eyebrow mb-3 hidden md:mb-4 md:block">06 — Private Office</p>
            <h2
              id="enquiry-heading"
              className="font-display text-4xl leading-[1.08] font-light text-charcoal-900 sm:text-5xl"
            >
              {SITE_CONFIG.cta.consultation}
            </h2>
            <p className="mt-5 hidden text-base leading-relaxed font-light text-taupe-600 md:block">
              Register your interest to receive the architectural monograph and private release
              invitations as floorplans and residence details are unveiled.
            </p>

            {/* Contact Details Placeholder (hidden on mobile <768px) */}
            <div className="mt-10 hidden space-y-5 border-t hairline-champagne pt-7 md:block">
              <div className="flex items-center gap-3.5 text-sm text-charcoal-700">
                <Phone className="h-4 w-4 text-champagne-600" />
                <span>{SITE_CONFIG.placeholders.phone}</span>
              </div>
              <div className="flex items-center gap-3.5 text-sm text-charcoal-700">
                <Mail className="h-4 w-4 text-champagne-600" />
                <span>{SITE_CONFIG.placeholders.email}</span>
              </div>
              <p className="text-xs tracking-wide text-taupe-500">
                {SITE_CONFIG.placeholders.galleryHours} (Placeholder contact details)
              </p>
            </div>
          </div>

          {/* Right Consultation Form */}
          <div className="lg:col-span-7" data-reveal>
            <div className="border hairline-champagne bg-ivory-50/92 p-6 md:p-8 sm:p-11">
              {submitted ? (
                <div className="flex flex-col items-start py-8">
                  <CheckCircle2 className="h-8 w-8 text-champagne-600" />
                  <h3 className="mt-4 font-display text-3xl font-light text-charcoal-900">
                    Private Inquiry Recorded
                  </h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-taupe-600">
                    Thank you, {name}. Your consultation request has been noted in this Phase 01
                    preview. Formal private office routing will connect upon release.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false)
                      setName('')
                      setEmail('')
                      setNotes('')
                    }}
                    className="mt-7 border hairline-champagne px-5 py-2.5 text-[0.7rem] font-medium tracking-[0.2em] text-charcoal-900 uppercase transition-colors hover:border-champagne-500"
                  >
                    Send Another Inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5 md:space-y-6">
                  <div className="grid gap-5 md:grid-cols-2 md:gap-6">
                    <div>
                      <label
                        htmlFor="enquiry-name"
                        className="block text-[0.875rem] font-medium text-charcoal-700 md:text-[0.68rem] md:tracking-[0.2em] md:text-taupe-600 md:uppercase"
                      >
                        Full name
                      </label>
                      <input
                        id="enquiry-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="mt-2 min-h-[44px] w-full border hairline-champagne bg-ivory-50 px-3.5 py-2.5 text-[15px] text-charcoal-900 placeholder:text-taupe-400 focus:border-champagne-600 focus:outline-none md:min-h-0 md:border-0 md:border-b md:bg-transparent md:px-0 md:text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="enquiry-email"
                        className="block text-[0.875rem] font-medium text-charcoal-700 md:text-[0.68rem] md:tracking-[0.2em] md:text-taupe-600 md:uppercase"
                      >
                        Email address
                      </label>
                      <input
                        id="enquiry-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@domain.com"
                        className="mt-2 min-h-[44px] w-full border hairline-champagne bg-ivory-50 px-3.5 py-2.5 text-[15px] text-charcoal-900 placeholder:text-taupe-400 focus:border-champagne-600 focus:outline-none md:min-h-0 md:border-0 md:border-b md:bg-transparent md:px-0 md:text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="enquiry-interest"
                      className="block text-[0.875rem] font-medium text-charcoal-700 md:text-[0.68rem] md:tracking-[0.2em] md:text-taupe-600 md:uppercase"
                    >
                      Area of interest
                    </label>
                    <select
                      id="enquiry-interest"
                      value={interest}
                      onChange={(e) => setInterest(e.target.value)}
                      className="mt-2 min-h-[44px] w-full border hairline-champagne bg-ivory-50 px-3.5 py-2.5 text-[15px] text-charcoal-900 focus:border-champagne-600 focus:outline-none md:min-h-0 md:border-0 md:border-b md:bg-transparent md:px-0 md:text-sm"
                    >
                      <option value="Private Residence">Private Residence</option>
                      <option value="Sky Pavilion / Penthouse">Sky Pavilion / Penthouse</option>
                      <option value="Architectural Press & Monograph">
                        Architectural Press &amp; Monograph
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="enquiry-notes"
                      className="block text-[0.875rem] font-medium text-charcoal-700 md:text-[0.68rem] md:tracking-[0.2em] md:text-taupe-600 md:uppercase"
                    >
                      Notes (optional)
                    </label>
                    <textarea
                      id="enquiry-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Preferred consultation timing or questions"
                      className="mt-2 w-full resize-none border hairline-champagne bg-ivory-50 px-3.5 py-2.5 text-[15px] text-charcoal-900 placeholder:text-taupe-400 focus:border-champagne-600 focus:outline-none md:border-0 md:border-b md:bg-transparent md:px-0 md:text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="group inline-flex min-h-[48px] w-full items-center justify-center bg-[#1D1B18] px-7 py-3.5 text-[15px] font-medium text-[#FAF7F2] transition-all duration-300 hover:bg-champagne-600 md:w-auto md:min-w-[280px] md:justify-between md:bg-charcoal-900 md:py-4 md:text-[0.72rem] md:tracking-[0.2em] md:uppercase"
                  >
                    <span>{SITE_CONFIG.cta.consultation}</span>
                    <ArrowUpRight className="hidden h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 md:inline-block" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
