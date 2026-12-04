/**
 * Deterministic topographic contour geometry.
 *
 * Same (handle, year, cardIndex) always produces a byte-identical path, so a card
 * rendered on the server, hydrated on the client, and rasterised into the share
 * image all agree. No Math.random, no Date, no node:crypto — this module must run
 * in both the Node and browser runtimes.
 *
 * Geometry only: no colours. The caller applies stroke, opacity and width.
 */

type Point = { x: number; y: number };

const VIEW = 100;
const CENTER = VIEW / 2;
const POINTS_PER_RING = 14;
const DECIMALS = 10;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function xorshift32(seed: number): () => number {
  let state = seed === 0 ? 0x9e3779b9 : seed;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x100000000;
  };
}

function format(value: number): string {
  const rounded = Math.round(value * DECIMALS) / DECIMALS;
  return Object.is(rounded, -0) ? '0' : rounded.toString();
}

/** Closed Catmull-Rom spline through every point, emitted as cubic Beziers. */
function closedSpline(points: Point[]): string {
  const count = points.length;
  const at = (index: number): Point => points[((index % count) + count) % count] ?? { x: CENTER, y: CENTER };
  const first = at(0);
  let path = `M${format(first.x)} ${format(first.y)}`;

  for (let index = 0; index < count; index += 1) {
    const previous = at(index - 1);
    const current = at(index);
    const next = at(index + 1);
    const after = at(index + 2);
    const control1 = { x: current.x + (next.x - previous.x) / 6, y: current.y + (next.y - previous.y) / 6 };
    const control2 = { x: next.x - (after.x - current.x) / 6, y: next.y - (after.y - current.y) / 6 };
    path += `C${format(control1.x)} ${format(control1.y)} ${format(control2.x)} ${format(control2.y)} ${format(next.x)} ${format(next.y)}`;
  }

  return `${path}Z`;
}

export function contourPath(handle: string, year: number, cardIndex: number): string {
  const random = xorshift32(fnv1a(`${handle.toLowerCase()}|${year}|${cardIndex}`));
  const ringCount = 5 + Math.floor(random() * 3);
  const paths: string[] = [];

  for (let ringIndex = 0; ringIndex < ringCount; ringIndex += 1) {
    const baseRadius = 13 + (ringIndex / ringCount) * 33;
    const phase = random() * Math.PI * 2;
    const offset = { x: (random() - 0.5) * 10, y: (random() - 0.5) * 10 };
    const harmonics = [
      { frequency: 2, amplitude: 0.03 + random() * 0.05, phase: random() * Math.PI * 2 },
      { frequency: 3, amplitude: 0.02 + random() * 0.04, phase: random() * Math.PI * 2 },
      { frequency: 5, amplitude: 0.01 + random() * 0.02, phase: random() * Math.PI * 2 },
    ];

    const points: Point[] = [];
    for (let pointIndex = 0; pointIndex < POINTS_PER_RING; pointIndex += 1) {
      const angle = phase + (pointIndex / POINTS_PER_RING) * Math.PI * 2;
      let scale = 1;
      for (const harmonic of harmonics) {
        scale += Math.sin(angle * harmonic.frequency + harmonic.phase) * harmonic.amplitude;
      }
      const radius = baseRadius * scale;
      points.push({
        x: CENTER + offset.x + Math.cos(angle) * radius,
        y: CENTER + offset.y + Math.sin(angle) * radius,
      });
    }

    paths.push(closedSpline(points));
  }

  return paths.join('');
}
