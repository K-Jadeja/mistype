/** How often a letter was typed, and which letters were typed instead. */
export type LetterCount = {
  count: number;
  misses: number;
  mixups: Record<string, number>;
};

/** How often two adjacent letters were typed, and how fast. */
export type PairCount = {
  count: number;
  misses: number;
  /** How many times the two letters were typed in the reverse order. */
  swaps: number;
  /** The total time to type the second letter, in milliseconds. */
  time: number;
  /** How many samples are included in the total time. */
  timed: number;
};

/** How often a character which needs the Shift key was typed. */
export type ShiftCount = {
  count: number;
  /** How many times the character was typed without Shift. */
  missed: number;
  /** How many times Shift was still down on an adjacent character. */
  held: number;
  /** How many times we could tell which of the two Shift keys was used. */
  sided: number;
  /** How many times Shift was pressed with the same hand as the character. */
  wrongSide: number;
};

export type MistakeCounts = {
  readonly letters: Map<string, LetterCount>;
  readonly pairs: Map<string, PairCount>;
  readonly shifts: Map<string, ShiftCount>;
};

export function newCounts(): MistakeCounts {
  return { letters: new Map(), pairs: new Map(), shifts: new Map() };
}

export function newLetterCount(): LetterCount {
  return { count: 0, misses: 0, mixups: {} };
}

export function newPairCount(): PairCount {
  return { count: 0, misses: 0, swaps: 0, time: 0, timed: 0 };
}

export function newShiftCount(): ShiftCount {
  return { count: 0, missed: 0, held: 0, sided: 0, wrongSide: 0 };
}

export function getOrAdd<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  let value = map.get(key);
  if (value == null) {
    map.set(key, (value = make()));
  }
  return value;
}
