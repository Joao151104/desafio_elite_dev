import { Request, Response } from "express";
import { CreateReservation } from "../../../application/use-cases/CreateReservation";
import { GetReservation } from "../../../application/use-cases/GetReservation";
import { PayReservation } from "../../../application/use-cases/PayReservation";

export class ReservationController {
  constructor(
    private readonly createReservation: CreateReservation,
    private readonly getReservation: GetReservation,
    private readonly payReservation: PayReservation
  ) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const reservation = await this.createReservation.execute({
      userId: req.user!.id,
      eventId: req.params.id,
      seatIds: req.body.seatIds,
      items: req.body.items,
    });
    res.status(201).json(reservation);
  };

  getOne = async (req: Request, res: Response): Promise<void> => {
    const reservation = await this.getReservation.execute(req.params.id, req.user!.id);
    res.json(reservation);
  };

  pay = async (req: Request, res: Response): Promise<void> => {
    const result = await this.payReservation.execute({
      reservationId: req.params.id,
      userId: req.user!.id,
      cardNumber: req.body.cardNumber,
      cardHolder: req.body.cardHolder,
      expiry: req.body.expiry,
      cvv: req.body.cvv,
      simulate: req.body.simulate,
    });
    res.json(result);
  };
}
