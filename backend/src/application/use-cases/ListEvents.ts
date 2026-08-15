import { EventRepository, EventSearchParams } from "../../domain/repositories/EventRepository";
import { EventSummary } from "../../domain/entities/EventSummary";

export class ListEvents {
  constructor(private readonly eventRepository: EventRepository) {}

  async execute(params: EventSearchParams = {}): Promise<EventSummary[]> {
    return this.eventRepository.search(params);
  }
}
