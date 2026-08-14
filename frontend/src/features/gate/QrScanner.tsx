import { useEffect, useRef, useState } from "react";

export function QrScanner({ onScan }: { onScan: (code: string) => void }) {
  const containerId = "gate-qr-reader";
  const containerRef = useRef<HTMLDivElement>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);

  useEffect(() => {
    let scanner: import("html5-qrcode").Html5QrcodeScanner | null = null;
    let cancelled = false;

    import("html5-qrcode")
      .then(({ Html5QrcodeScanner }) => {
        if (cancelled || !containerRef.current) return;
        try {
          scanner = new Html5QrcodeScanner(
            containerId,
            { fps: 10, qrbox: 220 },
            false,
          );
          scanner.render(
            (decodedText: string) => onScan(decodedText),
            () => {
              /* ignore per-frame scan errors */
            },
          );
        } catch {
          setScannerError("Não foi possível acessar a câmera neste dispositivo.");
        }
      })
      .catch(() => setScannerError("Não foi possível carregar o leitor de QR Code."));

    return () => {
      cancelled = true;
      scanner?.clear().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (scannerError) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
        {scannerError} Utilize a validação manual pelo código abaixo.
      </div>
    );
  }

  return <div id={containerId} ref={containerRef} className="overflow-hidden rounded-lg" />;
}
