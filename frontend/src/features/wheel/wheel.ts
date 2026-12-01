/**
 * Geometry of the member wheel (spec §7.3). Segment `i` of `count` spans
 * `[i, i + 1) × 360 / count` degrees clockwise from the pointer at the top;
 * the wheel turns clockwise by its rotation.
 */
import { firstName } from '@/features/meetings/firstName';
import { AVATAR_COLORS } from '@/lib/avatar';

/** A segment's label: a first name, and the surname initial ("B.") when it is needed. */
export interface WheelLabel {
  name: string;
  initial: string;
}

/**
 * The labels of the wheel's segments: each member's first name, plus the
 * initial of their last name when another member shares the first name
 * ("Marco B." and "Marco R."). A one-word name has no initial.
 */
export function wheelLabels(displayNames: string[]): WheelLabel[] {
  const names = displayNames.map(firstName);
  const seen = new Map<string, number>();
  for (const name of names) seen.set(name, (seen.get(name) ?? 0) + 1);
  return displayNames.map((displayName, i) => {
    const name = names[i]!;
    const words = displayName.trim().split(/\s+/);
    const last = words.length > 1 ? [...words[words.length - 1]!][0] : undefined;
    return { name, initial: seen.get(name)! > 1 && last ? `${last.toUpperCase()}.` : '' };
  });
}

/** Full turns before the wheel stops. */
export const TURNS = 5;

/** A uniform random 32-bit unsigned integer, from the browser's cryptographic generator. */
export function secureUint32(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

/**
 * A uniform random index in [0, count). Values from the top, incomplete run of
 * `count` are redrawn, so the modulo favours no index.
 */
export function randomIndex(count: number, randomUint32: () => number = secureUint32): number {
  const limit = 2 ** 32 - (2 ** 32 % count);
  for (;;) {
    const value = randomUint32();
    if (value < limit) return value % count;
  }
}

/**
 * The rotation that brings segment `index` under the pointer, at least `TURNS`
 * full turns after `from`. `offset` in [0, 1) is where the pointer lands
 * inside the segment (0.5: its middle).
 */
export function stopRotation(from: number, index: number, count: number, offset = 0.5): number {
  // codeql[js/biased-cryptographic-random] Geometry, not sampling: `index` is already uniform.
  const target = -((index + offset) * 360) / count;
  // codeql[js/biased-cryptographic-random] Normalises an angle; no randomness is drawn here.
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
