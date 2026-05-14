import type { LeadStage, PropertyStatus, PropertyType, OfferType, ContactKind } from './types'

export const PROPERTY_STATUS_LABEL: Record<PropertyStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  reserved: 'Reserved',
  sold: 'Sold',
  rented: 'Rented',
  withdrawn: 'Withdrawn',
  archived: 'Archived',
}

export const PROPERTY_STATUS_TONE: Record<PropertyStatus, string> = {
  draft: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  reserved: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  sold: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  rented: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  withdrawn: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
  archived: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-500',
}

export const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = {
  apartment: 'Apartment',
  house: 'House',
  villa: 'Villa',
  loft: 'Loft',
  studio: 'Studio',
  office: 'Office',
  retail: 'Retail',
  land: 'Land / Plot',
  parking: 'Parking',
  commercial: 'Commercial',
  industrial: 'Industrial',
  other: 'Other',
}

export const OFFER_TYPE_LABEL: Record<OfferType, string> = {
  sale: 'For sale',
  rent: 'For rent',
}

export const CONTACT_KIND_LABEL: Record<ContactKind, string> = {
  buyer: 'Buyer',
  seller: 'Seller / Owner',
  tenant: 'Tenant',
  landlord: 'Landlord',
  prospect: 'Prospect',
  supplier: 'Supplier',
  other: 'Other',
}

export const CONTACT_KIND_TONE: Record<ContactKind, string> = {
  buyer: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
  seller: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  tenant: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-400',
  landlord: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400',
  prospect: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  supplier: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  other: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

export const LEAD_STAGE_LABEL: Record<LeadStage, string> = {
  new: 'New',
  qualified: 'Qualified',
  viewing: 'Viewing',
  offer: 'Offer',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export const LEAD_STAGE_TONE: Record<LeadStage, string> = {
  new: 'border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900',
  qualified: 'border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950',
  viewing: 'border-violet-300 bg-violet-50 dark:border-violet-800 dark:bg-violet-950',
  offer: 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950',
  negotiation: 'border-orange-300 bg-orange-50 dark:border-orange-800 dark:bg-orange-950',
  won: 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950',
  lost: 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950',
}

export const TASK_PRIORITY_TONE: Record<string, string> = {
  low: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  normal: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
  high: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400',
}
