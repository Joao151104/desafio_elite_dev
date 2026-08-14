import { Request, Response } from "express";
import { ListEvents } from "../../../application/use-cases/ListEvents";
import { GetPublicEvent } from "../../../application/use-cases/GetPublicEvent";
import { GetEventSeatMap } from "../../../application/use-cases/GetEventSeatMap";

export class EventController {
  constructor(
    private readonly listEvents: ListEvents,
    private readonly getPublicEvent: GetPublicEvent,
    private readonly getEventSeatMap: GetEventSeatMap
  ) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const keyword = typeof req.query.keyword === "string" ? req.query.keyword : undefined;
    const city = typeof req.query.city === "string" ? req.query.city : undefined;
    const events = await this.listEvents.execute({ keyword, city });
    res.json(events);
  };

  // Mesma busca de /events, só que exige um termo — usada pela caixa de busca do front.
  search = async (req: Request, res: Response): Promise<void> => {
    const keyword = typeof req.query.q === "string" ? req.query.q : "";
    if (!keyword.trim()) {
      res.status(400).json({ error: "Parâmetro 'q' é obrigatório" });
      return;
    }
    const city = typeof req.query.city === "string" ? req.query.city : undefined;
    const events = await this.listEvents.execute({ keyword, city });
    res.json(events);
  };

  getOne = async (req: Request, res: Response): Promise<void> => {
    const event = await this.getPublicEvent.execute(req.params.id);
    res.json(event);
  };

  getSeatMap = async (req: Request, res: Response): Promise<void> => {
    const seats = await this.getEventSeatMap.execute(req.params.id);
    res.json(seats);
  };
}
