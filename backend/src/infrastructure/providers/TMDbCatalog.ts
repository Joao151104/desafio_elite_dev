import { env } from "../config/env";
import { fetchWithTimeout, ProviderError } from "./ProviderError";

export interface TMDbMovieSummary {
  tmdbId: string;
  title: string;
  description?: string;
  posterUrl?: string;
  releaseDate?: string;
}

interface TMDbMovie {
  id: number;
  title: string;
  overview?: string;
  poster_path?: string;
  release_date?: string;
}

interface TMDbSearchResponse {
  results?: TMDbMovie[];
}

/**
 * Catálogo do TMDb usado pelo organizador para importar dados de um filme
 * (título/sinopse/pôster) ao criar uma sessão de cinema. Não expõe eventos
 * públicos — o ingresso é sempre vendido pela nossa plataforma.
 */
export class TMDbCatalog {
  async search(query: string): Promise<TMDbMovieSummary[]> {
    if (!env.tmdbApiKey) {
      throw new ProviderError("TMDB", "TMDB_API_KEY não configurada");
    }

    const url = new URL("https://api.themoviedb.org/3/search/movie");
    url.searchParams.set("api_key", env.tmdbApiKey);
    url.searchParams.set("language", "pt-BR");
    url.searchParams.set("query", query);

    let response: Response;
    try {
      response = await fetchWithTimeout(url.toString(), env.externalApiTimeoutMs);
    } catch (error) {
      throw new ProviderError("TMDB", "Falha ao contatar a API (timeout/rede)", error);
    }

    if (response.status === 429) throw new ProviderError("TMDB", "Rate limit excedido");
    if (!response.ok) throw new ProviderError("TMDB", `Resposta inesperada: HTTP ${response.status}`);

    const body = (await response.json()) as TMDbSearchResponse;
    return (body.results ?? []).map(mapMovie);
  }
}

function mapMovie(movie: TMDbMovie): TMDbMovieSummary {
  return {
    tmdbId: String(movie.id),
    title: movie.title,
    description: movie.overview,
    posterUrl: movie.poster_path ? `${env.tmdbImageBaseUrl}${movie.poster_path}` : undefined,
    releaseDate: movie.release_date,
  };
}
