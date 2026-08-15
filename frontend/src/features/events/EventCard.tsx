import { Link } from "react-router-dom";
import type { EventSummary } from "../../lib/types";
import { formatDateTime, formatPriceRange } from "../../lib/format";

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link to={`/events/${event.id}`} className="block h-full">
      <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
          {event.posterUrl ? (
            <img
              src={event.posterUrl}
              alt={event.title}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-300">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className="h-16 w-16">
                <path stroke="currentColor" strokeWidth="1.5" d="M4 6h16v12H4z" />
                <path stroke="currentColor" strokeWidth="1.5" d="m4 15 4-4 4 4 4-6 4 4" />
              </svg>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="line-clamp-2 font-semibold text-slate-800">{event.title}</h3>
          <p className="text-sm text-slate-500">{formatDateTime(event.startsAt)}</p>
          {event.venue?.name && <p className="line-clamp-1 text-sm text-slate-500">{event.venue.name}</p>}
          <div className="mt-auto flex items-center justify-between pt-2">
            <span className="text-sm font-semibold text-slate-800">
              {formatPriceRange(event.priceMin, event.priceMax, event.currency)}
            </span>
            <span className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white group-hover:bg-indigo-700">
              Comprar
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
