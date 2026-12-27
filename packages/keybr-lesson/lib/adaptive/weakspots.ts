import { type Keyboard } from "@keybr/keyboard";
import { type MistakeCounts } from "./counts.ts";
import { type Hand, handOf } from "./hands.ts";

/** How often something went wrong. */
type Odds = {
  readonly misses: number;
  readonly count: number;
};

export type WeakSpot = {
  /** Identifies the same weak spot between tests. */
  readonly id: string;
  /** How much practice it needs, comparable between all kinds. */
  readonly severity: number;
} & (
  | (Odds & {
      /** A letter is often missed. */
      readonly kind: "letter";
      readonly letter: string;
      /** The letter which is typed instead, if there is a clear one. */
      readonly instead: string | null;
    })
  | (Odds & {
      /** Two letters are typed in the reverse order. */
      readonly kind: "swap";
      readonly pair: string;
    })
  | (Odds & {
      /** A letter is often missed after one particular letter. */
      readonly kind: "pair";
      readonly pair: string;
    })
  | {
      /** A pair of letters is typed right, but slowly. */
      readonly kind: "slow";
      readonly pair: string;
      /** How many times slower it is than a typical pair. */
      readonly ratio: number;
    }
  | (Odds & {
      /** Shift is pressed with the same hand as the character. */
      readonly kind: "wrongShift";
      /** The hand which types the characters. */
      readonly hand: Hand;
      readonly chars: readonly string[];
    })
  | (Odds & {
      /** Shift is pressed too late or released too early. */
      readonly kind: "missedShift";
      readonly chars: readonly string[];
    })
  | (Odds & {
      /** Shift is pressed too early or released too late. */
      readonly kind: "heldShift";
      readonly chars: readonly string[];
    })
);

export type WeakSpotKind = WeakSpot["kind"];

/** One mistake is enough to look into it, unless it has already faded. */
const minMisses = 0.9;
/** Assume this many average samples until there is enough evidence. */
const priorCount = 10;
const minTimedCount = 2.5;
const minSlowRatio = 1.4;
const minWrongShiftRate = 0.25;

/**
 * Finds what to practice next, the worst first.
 */
export function findWeakSpots(
  counts: MistakeCounts,
  keyboard: Keyboard,
  { shiftSide = true }: { readonly shiftSide?: boolean } = {},
): WeakSpot[] {
  const spots: WeakSpot[] = [];
  const average = averageMissRate(counts);

  // Pull the rates of rarely typed keys towards the average, so one
  // unlucky mistake does not look worse than a real habit.
  const rate = ({ misses, count }: Odds): number =>
    (misses + average * priorCount) / (count + priorCount);

  const weakLetters = new Set<string>();
  for (const [letter, { count, misses, mixups }] of counts.letters) {
    const severity = rate({ misses, count });
    if (misses >= minMisses && severity > average) {
      weakLetters.add(letter);
      spots.push({
        kind: "letter",
        id: `letter:${letter}`,
        severity,
        letter,
        instead: findInstead(mixups, misses),
        misses,
        count,
      });
    }
  }

  const typicalTime = findTypicalTime(counts);
  for (const [pair, item] of counts.pairs) {
    const { count, misses, swaps, time, timed } = item;
    const [, second] = [...pair];
    if (swaps >= minMisses) {
      spots.push({
        kind: "swap",
        id: `swap:${pair}`,
        severity: rate({ misses: swaps, count }),
        pair,
        misses: swaps,
        count,
      });
    } else if (
      // A single miss is already explained by the letter alone.
      misses >= 1.5 &&
      !weakLetters.has(second) &&
      rate(item) > average
    ) {
      spots.push({
        kind: "pair",
        id: `pair:${pair}`,
        severity: rate(item),
        pair,
        misses,
        count,
      });
    } else if (timed >= minTimedCount && typicalTime > 0) {
      const ratio = time / timed / typicalTime;
      if (ratio >= minSlowRatio) {
        spots.push({
          kind: "slow",
          id: `slow:${pair}`,
          // Typing a pair twice as slow is as bad as missing it 1 in 10 times.
          severity: Math.min(0.2, (ratio - 1) * 0.1),
          pair,
          ratio,
        });
      }
    }
  }

  spots.push(...findShiftSpots(counts, keyboard, shiftSide, rate));

  return spots.sort(
    (a, b) => b.severity - a.severity || (a.id < b.id ? -1 : +1),
  );
}

