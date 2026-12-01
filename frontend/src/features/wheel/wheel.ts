/**
 * Geometry of the member wheel (spec §7.3). Segment `i` of `count` spans
 * `[i, i + 1) × 360 / count` degrees clockwise from the pointer at the top;
 * the wheel turns clockwise by its rotation.
 */
import { AVATAR_COLORS } from '@/lib/avatar';

/** Full turns before the wheel stops. */
export const TURNS = 5;

/** A uniform random number in [0, 1), from the browser's cryptographic generator. */
export function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
}

/** A uniform random index in [0, count). */
export function randomIndex(count: number, random: () => number = secureRandom): number {
  return Math.min(count - 1, Math.floor(random() * count));
}

/**
 * The rotation that brings segment `index` under the pointer, at least `TURNS`
 * full turns after `from`. `offset` in [0, 1) is where the pointer lands
 * inside the segment (0.5: its middle).
 */
export function stopRotation(from: number, index: number, count: number, offset = 0.5): number {
  const target = -((index + offset) * 360) / count;
  const delta = (((target - from) % 360) + 360) % 360;
  return from + TURNS * 360 + delta;
}

/** The segment under the pointer at `rotation`. */
export function indexAt(rotation: number, count: number): number {
  const angle = ((-rotation % 360) + 360) % 360;
  return Math.floor((angle * count) / 360) % count;
}

/**
 * The avatar colour (1-based) of segment `index`: the colours repeat around
 * the wheel, and the last segment never takes the first one's colour.
 */
export function segmentColor(index: number, count: number): number {
  const color = (index % AVATAR_COLORS) + 1;
  return count > 1 && index === count - 1 && color === 1 ? 2 : color;
}
