import type { Seat } from "../../lib/types";
import { formatCurrency } from "../../lib/format";

const seatColor: Record<string, string> = {
  AVAILABLE_STANDARD: "bg-white border-slate-300 text-slate-700 hover:border-indigo-500",
  AVAILABLE_VIP: "bg-amber-50 border-amber-300 text-amber-700 hover:border-amber-500",
  AVAILABLE_ACCESSIBLE: "bg-sky-50 border-sky-300 text-sky-700 hover:border-sky-500",
  HELD: "bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed",
  SOLD: "bg-slate-300 border-slate-400 text-slate-500 cursor-not-allowed",
  SELECTED: "bg-indigo-600 border-indigo-600 text-white",
};

export function SeatMap({
  seats,
  selected,
  onToggle,
}: {
  seats: Seat[];
  selected: Set<string>;
  onToggle: (seat: Seat) => void;
}) {
  const maxX = Math.max(1, ...seats.map((s) => s.x));
  const maxY = Math.max(1, ...seats.map((s) => s.y));

  const rowLabelByY = new Map<number, string>();
  for (const seat of seats) {
    if (!rowLabelByY.has(seat.y)) rowLabelByY.set(seat.y, seat.rowLabel);
  }

  function classesFor(seat: Seat): string {
    if (selected.has(seat.eventSeatId)) return seatColor.SELECTED;
    if (seat.status === "AVAILABLE") return seatColor[`AVAILABLE_${seat.seatType}`] ?? seatColor.AVAILABLE_STANDARD;
    return seatColor[seat.status] ?? seatColor.SOLD;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-slate-800 py-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-200">
        Palco
      </div>
      <div className="overflow-auto pb-2">
        <div
          className="grid gap-1.5"
          style={{
            gridTemplateColumns: `24px repeat(${maxX + 1}, minmax(34px, 1fr))`,
            gridTemplateRows: `repeat(${maxY + 1}, 34px)`,
            minWidth: `${24 + (maxX + 1) * 38}px`,
          }}
        >
          {[...rowLabelByY.entries()].map(([y, rowLabel]) => (
            <span
              key={`row-${y}`}
              style={{ gridColumnStart: 1, gridRowStart: y + 1 }}
              className="grid place-items-center text-[10px] font-semibold text-slate-400"
            >
              {rowLabel}
            </span>
          ))}
          {seats.map((seat) => {
            const disabled = seat.status !== "AVAILABLE";
            return (
              <button
                key={seat.eventSeatId}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(seat)}
                title={`${seat.label} - ${formatCurrency(seat.price)}`}
                style={{ gridColumnStart: seat.x + 2, gridRowStart: seat.y + 1 }}
                className={`grid place-items-center rounded border text-[9px] font-semibold leading-none transition-colors ${classesFor(seat)}`}
              >
                {seat.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-slate-500">
        <Legend swatch="bg-white border border-slate-300" label="Padrão" />
        <Legend swatch="bg-amber-50 border border-amber-300" label="VIP" />
        <Legend swatch="bg-sky-50 border border-sky-300" label="Acessível" />
        <Legend swatch="bg-indigo-600" label="Selecionado" />
        <Legend swatch="bg-slate-300" label="Ocupado/Reservado" />
      </div>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded ${swatch}`} />
      {label}
    </div>
  );
}
