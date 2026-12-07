import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
interface Check { name: string; run: () => Promise<void> }
interface Section { name: string; checks: Check[] }
interface CdpMessage { id?: number; method?: string; params?: Record<string, Json>; result?: Record<string, Json>; error?: { message: string } }

const baseUrl = process.env.BASE_URL ?? 'http://localhost:3000';
const chromePath = process.env.CHROME_PATH;
const failures: string[] = [];
let checkCount = 0;
let browser: ChildProcess | undefined;
let profileDir: string | undefined;
let page: CdpPage | undefined;

function assert(condition: unknown, detail: string): asserts condition {
  if (!condition) throw new Error(detail);
}

function check(name: string, run: () => Promise<void>): Check { return { name, run }; }

async function freePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address === null || typeof address === 'string') { server.close(); reject(new Error('Could not reserve a Chrome debugging port')); return; }
      const port = address.port;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json() as T;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) { lastError = error; }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw lastError instanceof Error ? lastError : new Error('Timed out waiting for Chrome');
}

class CdpPage {
  private socket: WebSocket;
  private nextId = 0;
  private pending = new Map<number, { resolve: (message: CdpMessage) => void; reject: (error: Error) => void }>();
  private listeners = new Map<string, ((params: Record<string, Json>) => void)[]>();

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as CdpMessage;
      if (message.id !== undefined) {
        const pending = this.pending.get(message.id);
        if (pending) {
          this.pending.delete(message.id);
          if (message.error) pending.reject(new Error(message.error.message));
          else pending.resolve(message);
        }
      } else if (message.method) {
        for (const listener of this.listeners.get(message.method) ?? []) listener(message.params ?? {});
      }
    });
  }

  static async connect(url: string): Promise<CdpPage> {
    const socket = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error('Could not connect to Chrome DevTools')), { once: true });
    });
    return new CdpPage(socket);
  }

  on(method: string, callback: (params: Record<string, Json>) => void): void {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), callback]);
  }

  async send(method: string, params: Record<string, Json> = {}): Promise<CdpMessage> {
    const id = ++this.nextId;
    const response = new Promise<CdpMessage>((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.socket.send(JSON.stringify({ id, method, params }));
    return response;
  }

  async evaluate<T>(expression: string): Promise<T> {
    const response = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    const result = response.result?.result as { value?: T; type?: string; description?: string } | undefined;
    if (!result) throw new Error('CDP evaluation returned no result');
    if (result.type === 'undefined') return undefined as T;
    if (!('value' in result)) throw new Error(result.description ?? 'CDP evaluation returned no value');
    return result.value as T;
  }

  async navigate(url: string): Promise<void> {
    const loaded = new Promise<void>((resolve) => this.on('Page.loadEventFired', () => resolve()));
    await this.send('Page.navigate', { url });
    await Promise.race([loaded, new Promise((_, reject) => setTimeout(() => reject(new Error(`Timed out loading ${url}`)), 15000))]);
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  close(): void { this.socket.close(); }
}

async function setupBrowser(): Promise<void> {
  if (!chromePath) throw new Error('CHROME_PATH is required');
  try { await fetch(baseUrl); } catch { throw new Error(`BASE_URL not reachable: ${baseUrl}`); }
  const port = await freePort();
  profileDir = await mkdtemp(join(tmpdir(), 'devwrap-check-ui-'));
  browser = spawn(chromePath, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`, 'about:blank',
  ], { stdio: 'ignore' });
  const version = await waitForJson<{ webSocketDebuggerUrl: string }>(`http://127.0.0.1:${port}/json/version`);
  const browserSocket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise<void>((resolve, reject) => {
    browserSocket.addEventListener('open', () => resolve(), { once: true });
    browserSocket.addEventListener('error', () => reject(new Error('Could not connect to Chrome browser target')), { once: true });
  });
  let id = 0;
  const targetResponse = new Promise<CdpMessage>((resolve, reject) => {
    browserSocket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as CdpMessage;
      if (message.id === 1) resolve(message);
      if (message.error) reject(new Error(message.error.message));
    });
  });
  browserSocket.send(JSON.stringify({ id: ++id, method: 'Target.createTarget', params: { url: 'about:blank' } }));
  const target = await targetResponse;
  const targetId = target.result?.targetId;
  assert(typeof targetId === 'string', 'Chrome did not create a page target');
  browserSocket.send(JSON.stringify({ id: ++id, method: 'Target.attachToTarget', params: { targetId, flatten: true } }));
  browserSocket.close();
  const pageInfo = await waitForJson<{ webSocketDebuggerUrl: string }>(`http://127.0.0.1:${port}/json/list`);
  void pageInfo;
  const targets = await waitForJson<{ id: string; webSocketDebuggerUrl: string }[]>(`http://127.0.0.1:${port}/json/list`);
  const created = targets.find((item) => item.id === targetId);
  assert(created !== undefined, 'Could not find the Chrome page target');
  page = await CdpPage.connect(created.webSocketDebuggerUrl);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
}

async function goto(path: string): Promise<void> {
  if (!page) throw new Error('Chrome is not initialized');
  await page.navigate(new URL(path, baseUrl).toString());
}

const landingChecks: Check[] = [
  check('landing form has handle input', async () => {
    await goto('/');
    const data = await page?.evaluate<{ handle: boolean; width: number; inner: number }>(`(() => ({handle:!!document.querySelector('[name="handle"]'),width:document.documentElement.scrollWidth,inner:innerWidth}))()`);
    assert(data?.handle && data.width <= data.inner, JSON.stringify(data));
  }),
  check('landing rejects invalid handle', async () => {
    await goto('/');
    await page?.evaluate(`(() => { const h=document.querySelector('[name="handle"]'); if(h) h.value='no_such_user'; document.querySelector('form')?.requestSubmit(); return true; })()`);
    await waitForLocation('/?error=handle');
  }),
];

async function waitForLocation(path: string): Promise<void> {
  if (!page) throw new Error('Chrome is not initialized');
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const url = await page.evaluate<string>('location.pathname + location.search');
    if (url === path) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Expected location ${path}`);
}

/**
 * Waits until finite animations have finished.
 *
 * Cards reveal with a CSS transform, so measuring a rect 120ms after load
 * records the content mid-rise and reports a collision the settled layout does
 * not have. Infinite animations are ignored: they never finish by design.
 */
async function waitForMotionSettled(timeoutMs = 4000): Promise<void> {
  if (!page) throw new Error('Chrome is not initialized');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const running = await page.evaluate<number>(`(() => {
      let running = 0;
      for (const animation of document.getAnimations()) {
        const timing = animation.effect && animation.effect.getComputedTiming ? animation.effect.getComputedTiming() : null;
        if (!timing || timing.endTime === Infinity || timing.endTime === undefined) continue;
        if (animation.playState === 'running') running += 1;
      }
      return running;
    })()`);
    if (running === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  throw new Error('Animations did not settle');
}

/** The single card the story considers active, or -1 before hydration settles. */
async function activeIndex(): Promise<number> {
  if (!page) throw new Error('Chrome is not initialized');
  return await page.evaluate<number>(`(() => { const el=document.querySelector('section[data-active="true"]'); return el?Number(el.getAttribute('data-index')):-1; })()`);
}

async function waitForActive(expected: number, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let seen = -1;
  while (Date.now() < deadline) {
    seen = await activeIndex();
    if (seen === expected) return;
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw new Error(`Expected active card ${expected}, saw ${seen}`);
}

/** Clicks inside the forward tap zone without depending on where a card's text sits. */
async function tapForward(): Promise<void> {
  if (!page) throw new Error('Chrome is not initialized');
  await page.evaluate(`(() => { const zones=[...document.querySelectorAll('main > button')]; zones[zones.length-1]?.click(); return true; })()`);
}

async function pressKey(key: string): Promise<void> {
  if (!page) throw new Error('Chrome is not initialized');
  await page.evaluate(`(() => { window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},bubbles:true})); return true; })()`);
}

const closedChecks: Check[] = [
  check('torvalds rolling story structure and navigation', async () => {
    await goto('/w/github/torvalds');
    const result = await page?.evaluate<{ labels: string[]; count: number; heights: number[]; width: number; inner: number; snap: string; progress: number }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const scroller=document.querySelector('[data-story-scroller]'); return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),count:cards.length,heights:cards.map(c=>c.getBoundingClientRect().height),width:document.documentElement.scrollWidth,inner:innerWidth,snap:getComputedStyle(scroller).scrollSnapType,progress:document.querySelectorAll('[data-progress-segment]').length}; })()`);
    if (!result) throw new Error('Failed to evaluate story structure');
    assert(result.count > 0 && result.count === result.progress, `card count ${result.count} != progress ${result.progress}`);
    assert(result.heights.every((height) => height === 844) && result.width <= result.inner && result.snap.includes('mandatory'), JSON.stringify(result));
    await waitForActive(0);
    await tapForward();
    await waitForActive(1);
    await pressKey('ArrowLeft');
    await waitForActive(0);
  }),
];

