export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  display_name: string
  role: 'admin' | 'broker' | 'agent' | 'assistant' | 'viewer'
  phone: string
  job_title: string
  avatar_url: string
  locale: string
  timezone: string
  two_factor_enabled: boolean
  totp_enabled?: boolean
  agency_id: number | null
  is_superuser: boolean
}

export interface Agency {
  id: number
  name: string
  legal_name: string
  slug: string
  email: string
  phone: string
  website: string
  street: string
  city: string
  zip_code: string
  country: string
  logo_url: string
  brand_color: string
  accent_color: string
  vat_number: string
  sia_number: string
  default_currency: string
  default_locale: string
  languages: string[]
}

export type PropertyStatus =
  | 'draft'
  | 'active'
  | 'reserved'
  | 'sold'
  | 'rented'
  | 'withdrawn'
  | 'archived'

export type OfferType = 'sale' | 'rent'

export type PropertyType =
  | 'apartment'
  | 'house'
  | 'villa'
  | 'loft'
  | 'studio'
  | 'office'
  | 'retail'
  | 'land'
  | 'parking'
  | 'commercial'
  | 'industrial'
  | 'other'

export interface PropertyMedia {
  id: number
  kind: 'photo' | 'floorplan' | 'document' | 'video' | 'tour'
  url: string
  title: string
  sort_order: number
  is_primary: boolean
}

export interface PortalPublication {
  id: number
  portal: string
  status: 'pending' | 'published' | 'error' | 'unpublished'
  external_url: string
  last_synced_at: string | null
  error_message: string
}

export interface PropertyListItem {
  id: number
  reference: string
  title: string
  property_type: PropertyType
  offer_type: OfferType
  status: PropertyStatus
  city: string
  zip_code: string
  price: string | null
  currency: string
  rooms: string | null
  living_surface: number | null
  is_published: boolean
  primary_image: string | null
  assigned_agent_id: number | null
  updated_at: string
}

export interface PropertyDetail extends Omit<PropertyListItem, 'primary_image'> {
  description: string
  title_translations: Record<string, string>
  description_translations: Record<string, string>
  street: string
  street_number: string
  region: string
  country: string
  latitude: string | null
  longitude: string | null
  address_hidden: boolean
  price_on_request: boolean
  extra_costs: string | null
  deposit: string | null
  bedrooms: number | null
  bathrooms: number | null
  floor_surface: number | null
  plot_surface: number | null
  volume: number | null
  floor: number | null
  floors_total: number | null
  year_built: number | null
  year_renovated: number | null
  has_balcony: boolean
  has_terrace: boolean
  has_garden: boolean
  has_garage: boolean
  parking_spaces: number
  has_elevator: boolean
  has_basement: boolean
  is_furnished: boolean
  pets_allowed: boolean
  wheelchair_accessible: boolean
  energy_certificate: string
  heating_type: string
  available_from: string | null
  owner_id: number | null
  is_published: boolean
  published_at: string | null
  created_at: string
  project_id: number | null
  poi_json: Record<string, { name: string; distance_m: number }>
  youtube_url: string
  tour_3d_url: string
  matterport_url: string
  media: PropertyMedia[]
  publications: PortalPublication[]
}

export type ContactKind =
  | 'buyer'
  | 'seller'
  | 'tenant'
  | 'landlord'
  | 'prospect'
  | 'supplier'
  | 'other'

export interface ContactListItem {
  id: number
  kind: ContactKind
  status: string
  salutation: string
  first_name: string
  last_name: string
  company_name: string
  display_name: string
  email: string
  phone: string
  city: string
  language: string
  source: string
  tags: string[]
  owner_id: number | null
  updated_at: string
}

export interface SearchProfile {
  id: number
  title: string
  is_active: boolean
  property_types: string[]
  offer_type: string
  regions: string[]
  cities: string[]
  min_price: string | null
  max_price: string | null
  min_rooms: string | null
  max_rooms: string | null
  min_living_surface: number | null
  max_living_surface: number | null
  required_features: string[]
  notes: string
  notify_email: boolean
  notify_in_app: boolean
  // E4: optional GeoJSON Polygon — null means no geo restriction
  polygon_geojson: Record<string, unknown> | null
}

// E4 — ContactMortgage
export interface ContactMortgage {
  id: number
  lender: string
  amount: string | null
  rate: string | null
  term_end: string | null
  notes: string
  created_at: string
  updated_at: string
}

export interface ContactActivity {
  id: number
  kind: string
  title: string
  body: string
  user_id: number | null
  related_property_id: number | null
  occurred_at: string
}

