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
    const result = response.result?.result as { value?: T; description?: string } | undefined;
    if (!result || !('value' in result)) throw new Error(result?.description ?? 'CDP evaluation returned no value');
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
  check('landing rejects invalid year', async () => {
    await goto('/');
    await page?.evaluate(`(() => { const h=document.querySelector('[name="handle"]'); const y=document.querySelector('[name="year"]'); if(h) h.value='torvalds'; if(y) y.value='1999'; document.querySelector('form')?.requestSubmit(); })()`);
    await waitForLocation('/?error=year');
  }),
  check('landing rejects invalid handle', async () => {
    await goto('/');
    await page?.evaluate(`(() => { const h=document.querySelector('[name="handle"]'); const y=document.querySelector('[name="year"]'); if(h) h.value='no_such_user'; if(y) y.value=String(new Date().getUTCFullYear()-1); document.querySelector('form')?.requestSubmit(); })()`);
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

const closedChecks: Check[] = [
  check('2007 closed fixture story structure and navigation', async () => {
    await goto('/w/2007/github/torvalds');
    const result = await page?.evaluate<{ labels: string[]; count: number; heights: number[]; width: number; inner: number; snap: string; progress: number }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const scroller=document.querySelector('[data-story-scroller]')||document.querySelector('main'); return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),count:cards.length,heights:cards.map(c=>c.getBoundingClientRect().height),width:document.documentElement.scrollWidth,inner:innerWidth,snap:getComputedStyle(scroller).scrollSnapType,progress:document.querySelectorAll('[data-progress-segment]').length}; })()`);
    const expected = ['First activity', 'Dev status', 'Total contributions', 'Your rhythm', 'Longest streak', 'Top languages', 'Top repos', 'Your week', 'Share'];
    assert(JSON.stringify(result?.labels) === JSON.stringify(expected), JSON.stringify(result?.labels));
    assert(result?.count === 9 && result.labels.every((label) => label !== 'Beyond commits'), 'Card count or Beyond omission is wrong');
    assert(result.heights.every((height) => height === 844) && result.width <= result.inner && result.snap.includes('mandatory') && result.progress === result.count, JSON.stringify(result));
    await page?.evaluate(`(() => { const r=document.querySelector('section[aria-label]')?.getBoundingClientRect(); if(r) document.elementFromPoint(r.right-4,r.top+r.height/2)?.dispatchEvent(new MouseEvent('click',{bubbles:true})); })()`);
    await page?.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))`);
  }),
];

const kentChecks: Check[] = [
  check('2025 fixture card rhythm and share content', async () => {
    await goto('/w/2025/github/kentcdodds');
    const data = await page?.evaluate<{ labels: string[]; accents: string[]; inversions: string[]; shareText: string; href: string; download: string; z: string; inside: boolean; overlayHit: boolean }>(`(() => { const cards=[...document.querySelectorAll('section[aria-label]')]; const share=cards[cards.length-1]; const link=share?.querySelector('a'); const rect=link?.getBoundingClientRect(); const x=rect?rect.left+rect.width/2:0,y=rect?rect.top+rect.height/2:0; return {labels:cards.map(c=>c.getAttribute('aria-label')?.split(', card')[0]||''),accents:cards.map(c=>getComputedStyle(c).getPropertyValue('--card-accent').trim()),inversions:cards.map(c=>c.getAttribute('data-invert')||''),shareText:share?.innerText||'',href:link?.getAttribute('href')||'',download:link?.getAttribute('download')||'',z:link?getComputedStyle(link).zIndex:'',inside:!!rect&&rect.left>=0&&rect.top>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight,overlayHit:!!link&&document.elementFromPoint(x,y)===link}; })()`);
    assert(data?.labels.length === 10 && data.labels[9] === 'Share', JSON.stringify(data?.labels));
    for (let i = 1; i <= 5; i++) assert(data.accents.filter((accent) => accent === `var(--accent-${i})`).length === 4, `accent-${i} count mismatch`);
    assert(data.inversions[3] === 'true' && data.inversions[7] === 'true', JSON.stringify(data.inversions));
    assert(['2025', 'That is the year. Take it with you.', 'kentcdodds', '5,047'].every((text) => data.shareText.includes(text)), 'share card copy or identity missing');
    assert(data.href === '/api/share/github/kentcdodds?year=2025' && data.download === 'devwrap-kentcdodds-2025.png' && data.z === '20' && data.inside && data.overlayHit, JSON.stringify(data));
  }),
  check('reduced motion disables snap and preserves final numeral', async () => {
    await page?.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await goto('/w/2025/github/kentcdodds');
    await new Promise((resolve) => setTimeout(resolve, 250));
    const data = await page?.evaluate<{ snap: string; number: string }>(`(() => ({snap:getComputedStyle(document.querySelector('[data-story-scroller]')||document.querySelector('main')).scrollSnapType,number:document.querySelector('[data-count-value]')?.textContent||document.querySelector('section[aria-label*="Total contributions"]')?.innerText.match(/[\d,]+/)?.[0]||''}))()`);
    assert(data?.snap === 'none' && data.number === '5,047', JSON.stringify(data));
    await page?.send('Emulation.setEmulatedMedia', { features: [] });
  }),
];

const sections: Section[] = [
  { name: 'Landing', checks: landingChecks },
  { name: '2007 fixture', checks: closedChecks },
  { name: '2025 fixture', checks: kentChecks },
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
