import { Request, Response } from "express";
import { ListMyTickets } from "../../../application/use-cases/ListMyTickets";
import { ShareTicket } from "../../../application/use-cases/ShareTicket";
import { GetSharedTicket } from "../../../application/use-cases/GetSharedTicket";

export class TicketController {
  constructor(
    private readonly listMyTickets: ListMyTickets,
    private readonly shareTicket: ShareTicket,
    private readonly getSharedTicket: GetSharedTicket
  ) {}

  listMine = async (req: Request, res: Response): Promise<void> => {
    const tickets = await this.listMyTickets.execute(req.user!.id);
    res.json(tickets);
  };

  share = async (req: Request, res: Response): Promise<void> => {
    const result = await this.shareTicket.execute(req.params.id, req.user!.id);
    res.status(201).json(result);
  };

  getShared = async (req: Request, res: Response): Promise<void> => {
    const result = await this.getSharedTicket.execute(req.params.token);
    res.json(result);
  };
}
