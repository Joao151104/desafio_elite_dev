export type EventType = "SEATED" | "GENERAL_ADMISSION";
export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "FINISHED";

export interface Event {
  id: string;
  organizerId: string;
  venueId: string | null;
  type: EventType;
  title: string;
  description: string | null;
  posterUrl: string | null;
  startsAt: Date;
  endsAt: Date | null;
  status: EventStatus;
}
