export function Spinner({ label = "Carregando..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </div>
  );
}

export function InfoAlert({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
      {message}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    VALID: "bg-emerald-100 text-emerald-700 border-emerald-300",
    USED: "bg-slate-100 text-slate-600 border-slate-300",
    CANCELLED: "bg-red-100 text-red-700 border-red-300",
    DRAFT: "bg-amber-100 text-amber-700 border-amber-300",
    PUBLISHED: "bg-emerald-100 text-emerald-700 border-emerald-300",
    CANCELED: "bg-red-100 text-red-700 border-red-300",
    PENDING: "bg-amber-100 text-amber-700 border-amber-300",
  };
  const classes = map[status] ?? "bg-slate-100 text-slate-600 border-slate-300";
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
      {status}
    </span>
  );
}
