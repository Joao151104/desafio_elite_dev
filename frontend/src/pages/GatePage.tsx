import { useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchEvents } from "../features/events/api";
import { validateCheckin } from "../features/gate/api";
import { QrScanner } from "../features/gate/QrScanner";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../lib/api";
import type { CheckinResult } from "../lib/types";

const bannerStyles: Record<CheckinResult["result"], { classes: string; label: string }> = {
  VALID: { classes: "bg-emerald-600", label: "Ingresso válido" },
  ALREADY_USED: { classes: "bg-amber-500", label: "Ingresso já utilizado" },
  INVALID: { classes: "bg-red-600", label: "Ingresso inválido" },
  WRONG_EVENT: { classes: "bg-red-600", label: "Evento errado" },
};

export function GatePage() {
  const [eventId, setEventId] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [error, setError] = useState("");

  const eventsQuery = useQuery({ queryKey: ["events", "gate"], queryFn: () => fetchEvents({}) });
  const internalEvents = (eventsQuery.data ?? []).filter((e) => e.source === "INTERNAL");

  const checkinMutation = useMutation({
    mutationFn: (code: string) => validateCheckin(code, eventId),
    onSuccess: (data) => {
      setError("");
      setResult(data);
    },
    onError: (err) => {
      setResult(null);
      setError(apiErrorMessage(err, "Erro ao validar ingresso."));
    },
  });

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!eventId) {
      setError("Selecione um evento antes de validar.");
      return;
    }
    if (!manualCode.trim()) return;
    checkinMutation.mutate(manualCode.trim());
  }

  function handleScan(code: string) {
    if (!eventId) {
      setError("Selecione um evento antes de escanear.");
      return;
    }
    checkinMutation.mutate(code);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Portaria</h1>
        <p className="text-slate-500">Valide ingressos por QR Code ou código manual.</p>
      </div>

      {result && (
        <div className={`rounded-xl px-6 py-8 text-center text-2xl font-bold text-white shadow-lg ${bannerStyles[result.result].classes}`}>
          {bannerStyles[result.result].label}
          {result.ticket && (
            <p className="mt-2 text-sm font-normal opacity-90">
              {result.ticket.event?.title} — {result.ticket.ticketType?.name}
            </p>
          )}
        </div>
      )}

      {error && <ErrorAlert message={error} />}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="text-sm font-medium text-slate-600">
          Evento
          {eventsQuery.isLoading && <Spinner label="Carregando eventos..." />}
          {eventsQuery.data && (
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Selecione um evento</option>
              {internalEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-slate-800">Escanear QR Code</h2>
          <QrScanner onScan={handleScan} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-slate-800">Validação manual</h2>
          <form onSubmit={handleManualSubmit} className="flex flex-col gap-3">
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Código do ingresso"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="submit"
              disabled={checkinMutation.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Validar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
