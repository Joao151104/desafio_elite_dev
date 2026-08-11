import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";

export class HealthController {
  constructor(private readonly prisma: PrismaClient) {}

  check = async (_req: Request, res: Response): Promise<void> => {
    await this.prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  };
}
