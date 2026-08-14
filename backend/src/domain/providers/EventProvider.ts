import { ExternalEventSource, NormalizedEvent } from "../entities/NormalizedEvent";

export interface EventSearchParams {
  keyword?: string;
  city?: string;
  startDateTime?: Date;
  endDateTime?: Date;
  page?: number;
  size?: number;
}

export interface EventProvider {
  readonly source: ExternalEventSource;
  searchEvents(params: EventSearchParams): Promise<NormalizedEvent[]>;
}
