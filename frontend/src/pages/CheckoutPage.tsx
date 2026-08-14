import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { fetchReservation, payReservation } from "../features/booking/api";
import { Spinner, ErrorAlert, InfoAlert } from "../components/Feedback";
import { formatCountdown, formatCurrency } from "../lib/format";
import { apiErrorMessage } from "../lib/api";
import type { PaymentResponse } from "../lib/types";

export function CheckoutPage() {
  const { reservationId } = useParams<{ reservationId: string }>();
  const [now, setNow] = useState(Date.now());
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [payError, setPayError] = useState("");
  const [result, setResult] = useState<PaymentResponse | null>(null);

  const reservationQuery = useQuery({
    queryKey: ["reservation", reservationId],
    queryFn: () => fetchReservation(reservationId!),
    enabled: !!reservationId,
    refetchInterval: result ? false : 15000,
  });

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const payMutation = useMutation({
    mutationFn: (body: Parameters<typeof payReservation>[1]) => payReservation(reservationId!, body),
    onSuccess: (data) => {
      setPayError("");
      setResult(data);
    },
    onError: (err) => setPayError(apiErrorMessage(err, "Falha ao processar pagamento.")),
  });

  if (reservationQuery.isLoading) return <Spinner label="Carregando reserva..." />;
  if (reservationQuery.isError || !reservationQuery.data) {
    return <ErrorAlert message="Reserva não encontrada." />;
  }

  const reservation = reservationQuery.data;
  const expiresAtMs = new Date(reservation.expiresAt).getTime();
  const remaining = expiresAtMs - now;
  const expired = remaining <= 0 && reservation.status === "PENDING";

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setPayError("");
    payMutation.mutate({ cardNumber, cardHolder, expiry, cvv });
  }

  function handleSimulate(simulate: "approve" | "decline") {
    setPayError("");
    payMutation.mutate({ simulate });
  }

  if (result) {
    const approved = result.payment.status === "APPROVED";
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {approved ? (
          <>
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
              ✓
            </div>
            <h1 className="text-xl font-bold text-slate-800">Pagamento aprovado!</h1>
            <p className="mt-2 text-slate-500">
              Seus {result.tickets.length} ingresso(s) já estão disponíveis.
            </p>
            <Link
              to="/my-tickets"
              className="mt-6 inline-block rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white hover:bg-indigo-700"
            >
              Ver meus ingressos
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-red-100 text-3xl text-red-600">
              ✕
            </div>
            <h1 className="text-xl font-bold text-slate-800">Pagamento recusado</h1>
            <p className="mt-2 text-slate-500">Verifique os dados do cartão e tente novamente.</p>
            {!expired && (
              <button
                type="button"
                onClick={() => setResult(null)}
                className="mt-6 rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white hover:bg-indigo-700"
              >
                Tentar novamente
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-[1fr_320px]">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-xl font-bold text-slate-800">Pagamento</h1>

        {expired ? (
          <ErrorAlert message="Esta reserva expirou. Volte ao evento e faça uma nova seleção." />
        ) : (
          <>
            <InfoAlert message={`Tempo restante para concluir o pagamento: ${formatCountdown(remaining)}`} />
            {payError && (
              <div className="mt-3">
                <ErrorAlert message={payError} />
              </div>
            )}
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
              <label className="text-sm font-medium text-slate-600">
                Número do cartão
                <input
                  required
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="0000 0000 0000 0000"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <label className="text-sm font-medium text-slate-600">
                Nome no cartão
                <input
                  required
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="Como está no cartão"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm font-medium text-slate-600">
                  Validade
                  <input
                    required
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    placeholder="MM/AA"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="text-sm font-medium text-slate-600">
                  CVV
                  <input
                    required
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    placeholder="123"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>
              <p className="text-xs text-slate-400">
                Dica: cartões terminados em "0000" são recusados na simulação.
              </p>
              <button
                type="submit"
                disabled={payMutation.isPending}
                className="mt-2 rounded-lg bg-indigo-600 px-6 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {payMutation.isPending ? "Processando..." : "Pagar agora"}
              </button>
              <button
                type="button"
                onClick={() => handleSimulate("decline")}
                disabled={payMutation.isPending}
                className="rounded-lg border border-slate-300 px-6 py-2 text-sm font-medium text-slate-500 hover:bg-slate-50"
              >
                Simular recusa
              </button>
            </form>
          </>
        )}
      </div>

      <div className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold text-slate-800">Resumo</h2>
        <p className="text-sm text-slate-500">Reserva #{reservation.id.slice(0, 8)}</p>
        <p className="mt-2 text-2xl font-bold text-slate-800">
          {formatCurrency(reservation.totalAmount, reservation.currency)}
        </p>
      </div>
    </div>
  );
}
