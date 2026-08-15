import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchMyTickets, shareTicket } from "../features/tickets/api";
import { TicketCardDisplay } from "../features/tickets/TicketCardDisplay";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../lib/api";

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareError, setShareError] = useState("");
  const [copied, setCopied] = useState(false);

  const ticketsQuery = useQuery({ queryKey: ["my-tickets"], queryFn: fetchMyTickets });
  const ticket = ticketsQuery.data?.find((t) => t.id === id);

  const shareMutation = useMutation({
    mutationFn: () => shareTicket(id!),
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
    <div className="mx-auto flex max-w-md flex-col gap-4 py-4">
      <Link to="/my-tickets" className="self-start text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Meus ingressos
      </Link>

      {ticketsQuery.isLoading && <Spinner label="Carregando ingresso..." />}
      {ticketsQuery.isError && <ErrorAlert message="Erro ao carregar seu ingresso." />}
      {!ticketsQuery.isLoading && !ticketsQuery.isError && !ticket && (
        <ErrorAlert message="Ingresso não encontrado." />
      )}

      {ticket && (
        <>
          <TicketCardDisplay
            title={ticket.event.title}
            startsAt={ticket.event.startsAt}
            ticketType={ticket.ticketType.name}
            seat={ticket.eventSeat ? `${ticket.eventSeat.seat.rowLabel}${ticket.eventSeat.seat.seatNumber}` : null}
            status={ticket.status}
            qrDataUrl={ticket.qrDataUrl}
            code={ticket.code}
          />

          <button
            type="button"
            onClick={() => shareMutation.mutate()}
            disabled={shareMutation.isPending}
            className="self-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {shareMutation.isPending ? "Gerando link..." : "Compartilhar"}
          </button>

          {shareError && <ErrorAlert message={shareError} />}

          {shareUrl && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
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
        </>
      )}
    </div>
  );
}
