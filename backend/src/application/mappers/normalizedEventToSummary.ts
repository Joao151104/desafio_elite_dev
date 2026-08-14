import { NormalizedEvent } from "../../domain/entities/NormalizedEvent";
import { EventSummary } from "../../domain/entities/EventSummary";

export function normalizedEventToSummary(event: NormalizedEvent): EventSummary {
  return {
    id: `${event.source}:${event.externalId}`,
    source: event.source,
    title: event.title,
    description: event.description,
    posterUrl: event.posterUrl,
    externalUrl: event.externalUrl,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    venue: event.venue,
    priceMin: event.priceMin,
    priceMax: event.priceMax,
    currency: event.currency,
  };
}
