import type Redis from "ioredis";
import { EventProvider, EventSearchParams } from "../../domain/providers/EventProvider";
import { NormalizedEvent } from "../../domain/entities/NormalizedEvent";
import { env } from "../config/env";

export class CachedEventProvider implements EventProvider {
  readonly source: EventProvider["source"];

  constructor(
    private readonly provider: EventProvider,
    private readonly redis: Redis | null,
    private readonly ttlSeconds: number = env.eventCacheTtlSeconds
  ) {
    this.source = provider.source;
  }

  async searchEvents(params: EventSearchParams): Promise<NormalizedEvent[]> {
    if (!this.redis) {
      return this.provider.searchEvents(params);
    }

    const cacheKey = this.buildCacheKey(params);

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return (JSON.parse(cached) as NormalizedEvent[]).map(reviveDates);
      }
    } catch (error) {
      console.error(`Falha ao ler cache Redis para "${this.source}":`, error);
    }

    const events = await this.provider.searchEvents(params);

    try {
      await this.redis.set(cacheKey, JSON.stringify(events), "EX", this.ttlSeconds);
    } catch (error) {
      console.error(`Falha ao gravar cache Redis para "${this.source}":`, error);
    }

    return events;
  }

  private buildCacheKey(params: EventSearchParams): string {
    const normalized = {
      keyword: params.keyword?.toLowerCase() ?? "",
      city: params.city?.toLowerCase() ?? "",
      page: params.page ?? 0,
      size: params.size ?? 0,
      startDateTime: params.startDateTime?.toISOString() ?? "",
      endDateTime: params.endDateTime?.toISOString() ?? "",
    };
    return `events:${this.source}:${JSON.stringify(normalized)}`;
  }
}

function reviveDates(event: NormalizedEvent): NormalizedEvent {
  return {
    ...event,
    startsAt: new Date(event.startsAt),
    endsAt: event.endsAt ? new Date(event.endsAt) : undefined,
  };
}
