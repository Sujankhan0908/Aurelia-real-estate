export interface NavItem {
  label: string
  href: string
}

export const SITE_CONFIG = {
  brand: {
    name: 'AURELIA',
    subtitle: 'RESIDENCES',
    fullName: 'AURELIA RESIDENCES',
    tagline: 'Sculpted Champagne Ivory Architecture',
  },
  navItems: [
    { label: 'Home', href: '#home' },
    { label: 'Residences', href: '#residences' },
    { label: 'Architecture', href: '#architecture' },
    { label: 'Amenities', href: '#amenities' },
    { label: 'Location', href: '#location' },
    { label: 'Contact', href: '#contact' },
  ] satisfies NavItem[],
  cta: {
    primary: 'Explore Residences',
    secondary: 'Discover the Architecture',
    consultation: 'Request a Consultation',
  },
  placeholders: {
    notice: 'Conceptual Phase 01 — Final specifications, address, and residence schedules to be announced.',
    address: 'Address & District — To Be Announced',
    phone: '+00 (0) 000 000 0000',
    email: 'privateoffice@aurelia-residences.example',
    galleryHours: 'Private Gallery — By Appointment Only',
  },
} as const
