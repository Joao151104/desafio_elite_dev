import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <div className="text-5xl">🔍</div>
      <h1 className="text-xl font-bold text-slate-800">Página não encontrada</h1>
      <Link to="/" className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700">
        Voltar para eventos
      </Link>
    </div>
  );
}
