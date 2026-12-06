import { ImageResponse } from 'next/og';
import { fetchGitHubWrap } from '@/lib/providers/github';
import { WrapError } from '@/lib/providers/types';
import { formatCount } from '@/lib/format';
import { buildStoryView, type StoryView } from '@/lib/story-cards';
import { badRequestResponse, handleSchema, wrapErrorResponse } from '@/lib/wrap-http';

export const dynamic = 'force-dynamic';

const WIDTH = 1080;
const HEIGHT = 1350;

interface SharePalette {
  background: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  panel: string;
  panelText: string;
  tile: string;
  rule: string;
}

const fallbackPalette: SharePalette = { background: '#181818', text: '#F7F4ED', muted: '#D0CCC3', accent: '#E7FF37', accentText: '#111111', panel: '#6717FF', panelText: '#FFFFFF', tile: '#282828', rule: '#F7F4ED' };

const palettes: SharePalette[] = [
  fallbackPalette,
  { background: '#F2E900', text: '#111111', muted: '#302D22', accent: '#3C17F5', accentText: '#FFFFFF', panel: '#A7F4E4', panelText: '#111111', tile: '#FFF779', rule: '#111111' },
  { background: '#111111', text: '#F7F4ED', muted: '#D9D4CA', accent: '#F1ED00', accentText: '#111111', panel: '#7913E8', panelText: '#FFFFFF', tile: '#242424', rule: '#F7F4ED' },
  { background: '#461DF5', text: '#FFFFFF', muted: '#F1EAFF', accent: '#D4FF42', accentText: '#111111', panel: '#F1E900', panelText: '#111111', tile: '#3615C5', rule: '#FFFFFF' },
];

function paletteFor(handle: string): SharePalette {
  let hash = 2166136261;
  for (let index = 0; index < handle.length; index += 1) {
    hash = Math.imul(hash ^ handle.charCodeAt(index), 16777619);
  }
  const palette = palettes[(hash >>> 0) % palettes.length];
  return palette ?? fallbackPalette;
}

function CheckerBand({ palette, reverse = false }: { palette: SharePalette; reverse?: boolean }) {
  return (
    // Satori resolves every declared property, so an explicit `undefined` edge
    // crashes the render instead of being ignored. Declare only the edge in use.
    <div style={{ position: 'absolute', left: 0, right: 0, height: 18, display: 'flex', ...(reverse ? { bottom: 0 } : { top: 0 }) }}>
      {Array.from({ length: 18 }, (_, index) => (
        <div
          key={index}
          style={{ flex: 1, backgroundColor: (index % 2 === (reverse ? 0 : 1)) ? palette.text : palette.accent }}
        />
      ))}
    </div>
  );
}

function AvatarFrame({ view, palette }: { view: StoryView; palette: SharePalette }) {
  return (
    <div style={{ position: 'relative', display: 'flex', width: 340, height: 340, flexShrink: 0, backgroundColor: palette.accent, padding: 16, border: `5px solid ${palette.text}` }}>
      <CheckerBand palette={palette} />
      <CheckerBand palette={palette} reverse />
      <div style={{ display: 'flex', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: palette.tile, border: `3px solid ${palette.text}` }}>
        {view.avatarUrl ? (
          <img alt="" aria-hidden="true" src={view.avatarUrl} width={300} height={300} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: palette.panel }}>
            <div style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: palette.accent }} />
          </div>
        )}
      </div>
    </div>
  );
}

function DataList({
  title,
  note,
  items,
  palette,
}: {
  title: string;
  note: string;
  items: StoryView['stats']['topRepos'];
  palette: SharePalette;
}) {
  const visibleItems = items.slice(0, 5);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderBottom: `2px solid ${palette.rule}`, paddingBottom: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 23, fontWeight: 900, lineHeight: 1 }}>{title}</span>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, color: palette.muted }}>{note}</span>
      </div>
      {visibleItems.length > 0 ? visibleItems.map((item, index) => (
        <div key={`${item.label}-${index}`} style={{ display: 'flex', alignItems: 'center', minWidth: 0, borderBottom: `1px solid ${palette.rule}66`, padding: '10px 0' }}>
          <span style={{ width: 36, flexShrink: 0, fontSize: 17, fontWeight: 900, color: palette.accent }}>{index + 1}</span>
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', fontSize: item.label.length > 24 ? 17 : 20, fontWeight: 800 }}>{item.label}</span>
          <span style={{ marginLeft: 12, flexShrink: 0, fontSize: 18, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{formatCount(item.value)}</span>
        </div>
      )) : (
        <div style={{ paddingTop: 18, fontSize: 16, color: palette.muted }}>{`No ${title.toLowerCase()} reported`}</div>
      )}
    </div>
  );
}