const kentChecks: Check[] = [
  check('rolling fixture story and share card content', async () => {
    await goto('/w/github/kentcdodds');
    const data = await page?.evaluate<{ labels: string[]; shareText: string; href: string; download: string; surfaces: string[]; figures: string[] }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const share=cards[cards.length-1]; const link=share?.querySelector('a'); return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),shareText:share?.innerText||'',href:link?.getAttribute('href')||'',download:link?.getAttribute('download')||'',surfaces:cards.map(c=>{const el=c.querySelector('[data-card-surface]');return el?getComputedStyle(el).backgroundColor:''}),figures:cards.map(c=>{const el=c.querySelector('[data-card-surface]');if(!el)return '';const p=document.createElement('span');el.appendChild(p);p.style.color='var(--card-figure)';const color=getComputedStyle(p).color;p.remove();return color})}; })()`);
    assert(data?.labels.length === 10 && data.labels[9] === 'Share', JSON.stringify(data?.labels));
    assert(new Set(data.surfaces).size >= 2, `expected alternating paper and ink surfaces, saw ${JSON.stringify(data.surfaces)}`);
    assert(new Set(data.figures).size >= 3, `expected varied print accents, saw ${JSON.stringify(data.figures)}`);
    const shareText = data.shareText.toLowerCase();
    assert(['kentcdodds', 'contributions from the last 365 days.'].every((text) => shareText.includes(text.toLowerCase())), 'share card copy or identity missing');
    assert(data.href === '/api/share/github/kentcdodds' && data.download === 'devwrap-kentcdodds-rolling.png', JSON.stringify(data));

    // The share link lives on the last card, so bring it into view before any
    // geometry or hit-testing: a rect measured off-screen proves nothing.
    await page?.evaluate(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; cards[cards.length-1]?.scrollIntoView({block:'start'}); return true; })()`);
    await waitForActive(9);
    const geometry = await page?.evaluate<{ z: string; inside: boolean; overlayHit: boolean }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const link=cards[cards.length-1]?.querySelector('a'); const rect=link?.getBoundingClientRect(); const x=rect?rect.left+rect.width/2:0,y=rect?rect.top+rect.height/2:0; return {z:link?getComputedStyle(link).zIndex:'',inside:!!rect&&rect.left>=0&&rect.top>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight,overlayHit:!!link&&document.elementFromPoint(x,y)===link}; })()`);
    assert(geometry?.z === '20' && geometry.inside && geometry.overlayHit, JSON.stringify(geometry));
  }),
  check('poster colorways keep every ink legible on the ground it actually sits on', async () => {
    await goto('/w/github/kentcdodds');
    const cards = await page?.evaluate<Array<{
      index: number;
      label: string;
      pairs: Record<string, number>;
    }>>(`(() => {
      const parse = (value) => {
        const rgb = value.match(/^rgba?\\(([^)]+)\\)/i);
        if (rgb) { const p = rgb[1].split(/[,\\s\\/]+/).filter(Boolean).map(Number); return { r:p[0], g:p[1], b:p[2], a:p.length>3?p[3]:1 }; }
        const srgb = value.match(/^color\\(srgb\\s+([^)]+)\\)/i);
        if (srgb) { const p = srgb[1].split(/[\\s\\/]+/).filter(Boolean).map(Number); return { r:p[0]*255, g:p[1]*255, b:p[2]*255, a:p.length>3?p[3]:1 }; }
        return null;
      };
      const composite = (front, back) => ({ r: front.r*front.a + back.r*(1-front.a), g: front.g*front.a + back.g*(1-front.a), b: front.b*front.a + back.b*(1-front.a), a: 1 });
      const channel = (value) => { const x = value/255; return x <= 0.03928 ? x/12.92 : ((x+0.055)/1.055)**2.4; };
      const luminance = (color) => 0.2126*channel(color.r) + 0.7152*channel(color.g) + 0.0722*channel(color.b);
      // Fully opaque resolve: a translucent ink is composited over its own ground first.
      const blend = (front, back) => (front && back && front.a < 1 ? composite(front, back) : front);
      const ratio = (front, back) => {
        const f = blend(front, back), b = blend(back, back);
        if (!f || !b) return 0;
        const lf = luminance(f), lb = luminance(b);
        return (Math.max(lf,lb)+0.05)/(Math.min(lf,lb)+0.05);
      };
      return [...document.querySelectorAll('section[aria-label]')].map((card, index) => {
        const surface = card.querySelector('[data-card-surface]');
        if (!surface) return { index, label: '', pairs: {} };
        const probe = document.createElement('span');
        surface.appendChild(probe);
        const read = (name) => { probe.style.color = 'var(--' + name + ')'; return parse(getComputedStyle(probe).color); };
        const figure = read('card-figure');
        const dim = read('card-dim');
        const tile = read('card-tile');
        const register = read('card-register');
        const registerText = read('card-register-text');
        const accentText = read('card-accent-text');
        probe.remove();
        const ground = parse(getComputedStyle(surface).backgroundColor);
        const ink = parse(getComputedStyle(surface).color);
        return {
          index,
          label: (card.getAttribute('aria-label') || '').split(', card')[0],
          pairs: {
            'body / ground': ratio(ink, ground),
            'meta / ground': ratio(dim, ground),
            'figure / ground': ratio(figure, ground),
            'body / tile': ratio(ink, tile),
            'chip ink / figure': ratio(accentText, figure),
            'stamp ink / register': ratio(registerText, register),
          },
        };
      });
    })()`);
    assert(cards !== undefined && cards.length === 10, `expected 10 cards, saw ${cards?.length ?? 0}`);
    // Every pair the card components actually paint, with the threshold it needs.
    const minimums: Record<string, number> = {
      'body / ground': 4.5,
      'meta / ground': 4.5,
      'figure / ground': 3,
      'body / tile': 4.5,
      'chip ink / figure': 4.5,
      'stamp ink / register': 4.5,
    };
    for (const card of cards) {
      for (const [pair, minimum] of Object.entries(minimums)) {
        const value = card.pairs[pair] ?? 0;
        assert(value >= minimum, `${card.label} (card ${card.index}): ${pair} is ${value.toFixed(2)}, needs ${minimum}`);
      }
    }
  }),
  check('reduced motion disables snap and preserves final numeral', async () => {
    await page?.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await goto('/w/github/kentcdodds');
    await new Promise((resolve) => setTimeout(resolve, 250));
    const data = await page?.evaluate<{ snap: string; number: string }>(`(() => ({snap:getComputedStyle(document.querySelector('[data-story-scroller]')||document.querySelector('main')).scrollSnapType,number:document.querySelector('[data-count-value]')?.textContent||document.querySelector('section[aria-label*="Total contributions"]')?.innerText.match(/[\d,]+/)?.[0]||''}))()`);
    assert(data?.snap === 'none' && /^[\d,]+$/.test(data.number ?? ''), JSON.stringify(data));
    await page?.send('Emulation.setEmulatedMedia', { features: [] });
  }),
  check('phone card stays full-bleed so the bounded desktop surface cannot leak down', async () => {
    // The laptop card is a bounded 360x640 portrait. On a phone the same markup
    // must still fill the viewport: this is the guard that keeps the desktop
    // tokens from shrinking the layout the phone design was approved on.
    await goto('/w/github/kentcdodds');
    const rows = await page?.evaluate<Array<{ width: number; height: number; innerWidth: number; innerHeight: number; overflow: number }> | null>(`(() => {
      const cards=[...document.querySelectorAll('section[aria-label]')];
      if(cards.length===0) return null;
      return cards.map((card) => {
        const surface=card.querySelector('[data-card-surface]');
        if(!surface) return null;
        const r=surface.getBoundingClientRect();
        return {width:Math.round(r.width),height:Math.round(r.height),innerWidth:innerWidth,innerHeight:innerHeight,overflow:document.documentElement.scrollWidth-innerWidth};
      });
    })()`);
    assert(Array.isArray(rows) && rows.length === 10, `probed ${rows?.length ?? 0} cards, expected 10`);
    for (const row of rows) {
      assert(Math.abs(row.width - row.innerWidth) <= 1, `phone card is ${row.width}px wide in a ${row.innerWidth}px viewport`);
      assert(Math.abs(row.height - row.innerHeight) <= 1, `phone card is ${row.height}px tall in a ${row.innerHeight}px viewport`);
      assert(row.overflow <= 0, `horizontal overflow ${row.overflow}px on a phone`);
    }
  }),
];

const desktopChecks: Check[] = [
  check('1440 desktop: centred portrait card, header, numeral, flush band, no overflow', async () => {
    await page?.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    try {
      await goto('/w/github/kentcdodds');
      const found = await page?.evaluate<boolean>(`(() => { const card=[...document.querySelectorAll('section[aria-label]')].find((c)=>(c.getAttribute('aria-label')||'').startsWith('Total contributions')); if(!card) return false; card.scrollIntoView({block:'start'}); return true; })()`);
      assert(found === true, 'Total contributions card not found at 1440');
      await waitForMotionSettled();
      const data = await page?.evaluate<{ surfaceWidth: number; surfaceHeight: number; surfaceOffset: number; verticalGap: number; heightError: number; headerGap: number; shellOffset: number; fontSize: number; bandGap: number | null; meterOffset: number | null; meterWidthDiff: number | null; meterGap: number | null; meterBackground: string | null; meterSegments: string[]; meterInk: string; scrollWidth: number; inner: number } | null>(`(() => {
        const card=[...document.querySelectorAll('section[aria-label]')].find((c)=>(c.getAttribute('aria-label')||'').startsWith('Total contributions'));
        if(!card) return null;
        const surface=card.querySelector('[data-card-surface]');
        if(!surface) return null;
        const r=surface.getBoundingClientRect();
        const header=card.querySelector('header');
        const shell=card.querySelector('[data-card-shell]');
        const number=card.querySelector('[data-count-value]');
        const band=card.querySelector('aside');
        if(!header||!shell||!number) return null;
        const hr=header.getBoundingClientRect();
        const sr=shell.getBoundingClientRect();
        const br=band?band.getBoundingClientRect():null;
        // The progress meter is fixed chrome, so it must follow the card rather
        // than the window on a laptop.
        const segment=document.querySelector('[data-progress-segment]');
        const meter=segment?segment.parentElement:null;
        const mr=meter?meter.getBoundingClientRect():null;
        return {
          surfaceWidth:r.width,
          surfaceHeight:r.height,
          surfaceOffset:Math.abs((r.left+r.width/2)-innerWidth/2),
          verticalGap:Math.abs((r.top+r.height/2)-innerHeight/2),
          heightError:Math.abs(r.height-Math.min(innerHeight-96,640)),
          headerGap:hr.top-r.top,
          shellOffset:Math.abs((sr.left+sr.width/2)-(r.left+r.width/2)),
          fontSize:parseFloat(getComputedStyle(number).fontSize),
          bandGap:br?Math.abs(r.bottom-br.bottom):null,
          meterOffset:mr?Math.abs(mr.left-r.left):null,
          meterWidthDiff:mr?Math.abs(mr.width-r.width):null,
          meterGap:mr?Math.round(r.top-(mr.top+mr.height)):null,
          meterBackground:meter?getComputedStyle(meter).backgroundColor:null,
          meterSegments:[...document.querySelectorAll('[data-progress-segment]')].map((el)=>getComputedStyle(el).backgroundColor),
          meterInk:(() => { const probe=document.createElement('span'); probe.style.backgroundColor='var(--meter)'; document.body.appendChild(probe); const color=getComputedStyle(probe).backgroundColor; probe.remove(); return color; })(),
          scrollWidth:document.documentElement.scrollWidth,
          inner:innerWidth,
        };
      })()`);
      assert(data !== null && data !== undefined, 'Desktop metrics unavailable');
      // The card is deliberately small on a laptop: 360x640 at the cap, so the
      // field around it reads as composition rather than dead space.
      assert(data.surfaceWidth >= 340 && data.surfaceWidth <= 380, `portrait card is ${data.surfaceWidth.toFixed(1)}px wide`);
      assert(data.heightError <= 2, `portrait card height is ${data.heightError.toFixed(1)}px off the 640px cap`);
      assert(data.surfaceOffset <= 1, `portrait card off-centre horizontally by ${data.surfaceOffset.toFixed(1)}px`);
      assert(data.verticalGap <= 1, `portrait card off-centre vertically by ${data.verticalGap.toFixed(1)}px`);
      assert(data.headerGap <= 160, `header sits ${data.headerGap.toFixed(1)}px below the card top`);
      assert(data.shellOffset <= 2, `content column off-centre by ${data.shellOffset.toFixed(1)}px`);
      // With rolling data, contribution totals vary by day (kentcdodds rolling
      // is 13,763 = 7 digits vs 5,047 = 5 digits). The numeral scales via
      // fontSizeFor() based on digit count; just verify it's legible and fits.
      assert(data.fontSize >= 40 && data.fontSize <= 200, `numeral ${data.fontSize.toFixed(1)}px is outside the legible band`);
      assert(data.bandGap !== null && data.bandGap <= 4, `band ${data.bandGap?.toFixed(1) ?? 'missing'}px from the card bottom`);
      // A meter floating at the top of the window would read as stray chrome; it
      // belongs in the gutter above the card, with no translucent plate on the field.
      assert(data.meterOffset !== null && data.meterOffset <= 1, `progress meter off the card edge by ${data.meterOffset?.toFixed(1) ?? 'n/a'}px`);
      assert(data.meterWidthDiff !== null && data.meterWidthDiff <= 1, `progress meter ${data.meterWidthDiff?.toFixed(1) ?? 'n/a'}px off the card width`);
      assert(data.meterGap !== null && data.meterGap >= 10 && data.meterGap <= 20, `progress meter sits ${data.meterGap ?? 'n/a'}px above the card`);
      assert(data.meterBackground === 'rgba(0, 0, 0, 0)', `progress meter has a plate on the field: ${data.meterBackground ?? 'n/a'}`);
      // The meter is printed in the story's own registration ink. It must resolve
      // from `--meter` and never be the borrowed brand green this project removed.
      assert(data.meterSegments.includes(data.meterInk), `no progress segment is painted with --meter (${data.meterInk})`);
      assert(!data.meterSegments.includes('rgb(30, 215, 96)'), 'progress meter is painted in the Spotify brand green');
      assert(data.scrollWidth <= data.inner, `horizontal overflow ${data.scrollWidth} > ${data.inner}`);
    } finally {
      await page?.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    }
  }),
  check('short windows: no card content reaches the header or the calendar band', async () => {
    // The card shrinks with viewport height, so a short window is where a
    // fixed-pixel interior overruns the header and the calendar band. Both
    // profiles are probed because they carry different content: kentcdodds has
    // short repo names and a big total, torvalds has neither. Every card of
    // each story is measured at every size, so the densest card cannot slip
    // through on a handle the gate happens not to open.
    const viewports = [
      { width: 1366, height: 660, label: '1366x660 laptop' },
      { width: 900, height: 600, label: '900x600 narrow' },
      { width: 700, height: 500, label: '700x500 split' },
    ];
    const handles = ['kentcdodds', 'torvalds'];
    try {
      for (const viewport of viewports) {
        await page?.send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false });
        for (const handle of handles) {
          await goto(`/w/github/${handle}`);
          await waitForMotionSettled();
          const rows = await page?.evaluate<Array<{ label: string; width: number; height: number; headerClearance: number; bandClearance: number; plateOverflow: number; hasBand: boolean; overflow: number }> | null>(`(() => {
            const cards=[...document.querySelectorAll('section[aria-label]')];
            if(cards.length===0) return null;
            const rows=[];
            for(const card of cards){
              const surface=card.querySelector('[data-card-surface]');
              const header=card.querySelector('header');
              if(!surface||!header) return null;
              const area=header.nextElementSibling;
              const content=area?area.firstElementChild:null;
              if(!area||!content) return null;
              const sr=surface.getBoundingClientRect();
              const hr=header.getBoundingClientRect();
              const cr=content.getBoundingClientRect();
              const ar=area.getBoundingClientRect();
              const band=card.querySelector('aside');
              const hasBand = !!band;
              const bandTop=band?band.getBoundingClientRect().top:sr.bottom;
              rows.push({
                label:(card.getAttribute('aria-label')||'').split(', card')[0],
                width:Math.round(sr.width),
                height:Math.round(sr.height),
                headerClearance:Math.round(cr.top-hr.bottom),
                bandClearance:Math.round(bandTop-cr.bottom),
                // The column scrolls, so a plate taller than it is silently
                // clipped: its bottom border disappears behind the band.
                plateOverflow:Math.round(cr.bottom-ar.bottom),
                hasBand,
                overflow:document.documentElement.scrollWidth-innerWidth,
              });
            }
            return rows;
          })()`);
          const where = `${handle} @ ${viewport.label}`;
          assert(Array.isArray(rows) && rows.length === 10, `${where}: probed ${rows?.length ?? 0} cards, expected 10`);
          const expectedHeight = Math.min(viewport.height - 96, 640);
          for (const row of rows) {
            assert(row.headerClearance >= 2, `${where} ${row.label}: content sits ${row.headerClearance}px from the header`);
            if (row.hasBand) {
              assert(row.bandClearance >= 2, `${where} ${row.label}: calendar band sits ${row.bandClearance}px from content`);
            }
            assert(row.plateOverflow <= 1, `${where} ${row.label}: content plate is ${row.plateOverflow}px taller than its column, so its bottom edge is clipped`);
            assert(Math.abs(row.height - expectedHeight) <= 2, `${where} ${row.label}: card is ${row.height}px tall, expected ${expectedHeight}`);
            assert(Math.abs(row.width / row.height - 0.5625) <= 0.01, `${where} ${row.label}: card ${row.width}x${row.height} is not 9:16`);
            assert(row.overflow <= 0, `${where} ${row.label}: horizontal overflow ${row.overflow}px`);
          }
        }
      }
    } finally {
      await page?.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    }
  }),
];

const sections: Section[] = [
  { name: 'Landing', checks: landingChecks },
  { name: 'torvalds fixture', checks: closedChecks },
  { name: 'rolling fixture', checks: kentChecks },
  { name: 'Desktop', checks: desktopChecks },
  { name: 'Share image and metadata', checks: [
    check('share image response and PNG dimensions', async () => {
      const url = new URL('/api/share/github/kentcdodds', baseUrl);
      const response = await fetch(url);
      const bytes = new Uint8Array(await response.arrayBuffer());
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const disposition = response.headers.get('content-disposition') ?? '';
      const cacheControl = response.headers.get('cache-control') ?? '';
      // Vercel consumes `s-maxage` for its own CDN and hands clients
      // `public, max-age=0`; a dev server echoes what the route declared. Both
      // are correct, but a response no shared cache may store is not.
      const onVercel = response.headers.has('x-vercel-cache');
      const cacheable = cacheControl.includes('s-maxage=86400')
        || (onVercel && cacheControl.includes('public') && !cacheControl.includes('no-store'));
      assert(
        response.status === 200
          && response.headers.get('content-type')?.includes('image/png')
          && cacheable
          && disposition.includes('devwrap-kentcdodds-rolling.png')
          && bytes.length >= 24
          && view.getUint32(16) === 1080
          && view.getUint32(20) === 1350,
        `status=${response.status}, size=${bytes.length}, cache=${cacheControl}, disposition=${disposition}`,
      );
      if (onVercel) {
        // The header only claims a shared cache is allowed; this proves one is
        // actually reusing the render instead of re-invoking Satori.
        const again = await fetch(url);
        const state = again.headers.get('x-vercel-cache');
        assert(state === 'HIT' || state === 'STALE', `share poster is not reused by the CDN: x-vercel-cache=${state}`);
      }
    }),
    check('share image error status matrix', async () => {
      const cases = [
        ['/api/share/github/nosuchuserzzzdevwrap', 404],
      ] as const;
      for (const [path, status] of cases) {
        const response = await fetch(new URL(path, baseUrl));
        assert(response.status === status, `${path}: ${response.status}, expected ${status}`);
      }
    }),
    check('story metadata', async () => {
      await goto('/w/github/kentcdodds');
      const metadata = await page?.evaluate<{ title: string; image: string; width: string; height: string; twitter: string }>(`(() => ({title:document.title,image:document.querySelector('meta[property="og:image"]')?.content||'',width:document.querySelector('meta[property="og:image:width"]')?.content||'',height:document.querySelector('meta[property="og:image:height"]')?.content||'',twitter:document.querySelector('meta[name="twitter:card"]')?.content||''}))()`);
      assert(metadata?.title.includes('Kent C. Dodds') && metadata.image.startsWith(baseUrl) && metadata.width === '1080' && metadata.height === '1350' && metadata.twitter === 'summary_large_image', JSON.stringify(metadata));
    }),
  ] },
];

async function cleanup(): Promise<void> {
  page?.close();
  if (browser && browser.exitCode === null) browser.kill('SIGTERM');
  if (profileDir) await rm(profileDir, { recursive: true, force: true });
}

try {
  await setupBrowser();
  for (const section of sections) {
    console.log(`\n${section.name}`);
    for (const item of section.checks) {
      checkCount += 1;
      try {
        await item.run();
        console.log(`PASS ${item.name} passed`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${item.name}: ${message}`);
        console.error(`FAIL ${item.name} ${message}`);
      }
    }
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  failures.push(message);
  console.error(`FAIL setup ${message}`);
} finally {
  await cleanup();
}

console.log(`\n${Math.max(0, checkCount - failures.length)}/${checkCount} checks passed`);
if (failures.length) process.exit(1);
console.log('ALL PASS');
