import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchEventDetail, fetchEventSeats } from "../features/events/api";
import { createGaReservation, createSeatedReservation } from "../features/booking/api";
import { SeatMap } from "../features/booking/SeatMap";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { formatCurrency, formatDateTime } from "../lib/format";
import { apiErrorMessage } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import type { Seat } from "../lib/types";

function selectionStorageKey(eventId: string) {
  return `pending-selection:${eventId}`;
}

interface StoredSelection {
  seatIds?: string[];
  quantities?: Record<string, number>;
}

function readStoredSelection(eventId: string): StoredSelection | null {
  try {
    const raw = sessionStorage.getItem(selectionStorageKey(eventId));
    return raw ? (JSON.parse(raw) as StoredSelection) : null;
  } catch {
    return null;
  }
}

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();

  const eventQuery = useQuery({
    queryKey: ["event", id],
    queryFn: () => fetchEventDetail(id!),
    enabled: !!id,
  });

  const isSeated = eventQuery.data?.type === "SEATED";

  const seatsQuery = useQuery({
    queryKey: ["event-seats", id],
    queryFn: () => fetchEventSeats(id!),
    enabled: !!id && isSeated,
    refetchInterval: !!id && isSeated ? 5000 : false,
  });

  const [selectedSeats, setSelectedSeats] = useState<Map<string, Seat>>(new Map());
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reserveError, setReserveError] = useState("");

  useEffect(() => {
    if (!isSeated || !seatsQuery.data || selectedSeats.size === 0) return;
    const byId = new Map(seatsQuery.data.map((s) => [s.eventSeatId, s]));
    let changed = false;
    const next = new Map(selectedSeats);
    for (const seatId of selectedSeats.keys()) {
      if (byId.get(seatId)?.status !== "AVAILABLE") {
        next.delete(seatId);
        changed = true;
      }
    }
    if (changed) {
      setSelectedSeats(next);
      setReserveError("Um dos assentos selecionados acabou de ser reservado por outra pessoa e foi removido da sua seleção.");
    }
  }, [seatsQuery.data, isSeated, selectedSeats]);

  // Após redirecionar pro login (usuário não autenticado tentando reservar), restaura a
  // seleção guardada assim que os dados do evento voltarem, validando contra o que ainda
  // está disponível (assento pode ter sido vendido/travado nesse meio-tempo).
  useEffect(() => {
    if (!id || !user) return;
    const stored = readStoredSelection(id);
    if (!stored) return;
    sessionStorage.removeItem(selectionStorageKey(id));

    if (isSeated && stored.seatIds && seatsQuery.data) {
      const byId = new Map(seatsQuery.data.map((s) => [s.eventSeatId, s]));
      const restored = new Map<string, Seat>();
      for (const seatId of stored.seatIds) {
        const seat = byId.get(seatId);
        if (seat && seat.status === "AVAILABLE") restored.set(seatId, seat);
      }
      if (restored.size > 0) setSelectedSeats(restored);
    } else if (!isSeated && stored.quantities && eventQuery.data) {
      const byId = new Map(eventQuery.data.ticketTypes.map((tt) => [tt.id, tt]));
      const restored: Record<string, number> = {};
      for (const [ticketTypeId, qty] of Object.entries(stored.quantities)) {
        const tt = byId.get(ticketTypeId);
        if (tt) restored[ticketTypeId] = Math.min(qty, tt.availableQuantity);
      }
      if (Object.keys(restored).length > 0) setQuantities(restored);
    }
  }, [id, user, isSeated, seatsQuery.data, eventQuery.data]);

  const reserveMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error("Evento inválido");
      if (isSeated) {
        return createSeatedReservation(id, Array.from(selectedSeats.keys()));
      }
      const items = Object.entries(quantities)
        .filter(([, qty]) => qty > 0)
        .map(([ticketTypeId, quantity]) => ({ ticketTypeId, quantity }));
      return createGaReservation(id, items);
    },
    onSuccess: (reservation) => {
      navigate(`/checkout/${reservation.id}`);
    },
    onError: (err) => {
      setReserveError(apiErrorMessage(err, "Não foi possível criar a reserva."));
    },
  });

  const total = useMemo(() => {
    if (isSeated) {
      return Array.from(selectedSeats.values()).reduce((sum, s) => sum + s.price, 0);
    }
    if (!eventQuery.data) return 0;
    return eventQuery.data.ticketTypes.reduce(
      (sum, tt) => sum + tt.price * (quantities[tt.id] ?? 0),
      0,
    );
  }, [isSeated, selectedSeats, quantities, eventQuery.data]);

  function toggleSeat(seat: Seat) {
    setSelectedSeats((prev) => {
      const next = new Map(prev);
      if (next.has(seat.eventSeatId)) next.delete(seat.eventSeatId);
      else next.set(seat.eventSeatId, seat);
      return next;
    });
  }

  function setQty(ticketTypeId: string, qty: number) {
    setQuantities((prev) => ({ ...prev, [ticketTypeId]: Math.max(0, qty) }));
  }

  function handleReserve() {
    setReserveError("");
    if (!user) {
      if (id) {
        const stored: StoredSelection = isSeated
          ? { seatIds: Array.from(selectedSeats.keys()) }
          : { quantities };
        sessionStorage.setItem(selectionStorageKey(id), JSON.stringify(stored));
      }
      navigate("/login", { state: { from: `/events/${id}` } });
      return;
    }
    if (!hasRole("CUSTOMER")) {
      setReserveError("Apenas clientes podem comprar ingressos.");
      return;
    }
    reserveMutation.mutate();
  }

  if (eventQuery.isLoading) return <Spinner label="Carregando evento..." />;
  if (eventQuery.isError || !eventQuery.data) {
    return <ErrorAlert message="Evento não encontrado." />;
  }

  const event = eventQuery.data;
  const canReserve = isSeated ? selectedSeats.size > 0 : total > 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[320px_1fr]">
        <div className="aspect-[3/4] overflow-hidden rounded-xl bg-slate-100">
          {event.posterUrl ? (
            <img src={event.posterUrl} alt={event.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-300">Sem imagem</div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-bold text-slate-800">{event.title}</h1>
          <p className="text-slate-500">{formatDateTime(event.startsAt)}</p>
          {event.venue && (
            <p className="text-slate-600">
              {event.venue.name}
              {event.venue.address ? ` — ${event.venue.address}` : ""}
            </p>
          )}
          {event.description && <p className="mt-2 text-slate-600">{event.description}</p>}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-6">
        <h2 className="mb-4 text-xl font-semibold text-slate-800">Ingressos</h2>

        {isSeated ? (
          <>
            {seatsQuery.isLoading && <Spinner label="Carregando mapa de assentos..." />}
            {seatsQuery.isError && <ErrorAlert message="Erro ao carregar assentos." />}
            {seatsQuery.data && (
              <SeatMap seats={seatsQuery.data} selected={new Set(selectedSeats.keys())} onToggle={toggleSeat} />
            )}
            {selectedSeats.size > 0 && (
              <p className="mt-3 text-sm text-slate-600">
                <span className="font-medium text-slate-800">Assentos selecionados:</span>{" "}
                {Array.from(selectedSeats.values())
                  .map((s) => s.label)
                  .join(", ")}
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-4">
            {event.ticketTypes.map((tt) => (
              <div
                key={tt.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-semibold text-slate-800">{tt.name}</p>
                  {tt.description && <p className="text-sm text-slate-500">{tt.description}</p>}
                  <p className="text-sm text-slate-500">
                    {formatCurrency(tt.price)} · {tt.availableQuantity} disponíveis
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQty(tt.id, (quantities[tt.id] ?? 0) - 1)}
                    className="h-8 w-8 rounded-full border border-slate-300 text-slate-600 hover:bg-slate-100"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-medium">{quantities[tt.id] ?? 0}</span>
                  <button
                    type="button"
                    onClick={() => setQty(tt.id, (quantities[tt.id] ?? 0) + 1)}
                    disabled={(quantities[tt.id] ?? 0) >= tt.availableQuantity}
                    className="h-8 w-8 rounded-full border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col items-end gap-2 border-t border-slate-100 pt-4">
          <p className="text-lg font-semibold text-slate-800">Total: {formatCurrency(total)}</p>
          {reserveError && <ErrorAlert message={reserveError} />}
          <button
            type="button"
            disabled={!canReserve || reserveMutation.isPending}
            onClick={handleReserve}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {reserveMutation.isPending ? "Reservando..." : "Reservar"}
          </button>
        </div>
      </div>
    </div>
  );
}
