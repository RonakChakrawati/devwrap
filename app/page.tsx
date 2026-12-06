import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

async function start(formData: FormData): Promise<void> {
  'use server';

  const handle = String(formData.get('handle') ?? '').trim().toLowerCase();

  if (!/^[a-zA-Z0-9-]{1,39}$/.test(handle)) redirect('/?error=handle');
  redirect(`/w/github/${handle}`);
}

function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="h-10 w-10">
      <rect x="1" y="1" width="38" height="38" rx="12" fill="var(--landing-aqua)" />
      <path d="M11 12h18M11 18h13M11 24h18M11 30h9" stroke="var(--landing-ink)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="29" cy="29" r="3" fill="var(--landing-coral)" />
    </svg>
  );
}

function HeroPoster() {
  return (
    <div className="relative mx-auto aspect-[1.04/1] w-full max-w-[540px]" aria-hidden="true">
      <div className="absolute right-[5%] top-[6%] h-[82%] w-[70%] rotate-[7deg] bg-[var(--landing-blue)]" />
      <div className="absolute bottom-[7%] left-[3%] h-[62%] w-[60%] -rotate-[8deg] bg-[var(--landing-ink)]" />
      <div className="absolute left-[18%] top-[8%] flex h-[82%] w-[66%] rotate-[2deg] flex-col justify-between border-[3px] border-[var(--landing-ink)] bg-[var(--landing-aqua)] p-5 text-[var(--landing-ink)] sm:p-7">
        <div className="flex items-center justify-between font-mono-ui text-[9px] font-bold uppercase tracking-[0.16em] sm:text-[10px]">
          <span>DEVWRAP</span>
          <span>GITHUB · 365 DAYS</span>
        </div>
        <div className="relative z-10">
          <p className="text-[clamp(38px,7vw,70px)] font-black leading-[0.82] tracking-[-0.04em]">YOUR<br />YEAR</p>
          <p className="mt-3 font-mono-ui text-[11px] font-bold uppercase tracking-[0.14em]">In code</p>
        </div>
        <svg viewBox="0 0 260 104" className="absolute bottom-0 right-0 h-[36%] w-[88%]" fill="none">
          <path d="M6 98C38 75 45 20 79 18c34-2 28 67 61 67 29 0 29-51 59-51 20 0 35 24 55 7" stroke="var(--landing-coral)" strokeWidth="16" />
          <path d="M0 101C40 78 49 30 79 29c31-1 30 66 61 66 33 0 33-48 60-48 23 0 38 24 60 6" stroke="var(--landing-ink)" strokeWidth="2" />
        </svg>
        <div className="absolute -right-[12%] bottom-[16%] h-16 w-16 rounded-full bg-[var(--landing-coral)] sm:h-24 sm:w-24" />
        <div className="absolute -left-[14%] top-[26%] h-12 w-12 rounded-full border-[8px] border-[var(--landing-coral)] sm:h-16 sm:w-16" />
      </div>
      <span className="absolute bottom-[2%] right-[3%] rotate-[-5deg] bg-[var(--landing-ink)] px-3 py-2 font-mono-ui text-[9px] font-bold uppercase tracking-[0.14em] text-white sm:text-[10px]">
        A year worth keeping
      </span>
    </div>
  );
}

function FormatPoster() {
  return (
    <div className="relative mx-auto aspect-[0.92/1] w-full max-w-[460px]" aria-hidden="true">
      <div className="absolute inset-[8%_12%_10%_5%] rotate-[-5deg] bg-[var(--landing-lime)]" />
      <div className="absolute inset-[2%_5%_15%_14%] rotate-[4deg] border-[3px] border-[var(--landing-ink)] bg-[var(--landing-paper)] p-6 text-[var(--landing-ink)] sm:p-8">
        <div className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.18em]">Visual sample · not user data</div>
        <div className="mt-10 max-w-[6ch] text-[clamp(48px,8vw,76px)] font-black leading-[0.82] tracking-[-0.04em]">
          CODE<br />KEPT
        </div>
        <div className="absolute bottom-0 left-0 right-0 flex h-[30%] items-end gap-[3%] overflow-hidden px-5 sm:px-8">
          <div className="h-[44%] w-[12%] bg-[var(--landing-coral)]" />
          <div className="h-[74%] w-[12%] bg-[var(--landing-blue)]" />
          <div className="h-[58%] w-[12%] bg-[var(--landing-ink)]" />
          <div className="h-[92%] w-[12%] bg-[var(--landing-coral)]" />
          <div className="h-[66%] w-[12%] bg-[var(--landing-magenta)]" />
          <div className="h-[100%] w-[12%] bg-[var(--landing-ink)]" />
          <div className="h-[52%] w-[12%] bg-[var(--landing-blue)]" />
        </div>
        <svg className="absolute right-4 top-[30%] w-[30%]" viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="34" stroke="var(--landing-magenta)" strokeWidth="16" />
          <circle cx="50" cy="50" r="10" fill="var(--landing-coral)" />
        </svg>
      </div>
      <span className="absolute bottom-[5%] right-0 rotate-[5deg] bg-[var(--landing-ink)] px-4 py-3 font-mono-ui text-[10px] uppercase tracking-[0.14em] text-white">
        Facts, then feelings.
      </span>
    </div>
  );
}

