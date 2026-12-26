import QRCode from 'qrcode';
import { useMemo, useState } from 'react';
import { shareLink } from '../state';

/** Null when it is more than a QR code can hold. */
export function useQr(text: string, level: 'L' | 'M') {
  return useMemo(() => {
    try {
      const { modules } = QRCode.create(text, { errorCorrectionLevel: level });
      let d = '';
      for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      return { d, size: modules.size + 8 };
    } catch {
      return null;
    }
  }, [text, level]);
}

export const Qr = ({ qr, label = 'QR code' }: { qr: { d: string; size: number }; label?: string }) => (
  <svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" className="mx-auto w-full max-w-80 rounded-lg" role="img" aria-label={label}>
    <path fill="#fff" d={`M0 0h${qr.size}v${qr.size}H0z`} />
    <path fill="#000" d={qr.d} />
  </svg>
);

/** A QR code and a copyable link for the same thing. Both are made on the phone. */
export function ShareCode({ code, level = 'L' }: { code: string; level?: 'L' | 'M' }) {
  const link = shareLink(code);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const qr = useQr(link, level);
  return (
    <div className="space-y-3">
      {qr ? (
        <Qr qr={qr} />
      ) : (
        <p className="rounded-lg bg-warn p-3 text-on-warn">This is too much for one QR code. Use the link instead.</p>
      )}
      <label className="block">
        <span className="mb-1 block font-semibold">{__PREVIEW__ ? 'Code' : 'Link'}</span>
        <input id="share-link" className="field" readOnly value={link} onFocus={(e) => e.target.select()} />
      </label>
      {!__PREVIEW__ && 'share' in navigator && <button className="btn btn-main w-full" onClick={() => navigator.share({ url: link }).catch(() => {})}>Send to someone</button>}
      <button className="btn w-full" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied('yes'), () => setCopied('no'))}>
        {copied === 'yes' ? 'Copied' : __PREVIEW__ ? 'Copy code' : 'Copy link'}
      </button>
      {copied === 'no' && <p>Copying was blocked. Tap the box above and copy it by hand.</p>}
    </div>
  );
}
