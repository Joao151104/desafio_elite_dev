import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchSharedTicket } from "../features/tickets/api";
import { Spinner, ErrorAlert } from "../components/Feedback";
import { formatDateTime } from "../lib/format";

export function SharedTicketPage() {
  const { token } = useParams<{ token: string }>();

  const query = useQuery({
    queryKey: ["shared-ticket", token],
    queryFn: () => fetchSharedTicket(token!),
    enabled: !!token,
  });

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 py-10">
      <div className="flex items-center gap-2 text-lg font-bold text-indigo-700">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">E</span>
        EventPlatform
      </div>

      {query.isLoading && <Spinner label="Carregando ingresso..." />}
      {query.isError && <ErrorAlert message="Este link de ingresso não é válido ou expirou." />}

      {query.data && (
        <div className="w-full rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-slate-800">{query.data.event?.title ?? "Ingresso"}</h1>
          {query.data.event?.startsAt && (
            <p className="mt-1 text-slate-500">{formatDateTime(query.data.event.startsAt)}</p>
          )}
          {query.data.ticketType?.name && (
            <p className="mt-2 text-slate-600">{query.data.ticketType.name}</p>
          )}
          {query.data.status && (
            <p className="mt-4 inline-block rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">
              Status: {query.data.status}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
