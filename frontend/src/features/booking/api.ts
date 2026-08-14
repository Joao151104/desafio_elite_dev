import { api } from "../../lib/api";
import type { PaymentResponse, Reservation } from "../../lib/types";

export async function createSeatedReservation(eventId: string, seatIds: string[]): Promise<Reservation> {
  const res = await api.post<Reservation>(`/events/${eventId}/reservations`, { seatIds });
  return res.data;
}

export async function createGaReservation(
  eventId: string,
  items: { ticketTypeId: string; quantity: number }[],
): Promise<Reservation> {
  const res = await api.post<Reservation>(`/events/${eventId}/reservations`, { items });
  return res.data;
}

export async function fetchReservation(id: string): Promise<Reservation> {
  const res = await api.get<Reservation>(`/reservations/${id}`);
  return res.data;
}

export interface CardPaymentBody {
  cardNumber: string;
  cardHolder: string;
  expiry: string;
  cvv: string;
}

export async function payReservation(
  id: string,
  body: CardPaymentBody | { simulate: "approve" | "decline" },
): Promise<PaymentResponse> {
  const res = await api.post<PaymentResponse>(`/reservations/${id}/payment`, body);
  return res.data;
}
