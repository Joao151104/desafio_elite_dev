import { Prisma, PrismaClient } from "@prisma/client";
import { EventSummary } from "../../domain/entities/EventSummary";
import { EventRepository, EventSearchParams } from "../../domain/repositories/EventRepository";

const SEARCH_RESULT_LIMIT = 50;

type EventWithRelations = Prisma.EventGetPayload<{ include: { venue: true; ticketTypes: true } }>;

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async search(params: EventSearchParams): Promise<EventSummary[]> {
    const keyword = params.keyword?.trim();
    const city = params.city?.trim();

    const cityWhere: Prisma.EventWhereInput = city
      ? { venue: { OR: [{ name: { contains: city } }, { address: { contains: city } }] } }
      : {};

    if (!keyword) {
      const events = await this.prisma.event.findMany({
        where: { status: "PUBLISHED", ...cityWhere },
        include: { venue: true, ticketTypes: true },
        orderBy: { startsAt: "asc" },
      });
      return events.map(mapEventToSummary);
    }

    const booleanQuery = toBooleanFulltextQuery(keyword);
    if (!booleanQuery) return [];

    // MATCH ... AGAINST usa o índice FULLTEXT (ftx_events_title_description) em vez de
    // varrer a tabela inteira — o ranking de relevância vem do próprio MySQL.
    const matches = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM events
      WHERE status = 'PUBLISHED'
        AND MATCH(title, description) AGAINST(${booleanQuery} IN BOOLEAN MODE)
      ORDER BY MATCH(title, description) AGAINST(${booleanQuery} IN BOOLEAN MODE) DESC
      LIMIT ${SEARCH_RESULT_LIMIT}
    `;
    if (matches.length === 0) return [];

    const ids = matches.map((m) => m.id);
    const events = await this.prisma.event.findMany({
      where: { id: { in: ids }, ...cityWhere },
      include: { venue: true, ticketTypes: true },
    });

    const eventById = new Map(events.map((event) => [event.id, event]));
    return ids
      .map((id) => eventById.get(id))
      .filter((event): event is EventWithRelations => event !== undefined)
      .map(mapEventToSummary);
  }
}

function mapEventToSummary(event: EventWithRelations): EventSummary {
  const prices = event.ticketTypes.map((ticketType) => Number(ticketType.price));

  return {
    id: event.id,
    source: "INTERNAL",
    title: event.title,
    description: event.description ?? undefined,
    posterUrl: event.posterUrl ?? undefined,
    startsAt: event.startsAt,
    endsAt: event.endsAt ?? undefined,
    status: event.status,
    venue: event.venue ? { name: event.venue.name, address: event.venue.address ?? undefined } : undefined,
    priceMin: prices.length ? Math.min(...prices) : undefined,
    priceMax: prices.length ? Math.max(...prices) : undefined,
    currency: prices.length ? "BRL" : undefined,
  };
}

/**
 * Converte o texto digitado pelo usuário numa expressão MySQL BOOLEAN MODE:
 * cada palavra vira um termo obrigatório com prefixo (`+termo*`), o que permite
 * casar buscas parciais/incompletas (ex: "roc" encontra "Rock") sem table scan.
 * Caracteres com significado especial no modo booleano são removidos do termo do usuário.
 */
function toBooleanFulltextQuery(keyword: string): string {
  const tokens = keyword
    .split(/\s+/)
    .map((token) => token.replace(/[+\-<>()~*"@]/g, "").trim())
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return "";
  return tokens.map((token) => `+${token}*`).join(" ");
}
