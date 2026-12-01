import { describe, expect, it } from 'vitest';

import {
  indexAt,
  randomIndex,
  segmentColor,
  stopRotation,
  TURNS,
  wheelLabels,
} from '@/features/wheel/wheel';

describe('member wheel geometry', () => {
  it('stops every segment under the pointer, after at least the full turns', () => {
    for (const count of [1, 2, 3, 7, 12]) {
      for (let index = 0; index < count; index++) {
        for (const from of [0, 123.4, -50, 7200]) {
          for (const offset of [0.15, 0.5, 0.85]) {
            const rotation = stopRotation(from, index, count, offset);
            expect(indexAt(rotation, count)).toBe(index);
            expect(rotation - from).toBeGreaterThanOrEqual(TURNS * 360);
            expect(rotation - from).toBeLessThan((TURNS + 1) * 360);
          }
        }
      }
    }
  });

  it('maps the random integer onto every index evenly', () => {
    expect(randomIndex(4, () => 0)).toBe(0);
    expect(randomIndex(4, () => 5)).toBe(1);
    expect(randomIndex(4, () => 2 ** 32 - 1)).toBe(3);
    expect(randomIndex(1, () => 2 ** 32 - 1)).toBe(0);
  });

  it('redraws values that would favour the lowest indexes', () => {
    // 2^32 = 3 × 1431655765 + 1: the single value 2^32 − 1 is left over.
    const draws = [2 ** 32 - 1, 7];
    expect(randomIndex(3, () => draws.shift()!)).toBe(1);
    expect(draws).toEqual([]);
  });

  it('draws indexes in range from the cryptographic generator', () => {
    for (let i = 0; i < 200; i++) {
      const index = randomIndex(3);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(3);
    }
  });

  it('never gives neighbouring segments the same colour', () => {
    for (let count = 2; count <= 20; count++) {
      const colors = Array.from({ length: count }, (_, i) => segmentColor(i, count));
      colors.forEach((color, i) => expect(color).not.toBe(colors[(i + 1) % count]));
    }
  });

  it('labels segments with the first name, and the surname initial when it is shared', () => {
    expect(wheelLabels(['Marco Bianchi', 'Sara Lombardi'])).toEqual([
      { name: 'Marco', initial: '' },
      { name: 'Sara', initial: '' },
    ]);
    expect(wheelLabels(['Marco Bianchi', 'Marco rossi', 'Sara Lombardi'])).toEqual([
      { name: 'Marco', initial: 'B.' },
      { name: 'Marco', initial: 'R.' },
      { name: 'Sara', initial: '' },
    ]);
    // The last word gives the initial; a one-word name has none.
    expect(wheelLabels(['Anna Maria De Luca', 'Anna', ' Anna  Ölund '])).toEqual([
      { name: 'Anna', initial: 'L.' },
      { name: 'Anna', initial: '' },
      { name: 'Anna', initial: 'Ö.' },
    ]);
  });
});
