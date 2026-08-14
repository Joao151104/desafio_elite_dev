import { Request, Response } from "express";
import { SearchMovies } from "../../../application/use-cases/SearchMovies";

export class MovieCatalogController {
  constructor(private readonly searchMovies: SearchMovies) {}

  search = async (req: Request, res: Response): Promise<void> => {
    const query = typeof req.query.q === "string" ? req.query.q : "";
    const movies = await this.searchMovies.execute(query);
    res.json(movies);
  };
}
