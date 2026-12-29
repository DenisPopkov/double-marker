import { useMemo } from 'react';
import QRCode from 'qrcode';
export function QR({ url, label }: { url: string; label: string }) {
  const code = useMemo(() => {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
    let draw = '';
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size;) {
        if (!modules.get(y, x)) {
          x++;
          continue;
        }
        const start = x;
        while (x < modules.size && modules.get(y, x)) x++;
        draw += 'M' + start + ' ' + y + 'h' + (x - start) + 'v1H' + start + 'z';
      }
    return { draw, size: modules.size + 8 };
  }, [url]);
  return (
    <a href={url} className="tc-qr" target="_blank" rel="noreferrer">
      <svg viewBox={[-4, -4, code.size, code.size].join(' ')} aria-hidden="true" shapeRendering="crispEdges">
        <rect x={-4} y={-4} width={code.size} height={code.size} fill="white" />
        <path d={code.draw} fill="black" />
      </svg>
      <span>{label} ↗</span>
    </a>
  );
}
