import {
  getOrAdd,
  type MistakeCounts,
  newCounts,
  newLetterCount,
  newPairCount,
  newShiftCount,
} from "./counts.ts";

/**
 * After this many new samples, the old samples have half of their weight.
 * So the recent mistakes count more, and the fixed ones fade out. A rare
 * letter does not fade out only because it was not seen for a while.
 */
const halfLife = { letters: 50, pairs: 25, shifts: 15 } as const;

const maxCheckIns = 100;
const maxPracticed = 50;

/** The result of a test which was not aimed at any mistakes. */
export type CheckIn = {
  readonly timeStamp: number;
  /** Speed in characters per minute. */
  readonly speed: number;
  readonly accuracy: number;
};

/** Everything that we remember about the mistakes of a user. */
export class MistakeProfile {
  static readonly empty = new MistakeProfile({
    counts: newCounts(),
    tests: 0,
    practiced: new Map(),
    checkIns: [],
  });

  readonly counts: MistakeCounts;
  /** The number of completed adaptive tests. */
  readonly tests: number;
  /** The last test in which each weak spot was practiced. */
  readonly practiced: ReadonlyMap<string, number>;
  readonly checkIns: readonly CheckIn[];

  constructor({
    counts,
    tests,
    practiced,
    checkIns,
  }: Pick<MistakeProfile, "counts" | "tests" | "practiced" | "checkIns">) {
    this.counts = counts;
    this.tests = tests;
    this.practiced = practiced;
    this.checkIns = checkIns;
  }

  /** Remembers the mistakes made in any kind of lesson. */
  addCounts(counts: MistakeCounts): MistakeProfile {
    return new MistakeProfile({ ...this, counts: merge(this.counts, counts) });
  }

  /** Remembers the mistakes made before all the others. */
  addOlderCounts(list: readonly MistakeCounts[]): MistakeProfile {
    const { counts } = list.reduce(
      (profile, counts) => profile.addCounts(counts),
      MistakeProfile.empty,
    );
    return new MistakeProfile({ ...this, counts: merge(counts, this.counts) });
  }

  /** Remembers that an adaptive test was completed. */
  addTest(
    practiced: readonly string[],
    checkIn: CheckIn | null = null,
  ): MistakeProfile {
    const tests = this.tests + 1;
    const map = new Map(this.practiced);
    for (const id of practiced) {
      map.delete(id); // Keep the most recent items last.
      map.set(id, tests);
    }
    return new MistakeProfile({
      counts: this.counts,
      tests,
      practiced: new Map([...map].slice(-maxPracticed)),
      checkIns:
        checkIn != null
          ? [...this.checkIns, checkIn].slice(-maxCheckIns)
          : this.checkIns,
    });
  }

  toJSON(): unknown {
    const { letters, pairs, shifts } = this.counts;
    return {
      version: 1,
      letters: Object.fromEntries(
        [...letters].map(([key, { count, misses, mixups }]) => [
          key,
          [
            round(count),
            round(misses),
            Object.fromEntries(
              Object.entries(mixups).map(([k, v]) => [k, round(v)]),
            ),
          ],
        ]),
      ),
      pairs: Object.fromEntries(
        [...pairs].map(([key, { count, misses, swaps, time, timed }]) => [
          key,
          [count, misses, swaps, time, timed].map(round),
        ]),
      ),
      shifts: Object.fromEntries(
        [...shifts].map(([key, { count, missed, held, sided, wrongSide }]) => [
          key,
          [count, missed, held, sided, wrongSide].map(round),
        ]),
      ),
      tests: this.tests,
      practiced: Object.fromEntries(this.practiced),
      checkIns: this.checkIns.map(({ timeStamp, speed, accuracy }) => [
        timeStamp,
        round(speed),
        round(accuracy),
      ]),
    };
  }

  /** Reads a stored profile, ignores anything that is not valid. */
  static fromJSON(json: unknown): MistakeProfile {
    if (!isRecord(json) || json["version"] !== 1) {
      return MistakeProfile.empty;
    }
    const counts = newCounts();
    for (const [key, value] of entries(json["letters"])) {
      if (Array.isArray(value) && isNumbers(value.slice(0, 2), 2)) {
        const [count, misses, mixups] = value;
        counts.letters.set(key, {
          count,
          misses,
          mixups: Object.fromEntries(
            entries(mixups).filter(([, v]) => isNumber(v)),
          ) as Record<string, number>,
        });
      }
    }
    for (const [key, value] of entries(json["pairs"])) {
      if (isNumbers(value, 5)) {
        const [count, misses, swaps, time, timed] = value;
        counts.pairs.set(key, { count, misses, swaps, time, timed });
      }
    }
    for (const [key, value] of entries(json["shifts"])) {
      if (isNumbers(value, 5)) {
        const [count, missed, held, sided, wrongSide] = value;
        counts.shifts.set(key, { count, missed, held, sided, wrongSide });
      }
    }
    const { tests, checkIns } = json;
    return new MistakeProfile({
      counts,
      tests: isNumber(tests) ? Math.floor(tests) : 0,
      practiced: new Map(
        entries(json["practiced"]).filter((entry): entry is [string, number] =>
          isNumber(entry[1]),
        ),
      ),
      checkIns: (Array.isArray(checkIns) ? checkIns : [])
        .filter((value) => isNumbers(value, 3))
        .map(([timeStamp, speed, accuracy]) => ({
          timeStamp,
          speed,
          accuracy,
        })),
    });
  }
}

function merge(old: MistakeCounts, add: MistakeCounts): MistakeCounts {
  const { letters, pairs, shifts } = structuredClone(old);
  for (const [key, { count, misses, mixups }] of add.letters) {
    const item = getOrAdd(letters, key, newLetterCount);
    const f = fade(count, halfLife.letters);
    item.count = item.count * f + count;
    item.misses = item.misses * f + misses;
    for (const [k, v] of Object.entries(item.mixups)) {
      item.mixups[k] = v * f;
      if (item.mixups[k] < 0.05) {
        delete item.mixups[k];
      }
    }
    for (const [k, v] of Object.entries(mixups)) {
      item.mixups[k] = (item.mixups[k] ?? 0) + v;
    }
  }
  for (const [key, { count, misses, swaps, time, timed }] of add.pairs) {
    const item = getOrAdd(pairs, key, newPairCount);
    const f = fade(count, halfLife.pairs);
    item.count = item.count * f + count;
    item.misses = item.misses * f + misses;
    item.swaps = item.swaps * f + swaps;
    item.time = item.time * f + time;
    item.timed = item.timed * f + timed;
  }
  for (const [key, value] of add.shifts) {
    const { count, missed, held, sided, wrongSide } = value;
    const item = getOrAdd(shifts, key, newShiftCount);
    const f = fade(count, halfLife.shifts);
    item.count = item.count * f + count;
    item.missed = item.missed * f + missed;
    item.held = item.held * f + held;
    item.sided = item.sided * f + sided;
    item.wrongSide = item.wrongSide * f + wrongSide;
  }
  return { letters, pairs, shifts };
}

function fade(samples: number, halfLife: number): number {
  return Math.pow(0.5, samples / halfLife);
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function entries(value: unknown): [string, unknown][] {
  return isRecord(value) ? Object.entries(value) : [];
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isNumbers(value: unknown, length: number): value is number[] {
  return (
    Array.isArray(value) && value.length === length && value.every(isNumber)
  );
}
