import { Request, Response } from "express";
import { ListEvents } from "../../../application/use-cases/ListEvents";

export class EventController {
  constructor(private readonly listEvents: ListEvents) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.listEvents.execute();
    res.json(events);
  };
}
