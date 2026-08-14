import { api } from "../../lib/api";
import type { CheckinResult } from "../../lib/types";

export async function validateCheckin(code: string, eventId: string): Promise<CheckinResult> {
  const res = await api.post<CheckinResult>("/checkin/validate", { code, eventId });
  return res.data;
}
