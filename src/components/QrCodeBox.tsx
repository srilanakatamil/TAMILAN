import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeBoxProps {
  value: string;
  label: string;
  size?: number;
}

export function QrCodeBox({ value, label, size = 188 }: QrCodeBoxProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0f1117',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
      >
        QR unavailable. Copy the config URI instead.
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-xs dark:border-zinc-700">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label}
          width={size}
          height={size}
          className="rounded-lg block"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="animate-pulse rounded-lg bg-zinc-100"
        />
      )}
    </div>
  );
}
