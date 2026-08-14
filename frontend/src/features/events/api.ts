import { api } from "../../lib/api";
import type { EventDetail, EventSummary, Seat } from "../../lib/types";

export async function fetchEvents(params: { keyword?: string; city?: string }): Promise<EventSummary[]> {
  const res = await api.get<EventSummary[]>("/events", { params });
  return res.data;
}

export async function searchEvents(q: string): Promise<EventSummary[]> {
  const res = await api.get<EventSummary[]>("/events/search", { params: { q } });
  return res.data;
}

export async function fetchEventDetail(id: string): Promise<EventDetail> {
  const res = await api.get<EventDetail>(`/events/${id}`);
  return res.data;
}

export async function fetchEventSeats(id: string): Promise<Seat[]> {
  const res = await api.get<Seat[]>(`/events/${id}/seats`);
  return res.data;
}
