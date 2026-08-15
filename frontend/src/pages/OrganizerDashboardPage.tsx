import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchOrganizerDashboard } from "../features/organizer/api";
import { Spinner, ErrorAlert, StatusBadge } from "../components/Feedback";
import { formatCurrency, formatDateTime } from "../lib/format";

export function OrganizerDashboardPage() {
  const dashboardQuery = useQuery({ queryKey: ["organizer-dashboard"], queryFn: fetchOrganizerDashboard });

  if (dashboardQuery.isLoading) return <Spinner label="Carregando dashboard..." />;
  if (dashboardQuery.isError || !dashboardQuery.data) {
    return <ErrorAlert message="Erro ao carregar o dashboard." />;
  }

  const { totalEvents, totalTicketsSold, totalRevenue, events } = dashboardQuery.data;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
        <p className="text-slate-500">Visão geral de vendas e faturamento dos seus eventos.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Faturamento total</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{formatCurrency(totalRevenue)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Ingressos vendidos</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{totalTicketsSold}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Eventos</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">{totalEvents}</p>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 py-16 text-center text-slate-400">
          Você ainda não criou nenhum evento.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Evento</th>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Ingressos vendidos</th>
                <th className="px-4 py-3 text-right font-medium">Faturamento</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link to={`/organizer/events/${ev.id}/stats`} className="font-medium text-indigo-700 hover:underline">
                      {ev.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(ev.startsAt)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ev.status} />
                  </td>
                  <td className="px-4 py-3 text-right">{ev.ticketsSold}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">{formatCurrency(ev.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
