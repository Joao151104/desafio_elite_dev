import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cancelEvent, fetchOrganizerEvents, publishEvent } from "../features/organizer/api";
import { Spinner, ErrorAlert, StatusBadge } from "../components/Feedback";
import { formatDateTime } from "../lib/format";
import { apiErrorMessage } from "../lib/api";

export function OrganizerEventsPage() {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const eventsQuery = useQuery({ queryKey: ["organizer-events"], queryFn: fetchOrganizerEvents });

  const publishMutation = useMutation({
    mutationFn: publishEvent,
    onSuccess: () => {
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
    },
    onError: (err) => setActionError(apiErrorMessage(err, "Erro ao publicar evento.")),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelEvent,
    onSuccess: () => {
      setActionError("");
      setConfirmCancelId(null);
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
    },
    onError: (err) => setActionError(apiErrorMessage(err, "Erro ao cancelar evento.")),
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Meus Eventos</h1>
          <p className="text-slate-500">Gerencie seus eventos criados.</p>
        </div>
        <Link
          to="/organizer/events/new"
          className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-700"
        >
          Criar Evento
        </Link>
      </div>

      {actionError && <ErrorAlert message={actionError} />}
      {eventsQuery.isLoading && <Spinner label="Carregando eventos..." />}
      {eventsQuery.isError && <ErrorAlert message="Erro ao carregar seus eventos." />}

      {eventsQuery.data && eventsQuery.data.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Você ainda não criou nenhum evento.
        </div>
      )}

      {eventsQuery.data && eventsQuery.data.length > 0 && (
        <div className="flex flex-col gap-3">
          {eventsQuery.data.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-800">{ev.title}</h3>
                  <StatusBadge status={ev.status} />
                </div>
                <p className="text-sm text-slate-500">
                  {formatDateTime(ev.startsAt)} · {ev.type === "SEATED" ? "Com assentos" : "Ingresso geral"}
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  to={`/organizer/events/${ev.id}/stats`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Ver vendas
                </Link>
                <Link
                  to={`/organizer/events/${ev.id}/edit`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Editar
                </Link>
                {ev.status === "DRAFT" && (
                  <button
                    type="button"
                    onClick={() => publishMutation.mutate(ev.id)}
                    disabled={publishMutation.isPending}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Publicar
                  </button>
                )}
                {ev.status !== "CANCELED" && ev.status !== "CANCELLED" && (
                  <>
                    {confirmCancelId === ev.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-slate-500">Confirmar?</span>
                        <button
                          type="button"
                          onClick={() => cancelMutation.mutate(ev.id)}
                          disabled={cancelMutation.isPending}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
                        >
                          Sim, cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Voltar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(ev.id)}
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        Cancelar
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
