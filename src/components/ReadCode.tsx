import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { type Shared, decodeShared } from '../lib/share';
import { Sheet } from './ui';

/** Reads a crew or pin from the camera or from pasted text. Runs entirely on the phone. */
export function ReadCode({ onRead, onClose }: { onRead: (s: Shared) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');

  const read = (value: string) => {
    try {
      onRead(decodeShared(value, Date.now()));
      return true;
    } catch (e) {
      setProblem((e as Error).message);
      return false;
    }
  };

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let over = false;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
        if (over) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        timer = setInterval(() => {
          if (!v.videoWidth) return;
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          ctx.drawImage(v, 0, 0);
          const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
          if (found?.data && read(found.data)) clearInterval(timer);
        }, 250);
      } catch {
        if (over) return;
        setScanning(false);
        setProblem('The camera is not available here. Scan with your phone’s camera app, or paste the link below.');
      }
    })();
    return () => {
      over = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  return (
    <Sheet title="Scan or paste a code" onClose={onClose}>
      {scanning ? (
        <video ref={video} playsInline muted className="aspect-square w-full rounded-xl bg-black object-cover" />
      ) : (
        <button className="btn btn-main w-full" onClick={() => (setProblem(''), setScanning(true))}>Scan with camera</button>
      )}
      <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), read(text))}>
        <label className="block">
          <span className="mb-1 block font-semibold">Or paste a link or code</span>
          <input id="paste-code" className="field" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </label>
        <button className="btn w-full" disabled={!text.trim()}>Open it</button>
      </form>
      {problem && <p role="alert" className="rounded-lg bg-warn p-3 text-on-warn">{problem}</p>}
    </Sheet>
  );
}
