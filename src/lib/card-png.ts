// Both cards are fixed-size canvases (at most 1760 × 1140). Chromium can
// postpone its idle encoder for seconds and outlive a download gesture.
// Keep the ordinary path asynchronous. If it stalls, finish this same
// drawing locally and disregard the late callback.
export function cardPng(canvas: Pick<HTMLCanvasElement, 'toBlob' | 'toDataURL'>): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    let finished = false;
    const timer = setTimeout(encodeNow, 800);
    function encodeNow() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        const prefix = 'data:image/png;base64,';
        const data = canvas.toDataURL('image/png');
        if (!data.startsWith(prefix) || data.length === prefix.length) throw Error('Не удалось создать PNG');
        const raw = atob(data.slice(prefix.length));
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        resolve(new Blob([bytes], { type: 'image/png' }));
      } catch (error) {
        reject(error);
      }
    }
    try {
      canvas.toBlob((blob) => {
        if (finished) return;
        if (!blob?.size) return encodeNow();
        finished = true;
        clearTimeout(timer);
        resolve(blob);
      }, 'image/png');
    } catch {
      encodeNow();
    }
  });
}