function MiniStat({ label, value, detail, palette }: { label: string; value: string; detail: string; palette: SharePalette }) {
  const valueSize = value.length > 7 ? 34 : 43;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, padding: '16px 18px', backgroundColor: palette.tile }}>
      <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, textTransform: 'uppercase', color: palette.muted }}>{label}</span>
      <span style={{ marginTop: 6, fontSize: valueSize, fontWeight: 900, letterSpacing: -2, lineHeight: 0.95, color: palette.accent, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      <span style={{ marginTop: 6, fontSize: 10, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: palette.muted }}>{detail}</span>
    </div>
  );
}

/** High-contrast share poster with only fetched or derived profile facts. */
function ShareImage({ view }: { view: StoryView }) {
  const palette = paletteFor(view.handle);
  const total = formatCount(view.total);
  const totalSize = total.length > 7 ? 142 : total.length > 5 ? 174 : 206;
  const thirdStat = view.privateCount > 0
    ? { label: 'Private included', value: formatCount(view.privateCount), detail: 'count only' }
    : { label: 'Weekend share', value: `${Math.round(view.stats.weekendShare * 100)}%`, detail: 'Saturday + Sunday' };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: 52, backgroundColor: palette.background, color: palette.text, fontFamily: "'Geist', 'Arial', sans-serif" }}>
      <div style={{ position: 'absolute', right: -140, top: 170, width: 390, height: 390, borderRadius: 195, backgroundColor: palette.accent, opacity: 0.92 }} />
      <div style={{ position: 'absolute', right: 22, top: 260, width: 240, height: 240, borderRadius: 120, backgroundColor: palette.panel }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 16, backgroundColor: palette.accent }} />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accent, color: palette.accentText, fontSize: 21, fontWeight: 900 }}>D</div>
          <span style={{ fontSize: 18, fontWeight: 900, letterSpacing: 3 }}>DEVWRAP</span>
        </div>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 2, color: palette.muted }}>GITHUB · IN REVIEW</span>
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 40, height: 340, marginTop: 30 }}>
        <AvatarFrame view={view} palette={palette} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 2, color: palette.muted }}>YOUR YEAR</span>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12, fontSize: 74, fontWeight: 900, lineHeight: 0.84, letterSpacing: -3 }}>
            <span>IN</span>
            <span>CODE.</span>
          </div>
          <div style={{ width: 74, height: 8, marginTop: 20, backgroundColor: palette.accent }} />
          <span style={{ marginTop: 18, fontSize: 31, fontWeight: 900, lineHeight: 1.02, color: palette.accent }}>{view.archetype.title}</span>
          <span style={{ marginTop: 10, maxWidth: 350, fontSize: 15, lineHeight: 1.35, color: palette.muted }}>{view.archetype.line}</span>
        </div>
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 28, padding: '18px 26px', backgroundColor: palette.panel, color: palette.panelText }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: 2, textTransform: 'uppercase' }}>Contributions counted</span>
          <span style={{ marginTop: 8, fontSize: totalSize, fontWeight: 900, lineHeight: 0.8, letterSpacing: -7, fontVariantNumeric: 'tabular-nums' }}>{total}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', maxWidth: 210, marginBottom: 4 }}>
          <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35, textAlign: 'right' }}>Every number fetched.</span>
          <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35, textAlign: 'right' }}>Nothing guessed.</span>
        </div>
      </div>

      <div style={{ position: 'relative', display: 'flex', gap: 34, marginTop: 30 }}>
        <DataList title="Top repos" note="BY COMMITS" items={view.stats.topRepos} palette={palette} />
        <DataList title="Languages" note="BY REPO PRIMARY LANGUAGE" items={view.stats.topLanguages} palette={palette} />
      </div>

      <div style={{ position: 'relative', display: 'flex', gap: 12, marginTop: 24 }}>
        <MiniStat label="Active days" value={formatCount(view.stats.activeDays)} detail="days in the calendar" palette={palette} />
        <MiniStat label="Longest streak" value={formatCount(view.stats.longestStreak)} detail="days in a row" palette={palette} />
        <MiniStat label={thirdStat.label} value={thirdStat.value} detail={thirdStat.detail} palette={palette} />
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 24, borderTop: `2px solid ${palette.rule}` }}>
        <span style={{ fontSize: 14, fontWeight: 900, letterSpacing: 2 }}>DEVWRAP</span>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1.8, color: palette.muted }}>SHARE THE WORK</span>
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

    const image = new ImageResponse(<ShareImage view={view} />, {
      width: WIDTH,
      height: HEIGHT,
    });
    const png = await image.arrayBuffer();

    return new Response(png, {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(png.byteLength),
        'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
        'Content-Disposition': `attachment; filename="devwrap-${view.handle}-rolling.png"`,
      },
    });
  } catch (error) {
    if (error instanceof WrapError) return wrapErrorResponse(error.code);
    console.error(
      JSON.stringify({
        event: 'share_route_unexpected_error',
        handle,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      }),
    );
    return Response.json(
      { ok: false, error: { code: 'UNEXPECTED', message: 'Unexpected server error.' } },
      { status: 500 },
    );
  }
}
