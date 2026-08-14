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

export async function publishEvent(id: string): Promise<OrganizerEvent> {
  const res = await api.post<OrganizerEvent>(`/organizer/events/${id}/publish`);
  return res.data;
}

export async function cancelEvent(id: string): Promise<OrganizerEvent> {
  const res = await api.post<OrganizerEvent>(`/organizer/events/${id}/cancel`);
  return res.data;
}