function HeadphonesCodeMark() {
  return (
    <svg viewBox="0 0 320 260" className="h-full w-full" fill="none" aria-hidden="true">
      <path d="M64 142v-20c0-54 42-98 96-98s96 44 96 98v20" stroke="var(--landing-paper)" strokeWidth="12" strokeLinecap="round" />
      <path d="M64 126H48c-13 0-24 11-24 24v42c0 13 11 24 24 24h25v-90H64Zm192 0h16c13 0 24 11 24 24v42c0 13-11 24-24 24h-25v-90h9Z" stroke="var(--landing-paper)" strokeWidth="10" strokeLinejoin="round" />
      <path d="m126 112-35 30 35 30m68-60 35 30-35 30m-18-69-25 78" stroke="var(--landing-aqua)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="160" cy="142" r="75" stroke="var(--landing-paper)" strokeWidth="2" strokeDasharray="3 12" />
    </svg>
  );
}

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMessage = error === 'handle'
    ? 'Enter a GitHub username using letters, numbers, or hyphens.'
    : null;

  return (
    <main className="landing-page overflow-hidden bg-[var(--landing-ink)] text-[var(--landing-ink)]">
      <header className="bg-[var(--landing-ink)] text-white">
        <nav aria-label="Main navigation" className="mx-auto flex min-h-[76px] max-w-[1240px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-12">
          <a href="#top" className="flex shrink-0 items-center gap-3" aria-label="Devwrap home">
            <BrandMark />
            <span className="text-[15px] font-black tracking-[0.06em]">DEVWRAP</span>
          </a>
          <div className="flex items-center gap-5 font-mono-ui text-[9px] font-bold uppercase tracking-[0.12em] sm:gap-8 sm:text-[10px]">
            <a href="#format" className="hidden transition-colors hover:text-[var(--landing-aqua)] sm:inline">The format</a>
            <a href="#how-it-works" className="hidden transition-colors hover:text-[var(--landing-aqua)] sm:inline">How it works</a>
            <a href="#start" className="rounded-full bg-white px-4 py-3 text-[var(--landing-ink)] transition-transform hover:-translate-y-0.5 sm:px-5">Make my wrap</a>
          </div>
        </nav>
      </header>

      <section id="top" className="relative isolate overflow-hidden bg-[var(--landing-coral)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[78%] opacity-[0.15] mix-blend-multiply lg:w-[58%]"
          style={{
            backgroundImage: "url('/developer-visuals/circuit-ridge.jpg')",
            backgroundPosition: 'center bottom',
            backgroundSize: 'cover',
          }}
        />
        <div className="relative z-10 mx-auto grid max-w-[1240px] items-center gap-6 px-5 py-12 sm:px-8 sm:py-16 lg:min-h-[650px] lg:grid-cols-[1.04fr_0.96fr] lg:gap-8 lg:px-12 lg:py-14">
          <div className="relative z-10 max-w-[620px]">
            <p className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.2em]">GitHub · Last 365 days</p>
            <h1 className="mt-5 text-[clamp(3.7rem,8.1vw,6rem)] font-black leading-[0.86] tracking-[-0.04em]">
              Your year,<br />in code.
            </h1>
            <p className="mt-6 max-w-[36ch] text-[16px] leading-[1.45] sm:text-[18px]">
              GitHub, wrapped. Every number fetched, never invented.
            </p>

            <div id="start" className="mt-8 scroll-mt-6">
              {errorMessage ? (
                <p id="handle-error" className="mb-3 font-mono-ui text-[11px] font-bold uppercase tracking-[0.08em]" role="alert">
                  {errorMessage}
                </p>
              ) : null}
              <form action={start} className="grid w-full max-w-[570px] grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <label className="sr-only" htmlFor="github-handle">GitHub handle</label>
                <div className="flex min-w-0 items-center bg-[var(--landing-paper)] px-5 focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[var(--landing-ink)]">
                  <span aria-hidden="true" className="font-mono-ui text-[16px] text-[var(--landing-magenta)]">@</span>
                  <input
                    id="github-handle"
                    className="h-[54px] min-w-0 flex-1 bg-transparent px-2 font-mono-ui text-[14px] text-[var(--landing-ink)] outline-none placeholder:text-[var(--landing-muted)]"
                    name="handle"
                    type="text"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    pattern="[A-Za-z0-9-]{1,39}"
                    aria-invalid={errorMessage ? 'true' : undefined}
                    aria-describedby={errorMessage ? 'handle-error' : undefined}
                    placeholder="your GitHub handle"
                  />
                </div>
                <button
                  className="min-h-[54px] rounded-full bg-[var(--landing-ink)] px-7 font-mono-ui text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-paper)]"
                  type="submit"
                >
                  Build my wrap
                </button>
              </form>
              <p className="mt-4 max-w-[62ch] font-mono-ui text-[9px] uppercase leading-[1.7] tracking-[0.1em] text-[var(--landing-ink)]">
                No GitHub sign-in. Public profile data, counted straight from the source.
              </p>
            </div>
          </div>

          <HeroPoster />
        </div>
      </section>

      <section id="format" className="relative isolate overflow-hidden bg-[var(--landing-magenta)] text-[var(--landing-paper)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-0 w-[62%] opacity-[0.14] mix-blend-screen sm:w-[55%]"
          style={{
            backgroundImage: "url('/developer-visuals/pixel-handshake.png')",
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            backgroundSize: 'contain',
          }}
        />
        <div className="relative z-10 mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:min-h-[620px] lg:grid-cols-2 lg:gap-16 lg:px-12">
          <FormatPoster />
          <div id="how-it-works" className="max-w-[570px] scroll-mt-8">
            <p className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.2em]">A story built from your activity</p>
            <h2 className="mt-5 text-[clamp(2.8rem,6.3vw,5rem)] font-black leading-[0.9] tracking-[-0.04em]">
              The work adds up.
            </h2>
            <p className="mt-6 max-w-[40ch] text-[16px] leading-[1.55] sm:text-[18px]">
              Contributions, streaks, repositories, and languages become a story you can keep. If the data is not there, the card is not either.
            </p>
            <a href="#start" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--landing-aqua)] px-6 font-mono-ui text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--landing-ink)] transition-transform hover:-translate-y-0.5">
              Put in your handle
            </a>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden bg-[var(--landing-blue)] text-[var(--landing-paper)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-[14rem] -top-[15rem] -z-10 h-[42rem] w-[42rem] rounded-full bg-[var(--landing-lime)] sm:-right-[10rem] sm:-top-[23rem] sm:h-[60rem] sm:w-[60rem]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-[22rem] right-[8%] -z-10 h-[39rem] w-[39rem] rounded-full border-[6rem] border-[var(--landing-lime)] sm:-bottom-[32rem] sm:right-[16%] sm:h-[64rem] sm:w-[64rem] sm:border-[9rem]" />
        <div aria-hidden="true" className="pointer-events-none absolute right-[3%] top-[15%] z-0 h-[190px] w-[230px] opacity-[0.22] sm:right-[7%] sm:top-[17%] sm:h-[270px] sm:w-[330px]">
          <HeadphonesCodeMark />
        </div>
        <div className="relative z-10 mx-auto flex min-h-[520px] max-w-[1240px] flex-col justify-center px-5 py-20 sm:px-8 lg:min-h-[600px] lg:px-12">
          <div className="relative z-10 max-w-[680px]">
            <p className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.2em] text-white">The honesty contract</p>
            <h2 className="mt-5 text-[clamp(2.8rem,6.4vw,5rem)] font-black leading-[0.9] tracking-[-0.04em] text-[var(--landing-lime)]">
              Your profile.<br />Your proof.
            </h2>
            <p className="mt-6 max-w-[42ch] text-[16px] leading-[1.55] sm:text-[18px]">
              Real GitHub activity, clear formulas, and no made-up stats. Your year should look like your year.
            </p>
            <a href="#start" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--landing-lime)] px-6 font-mono-ui text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--landing-ink)] transition-transform hover:-translate-y-0.5">
              Make your wrap
            </a>
          </div>
          <div aria-hidden="true" className="relative z-10 mt-16 flex max-w-[680px] flex-wrap gap-x-8 gap-y-3 font-mono-ui text-[9px] font-bold uppercase tracking-[0.13em] text-white/85 sm:text-[10px]">
            <span>Fetched from GitHub</span>
            <span>Derived by documented rules</span>
            <span>Missing means missing</span>
          </div>
        </div>
      </section>

      <footer className="bg-[var(--landing-ink)] text-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <a href="#top" className="flex items-center gap-3" aria-label="Devwrap home">
            <BrandMark />
            <span className="text-[15px] font-black tracking-[0.06em]">DEVWRAP</span>
          </a>
          <p className="font-mono-ui text-[9px] uppercase tracking-[0.12em] text-white/70">
            A year of work, counted straight.
          </p>
          <a href="#start" className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.14em] transition-colors hover:text-[var(--landing-aqua)]">
            Start your wrap
          </a>
        </div>
      </footer>
    </main>
  );
}
