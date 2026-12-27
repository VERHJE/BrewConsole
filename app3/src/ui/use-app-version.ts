import { useEffect, useState } from 'preact/hooks';

/** De versie van de app: de service worker kent hem (een hash van alle bestanden, uit de build). Null zonder worker, undefined tot hij antwoordt. */
export function useAppVersion(): string | null | undefined {
  const [v, setV] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker?.controller : null;
    if (!sw) { setV(null); return; }
    const ch = new MessageChannel();
    const t = setTimeout(() => setV(null), 2000);
    ch.port1.onmessage = e => { clearTimeout(t); setV(typeof e.data === 'string' ? e.data : null); };
    sw.postMessage('version', [ch.port2]);
    return () => clearTimeout(t);
  }, []);
  return v;
}
