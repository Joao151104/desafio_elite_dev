export type EventSource = "INTERNAL" | "TICKETMASTER" | "TMDB";

export interface EventSummaryVenue {
  name: string;
  address?: string;
}

export interface EventSummary {
  id: string;
  source: EventSource;
  title: string;
  description?: string;
  posterUrl?: string;
  externalUrl?: string;
  startsAt: Date;
  endsAt?: Date;
  status?: string;
  venue?: EventSummaryVenue;
  priceMin?: number;
  priceMax?: number;
  currency?: string;
}
