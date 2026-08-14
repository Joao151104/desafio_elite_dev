import { TMDbCatalog, TMDbMovieSummary } from "../../infrastructure/providers/TMDbCatalog";
import { HttpError } from "../../interfaces/http/errors";
import { ProviderError } from "../../infrastructure/providers/ProviderError";

export class SearchMovies {
  constructor(private readonly catalog: TMDbCatalog) {}

  async execute(query: string): Promise<TMDbMovieSummary[]> {
    if (!query?.trim()) throw new HttpError(400, "Parâmetro 'q' é obrigatório");

    try {
      return await this.catalog.search(query.trim());
    } catch (error) {
      if (error instanceof ProviderError) {
        throw new HttpError(503, error.message);
      }
      throw error;
    }
  }
}
