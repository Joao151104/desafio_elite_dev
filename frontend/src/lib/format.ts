export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatCurrency(value: number | undefined, currency = "BRL"): string {
  if (value === undefined || value === null) return "-";
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value);
  } catch {
    return `R$ ${value.toFixed(2)}`;
  }
}

export function formatPriceRange(min?: number, max?: number, currency = "BRL"): string {
  if (min === undefined && max === undefined) return "Preço indisponível";
  if (min !== undefined && max !== undefined && min !== max) {
    return `${formatCurrency(min, currency)} - ${formatCurrency(max, currency)}`;
  }
  return formatCurrency(min ?? max, currency);
}

export function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00";
  const totalSeconds = Math.floor(msRemaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
