import { ImageResponse } from 'next/og';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import { formatCount } from '@/lib/format';
import { buildStoryView, type StoryView } from '@/lib/story-cards';
import { palette } from '@/lib/theme';
import { badRequestResponse, handleSchema, wrapErrorResponse } from '@/lib/wrap-http';

export const dynamic = 'force-dynamic';

const WIDTH = 1080;
const HEIGHT = 1350;

function periodLabel(view: StoryView): string {
  const start = new Date(view.period.start).toISOString().slice(0, 7);
  const end = new Date(view.period.end).toISOString().slice(0, 7);
  return `${start}–${end}`;
}

function statBlock(label: string, value: string, sub?: string, valueColor: string = palette.text) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          fontSize: 13,
          letterSpacing: 2,
          textTransform: 'uppercase',
          color: palette.textDim,
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 48,
          fontWeight: 900,
          letterSpacing: -4,
          color: valueColor,
        }}
      >
        {value}
      </div>
      {sub && (
        <div
          style={{
            fontSize: 11,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: palette.textDim,
            marginTop: 8,
          }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

/**
 * Share image designed to look like a premium social post — big figure,
 * heatmap band, and multiple stat rows in a single portrait card.
 */
function ShareImage({ view }: { view: StoryView }) {
  const share = view.cards.find((card) => card.kind === 'share');
  const accent = palette.green;
  const total = formatCount(view.total);
  const activeDays = formatCount(view.stats.activeDays);
  const longestStreak = formatCount(view.stats.longestStreak);
  const topRepo = view.stats.topRepos[0];
  const topLanguage = view.stats.topLanguages[0];
  const weekendShare = Math.round(view.stats.weekendShare * 100);
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const busiestIndex = view.stats.weekdayTotals.reduce(
    (i, v, idx, arr) => (v > (arr[i] ?? 0) ? idx : i),
    0,
  );
  const busiestDay = weekdayNames[busiestIndex];

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: palette.field,
        color: palette.text,
        fontFamily: "'Geist', 'ui-monospace', 'SFMono-Regular', 'Menlo', monospace",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top glow band */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 200,
          background: `linear-gradient(180deg, ${accent}22 0%, transparent 100%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Heatmap style calendar band at top */}
      {share && (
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
            strokeWidth={0.3}
            opacity={0.12}
          />
        </svg>
      )}

      <div
        style={{
          padding: 96,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          height: '100%',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            fontSize: 20,
            letterSpacing: 6,
            textTransform: 'uppercase',
            color: accent,
            marginBottom: 32,
          }}
        >
          <span>DEVWRAP</span>
          <span style={{ color: palette.textDim }}>LAST 365 DAYS</span>
        </div>

        {/* Main figure - giant number */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginBottom: 40,
          }}
        >
          <div
            style={{
              fontSize: 180,
              fontWeight: 900,
              lineHeight: 0.85,
              letterSpacing: -8,
              color: palette.text,
            }}
          >
            {total}
          </div>
          <div
            style={{
              marginTop: 16,
              fontSize: 24,
              letterSpacing: 4,
              textTransform: 'uppercase',
              color: palette.textDim,
            }}
          >
            contributions
          </div>
        </div>

        {/* Stat row 1: active days + streak */}
        <div
          style={{
            display: 'flex',
            gap: 40,
            marginBottom: 32,
          }}
        >
          {statBlock('Active days', activeDays)}
          {statBlock('Longest streak', longestStreak, 'days in a row', accent)}
        </div>

        {/* Stat row 2: top language + top repo */}
        <div
          style={{
            display: 'flex',
            gap: 40,
            marginBottom: 40,
          }}
        >
          {topLanguage && statBlock('Top language', topLanguage.label, `${formatCount(topLanguage.value)} commits`)}
          {topRepo && statBlock('Top repo', topRepo.label, `${formatCount(topRepo.value)} commits`)}
        </div>

        {/* Bottom info bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 16,
            letterSpacing: 2,
            textTransform: 'uppercase',
            color: palette.textDim,
            paddingTop: 32,
            borderTop: `1px solid ${palette.contour}33`,
          }}
        >
          <div style={{ display: 'flex', gap: 6 }}>
            <span>{view.displayName ?? `@${view.handle}`}</span>
            <span>·</span>
            <span>@{view.handle}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right' }}>
            <div>{view.archetype.title}</div>
            <div style={{ fontSize: 12, marginTop: 2 }}>Every number fetched, never invented.</div>
          </div>
        </div>

        {/* Period label at very bottom */}
        <div
          style={{
            marginTop: 24,
            fontSize: 12,
            letterSpacing: 3,
            textTransform: 'uppercase',
            color: palette.textDim,
          }}
        >
          {periodLabel(view)}
        </div>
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
        'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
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
