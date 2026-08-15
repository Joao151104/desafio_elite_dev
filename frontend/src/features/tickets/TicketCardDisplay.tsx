import { formatDateTime } from "../../lib/format";

export interface TicketCardDisplayProps {
  title: string;
  startsAt?: string;
  venueName?: string;
  ticketType?: string;
  seat?: string | null;
  status?: string;
  qrDataUrl?: string;
  code?: string;
}

export function TicketCardDisplay({
  title,
  startsAt,
  venueName,
  ticketType,
  seat,
  status,
  qrDataUrl,
  code,
}: TicketCardDisplayProps) {
  return (
    <div className="w-full rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-bold text-slate-800">{title}</h1>
      {startsAt && <p className="mt-1 text-slate-500">{formatDateTime(startsAt)}</p>}
      {venueName && <p className="text-sm text-slate-500">{venueName}</p>}
      {ticketType && (
        <p className="mt-2 text-slate-600">
          {ticketType}
          {seat && <> · Assento {seat}</>}
        </p>
      )}
      {status && (
        <p className="mt-4 inline-block rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">
          Status: {status}
        </p>
      )}

      {qrDataUrl && (
        <div className="mt-5 flex flex-col items-center gap-2 rounded-lg bg-slate-50 p-4">
          <img src={qrDataUrl} alt="QR Code do ingresso" className="h-40 w-40 max-w-full" />
          {code && <code className="w-full max-w-full break-all text-center text-xs text-slate-500">{code}</code>}
        </div>
      )}
    </div>
  );
}
