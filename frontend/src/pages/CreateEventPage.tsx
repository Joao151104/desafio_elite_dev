import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { createOrganizerEvent } from "../features/organizer/api";
import type { CreateEventBody, MovieSummary } from "../features/organizer/api";
import { MovieImportPicker } from "../features/organizer/MovieImportPicker";
import { ErrorAlert } from "../components/Feedback";
import { apiErrorMessage } from "../lib/api";

interface GaTicketRow {
  name: string;
  price: string;
  capacity: string;
}

export function CreateEventPage() {
  const navigate = useNavigate();
  const [type, setType] = useState<"SEATED" | "GENERAL_ADMISSION">("GENERAL_ADMISSION");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");

  // GA fields
  const [gaTickets, setGaTickets] = useState<GaTicketRow[]>([{ name: "", price: "", capacity: "" }]);

  // SEATED fields
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [venueCapacity, setVenueCapacity] = useState("");
  const [rows, setRows] = useState("5");
  const [seatsPerRow, setSeatsPerRow] = useState("10");
  const [seatPrice, setSeatPrice] = useState("");
  const [selectedMovie, setSelectedMovie] = useState<MovieSummary | null>(null);

  const [formError, setFormError] = useState("");

  function handleSelectMovie(movie: MovieSummary) {
    setSelectedMovie(movie);
    setTitle(movie.title);
    if (movie.description) setDescription(movie.description);
    if (movie.posterUrl) setPosterUrl(movie.posterUrl);
  }

  const mutation = useMutation({
    mutationFn: (body: CreateEventBody) => createOrganizerEvent(body),
    onSuccess: () => navigate("/organizer/events"),
    onError: (err) => setFormError(apiErrorMessage(err, "Erro ao criar evento.")),
  });

  function addGaRow() {
    setGaTickets((prev) => [...prev, { name: "", price: "", capacity: "" }]);
  }

  function removeGaRow(index: number) {
    setGaTickets((prev) => prev.filter((_, i) => i !== index));
  }

  function updateGaRow(index: number, field: keyof GaTicketRow, value: string) {
    setGaTickets((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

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

    const base = {
      type,
      title,
      description: description || undefined,
      posterUrl: posterUrl || undefined,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: endsAt ? new Date(endsAt).toISOString() : undefined,
    };

    if (type === "GENERAL_ADMISSION") {
      const ticketTypes = gaTickets
        .filter((r) => r.name && r.price && r.capacity)
        .map((r) => ({ name: r.name, price: Number(r.price), capacity: Number(r.capacity) }));

      if (ticketTypes.length === 0) {
        setFormError("Adicione ao menos um tipo de ingresso válido.");
        return;
      }

      mutation.mutate({ ...base, ticketTypes });
      return;
    }

    if (!venueName || !venueCapacity || !rows || !seatsPerRow || !seatPrice) {
      setFormError("Preencha todos os campos do local e da grade de assentos.");
      return;
    }

    mutation.mutate({
      ...base,
      ticketTypes: [{ name: "Ingresso", price: Number(seatPrice), capacity: Number(venueCapacity) }],
      venue: {
        name: venueName,
        address: venueAddress || undefined,
        capacity: Number(venueCapacity),
      },
      seatGrid: { rows: Number(rows), seatsPerRow: Number(seatsPerRow) },
      externalSource: selectedMovie ? "TMDB" : undefined,
      externalId: selectedMovie?.tmdbId,
    });
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Criar Evento</h1>
        <p className="text-slate-500">Novo evento será criado como rascunho (DRAFT).</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setType("GENERAL_ADMISSION")}
            className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium ${
              type === "GENERAL_ADMISSION" ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600"
            }`}
          >
            Ingresso geral
          </button>
          <button
            type="button"
            onClick={() => setType("SEATED")}
            className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium ${
              type === "SEATED" ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600"
            }`}
          >
            Com assentos
          </button>
        </div>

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

        {type === "GENERAL_ADMISSION" ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-slate-700">Tipos de ingresso</p>
            {gaTickets.map((row, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_120px_120px_auto]">
                <input
                  placeholder="Nome (ex: Pista)"
                  value={row.name}
                  onChange={(e) => updateGaRow(i, "name", e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Preço"
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.price}
                  onChange={(e) => updateGaRow(i, "price", e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Capacidade"
                  type="number"
                  min="1"
                  value={row.capacity}
                  onChange={(e) => updateGaRow(i, "capacity", e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeGaRow(i)}
                  disabled={gaTickets.length === 1}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-red-600 disabled:opacity-30"
                >
                  Remover
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addGaRow}
              className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              + Adicionar tipo de ingresso
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-700">Sessão de cinema? Importe o filme do TMDb</p>
              <p className="mb-2 text-xs text-slate-400">
                Opcional: busque um filme para preencher título, sinopse e pôster automaticamente. O ingresso
                continua sendo vendido por aqui — o TMDb só fornece as informações do filme.
              </p>
              <MovieImportPicker selected={selectedMovie} onSelect={handleSelectMovie} onClear={() => setSelectedMovie(null)} />
            </div>

            <p className="text-sm font-semibold text-slate-700">Local</p>
            <label className="text-sm font-medium text-slate-600">
              Nome do local
              <input
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-sm font-medium text-slate-600">
              Endereço
              <input
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-slate-600">
                Capacidade total
                <input
                  type="number"
                  min="1"
                  value={venueCapacity}
                  onChange={(e) => setVenueCapacity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Preço do ingresso
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={seatPrice}
                  onChange={(e) => setSeatPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-medium text-slate-600">
                Fileiras
                <input
                  type="number"
                  min="1"
                  value={rows}
                  onChange={(e) => setRows(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Assentos por fileira
                <input
                  type="number"
                  min="1"
                  value={seatsPerRow}
                  onChange={(e) => setSeatsPerRow(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </div>
        )}

        {formError && <ErrorAlert message={formError} />}

        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {mutation.isPending ? "Criando..." : "Criar Evento"}
        </button>
      </form>
    </div>
  );
}
