import { api } from "../../lib/api";
import type { Ticket } from "../../lib/types";

export async function fetchMyTickets(): Promise<Ticket[]> {
  const res = await api.get<Ticket[]>("/me/tickets");
  return res.data;
}

export async function shareTicket(id: string): Promise<{ url: string; token: string }> {
  const res = await api.post<{ url: string; token: string }>(`/tickets/${id}/share`);
  return res.data;
}

export interface SharedTicketInfo {
  event?: { title: string; startsAt: string; [key: string]: unknown };
  ticketType?: { name: string; [key: string]: unknown };
  status?: string;
  [key: string]: unknown;
}

export async function fetchSharedTicket(token: string): Promise<SharedTicketInfo> {
  const res = await api.get<SharedTicketInfo>(`/shared/${token}`);
  return res.data;
}
