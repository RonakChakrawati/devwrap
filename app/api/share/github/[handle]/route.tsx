import { ImageResponse } from 'next/og';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import { formatCount } from '@/lib/format';
import { buildStoryView, type StoryView } from '@/lib/story-cards';
import { accentHex, palette } from '@/lib/theme';
import { badRequestResponse, handleSchema, wrapErrorResponse } from '@/lib/wrap-http';

export const dynamic = 'force-dynamic';

const WIDTH = 1080;
const HEIGHT = 1350;

function periodLabel(view: StoryView): string {
  const start = new Date(view.period.start).toISOString().slice(0, 7);
  const end = new Date(view.period.end).toISOString().slice(0, 7);
  return `${start}–${end}`;
}

/**
 * The one surface where the palette is not a CSS custom property. Satori never
 * resolves `var(--...)`, so the colours come from `lib/theme.ts`.
 *
 * The image repeats the share card's anatomy: a label row, one giant figure, the
 * identity. The contour is the same deterministic path the DOM card draws, so
 * the saved image and the screen cannot drift apart.
 */
function ShareImage({ view }: { view: StoryView }) {
  const share = view.cards.find((card) => card.kind === 'share');
  const accent = accentHex(share?.accentIndex ?? 0);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: palette.field,
        color: palette.text,
        padding: 80,
      }}
    >
      {share ? (
        <svg
          width={WIDTH}
          height={HEIGHT}
          viewBox="0 0 100 100"
          style={{ position: 'absolute', top: 0, left: 0 }}
        >
          <path
            d={share.contour}
            fill="none"
            stroke={palette.contour}
            strokeWidth={0.35}
            opacity={0.14}
          />
        </svg>
      ) : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 22,
          letterSpacing: 7,
          textTransform: 'uppercase',
          color: accent,
        }}
      >
        <span>DEVWRAP</span>
        <span style={{ color: palette.textDim }}>LAST 365 DAYS</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ width: 96, height: 6, backgroundColor: accent }} />
        <div
          style={{
            marginTop: 40,
            fontSize: 44,
            letterSpacing: 10,
            textTransform: 'uppercase',
            color: palette.textDim,
          }}
        >
          {`@${view.handle}`}
        </div>
        <div style={{ marginTop: 8, fontSize: 300, lineHeight: 0.86 }}>{`${periodLabel(view)}`}</div>
        <div style={{ marginTop: 40, fontSize: 52 }}>
          {`${formatCount(view.total)} contributions`}
        </div>
        <div style={{ marginTop: 16, fontSize: 60 }}>{view.archetype.title}</div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 24,
          color: palette.textDim,
        }}
      >
        <span>{view.displayName ?? `@${view.handle}`}</span>
        <span>Every number fetched, never invented.</span>
      </div>
    </div>
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  const { handle } = await params;
  const parsedHandle = handleSchema.safeParse(handle);

  if (!parsedHandle.success) return badRequestResponse('handle is not a valid GitHub login');

  const login = parsedHandle.data.toLowerCase();

  try {
    const wrap = await fetchGitHubWrap(login);
    const view = buildStoryView(wrap);

    return new ImageResponse(<ShareImage view={view} />, {
      width: WIDTH,
      height: HEIGHT,
      headers: {
        // The image is deterministic for a handle and rolling period, so it can be cached
        // hard at the edge while the HTML story stays dynamic.
        'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
        // `inline` keeps the same URL usable as an og:image while the story link
        // still downloads through its `download` attribute.
        'Content-Disposition': `inline; filename="devwrap-${view.handle}-rolling.png"`,
      },
    });
  } catch (error) {
    if (error instanceof WrapError) return wrapErrorResponse(error.code);
    console.error(
      JSON.stringify({ event: 'share_route_unexpected_error', handle }),
    );
    return Response.json(
      { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected server error.' } },
      { status: 500 },
    );
  }
}
