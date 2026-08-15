import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchEventSalesStats } from "../features/organizer/api";
import { Spinner, ErrorAlert, StatusBadge } from "../components/Feedback";
import { formatCurrency } from "../lib/format";

const RESERVATION_STATUS_LABEL: Record<string, string> = {
  pending: "Pendentes",
  confirmed: "Confirmadas",
  expired: "Expiradas",
  cancelled: "Canceladas",
};

export function EventStatsPage() {
  const { id } = useParams<{ id: string }>();

  const statsQuery = useQuery({
    queryKey: ["event-stats", id],
    queryFn: () => fetchEventSalesStats(id!),
    enabled: !!id,
  });

  if (statsQuery.isLoading) return <Spinner label="Carregando estatísticas..." />;
  if (statsQuery.isError || !statsQuery.data) {
    return <ErrorAlert message="Erro ao carregar estatísticas do evento." />;
  }

  const stats = statsQuery.data;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to="/organizer/dashboard" className="text-sm text-indigo-700 hover:underline">
          ← Voltar ao dashboard
        </Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-800">{stats.title}</h1>
          <StatusBadge status={stats.status} />
        </div>
        <p className="text-slate-500">{stats.type === "SEATED" ? "Com assentos" : "Ingresso geral"}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Faturamento</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{formatCurrency(stats.revenue)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Ingressos vendidos</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{stats.ticketsSold}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Check-ins realizados</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{stats.checkedIn}</p>
        </div>
      </div>

      {stats.seats && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-700">Ocupação de assentos</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-slate-500">Total</p>
              <p className="text-lg font-semibold text-slate-800">{stats.seats.total}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Vendidos</p>
              <p className="text-lg font-semibold text-slate-800">{stats.seats.sold}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reservados</p>
              <p className="text-lg font-semibold text-slate-800">{stats.seats.held}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Disponíveis</p>
              <p className="text-lg font-semibold text-slate-800">{stats.seats.available}</p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-700">Reservas por status</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Object.entries(stats.reservations).map(([status, count]) => (
            <div key={status}>
              <p className="text-xs text-slate-500">{RESERVATION_STATUS_LABEL[status] ?? status}</p>
              <p className="text-lg font-semibold text-slate-800">{count}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Tipo de ingresso</th>
              <th className="px-4 py-3 text-right font-medium">Preço</th>
              <th className="px-4 py-3 text-right font-medium">Capacidade</th>
              <th className="px-4 py-3 text-right font-medium">Vendidos</th>
              <th className="px-4 py-3 text-right font-medium">Faturamento</th>
            </tr>
          </thead>
          <tbody>
            {stats.ticketTypes.map((tt) => (
              <tr key={tt.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-800">{tt.name}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(tt.price)}</td>
                <td className="px-4 py-3 text-right">{tt.capacity}</td>
                <td className="px-4 py-3 text-right">{tt.sold}</td>
                <td className="px-4 py-3 text-right font-medium text-slate-800">{formatCurrency(tt.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
