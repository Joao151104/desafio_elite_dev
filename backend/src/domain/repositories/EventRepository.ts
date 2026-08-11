import { Event } from "../entities/Event";

export interface EventRepository {
  list(limit: number): Promise<Event[]>;
}
