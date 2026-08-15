import { randomUUID } from "crypto";
import { PrismaClient, EventType } from "@prisma/client";
import { HttpError } from "../../interfaces/http/errors";

export interface CreateEventTicketTypeInput {
  name: string;
  description?: string;
  price: number;
  capacity: number;
  seatType?: "STANDARD" | "VIP" | "ACCESSIBLE";
}

export interface CreateEventInput {
  organizerId: string;
  type: EventType;
  title: string;
  description?: string;
  posterUrl?: string;
  startsAt: string;
  endsAt?: string;
  venueId?: string;
  venue?: { name: string; address?: string; capacity: number };
  seatGrid?: { rows: number; seatsPerRow: number };
  ticketTypes: CreateEventTicketTypeInput[];
  /** Preenchidos quando o organizador importa os dados de um filme do TMDb para uma sessão de cinema. */
  externalSource?: "TMDB";
  externalId?: string;
}

export class CreateEvent {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: CreateEventInput) {
    if (!input.title?.trim()) throw new HttpError(400, "Título é obrigatório");
    if (!input.startsAt) throw new HttpError(400, "Data de início é obrigatória");
    if (!input.ticketTypes?.length) throw new HttpError(400, "Ao menos um tipo de ingresso é obrigatório");
    if (input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
      throw new HttpError(400, "Data de término deve ser posterior à data de início");
    }

    if (input.type === "SEATED") {
      return this.createSeatedEvent(input);
    }
    return this.createGeneralAdmissionEvent(input);
  }

  private async createGeneralAdmissionEvent(input: CreateEventInput) {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.create({
        data: {
          id: randomUUID(),
          organizerId: input.organizerId,
          venueId: input.venueId ?? null,
          type: "GENERAL_ADMISSION",
          title: input.title,
          description: input.description,
          posterUrl: input.posterUrl,
          startsAt: new Date(input.startsAt),
          endsAt: input.endsAt ? new Date(input.endsAt) : null,
          status: "DRAFT",
          externalSource: input.externalSource,
          externalId: input.externalId,
        },
      });

      await tx.ticketType.createMany({
        data: input.ticketTypes.map((tt) => ({
          id: randomUUID(),
          eventId: event.id,
          name: tt.name,
          description: tt.description,
          price: tt.price,
          capacity: tt.capacity,
          availableQuantity: tt.capacity,
        })),
      });

      return tx.event.findUniqueOrThrow({
        where: { id: event.id },
        include: { ticketTypes: true },
      });
    });
  }

  private async createSeatedEvent(input: CreateEventInput) {
    if (!input.venueId && !input.venue) {
      throw new HttpError(400, "Informe venueId existente ou dados para criar um novo venue");
    }
    if (!input.venueId && !input.seatGrid) {
      throw new HttpError(400, "seatGrid (rows, seatsPerRow) é obrigatório ao criar um novo venue");
    }

    return this.prisma.$transaction(async (tx) => {
      let venueId = input.venueId;

      if (!venueId) {
        const venue = await tx.venue.create({
          data: {
            id: randomUUID(),
            name: input.venue!.name,
            address: input.venue!.address,
            capacity: input.venue!.capacity,
          },
        });
        venueId = venue.id;

        const { rows, seatsPerRow } = input.seatGrid!;
        const seatsData = [];
        for (let r = 0; r < rows; r++) {
          const rowLabel = String.fromCharCode(65 + r);
          for (let s = 1; s <= seatsPerRow; s++) {
            seatsData.push({
              id: randomUUID(),
              venueId,
              rowLabel,
              seatNumber: s,
              label: `${rowLabel}${s}`,
              x: s,
              y: r + 1,
              seatType: "STANDARD" as const,
            });
          }
        }
        await tx.seat.createMany({ data: seatsData });
      }

      const seats = await tx.seat.findMany({ where: { venueId } });
      if (seats.length === 0) {
        throw new HttpError(400, "O venue informado não possui assentos cadastrados");
      }

      const event = await tx.event.create({
        data: {
          id: randomUUID(),
          organizerId: input.organizerId,
          venueId,
          type: "SEATED",
          title: input.title,
          description: input.description,
          posterUrl: input.posterUrl,
          startsAt: new Date(input.startsAt),
          endsAt: input.endsAt ? new Date(input.endsAt) : null,
          status: "DRAFT",
          externalSource: input.externalSource,
          externalId: input.externalId,
        },
      });

      const ticketTypeBySeatType = new Map<string, string>();
      for (const tt of input.ticketTypes) {
        const created = await tx.ticketType.create({
          data: {
            id: randomUUID(),
            eventId: event.id,
            name: tt.name,
            description: tt.description,
            price: tt.price,
            capacity: tt.capacity,
            availableQuantity: tt.capacity,
          },
        });
        ticketTypeBySeatType.set(tt.seatType ?? "STANDARD", created.id);
      }

      const fallbackTicketTypeId =
        ticketTypeBySeatType.get("STANDARD") ?? [...ticketTypeBySeatType.values()][0];

      await tx.eventSeat.createMany({
        data: seats.map((seat) => ({
          id: randomUUID(),
          eventId: event.id,
          seatId: seat.id,
          ticketTypeId: ticketTypeBySeatType.get(seat.seatType) ?? fallbackTicketTypeId,
          status: "AVAILABLE" as const,
        })),
      });

      return tx.event.findUniqueOrThrow({
        where: { id: event.id },
        include: { ticketTypes: true, venue: true },
      });
    });
  }
}
