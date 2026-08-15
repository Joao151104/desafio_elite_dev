import { Request, Response } from "express";
import { CreateEvent } from "../../../application/use-cases/CreateEvent";
import { UpdateEvent } from "../../../application/use-cases/UpdateEvent";
import { PublishEvent } from "../../../application/use-cases/PublishEvent";
import { CancelEvent } from "../../../application/use-cases/CancelEvent";
import { ListMyEvents } from "../../../application/use-cases/ListMyEvents";
import { GetEventById } from "../../../application/use-cases/GetEventById";
import { GetEventSalesStats } from "../../../application/use-cases/GetEventSalesStats";
import { GetOrganizerDashboard } from "../../../application/use-cases/GetOrganizerDashboard";

export class OrganizerEventController {
  constructor(
    private readonly createEvent: CreateEvent,
    private readonly updateEvent: UpdateEvent,
    private readonly publishEvent: PublishEvent,
    private readonly cancelEvent: CancelEvent,
    private readonly listMyEvents: ListMyEvents,
    private readonly getEventById: GetEventById,
    private readonly getEventSalesStats: GetEventSalesStats,
    private readonly getOrganizerDashboard: GetOrganizerDashboard
  ) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.createEvent.execute({ ...req.body, organizerId: req.user!.id });
    res.status(201).json(event);
  };

  listMine = async (req: Request, res: Response): Promise<void> => {
    const events = await this.listMyEvents.execute(req.user!.id);
    res.json(events);
  };

  getOne = async (req: Request, res: Response): Promise<void> => {
    const event = await this.getEventById.execute(req.params.id);
    res.json(event);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const event = await this.updateEvent.execute(req.params.id, req.user!.id, req.body);
    res.json(event);
  };

  publish = async (req: Request, res: Response): Promise<void> => {
    const event = await this.publishEvent.execute(req.params.id, req.user!.id);
    res.json(event);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const event = await this.cancelEvent.execute(req.params.id, req.user!.id);
    res.json(event);
  };

  stats = async (req: Request, res: Response): Promise<void> => {
    const stats = await this.getEventSalesStats.execute(req.params.id, req.user!.id);
    res.json(stats);
  };

  dashboard = async (req: Request, res: Response): Promise<void> => {
    const dashboard = await this.getOrganizerDashboard.execute(req.user!.id);
    res.json(dashboard);
  };
}
