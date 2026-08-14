import { EventSummary } from "../entities/EventSummary";

export interface EventSearchParams {
  keyword?: string;
  city?: string;
}

export interface EventRepository {
  /**
   * Lista/busca eventos internos publicados. Quando `keyword` é informado, a busca roda
   * contra o índice FULLTEXT (title, description) do MySQL — não faz table scan.
   */
  search(params: EventSearchParams): Promise<EventSummary[]>;
}
