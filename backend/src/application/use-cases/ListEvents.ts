import { Event } from "../../domain/entities/Event";
import { EventRepository } from "../../domain/repositories/EventRepository";

export class ListEvents {
  constructor(private readonly eventRepository: EventRepository) {}

  execute(limit = 20): Promise<Event[]> {
    return this.eventRepository.list(limit);
  }
}
