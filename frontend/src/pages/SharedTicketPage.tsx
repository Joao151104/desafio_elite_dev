import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchSharedTicket } from "../features/tickets/api";
import { TicketCardDisplay } from "../features/tickets/TicketCardDisplay";
import { Spinner, ErrorAlert } from "../components/Feedback";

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
        <TicketCardDisplay
          title={query.data.event?.title ?? "Ingresso"}
          startsAt={query.data.event?.startsAt}
          venueName={query.data.event?.venue?.name}
          ticketType={query.data.ticketType}
          seat={query.data.seat}
          status={query.data.status}
          qrDataUrl={query.data.qrDataUrl}
          code={query.data.code}
        />
      )}
    </div>
  );
}
