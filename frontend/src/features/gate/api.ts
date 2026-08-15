import { api } from "../../lib/api";
import type { CheckinResult } from "../../lib/types";

export async function lookupCheckin(code: string, eventId: string): Promise<CheckinResult> {
  const res = await api.post<CheckinResult>("/checkin/lookup", { code, eventId });
  return res.data;
}

export async function confirmCheckin(code: string, eventId: string): Promise<CheckinResult> {
  const res = await api.post<CheckinResult>("/checkin/validate", { code, eventId });
  return res.data;
}
