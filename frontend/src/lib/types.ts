export type EventSource = "INTERNAL" | "TICKETMASTER" | "TMDB";

export interface Venue {
  id?: string;
  name: string;
  address?: string;
  capacity?: number;
}

export interface EventSummary {
  id: string;
  source: EventSource;
  title: string;
  description?: string;
  posterUrl?: string;
  startsAt: string;
  endsAt?: string;
  status?: string;
  venue?: { name: string; address?: string };
  priceMin?: number;
  priceMax?: number;
  currency?: string;
  externalUrl?: string;
}

export interface TicketType {
  id: string;
  name: string;
  description?: string;
  price: number;
  capacity: number;
  availableQuantity: number;
  seatType?: string;
}

export interface EventDetail {
  id: string;
  organizerId: string;
  venueId?: string;
  type: "SEATED" | "GENERAL_ADMISSION";
  title: string;
  description?: string;
  posterUrl?: string;
  startsAt: string;
  endsAt?: string;
  status: string;
  venue: Venue | null;
  ticketTypes: TicketType[];
}

export type SeatStatus = "AVAILABLE" | "HELD" | "SOLD";
export type SeatKind = "STANDARD" | "VIP" | "ACCESSIBLE";

export interface Seat {
  eventSeatId: string;
  status: SeatStatus;
  rowLabel: string;
  seatNumber: number;
  label: string;
  x: number;
  y: number;
  seatType: SeatKind;
  ticketTypeId: string;
  price: number;
}

export interface Reservation {
  id: string;
  status: string;
  totalAmount: number;
  expiresAt: string;
  currency?: string;
  seats?: Seat[];
  items?: { ticketTypeId: string; quantity: number }[];
  [key: string]: unknown;
}

export interface Payment {
  status: "APPROVED" | "DECLINED";
  [key: string]: unknown;
}

export interface Ticket {
  id: string;
  code: string;
  status: "VALID" | "USED" | "CANCELLED";
  checkedInAt?: string | null;
  qrDataUrl: string;
  event: { id: string; title: string; startsAt: string; [key: string]: unknown };
  ticketType: { name: string; price: number; [key: string]: unknown };
  eventSeat: { seat: { label: string; rowLabel: string; seatNumber: number } } | null;
}

export interface PaymentResponse {
  payment: Payment;
  reservation: Reservation;
  tickets: Ticket[];
}

export interface CheckinResult {
  result: "VALID" | "ALREADY_USED" | "INVALID" | "WRONG_EVENT";
  ticket?: Ticket;
}

export type OrganizerEvent = EventDetail;
