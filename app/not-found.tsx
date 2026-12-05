import Link from 'next/link';

/**
 * Reached by `notFound()`: an unknown handle, an out-of-range year, or a URL
 * that never matched a route. Keeps the card anatomy, returns a real 404.
 */
export default function NotFound() {
  return (
    <main className="flex h-[100dvh] flex-col justify-between px-6 pb-14 pt-24">
      <header className="font-mono-ui flex items-baseline justify-between text-[11px] uppercase tracking-[0.24em]">
        <span style={{ color: 'var(--text-negative)' }}>404 · not found</span>
        <span style={{ color: 'var(--text-dim)' }}>DEVWRAP</span>
      </header>

      <div className="mx-auto w-full max-w-[1100px]">
        <div className="mb-5 h-[3px] w-12" style={{ backgroundColor: 'var(--text-negative)' }} />
        <h1 className="text-[clamp(40px,11vw,88px)] font-black leading-[0.9] tracking-[-0.04em]">
          Nothing to draw
        </h1>
        <p
          className="mt-6 max-w-[34ch] text-[17px] leading-[1.35]"
          style={{ color: 'var(--text-dim)' }}
        >
          This address does not point to a profile we can read. Check the handle and the year, then
          try again.
        </p>
        <Link
          href="/"
          className="font-mono-ui mt-10 inline-block border px-4 py-2 text-[11px] uppercase tracking-[0.18em]"
          style={{ borderColor: 'var(--text-dim)' }}
        >
          Back to the start
        </Link>
      </div>
    </main>
  );
}
