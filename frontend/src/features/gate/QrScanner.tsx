import { useEffect, useRef, useState } from "react";

export function QrScanner({ onScan, onCancel }: { onScan: (code: string) => void; onCancel: () => void }) {
  const containerId = "gate-qr-reader";
  const containerRef = useRef<HTMLDivElement>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);

  const insecureContext = typeof window !== "undefined" && !window.isSecureContext;

  useEffect(() => {
    if (insecureContext) return;

    let html5QrCode: import("html5-qrcode").Html5Qrcode | null = null;
    let started = false;
    let stopped = false;
    let cancelled = false;

    import("html5-qrcode")
      .then(async ({ Html5Qrcode }) => {
        if (cancelled || !containerRef.current) return;
        html5QrCode = new Html5Qrcode(containerId);
        const onDecoded = (decodedText: string) => {
          if (stopped) return;
          stopped = true;
          onScan(decodedText);
          html5QrCode?.stop().then(() => html5QrCode?.clear()).catch(() => {});
        };
        const noop = () => {
          /* ignore per-frame scan errors */
        };

        try {
          // Vai direto pro vídeo (sem a tela intermediária de escolher câmera/arquivo
          // do Html5QrcodeScanner) — pede a câmera traseira e já começa a ler.
          await html5QrCode.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, onDecoded, noop);
        } catch {
          // Sem câmera traseira (ex: notebook) — cai pra primeira câmera disponível.
          try {
            const cameras = await Html5Qrcode.getCameras();
            if (cancelled || !cameras.length) throw new Error("no camera");
            await html5QrCode.start(cameras[0].id, { fps: 10, qrbox: 220 }, onDecoded, noop);
          } catch {
            setScannerError("Não foi possível acessar a câmera. Verifique a permissão do navegador.");
            return;
          }
        }

        if (cancelled) {
          html5QrCode.stop().then(() => html5QrCode?.clear()).catch(() => {});
          return;
        }
        started = true;
      })
      .catch(() => setScannerError("Não foi possível carregar o leitor de QR Code."));

    return () => {
      cancelled = true;
      if (started && !stopped) {
        html5QrCode?.stop().then(() => html5QrCode?.clear()).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insecureContext]);

  if (insecureContext) {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          O navegador só libera a câmera em conexões seguras (HTTPS) ou em <code>localhost</code>. Como este
          endereço é acessado por IP na rede local, a câmera fica bloqueada aqui — use a validação manual.
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {scannerError ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          {scannerError} Utilize a validação manual.
        </div>
      ) : (
        <div id={containerId} ref={containerRef} className="overflow-hidden rounded-lg bg-black" />
      )}
      <button
        type="button"
        onClick={onCancel}
        className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
      >
        Cancelar
      </button>
    </div>
  );
}
