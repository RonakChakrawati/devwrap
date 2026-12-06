'use client';

import { useState } from 'react';

interface SaveShareCardProps {
  href: string;
  filename: string;
}

export function SaveShareCard({ href, filename }: SaveShareCardProps) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function downloadCard(): Promise<void> {
    if (saving) return;
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch(href, { cache: 'no-store' });
      if (!response.ok) throw new Error(`PNG request failed (HTTP ${response.status}).`);

      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
      if (contentType !== 'image/png') throw new Error('The server did not return a PNG.');

      const blob = await response.blob();
      if (blob.size === 0) throw new Error('The PNG response was empty.');

      const objectUrl = URL.createObjectURL(blob);
      const temporaryLink = document.createElement('a');
      temporaryLink.href = objectUrl;
      temporaryLink.download = filename;
      document.body.appendChild(temporaryLink);
      temporaryLink.click();
      temporaryLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
      setMessage('Download started.');
    } catch (error) {
      if (error instanceof TypeError) {
        window.location.assign(href);
        return;
      }
      setMessage(error instanceof Error ? error.message : 'Could not save the PNG.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <a
        href={href}
        download={filename}
        aria-busy={saving}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          event.stopPropagation();
          void downloadCard();
        }}
        className="font-mono-ui relative z-20 mt-5 inline-flex min-h-12 w-fit items-center whitespace-nowrap border-2 border-[var(--card-text)] bg-[var(--card-figure)] px-6 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--card-accent-text)] transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--card-figure)] story:mt-[calc(20*var(--card-unit))] story:min-h-[calc(48*var(--card-unit))] story:px-[calc(24*var(--card-unit))] story:py-[calc(12*var(--card-unit))] story:text-[calc(11*var(--card-unit))]"
      >
        {saving ? 'Preparing PNG' : 'Save the card'}
      </a>
      {message ? (
        <p role="status" aria-live="polite" className="mt-2 font-mono-ui text-[9px] uppercase tracking-[0.14em]" style={{ color: 'var(--card-dim)' }}>
          {message}
        </p>
      ) : null}
    </>
  );
}
