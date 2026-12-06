import Link from 'next/link';
import type { WrapErrorCode } from '@/lib/providers/types';

interface ErrorCardProps {
  code: WrapErrorCode;
  handle: string;
}

const COPY: Record<WrapErrorCode, { title: string; line: string }> = {
  NOT_FOUND: {
    title: 'No such account',
    line: 'GitHub has no profile with that handle.',
  },
  INSUFFICIENT_DATA: {
    title: 'Nothing recorded',
    line: 'GitHub counted no contributions for this account in the last 365 days, so there is nothing honest to draw.',
  },
  RATE_LIMITED: {
    title: 'Rate limited',
    line: 'GitHub is rate limiting this server. Try again in a minute.',
  },
  UPSTREAM_UNAVAILABLE: {
    title: 'GitHub did not answer',
    line: 'The upstream request failed. Nothing was substituted for the missing data.',
  },
  PARSE_ERROR: {
    title: 'Unexpected response',
    line: 'GitHub returned something this app could not verify, so it refused to render the numbers.',
  },
};

/** The error state is a card too: same field, same type scale, one honest message. */
export function ErrorCard({ code, handle }: ErrorCardProps) {
  const copy = COPY[code];

  return (
    <main className="flex h-[100dvh] flex-col justify-between px-6 pb-14 pt-24">
      <header className="font-mono-ui flex items-baseline justify-between text-[11px] uppercase tracking-[0.24em]">
        <span style={{ color: 'var(--text-negative)' }}>{code.replaceAll('_', ' ')}</span>
        <span style={{ color: 'var(--text-dim)' }}>last 365 days</span>
      </header>

      <div className="mx-auto w-full max-w-[1100px]">
        <div className="mb-5 h-[3px] w-12" style={{ backgroundColor: 'var(--text-negative)' }} />
        <h1 className="text-[clamp(40px,11vw,88px)] font-black leading-[0.9] tracking-[-0.04em]">
          {copy.title}
        </h1>
        <p className="mt-6 max-w-[34ch] text-[17px] leading-[1.35]" style={{ color: 'var(--text-dim)' }}>
          @{handle} · last 365 days. {copy.line}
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
