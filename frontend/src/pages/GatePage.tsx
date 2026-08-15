import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchEvents, searchEvents } from "../features/events/api";
import { lookupCheckin, confirmCheckin } from "../features/gate/api";
import { QrScanner } from "../features/gate/QrScanner";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { formatDateTime } from "../lib/format";
import { apiErrorMessage } from "../lib/api";
import type { CheckinResult, EventSummary } from "../lib/types";

const bannerStyles: Record<CheckinResult["result"], { classes: string; label: string }> = {
  VALID: { classes: "bg-emerald-600", label: "Ingresso válido" },
  ALREADY_USED: { classes: "bg-amber-500", label: "Ingresso já utilizado" },
  INVALID: { classes: "bg-red-600", label: "Ingresso inválido" },
  WRONG_EVENT: { classes: "bg-red-600", label: "Evento errado" },
};

function EventPickerStep({ onSelect }: { onSelect: (event: EventSummary) => void }) {
  const [keyword, setKeyword] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(keyword.trim()), 350);
    return () => clearTimeout(t);
  }, [keyword]);

  const eventsQuery = useQuery({
    queryKey: ["events", "gate", debounced],
    queryFn: () => (debounced ? searchEvents(debounced) : fetchEvents({})),
  });

  const events = eventsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Portaria</h1>
        <p className="text-slate-500">Selecione o evento que você está fiscalizando.</p>
      </div>

      <input
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="Buscar evento..."
        className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />

      {eventsQuery.isLoading && <Spinner label="Carregando eventos..." />}
      {eventsQuery.isError && <ErrorAlert message="Erro ao carregar eventos." />}

      {events.length === 0 && !eventsQuery.isLoading && !eventsQuery.isError && (
        <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-slate-400">
          Nenhum evento encontrado.
        </div>
      )}

      <div className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {events.map((event) => (
          <button
            key={event.id}
            type="button"
            onClick={() => onSelect(event)}
            className="flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
          >
            <span className="font-medium text-slate-800">{event.title}</span>
            <span className="text-sm text-slate-500">{formatDateTime(event.startsAt)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ScanStep({ event, onChangeEvent }: { event: EventSummary; onChangeEvent: () => void }) {
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<CheckinResult | null>(null);
  const [finalResult, setFinalResult] = useState<CheckinResult | null>(null);
  const [error, setError] = useState("");

  const lookupMutation = useMutation({
    mutationFn: (code: string) => lookupCheckin(code, event.id),
    onSuccess: (data, code) => {
      setError("");
      setPendingCode(code);
      if (data.result === "VALID") {
        setLookupResult(data);
      } else {
        setFinalResult(data);
      }
    },
    onError: (err) => setError(apiErrorMessage(err, "Erro ao consultar ingresso.")),
  });

  const confirmMutation = useMutation({
    mutationFn: (code: string) => confirmCheckin(code, event.id),
    onSuccess: (data) => {
      setError("");
      setLookupResult(null);
      setFinalResult(data);
    },
    onError: (err) => setError(apiErrorMessage(err, "Erro ao confirmar entrada.")),
  });

  function resetForNextScan() {
    setPendingCode(null);
    setLookupResult(null);
    setFinalResult(null);
    setManualCode("");
    setError("");
  }

  function handleScan(code: string) {
    setScanning(false);
    lookupMutation.mutate(code);
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    lookupMutation.mutate(manualCode.trim());
  }

  function handleReject() {
    setLookupResult(null);
    setPendingCode(null);
  }

  const showChoice = lookupResult?.result === "VALID" && !finalResult;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{event.title}</h1>
          <p className="text-slate-500">{formatDateTime(event.startsAt)}</p>
        </div>
        <button
          type="button"
          onClick={onChangeEvent}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Trocar evento
        </button>
      </div>

      {finalResult && (
        <div className={`rounded-xl px-6 py-8 text-center text-2xl font-bold text-white shadow-lg ${bannerStyles[finalResult.result].classes}`}>
          {bannerStyles[finalResult.result].label}
          {finalResult.ticket && (
            <p className="mt-2 text-sm font-normal opacity-90">
              {finalResult.ticket.eventTitle} — {finalResult.ticket.ticketTypeName}
              {finalResult.ticket.seatLabel && ` · Assento ${finalResult.ticket.seatLabel}`}
            </p>
          )}
          <button
            type="button"
            onClick={resetForNextScan}
            className="mt-5 rounded-lg bg-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/25"
          >
            Nova leitura
          </button>
        </div>
      )}

      {showChoice && lookupResult?.ticket && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <p className="text-lg font-bold text-emerald-800">Ingresso válido</p>
          <p className="mt-1 text-sm text-emerald-700">
            {lookupResult.ticket.eventTitle} — {lookupResult.ticket.ticketTypeName}
            {lookupResult.ticket.seatLabel && ` · Assento ${lookupResult.ticket.seatLabel}`}
          </p>
          <p className="mt-3 text-sm text-slate-600">Confirmar a entrada?</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={handleReject}
              disabled={confirmMutation.isPending}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Rejeitar
            </button>
            <button
              type="button"
              onClick={() => pendingCode && confirmMutation.mutate(pendingCode)}
              disabled={confirmMutation.isPending}
              className="rounded-lg bg-emerald-600 px-5 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {confirmMutation.isPending ? "Confirmando..." : "Aceitar entrada"}
            </button>
          </div>
        </div>
      )}

      {error && <ErrorAlert message={error} />}

      {!finalResult && !showChoice && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold text-slate-800">Escanear QR Code</h2>
            {scanning ? (
              <QrScanner onScan={handleScan} onCancel={() => setScanning(false)} />
            ) : (
              <button
                type="button"
                onClick={() => setScanning(true)}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-700"
              >
                Abrir câmera
              </button>
            )}
            {lookupMutation.isPending && <Spinner label="Consultando ingresso..." />}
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
                disabled={lookupMutation.isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Consultar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function GatePage() {
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);

  if (!selectedEvent) {
    return <EventPickerStep onSelect={setSelectedEvent} />;
  }

  return (
    <ScanStep
      key={selectedEvent.id}
      event={selectedEvent}
      onChangeEvent={() => setSelectedEvent(null)}
    />
  );
}
