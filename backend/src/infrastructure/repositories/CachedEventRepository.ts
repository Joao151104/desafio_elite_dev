import type Redis from "ioredis";
import { EventSummary } from "../../domain/entities/EventSummary";
import { EventRepository, EventSearchParams } from "../../domain/repositories/EventRepository";
import { env } from "../config/env";


//Cacheia a listagem/busca de eventos publicados no Redis por um TTL curto — evita
// repetir a mesma consulta (com ou sem full-text) a cada request idêntico.
 
export class CachedEventRepository implements EventRepository {
  constructor(
    private readonly repository: EventRepository,
    private readonly redis: Redis | null,
    private readonly ttlSeconds: number = env.eventCacheTtlSeconds
  ) {}

  async search(params: EventSearchParams): Promise<EventSummary[]> {
    if (!this.redis) {
      return this.repository.search(params);
    }

    const cacheKey = this.buildCacheKey(params);

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return (JSON.parse(cached) as EventSummary[]).map(reviveDates);
      }
    } catch (error) {
      console.error("Falha ao ler cache Redis de eventos:", error);
    }

    const events = await this.repository.search(params);

    try {
      await this.redis.set(cacheKey, JSON.stringify(events), "EX", this.ttlSeconds);
    } catch (error) {
      console.error("Falha ao gravar cache Redis de eventos:", error);
    }

    return events;
  }

  private buildCacheKey(params: EventSearchParams): string {
    const normalized = {
      keyword: params.keyword?.trim().toLowerCase() ?? "",
      city: params.city?.trim().toLowerCase() ?? "",
    };
    return `events:search:${JSON.stringify(normalized)}`;
  }
}

/**
 * Chamado depois de qualquer mutação que muda o que aparece em /events (publicar,
 * cancelar, editar) — sem isso, a mudança só apareceria depois do TTL expirar.
 */
export async function invalidateEventSearchCache(redis: Redis | null): Promise<void> {
  if (!redis) return;
  try {
    const keys = await redis.keys("events:search:*");
    if (keys.length) await redis.del(...keys);
  } catch (error) {
    console.error("Falha ao invalidar cache Redis de eventos:", error);
  }
}

function reviveDates(event: EventSummary): EventSummary {
  return {
    ...event,
    startsAt: new Date(event.startsAt),
    endsAt: event.endsAt ? new Date(event.endsAt) : undefined,
  };
}
