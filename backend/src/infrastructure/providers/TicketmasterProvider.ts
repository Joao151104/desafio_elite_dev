import { EventProvider, EventSearchParams } from "../../domain/providers/EventProvider";
import { NormalizedEvent } from "../../domain/entities/NormalizedEvent";
import { env } from "../config/env";
import { fetchWithTimeout, ProviderError } from "./ProviderError";

interface TicketmasterEvent {
  id: string;
  name: string;
  info?: string;
  url?: string;
  dates?: {
    start?: { dateTime?: string; localDate?: string; localTime?: string };
    end?: { dateTime?: string };
  };
  images?: { url: string; width: number }[];
  priceRanges?: { min?: number; max?: number; currency?: string }[];
  _embedded?: {
    venues?: {
      name?: string;
      address?: { line1?: string };
      city?: { name?: string };
      state?: { name?: string };
      country?: { name?: string };
    }[];
  };
}

interface TicketmasterResponse {
  _embedded?: { events?: TicketmasterEvent[] };
}

const BASE_URL = "https://app.ticketmaster.com/discovery/v2/events.json";

export class TicketmasterProvider implements EventProvider {
  readonly source = "TICKETMASTER" as const;

  async searchEvents(params: EventSearchParams): Promise<NormalizedEvent[]> {
    if (!env.ticketmasterApiKey) {
      throw new ProviderError("TICKETMASTER", "TICKETMASTER_API_KEY não configurada");
    }

    const url = new URL(BASE_URL);
    url.searchParams.set("apikey", env.ticketmasterApiKey);
    url.searchParams.set("size", String(params.size ?? 20));
    url.searchParams.set("page", String(params.page ?? 0));
    if (params.keyword) url.searchParams.set("keyword", params.keyword);
    if (params.city) url.searchParams.set("city", params.city);
    if (params.startDateTime) url.searchParams.set("startDateTime", toTicketmasterDate(params.startDateTime));
    if (params.endDateTime) url.searchParams.set("endDateTime", toTicketmasterDate(params.endDateTime));

    let response: Response;
    try {
      response = await fetchWithTimeout(url.toString(), env.externalApiTimeoutMs);
    } catch (error) {
      throw new ProviderError("TICKETMASTER", "Falha ao contatar a API (timeout/rede)", error);
    }

    if (response.status === 429) {
      throw new ProviderError("TICKETMASTER", "Rate limit excedido");
    }
    if (!response.ok) {
      throw new ProviderError("TICKETMASTER", `Resposta inesperada: HTTP ${response.status}`);
    }

    const body = (await response.json()) as TicketmasterResponse;
    const events = body._embedded?.events ?? [];

    return events
      .map(mapTicketmasterEvent)
      .filter((event): event is NormalizedEvent => event !== null);
  }
}

function toTicketmasterDate(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function mapTicketmasterEvent(event: TicketmasterEvent): NormalizedEvent | null {
  const startsAtRaw = event.dates?.start?.dateTime ?? event.dates?.start?.localDate;
  if (!startsAtRaw) return null;

  const venueData = event._embedded?.venues?.[0];
  const priceRange = event.priceRanges?.[0];
  const image = pickBestImage(event.images);

  return {
    externalId: event.id,
    source: "TICKETMASTER",
    title: event.name,
    description: event.info,
    posterUrl: image,
    externalUrl: event.url,
    startsAt: new Date(startsAtRaw),
    endsAt: event.dates?.end?.dateTime ? new Date(event.dates.end.dateTime) : undefined,
    venue: venueData?.name
      ? {
          name: venueData.name,
          address: [venueData.address?.line1, venueData.city?.name, venueData.state?.name, venueData.country?.name]
            .filter(Boolean)
            .join(", "),
        }
      : undefined,
    priceMin: priceRange?.min,
    priceMax: priceRange?.max,
    currency: priceRange?.currency,
  };
}

function pickBestImage(images?: { url: string; width: number }[]): string | undefined {
  if (!images?.length) return undefined;
  return [...images].sort((a, b) => b.width - a.width)[0]?.url;
}
