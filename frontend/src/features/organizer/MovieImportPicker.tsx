import { useEffect, useState } from "react";
import { searchMovies } from "./api";
import type { MovieSummary } from "./api";

export function MovieImportPicker({
  onSelect,
  selected,
  onClear,
}: {
  onSelect: (movie: MovieSummary) => void;
  selected?: MovieSummary | null;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const movies = await searchMovies(query.trim());
        setResults(movies);
      } catch {
        setError("Não foi possível buscar filmes no TMDb (verifique a TMDB_API_KEY).");
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [query]);

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
        {selected.posterUrl && (
          <img src={selected.posterUrl} alt={selected.title} className="h-16 w-11 rounded object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-800">{selected.title}</p>
          <p className="text-xs text-slate-500">Importado do TMDb — título, sinopse e pôster preenchidos</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white"
        >
          Trocar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar filme no TMDb para importar título/sinopse/pôster..."
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />
      {loading && <p className="text-xs text-slate-400">Buscando...</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
      {results.length > 0 && (
        <div className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-lg border border-slate-200 p-1">
          {results.map((movie) => (
            <button
              key={movie.tmdbId}
              type="button"
              onClick={() => {
                onSelect(movie);
                setQuery("");
                setResults([]);
              }}
              className="flex items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50"
            >
              {movie.posterUrl ? (
                <img src={movie.posterUrl} alt={movie.title} className="h-14 w-10 flex-shrink-0 rounded object-cover" />
              ) : (
                <div className="h-14 w-10 flex-shrink-0 rounded bg-slate-100" />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{movie.title}</p>
                {movie.releaseDate && <p className="text-xs text-slate-400">{movie.releaseDate.slice(0, 4)}</p>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
