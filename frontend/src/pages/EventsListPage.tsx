import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchEvents, searchEvents } from "../features/events/api";
import { EventCard } from "../features/events/EventCard";
import { Spinner, ErrorAlert } from "../components/Feedback";

export function EventsListPage() {
  const [keyword, setKeyword] = useState("");
  const [city, setCity] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedKeyword(keyword.trim()), 350);
    return () => clearTimeout(t);
  }, [keyword]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["events", debouncedKeyword, city],
    queryFn: () =>
      debouncedKeyword ? searchEvents(debouncedKeyword) : fetchEvents({ city: city || undefined }),
  });

  const events = Array.isArray(data) ? data : [];
  const filtered =
    debouncedKeyword && city
      ? events.filter((e) => e.venue?.address?.toLowerCase().includes(city.toLowerCase()) || e.venue?.name?.toLowerCase().includes(city.toLowerCase()))
      : events;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Descubra eventos</h1>
        <p className="text-slate-500">Shows, peças, festivais e muito mais perto de você.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Buscar por nome do evento..."
          className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Cidade"
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:w-56"
        />
      </div>

      {isLoading && <Spinner label="Carregando eventos..." />}
      {isError && <ErrorAlert message={error instanceof Error ? error.message : "Erro ao carregar eventos."} />}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Nenhum evento encontrado.
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}
