import { useLayoutEffect, useRef, useState } from "react";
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

const ROW_LABEL_WIDTH = 10;
const GAP = 1;
const MIN_CELL = 12;
const MAX_CELL = 28;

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
  const columns = maxX + 1;

  const containerRef = useRef<HTMLDivElement>(null);
  // Começa no menor tamanho possível: assim nunca há um instante de conteúdo largo
  // demais pro container antes do ResizeObserver medir o espaço disponível — isso
  // evita que o navegador role horizontalmente nesse instante inicial e deixe um
  // scroll "preso" (mapa aparentando estar deslocado mesmo depois de já caber).
  const [cellSize, setCellSize] = useState(MIN_CELL);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const compute = (width: number) => {
      const available = width - ROW_LABEL_WIDTH - GAP * columns;
      const size = Math.floor(available / columns);
      setCellSize(Math.max(MIN_CELL, Math.min(MAX_CELL, size)));
      el.scrollLeft = 0;
    };

    compute(el.clientWidth);

    const observer = new ResizeObserver(([entry]) => compute(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [columns]);

  const rowLabelByY = new Map<number, string>();
  for (const seat of seats) {
    if (!rowLabelByY.has(seat.y)) rowLabelByY.set(seat.y, seat.rowLabel);
  }

  function classesFor(seat: Seat): string {
    if (selected.has(seat.eventSeatId)) return seatColor.SELECTED;
    if (seat.status === "AVAILABLE") return seatColor[`AVAILABLE_${seat.seatType}`] ?? seatColor.AVAILABLE_STANDARD;
    return seatColor[seat.status] ?? seatColor.SOLD;
  }

  const rowFontSize = cellSize < 16 ? 6 : 8;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-slate-800 py-2 text-center text-xs font-semibold uppercase tracking-widest text-slate-200">
        Palco
      </div>
      <div ref={containerRef} className="w-full overflow-x-auto pb-2">
        <div
          className="mx-auto grid w-fit"
          style={{
            gap: GAP,
            gridTemplateColumns: `${ROW_LABEL_WIDTH}px repeat(${columns}, ${cellSize}px)`,
            gridTemplateRows: `repeat(${maxY + 1}, ${cellSize}px)`,
          }}
        >
          {[...rowLabelByY.entries()].map(([y, rowLabel]) => (
            <span
              key={`row-${y}`}
              style={{ gridColumnStart: 1, gridRowStart: y + 1, fontSize: rowFontSize }}
              className="grid place-items-center font-semibold text-slate-400"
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
                aria-label={`${seat.label} - ${formatCurrency(seat.price)}`}
                title={`${seat.label} - ${formatCurrency(seat.price)}`}
                style={{ gridColumnStart: seat.x + 2, gridRowStart: seat.y + 1 }}
                className={`rounded-sm border transition-colors ${classesFor(seat)}`}
              />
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
