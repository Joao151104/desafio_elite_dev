import { EventRepository, EventSearchParams } from "../../domain/repositories/EventRepository";
import { EventProvider } from "../../domain/providers/EventProvider";
import { EventSummary } from "../../domain/entities/EventSummary";
import { normalizedEventToSummary } from "../mappers/normalizedEventToSummary";

export class ListEvents {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly providers: EventProvider[]
  ) {}

  async execute(params: EventSearchParams = {}): Promise<EventSummary[]> {
    const [internal, external] = await Promise.all([
      this.eventRepository.search(params),
      this.listExternal(params),
    ]);
    return [...internal, ...external];
  }

  private async listExternal(params: EventSearchParams): Promise<EventSummary[]> {
    const results = await Promise.allSettled(
      this.providers.map((provider) => provider.searchEvents({ keyword: params.keyword, city: params.city }))
    );

    return results.flatMap((result, index) => {
      if (result.status === "fulfilled") {
        return result.value.map(normalizedEventToSummary);
      }
      console.error(`Falha ao consultar provider "${this.providers[index].source}":`, result.reason);
      return [];
    });
  }
}
