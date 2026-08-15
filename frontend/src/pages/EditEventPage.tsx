import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchOrganizerEvent, updateOrganizerEvent } from "../features/organizer/api";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../lib/api";

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const eventQuery = useQuery({
    queryKey: ["organizer-event", id],
    queryFn: () => fetchOrganizerEvent(id!),
    enabled: !!id,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!eventQuery.data) return;
    const ev = eventQuery.data;
    setTitle(ev.title);
    setDescription(ev.description ?? "");
    setPosterUrl(ev.posterUrl ?? "");
    setStartsAt(toDatetimeLocal(ev.startsAt));
    setEndsAt(ev.endsAt ? toDatetimeLocal(ev.endsAt) : "");
  }, [eventQuery.data]);

  const mutation = useMutation({
    mutationFn: () =>
      updateOrganizerEvent(id!, {
        title,
        description: description || undefined,
        posterUrl: posterUrl || undefined,
        startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
        endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
      }),
    onSuccess: () => navigate("/organizer/events"),
    onError: (err) => setFormError(apiErrorMessage(err, "Erro ao salvar evento.")),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!title || !startsAt) {
      setFormError("Preencha título e data de início.");
      return;
    }
    if (endsAt && new Date(endsAt) <= new Date(startsAt)) {
      setFormError("Data de término deve ser posterior à data de início.");
      return;
    }

    mutation.mutate();
  }

  if (eventQuery.isLoading) return <Spinner label="Carregando evento..." />;
  if (eventQuery.isError || !eventQuery.data) {
    return <ErrorAlert message="Evento não encontrado." />;
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Editar Evento</h1>
        <p className="text-slate-500">
          Tipo de evento, local e ingressos não podem ser alterados após a criação.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="text-sm font-medium text-slate-600">
          Título
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        <label className="text-sm font-medium text-slate-600">
          Descrição
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        <label className="text-sm font-medium text-slate-600">
          URL do pôster
          <input
            value={posterUrl}
            onChange={(e) => setPosterUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-600">
            Início
            <input
              required
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label className="text-sm font-medium text-slate-600">
            Término
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </label>
        </div>

        {formError && <ErrorAlert message={formError} />}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {mutation.isPending ? "Salvando..." : "Salvar alterações"}
          </button>
          <button
            type="button"
            onClick={() => navigate("/organizer/events")}
            className="rounded-lg border border-slate-300 px-6 py-2.5 font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