export interface ContactDetail extends ContactListItem {
  mobile: string
  street: string
  zip_code: string
  country: string
  birthdate: string | null
  nationality: string
  notes: string
  gdpr_consent: boolean
  gdpr_consent_at: string | null
  newsletter_opt_in: boolean
  created_at: string
  search_profiles: SearchProfile[]
  recent_activities: ContactActivity[]
}

export type LeadStage =
  | 'new'
  | 'qualified'
  | 'viewing'
  | 'offer'
  | 'negotiation'
  | 'won'
  | 'lost'

export interface Lead {
  id: number
  title: string
  stage: LeadStage
  source: string
  contact_id: number
  contact_name: string
  property_id: number | null
  property_title: string | null
  assigned_to_id: number | null
  estimated_value: string | null
  expected_commission: string | null
  probability: number
  expected_close_date: string | null
  notes: string
  created_at: string
  updated_at: string
}

export interface KanbanColumn {
  stage: LeadStage
  label: string
  count: number
  total_value: number
  leads: Lead[]
}

export interface Viewing {
  id: number
  property_id: number
  property_title: string
  contact_id: number | null
  contact_name: string | null
  agent_id: number | null
  agent_name: string | null
  scheduled_at: string
  duration_minutes: number
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
  outcome: string
  is_group_viewing: boolean
  attendees_count: number
  feedback: string
  internal_notes: string
  reminder_sent: boolean
}

export interface MessageTemplate {
  id: number
  name: string
  kind: 'email' | 'sms' | 'letter' | 'expose'
  subject: string
  body: string
  language: string
  is_active: boolean
  updated_at: string
}

export interface Message {
  id: number
  direction: 'inbound' | 'outbound'
  channel: 'email' | 'sms' | 'whatsapp' | 'call' | 'letter'
  status: string
  subject: string
  body: string
  to_address: string
  from_address: string
  contact_id: number | null
  related_property_id: number | null
  sent_at: string | null
  created_at: string
}

export interface Campaign {
  id: number
  name: string
  subject: string
  body: string
  status: string
  audience: string
  goal: string
  language: string
  related_property_id: number | null
  recipient_filter: { kind?: string; tag?: string; tags?: string[]; city?: string }
  scheduled_at: string | null
  sent_at: string | null
  recipient_count: number
  sent_count: number
  opened_count: number
  clicked_count: number
  updated_at: string
}

export interface AutoResponderRule {
  intent: string
  intent_label: string
  enabled: boolean
  auto_send: boolean
  template_id: number | null
  tone: string
}

export interface Document {
  id: number
  name: string
  kind: string
  status: string
  file_url: string
  file_size_kb: number
  mime_type: string
  related_property_id: number | null
  related_contact_id: number | null
  related_lead_id: number | null
  tags: string[]
  expires_at: string | null
  signed_at: string | null
  created_at: string
  updated_at: string
}

export interface Task {
  id: number
  title: string
  description: string
  status: 'open' | 'in_progress' | 'done' | 'cancelled'
  priority: 'low' | 'normal' | 'high' | 'urgent'
  due_at: string | null
  completed_at: string | null
  assigned_to_id: number | null
  assigned_to_name: string | null
  related_property_id: number | null
  related_contact_id: number | null
  related_lead_id: number | null
  created_at: string
  updated_at: string
}

export interface Paginated<T> {
  items: T[]
  count: number
}

// ---- Smart Listing (C1: public personalized listing pages) ----------------

export type SmartListingPersona = 'family' | 'investor' | 'couple' | 'pro'

export interface SmartListingNarrative {
  hero: string
  summary: string
  sections: { title: string; body: string }[]
  cta: string
}

/** Payload returned by the PUBLIC endpoint /public/listing/{slug}/{id}. */
export interface SmartListingPublic {
  agency_name: string
  reference: string
  title: string
  description: string
  city: string
  price: number | null
  currency: string
  price_on_request: boolean
  rooms: number | null
  living_surface: number | null
  hero_image: string | null
  persona: SmartListingPersona
  ai_configured: boolean
  cached: boolean
  view_count: number
  narrative: SmartListingNarrative
}

/** D1 — public GEO website settings (GET/PATCH /agencies/website-settings). */
export interface WebsiteFaqItem {
  q: string
  a: string
}

export type WebsiteListingMode = 'all_active' | 'selected'

export interface WebsiteSettings {
  enabled: boolean
  headline: string
  bio: string
  faq_json: WebsiteFaqItem[]
  listing_mode: WebsiteListingMode
  selected_property_ids: number[]
  custom_domain: string
  /** Server-computed count of listings that would be public. */
  public_listing_count: number
  /** e.g. "/a/<slug>/" — the UI builds the preview link from this. */
  public_url_path: string
}
