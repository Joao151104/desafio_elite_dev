import { api } from "../../lib/api";
import type { OrganizerEvent } from "../../lib/types";

export interface CreateEventBody {
  type: "SEATED" | "GENERAL_ADMISSION";
  title: string;
  description?: string;
  posterUrl?: string;
  startsAt: string;
  endsAt?: string;
  ticketTypes: { name: string; description?: string; price: number; capacity: number; seatType?: string }[];
  venueId?: string;
  venue?: { name: string; address?: string; capacity: number };
  seatGrid?: { rows: number; seatsPerRow: number };
  externalSource?: "TMDB";
  externalId?: string;
}

export interface UpdateEventBody {
  title?: string;
  description?: string;
  posterUrl?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface TicketTypeStat {
  id: string;
  name: string;
  price: number;
  capacity: number;
  sold: number;
  revenue: number;
}

export interface EventSalesStats {
  eventId: string;
  title: string;
  type: "SEATED" | "GENERAL_ADMISSION";
  status: string;
  ticketsSold: number;
  revenue: number;
  checkedIn: number;
  ticketTypes: TicketTypeStat[];
  reservations: { pending: number; confirmed: number; expired: number; cancelled: number };
  seats: { total: number; available: number; held: number; sold: number } | null;
}

export interface OrganizerDashboardEventSummary {
  id: string;
  title: string;
  status: string;
  type: "SEATED" | "GENERAL_ADMISSION";
  startsAt: string;
  ticketsSold: number;
  revenue: number;
}

export interface OrganizerDashboard {
  totalEvents: number;
  totalTicketsSold: number;
  totalRevenue: number;
  events: OrganizerDashboardEventSummary[];
}

export interface MovieSummary {
  tmdbId: string;
  title: string;
  description?: string;
  posterUrl?: string;
  releaseDate?: string;
}

export async function searchMovies(q: string): Promise<MovieSummary[]> {
  const res = await api.get<MovieSummary[]>("/organizer/movies/search", { params: { q } });
  return res.data;
}

export async function fetchOrganizerEvents(): Promise<OrganizerEvent[]> {
  const res = await api.get<OrganizerEvent[]>("/organizer/events");
  return res.data;
}

export async function createOrganizerEvent(body: CreateEventBody): Promise<OrganizerEvent> {
  const res = await api.post<OrganizerEvent>("/organizer/events", body);
  return res.data;
}

export async function fetchOrganizerEvent(id: string): Promise<OrganizerEvent> {
  const res = await api.get<OrganizerEvent>(`/organizer/events/${id}`);
  return res.data;
}

export async function updateOrganizerEvent(id: string, body: UpdateEventBody): Promise<OrganizerEvent> {
  const res = await api.patch<OrganizerEvent>(`/organizer/events/${id}`, body);
  return res.data;
}

export async function publishEvent(id: string): Promise<OrganizerEvent> {
  const res = await api.post<OrganizerEvent>(`/organizer/events/${id}/publish`);
  return res.data;
}

export async function cancelEvent(id: string): Promise<OrganizerEvent> {
  const res = await api.post<OrganizerEvent>(`/organizer/events/${id}/cancel`);
  return res.data;
}

export async function fetchEventSalesStats(id: string): Promise<EventSalesStats> {
  const res = await api.get<EventSalesStats>(`/organizer/events/${id}/stats`);
  return res.data;
}

export async function fetchOrganizerDashboard(): Promise<OrganizerDashboard> {
  const res = await api.get<OrganizerDashboard>("/organizer/dashboard");
  return res.data;
}
