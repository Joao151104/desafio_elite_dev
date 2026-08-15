import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchMyTickets, shareTicket } from "../features/tickets/api";
import { Spinner, ErrorAlert, StatusBadge } from "../components/Feedback";
import { formatDateTime } from "../lib/format";
import { apiErrorMessage } from "../lib/api";
import type { Ticket } from "../lib/types";

type FilterKey = "upcoming" | "used" | "cancelled" | "all";

const filters: { key: FilterKey; label: string }[] = [
  { key: "upcoming", label: "Ativos" },
  { key: "used", label: "Usados" },
  { key: "cancelled", label: "Cancelados" },
  { key: "all", label: "Todos" },
];

function matchesFilter(ticket: Ticket, filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "upcoming") return ticket.status === "VALID";
  if (filter === "used") return ticket.status === "USED";
  return ticket.status === "CANCELLED";
}

function isSoon(startsAt: string): boolean {
  const diffMs = new Date(startsAt).getTime() - Date.now();
  return diffMs >= 0 && diffMs <= 48 * 60 * 60 * 1000;
}

function TicketRow({ ticket }: { ticket: Ticket }) {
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
    <div className="border-t border-slate-100 first:border-t-0">
      <div className="flex flex-col gap-2 py-3">
        <div className="text-sm text-slate-700">
          {ticket.ticketType.name}
          {ticket.eventSeat && (
            <>
              {" · "}
              Assento {ticket.eventSeat.seat.rowLabel}
              {ticket.eventSeat.seat.seatNumber}
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={ticket.status} />
          <Link
            to={`/my-tickets/${ticket.id}`}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Ver QR Code
          </Link>
          <button
            type="button"
            onClick={() => shareMutation.mutate()}
            disabled={shareMutation.isPending}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Compartilhar
          </button>
        </div>
      </div>

      {shareError && (
        <div className="mb-3">
          <ErrorAlert message={shareError} />
        </div>
      )}

      {shareUrl && (
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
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

function OrderCard({ event, tickets }: { event: Ticket["event"]; tickets: Ticket[] }) {
  const soon = isSoon(event.startsAt);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <Link to={`/events/${event.id}`} className="flex gap-4 p-5 pb-3 hover:bg-slate-50">
        {event.posterUrl ? (
          <img src={event.posterUrl} alt={event.title} className="h-20 w-14 flex-shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="h-20 w-14 flex-shrink-0 rounded-lg bg-slate-100" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-800 hover:text-indigo-600">{event.title}</h3>
            {soon && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                Em breve
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">{formatDateTime(event.startsAt)}</p>
          <p className="mt-1 text-xs text-slate-400">
            {tickets.length} {tickets.length === 1 ? "ingresso" : "ingressos"}
          </p>
        </div>
      </Link>

      <div className="px-5 pb-2">
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} />
        ))}
      </div>
    </div>
  );
}

export function MyTicketsPage() {
  const ticketsQuery = useQuery({ queryKey: ["my-tickets"], queryFn: fetchMyTickets });
  const [filter, setFilter] = useState<FilterKey>("upcoming");

  const counts = useMemo(() => {
    const data = ticketsQuery.data ?? [];
    return {
      upcoming: data.filter((t) => matchesFilter(t, "upcoming")).length,
      used: data.filter((t) => matchesFilter(t, "used")).length,
      cancelled: data.filter((t) => matchesFilter(t, "cancelled")).length,
      all: data.length,
    };
  }, [ticketsQuery.data]);

  const orders = useMemo(() => {
    const filtered = (ticketsQuery.data ?? []).filter((t) => matchesFilter(t, filter));
    const byReservation = new Map<string, { event: Ticket["event"]; tickets: Ticket[] }>();
    for (const ticket of filtered) {
      const group = byReservation.get(ticket.reservationId);
      if (group) group.tickets.push(ticket);
      else byReservation.set(ticket.reservationId, { event: ticket.event, tickets: [ticket] });
    }
    return [...byReservation.values()];
  }, [ticketsQuery.data, filter]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Meus Ingressos</h1>
        <p className="text-slate-500">Seus ingressos comprados e QR codes para entrada.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? "bg-indigo-600 text-white"
                : "border border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label} ({counts[f.key]})
          </button>
        ))}
      </div>

      {ticketsQuery.isLoading && <Spinner label="Carregando ingressos..." />}
      {ticketsQuery.isError && <ErrorAlert message="Erro ao carregar seus ingressos." />}

      {ticketsQuery.data && ticketsQuery.data.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Você ainda não possui ingressos.
        </div>
      )}

      {ticketsQuery.data && ticketsQuery.data.length > 0 && orders.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Nenhum ingresso nessa categoria.
        </div>
      )}

      {orders.length > 0 && (
        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <OrderCard key={order.tickets[0].reservationId} event={order.event} tickets={order.tickets} />
          ))}
        </div>
      )}
    </div>
  );
}
