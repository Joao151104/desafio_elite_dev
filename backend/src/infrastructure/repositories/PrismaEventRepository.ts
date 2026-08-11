import { PrismaClient } from "@prisma/client";
import { Event } from "../../domain/entities/Event";
import { EventRepository } from "../../domain/repositories/EventRepository";

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(limit: number): Promise<Event[]> {
    return this.prisma.event.findMany({ take: limit });
  }
}
