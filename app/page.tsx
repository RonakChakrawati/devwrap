import { redirect } from 'next/navigation';
import { DitheringShader } from '@/components/ui/dithering-shader';

export const dynamic = 'force-dynamic';

async function start(formData: FormData): Promise<void> {
  'use server';

  const handle = String(formData.get('handle') ?? '').trim().toLowerCase();

  if (!/^[a-zA-Z0-9-]{1,39}$/.test(handle)) redirect('/?error=handle');
  redirect(`/w/github/${handle}`);
}

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMessage = error === 'handle'
    ? 'That does not look like a GitHub handle.'
    : null;

  return (
    <main className="relative flex min-h-[100dvh] flex-col justify-between px-6 pb-14 pt-24 overflow-hidden">
      <DitheringShader
        className="absolute inset-x-0 bottom-0 h-[40vh] pointer-events-none -z-10"
        shape="wave"
        type="8x8"
        colorBack="transparent"
        colorFront={`color-mix(in srgb, var(--accent-1) 25%, transparent)`}
        pxSize={4}
        speed={0.5}
      />

      <header className="relative z-10 font-mono-ui flex items-baseline justify-between text-[11px] uppercase tracking-[0.24em]">
        <span className="text-[var(--accent-1)]">DEVWRAP</span>
        <span className="text-[var(--text-dim)]">LAST 365 DAYS</span>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-[1100px]">
        <div className="mb-5 h-[3px] w-12 bg-[var(--accent-1)]" />
        <h1 className="text-[clamp(40px,11vw,88px)] font-black leading-[0.9] tracking-[-0.04em]">
          Your year, in code.
        </h1>
        <p className="mt-6 max-w-[34ch] text-[17px] leading-[1.35] text-[var(--text-dim)]">
          GitHub, wrapped. Every number fetched, never invented.
        </p>

        {errorMessage ? (
          <p className="font-mono-ui mb-4 mt-10 text-[11px] uppercase tracking-[0.18em] text-[var(--accent-1)]" role="alert">
            {errorMessage}
          </p>
        ) : null}
        <form action={start} className={errorMessage ? 'flex flex-col gap-3 sm:flex-row' : 'mt-10 flex flex-col gap-3 sm:flex-row'}>
          <input
            className="min-w-0 flex-1 border border-[var(--text-dim)] bg-[var(--field-2)] px-4 py-3 font-mono-ui text-[15px] text-[var(--text)] outline-none placeholder:text-[var(--text-dim)] focus:border-[var(--accent-1)]"
            name="handle"
            type="text"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="github handle"
            aria-label="GitHub handle"
          />
          <button
            className="bg-[var(--accent-1)] px-5 py-3 font-mono-ui text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--field)] hover:opacity-90"
            type="submit"
          >
            Wrap it
          </button>
        </form>
        <p className="font-mono-ui mt-4 text-[10px] uppercase tracking-[0.18em] text-[var(--text-dim)]">
          GitHub · last 365 days. Private contributions are counted, never broken down.
        </p>
      </div>
    </main>
  );
}
