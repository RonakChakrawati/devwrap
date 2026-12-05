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

/**
 * How many of `count` cards land in accent slot `slot` (0-based). Accents cycle
 * every five, so a 10-card story owns two of each and a 9-card story owns one of
 * the last slot. Deriving it keeps the assertion true after a card is dropped.
 */
function accentCount(slot: number, count: number): number {
  return Math.floor((count - slot + 4) / 5);
}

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
  check('landing form and default year', async () => {
    await goto('/');
    const data = await page?.evaluate<{ handle: boolean; year: boolean; value: number; current: number; width: number; inner: number }>(`(() => ({handle:!!document.querySelector('[name="handle"]'),year:!!document.querySelector('[name="year"]'),value:Number(document.querySelector('[name="year"]')?.value),current:new Date().getUTCFullYear(),width:document.documentElement.scrollWidth,inner:innerWidth}))()`);
    assert(data?.handle && data.year && data.value === data.current - 1 && data.width <= data.inner, JSON.stringify(data));
  }),
  check('landing blocks an out-of-range year before navigating', async () => {
    await goto('/');
    const data = await page?.evaluate<{ underflow: boolean; url: string }>(`(() => { const y=document.querySelector('[name="year"]'); if(y) y.value='1999'; document.querySelector('form')?.requestSubmit(); return {underflow:!!(y&&y.validity&&y.validity.rangeUnderflow),url:location.pathname+location.search}; })()`);
    assert(data?.underflow === true && data.url === '/', JSON.stringify(data));
  }),
  check('landing rejects invalid handle', async () => {
    await goto('/');
    await page?.evaluate(`(() => { const h=document.querySelector('[name="handle"]'); const y=document.querySelector('[name="year"]'); if(h) h.value='no_such_user'; if(y) y.value=String(new Date().getUTCFullYear()-1); document.querySelector('form')?.requestSubmit(); return true; })()`);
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
  check('2007 closed fixture story structure and navigation', async () => {
    await goto('/w/2007/github/torvalds');
    const result = await page?.evaluate<{ labels: string[]; count: number; heights: number[]; width: number; inner: number; snap: string; progress: number }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const scroller=document.querySelector('[data-story-scroller]'); return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),count:cards.length,heights:cards.map(c=>c.getBoundingClientRect().height),width:document.documentElement.scrollWidth,inner:innerWidth,snap:getComputedStyle(scroller).scrollSnapType,progress:document.querySelectorAll('[data-progress-segment]').length}; })()`);
    const expected = ['First activity', 'Dev status', 'Total contributions', 'Your rhythm', 'Longest streak', 'Top languages', 'Top repos', 'Your week', 'Share'];
    assert(JSON.stringify(result?.labels) === JSON.stringify(expected), JSON.stringify(result?.labels));
    assert(result?.count === 9 && result.labels.every((label) => label !== 'Beyond commits'), 'Card count or Beyond omission is wrong');
    assert(result.heights.every((height) => height === 844) && result.width <= result.inner && result.snap.includes('mandatory') && result.progress === result.count, JSON.stringify(result));
    await waitForActive(0);
    await tapForward();
    await waitForActive(1);
    await pressKey('ArrowLeft');
    await waitForActive(0);
  }),
];

const kentChecks: Check[] = [
  check('2025 fixture card rhythm and share content', async () => {
    await goto('/w/2025/github/kentcdodds');
    const data = await page?.evaluate<{ labels: string[]; accents: string[]; inversions: string[]; registers: string[]; shareText: string; href: string; download: string }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const share=cards[cards.length-1]; const link=share?.querySelector('a'); return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),accents:cards.map(c=>c.getAttribute('data-accent')||''),inversions:cards.map(c=>c.getAttribute('data-invert')||''),registers:cards.map(c=>c.getAttribute('data-register')||''),shareText:share?.innerText||'',href:link?.getAttribute('href')||'',download:link?.getAttribute('download')||''}; })()`);
    assert(data?.labels.length === 10 && data.labels[9] === 'Share', JSON.stringify(data?.labels));
    for (let slot = 0; slot < 5; slot++) {
      const expected = accentCount(slot, 10);
      const actual = data.accents.filter((accent) => accent === String(slot + 1)).length;
      assert(actual === expected, `accent-${slot + 1}: ${actual} cards, expected ${expected}`);
    }
    assert(data.inversions[3] === 'true' && data.inversions[7] === 'true' && data.inversions.filter((value) => value === 'true').length === 2, JSON.stringify(data.inversions));
    assert(data.registers.every((register, index) => register === (index % 4 === 3 ? 'ink' : 'colour')), JSON.stringify(data.registers));
    const shareText = data.shareText.toLowerCase();
    assert(['2025', 'That is the year. Take it with you.', 'kentcdodds', '5,047'].every((text) => shareText.includes(text.toLowerCase())), 'share card copy or identity missing');
    assert(data.href === '/api/share/github/kentcdodds?year=2025' && data.download === 'devwrap-kentcdodds-2025.png', JSON.stringify(data));

    // The share link lives on the last card, so bring it into view before any
    // geometry or hit-testing: a rect measured off-screen proves nothing.
    await page?.evaluate(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; cards[cards.length-1]?.scrollIntoView({block:'start'}); return true; })()`);
    await waitForActive(9);
    const geometry = await page?.evaluate<{ z: string; inside: boolean; overlayHit: boolean }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const link=cards[cards.length-1]?.querySelector('a'); const rect=link?.getBoundingClientRect(); const x=rect?rect.left+rect.width/2:0,y=rect?rect.top+rect.height/2:0; return {z:link?getComputedStyle(link).zIndex:'',inside:!!rect&&rect.left>=0&&rect.top>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight,overlayHit:!!link&&document.elementFromPoint(x,y)===link}; })()`);
    assert(geometry?.z === '20' && geometry.inside && geometry.overlayHit, JSON.stringify(geometry));
  }),
  check('every card keeps figure and body text legible on its own ground', async () => {
    await goto('/w/2025/github/kentcdodds');
    const cards = await page?.evaluate<{ index: number; register: string; accent: string; figure: number; body: number; meta: number }[]>(`(() => {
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
      const contrast = (a, b) => { const la = luminance(a), lb = luminance(b); return (Math.max(la,lb)+0.05)/(Math.min(la,lb)+0.05); };
      return [...document.querySelectorAll('section[aria-label]')].map((card, index) => {
        const surface = card.querySelector('[data-card-surface]');
        if (!surface) return { index, register: '', accent: '', figure: 0, body: 0, meta: 0 };
        const probe = document.createElement('span');
        surface.appendChild(probe);
        probe.style.color = 'var(--card-figure)';
        const figure = parse(getComputedStyle(probe).color);
        probe.style.color = 'var(--card-dim)';
        const dim = parse(getComputedStyle(probe).color);
        probe.remove();
        const ground = parse(getComputedStyle(surface).backgroundColor);
        const ink = parse(getComputedStyle(surface).color);
        const resolvedDim = dim && ground && dim.a < 1 ? composite(dim, ground) : dim;
        return {
          index,
          register: card.getAttribute('data-register') || '',
          accent: getComputedStyle(surface).getPropertyValue('--card-accent').trim(),
          figure: figure && ground ? contrast(figure, ground) : 0,
          body: ink && ground ? contrast(ink, ground) : 0,
          meta: resolvedDim && ground ? contrast(resolvedDim, ground) : 0,
        };
      });
    })()`);
    assert(cards !== undefined && cards.length === 10, `expected 10 cards, saw ${cards?.length ?? 0}`);
    for (const card of cards) {
      assert(card.figure >= 3, `card ${card.index} (${card.register} ${card.accent}) figure contrast ${card.figure.toFixed(2)} < 3`);
      assert(card.body >= 4.5, `card ${card.index} (${card.register} ${card.accent}) body contrast ${card.body.toFixed(2)} < 4.5`);
      assert(card.meta >= 4.5, `card ${card.index} (${card.register} ${card.accent}) meta contrast ${card.meta.toFixed(2)} < 4.5`);
    }
  }),
  check('reduced motion disables snap and preserves final numeral', async () => {
    await page?.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await goto('/w/2025/github/kentcdodds');
    await new Promise((resolve) => setTimeout(resolve, 250));
    const data = await page?.evaluate<{ snap: string; number: string }>(`(() => ({snap:getComputedStyle(document.querySelector('[data-story-scroller]')||document.querySelector('main')).scrollSnapType,number:document.querySelector('[data-count-value]')?.textContent||document.querySelector('section[aria-label*="Total contributions"]')?.innerText.match(/[\d,]+/)?.[0]||''}))()`);
    assert(data?.snap === 'none' && data.number === '5,047', JSON.stringify(data));
    await page?.send('Emulation.setEmulatedMedia', { features: [] });
  }),
  check('phone card stays full-bleed so the bounded desktop surface cannot leak down', async () => {
    // The laptop card is a bounded 360x640 portrait. On a phone the same markup
    // must still fill the viewport: this is the guard that keeps the desktop
    // tokens from shrinking the layout the phone design was approved on.
    await goto('/w/2025/github/kentcdodds');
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
      await goto('/w/2025/github/kentcdodds');
      const found = await page?.evaluate<boolean>(`(() => { const card=[...document.querySelectorAll('section[aria-label]')].find((c)=>(c.getAttribute('aria-label')||'').startsWith('Total contributions')); if(!card) return false; card.scrollIntoView({block:'start'}); return true; })()`);
      assert(found === true, 'Total contributions card not found at 1440');
      await new Promise((resolve) => setTimeout(resolve, 250));
      const data = await page?.evaluate<{ surfaceWidth: number; surfaceHeight: number; surfaceOffset: number; verticalGap: number; heightError: number; headerGap: number; shellOffset: number; fontSize: number; bandGap: number | null; meterOffset: number | null; meterWidthDiff: number | null; meterGap: number | null; meterBackground: string | null; scrollWidth: number; inner: number } | null>(`(() => {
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
      // 5,047 is five glyphs; 27cqi of the 312px content column is ~84px. The band
      // keeps the figure dominant without crowding the sentence beneath it.
      assert(data.fontSize >= 78 && data.fontSize <= 96, `numeral ${data.fontSize.toFixed(1)}px is outside the 78-96px band`);
      assert(data.bandGap !== null && data.bandGap <= 4, `band ${data.bandGap?.toFixed(1) ?? 'missing'}px from the card bottom`);
      // A meter floating at the top of the window would read as stray chrome; it
      // belongs in the gutter above the card, with no translucent plate on the field.
      assert(data.meterOffset !== null && data.meterOffset <= 1, `progress meter off the card edge by ${data.meterOffset?.toFixed(1) ?? 'n/a'}px`);
      assert(data.meterWidthDiff !== null && data.meterWidthDiff <= 1, `progress meter ${data.meterWidthDiff?.toFixed(1) ?? 'n/a'}px off the card width`);
      assert(data.meterGap !== null && data.meterGap >= 10 && data.meterGap <= 20, `progress meter sits ${data.meterGap ?? 'n/a'}px above the card`);
      assert(data.meterBackground === 'rgba(0, 0, 0, 0)', `progress meter has a plate on the field: ${data.meterBackground ?? 'n/a'}`);
      assert(data.scrollWidth <= data.inner, `horizontal overflow ${data.scrollWidth} > ${data.inner}`);
    } finally {
      await page?.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    }
  }),
  check('1366x660 laptop: no card content reaches the header or the calendar band', async () => {
    // The card shrinks with viewport height, so a short laptop window is where a
    // fixed-pixel interior used to overrun the header and the band. Every card is
    // probed here: the densest one (rhythm) collides first, but nothing may touch
    // either edge at any size.
    await page?.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 660, deviceScaleFactor: 1, mobile: false });
    try {
      await goto('/w/2025/github/kentcdodds');
      const rows = await page?.evaluate<Array<{ label: string; width: number; height: number; headerClearance: number; bandClearance: number; overflow: number }> | null>(`(() => {
        const cards=[...document.querySelectorAll('section[aria-label]')];
        if(cards.length===0) return null;
        const rows=[];
        for(const card of cards){
          const surface=card.querySelector('[data-card-surface]');
          const header=card.querySelector('header');
          if(!surface||!header) return null;
          const area=header.nextElementSibling;
          const content=area?area.firstElementChild:null;
          if(!content) return null;
          const sr=surface.getBoundingClientRect();
          const hr=header.getBoundingClientRect();
          const cr=content.getBoundingClientRect();
          const band=card.querySelector('aside');
          const bandTop=band?band.getBoundingClientRect().top:sr.bottom;
          rows.push({
            label:(card.getAttribute('aria-label')||'').split(', card')[0],
            width:Math.round(sr.width),
            height:Math.round(sr.height),
            headerClearance:Math.round(cr.top-hr.bottom),
            bandClearance:Math.round(bandTop-cr.bottom),
            overflow:document.documentElement.scrollWidth-innerWidth,
          });
        }
        return rows;
      })()`);
      assert(Array.isArray(rows) && rows.length === 10, `probed ${rows?.length ?? 0} cards, expected 10`);
      const expectedHeight = Math.min(660 - 96, 640);
      for (const row of rows) {
        assert(row.headerClearance >= 2, `${row.label}: content sits ${row.headerClearance}px from the header on a 660px-tall window`);
        assert(row.bandClearance >= 2, `${row.label}: content sits ${row.bandClearance}px from the card bottom`);
        assert(Math.abs(row.height - expectedHeight) <= 2, `${row.label}: card is ${row.height}px tall, expected ${expectedHeight}`);
        assert(Math.abs(row.width / row.height - 0.5625) <= 0.01, `${row.label}: card ${row.width}x${row.height} is not 9:16`);
        assert(row.overflow <= 0, `${row.label}: horizontal overflow ${row.overflow}px`);
      }
    } finally {
      await page?.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    }
  }),
];

const sections: Section[] = [
  { name: 'Landing', checks: landingChecks },
  { name: '2007 fixture', checks: closedChecks },
  { name: '2025 fixture', checks: kentChecks },
  { name: 'Desktop', checks: desktopChecks },
  { name: 'Share image and metadata', checks: [
    check('share image response and PNG dimensions', async () => {
      const response = await fetch(new URL('/api/share/github/kentcdodds?year=2025', baseUrl));
      const bytes = new Uint8Array(await response.arrayBuffer());
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const disposition = response.headers.get('content-disposition') ?? '';
      assert(response.status === 200 && response.headers.get('content-type')?.includes('image/png') && response.headers.get('cache-control')?.includes('s-maxage=86400') && disposition.includes('devwrap-kentcdodds-2025.png') && bytes.length >= 24 && view.getUint32(16) === 1080 && view.getUint32(20) === 1350, `status=${response.status}, size=${bytes.length}, disposition=${disposition}`);
    }),
    check('share image error status matrix', async () => {
      const cases = [
        ['/api/share/github/nosuchuserzzzdevwrap?year=2025', 404],
        ['/api/share/github/kentcdodds?year=2005', 422],
        ['/api/share/github/kentcdodds', 400],
        ['/api/share/github/kentcdodds?year=ab', 400],
        ['/api/share/github/kentcdodds?year=1999', 400],
      ] as const;
      for (const [path, status] of cases) {
        const response = await fetch(new URL(path, baseUrl));
        assert(response.status === status, `${path}: ${response.status}, expected ${status}`);
      }
    }),
    check('story metadata', async () => {
      await goto('/w/2025/github/kentcdodds');
      const metadata = await page?.evaluate<{ title: string; image: string; width: string; height: string; twitter: string }>(`(() => ({title:document.title,image:document.querySelector('meta[property="og:image"]')?.content||'',width:document.querySelector('meta[property="og:image:width"]')?.content||'',height:document.querySelector('meta[property="og:image:height"]')?.content||'',twitter:document.querySelector('meta[name="twitter:card"]')?.content||''}))()`);
      assert(metadata?.title.includes('Kent C. Dodds') && metadata.title.includes('2025') && metadata.image.startsWith(baseUrl) && metadata.width === '1080' && metadata.height === '1350' && metadata.twitter === 'summary_large_image', JSON.stringify(metadata));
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
