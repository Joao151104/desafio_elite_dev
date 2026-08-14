export type ExternalEventSource = "TICKETMASTER" | "TMDB";

export interface NormalizedEventVenue {
  name: string;
  address?: string;
}

export interface NormalizedEvent {
  externalId: string;
  source: ExternalEventSource;
  title: string;
  description?: string;
  posterUrl?: string;
  externalUrl?: string;
  startsAt: Date;
  endsAt?: Date;
  venue?: NormalizedEventVenue;
  priceMin?: number;
  priceMax?: number;
  currency?: string;
}
