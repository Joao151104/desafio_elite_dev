import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchMyTickets, shareTicket } from "../features/tickets/api";
import { Spinner, ErrorAlert, StatusBadge } from "../components/Feedback";
import { formatDateTime } from "../lib/format";
import { apiErrorMessage } from "../lib/api";
import type { Ticket } from "../lib/types";

function TicketCard({ ticket }: { ticket: Ticket }) {
  const [expanded, setExpanded] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareError, setShareError] = useState("");
  const [copied, setCopied] = useState(false);

  const shareMutation = useMutation({
    mutationFn: () => shareTicket(ticket.id),
    onSuccess: (data) => {
      setShareError("");
      setShareUrl(window.location.origin + data.url);
    },
    onError: (err) => setShareError(apiErrorMessage(err, "Erro ao compartilhar ingresso.")),
  });

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available; user can select manually
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-800">{ticket.event.title}</h3>
          <p className="text-sm text-slate-500">{formatDateTime(ticket.event.startsAt)}</p>
          <p className="mt-1 text-sm text-slate-600">
            {ticket.ticketType.name}
            {ticket.eventSeat && (
              <>
                {" · "}
                Assento {ticket.eventSeat.seat.rowLabel}
                {ticket.eventSeat.seat.seatNumber}
              </>
            )}
          </p>
        </div>
        <StatusBadge status={ticket.status} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          {expanded ? "Ocultar QR Code" : "Mostrar QR Code"}
        </button>
        <button
          type="button"
          onClick={() => shareMutation.mutate()}
          disabled={shareMutation.isPending}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Compartilhar
        </button>
      </div>

      {expanded && (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-lg bg-slate-50 p-4">
          <img src={ticket.qrDataUrl} alt="QR Code do ingresso" className="h-40 w-40" />
          <code className="text-xs text-slate-500">{ticket.code}</code>
        </div>
      )}

      {shareError && (
        <div className="mt-3">
          <ErrorAlert message={shareError} />
        </div>
      )}

      {shareUrl && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <input readOnly value={shareUrl} className="flex-1 truncate bg-transparent text-sm text-slate-600 outline-none" />
          <button
            type="button"
            onClick={copyLink}
            className="rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
          >
            {copied ? "Copiado!" : "Copiar"}
          </button>
        </div>
      )}
    </div>
  );
}

export function MyTicketsPage() {
  const ticketsQuery = useQuery({ queryKey: ["my-tickets"], queryFn: fetchMyTickets });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Meus Ingressos</h1>
        <p className="text-slate-500">Seus ingressos comprados e QR codes para entrada.</p>
      </div>

      {ticketsQuery.isLoading && <Spinner label="Carregando ingressos..." />}
      {ticketsQuery.isError && <ErrorAlert message="Erro ao carregar seus ingressos." />}

      {ticketsQuery.data && ticketsQuery.data.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Você ainda não possui ingressos.
        </div>
      )}

      {ticketsQuery.data && ticketsQuery.data.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {ticketsQuery.data.map((ticket) => (
            <TicketCard key={ticket.id} ticket={ticket} />
          ))}
        </div>
      )}
    </div>
  );
}