function findShiftSpots(
  { shifts }: MistakeCounts,
  keyboard: Keyboard,
  shiftSide: boolean,
  rate: (odds: Odds) => number,
): WeakSpot[] {
  const spots: WeakSpot[] = [];
  const items = [...shifts].map(([char, item]) => ({
    char,
    hand: handOf(keyboard, char.codePointAt(0)!),
    ...item,
  }));
  type Item = (typeof items)[number];

  const sum = (
    list: readonly Item[],
    missesOf: (item: Item) => number,
    countOf: (item: Item) => number,
  ) => ({
    misses: list.reduce((acc, item) => acc + missesOf(item), 0),
    count: list.reduce((acc, item) => acc + countOf(item), 0),
    chars: list
      .filter((item) => missesOf(item) >= 0.5)
      .sort((a, b) => missesOf(b) - missesOf(a) || (a.char < b.char ? -1 : +1))
      .map(({ char }) => char),
  });

  if (shiftSide) {
    for (const hand of ["left", "right"] as const) {
      const total = sum(
        items.filter((item) => item.hand === hand),
        ({ wrongSide }) => wrongSide,
        ({ sided }) => sided,
      );
      if (
        total.misses >= 1.5 &&
        total.misses / total.count >= minWrongShiftRate
      ) {
        spots.push({
          kind: "wrongShift",
          id: `wrongShift:${hand}`,
          // It is a bad habit but the text comes out right, so it must not
          // push the real mistakes out.
          severity: 0.3 * rate(total),
          hand,
          ...total,
        });
      }
    }
  }

  for (const [kind, missesOf] of [
    ["missedShift", ({ missed }: Item) => missed],
    ["heldShift", ({ held }: Item) => held],
  ] as const) {
    const total = sum(items, missesOf, ({ count }) => count);
    if (total.misses >= minMisses) {
      spots.push({ kind, id: kind, severity: rate(total), ...total });
    }
  }

  return spots;
}

/**
 * Restores a weak spot which is not weak anymore, to check that it is
 * still so.
 */
export function restoreWeakSpot(id: string): WeakSpot | null {
  const [kind, subject = ""] = id.split(/:(.*)/su);
  const odds = { id, severity: 0, misses: 0, count: 0 } as const;
  switch (kind) {
    case "letter":
      return { ...odds, kind, letter: subject, instead: null };
    case "swap":
    case "pair":
      return { ...odds, kind, pair: subject };
    case "slow":
      return { id, severity: 0, kind, pair: subject, ratio: 1 };
    case "wrongShift":
      return subject === "left" || subject === "right"
        ? { ...odds, kind, hand: subject, chars: [] }
        : null;
    case "missedShift":
    case "heldShift":
      return { ...odds, kind, chars: [] };
    default:
      return null;
  }
}

function averageMissRate({ letters }: MistakeCounts): number {
  let count = 0;
  let misses = 0;
  for (const item of letters.values()) {
    count += item.count;
    misses += item.misses;
  }
  return Math.min(0.1, Math.max(0.01, count > 0 ? misses / count : 0));
}

/** The median time of all pairs, it is not affected by a few slow ones. */
function findTypicalTime({ pairs }: MistakeCounts): number {
  const times = [...pairs.values()]
    .filter(({ timed }) => timed > 0)
    .map(({ time, timed }) => time / timed)
    .sort((a, b) => a - b);
  return times.length >= 10 ? times[times.length >> 1] : 0;
}

function findInstead(
  mixups: Readonly<Record<string, number>>,
  misses: number,
): string | null {
  const [best] = Object.entries(mixups).sort(([, a], [, b]) => b - a);
  return best != null && best[1] >= misses / 2 ? best[0] : null;
}
