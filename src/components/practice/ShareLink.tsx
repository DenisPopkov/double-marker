import {siteUrl} from '../../lib/host';
import { useEffect, useRef, useState } from 'react';
import './share.css';

// The only outbound operation here is writing a link to this device's
// clipboard after a button click. No social SDKs and no share tracking.
export default function ShareLink({ path, label = 'Ссылка на упражнение' }: { path: string; label?: string }) {
  const [url, setURL] = useState('');
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setMessage('');
    const parsed = new URL(siteUrl(path), window.location.origin);
    setURL(parsed.origin === window.location.origin ? parsed.href : '');
  }, [path]);
  function select() {
    input.current?.focus();
    input.current?.select();
  }
  async function copy() {
    select();
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Ссылка скопирована. Выберите, кому её отправить.');
    } catch {
      select();
      setMessage('Скопируйте выделенную ссылку через меню устройства или Ctrl+C / ⌘C.');
    }
  }
  return (
    <details className="dm-copy">
      <summary>{label}</summary>
      <div>
        <input
          ref={input}
          aria-label={label}
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          onClick={select}
        />
        <button type="button" disabled={!url} onClick={copy}>
          Копировать
        </button>
      </div>
      <p role="status">{message || 'Ссылку можно сохранить или передать другу. Сайт ничего не отправляет.'}</p>
    </details>
  );
}
