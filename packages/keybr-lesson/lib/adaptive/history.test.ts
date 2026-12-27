import { test } from "node:test";
import { Layout } from "@keybr/keyboard";
import { Result, TextType } from "@keybr/result";
import { Histogram } from "@keybr/textinput";
import { deepEqual, equal, isTrue } from "rich-assert";
import { newCounts } from "./counts.ts";
import { addHistory, countMistakes } from "./history.ts";
import { MistakeProfile } from "./profile.ts";

function makeResult(
  timeStamp: number,
  samples: Record<string, [hitCount: number, missCount: number]>,
) {
  return new Result(
    Layout.EN_US,
    TextType.GENERATED,
    timeStamp,
    100,
    50000,
    0,
    new Histogram(
      Object.entries(samples).map(([char, [hitCount, missCount]]) => ({
        codePoint: char.codePointAt(0)!,
        hitCount,
        missCount,
        timeToType: 200,
      })),
    ),
  );
}

test("count the mistakes of a result", () => {
  const { letters, pairs, shifts } = countMistakes(
    makeResult(1, { "a": [10, 2], "é": [5, 1], " ": [9, 9], "A": [3, 3] }),
  );
  deepEqual(
    [...letters],
    [
      ["a", { count: 10, misses: 2, mixups: {} }],
      ["é", { count: 5, misses: 1, mixups: {} }],
    ],
  );
  equal(pairs.size, 0);
  equal(shifts.size, 0);
});

test("recent mistakes count more, whatever the order they are added", () => {
  const good = { a: [50, 0] } as const;
  const bad = { a: [50, 25] } as const;
  const missRate = (known: number, timeStamp: number, history: any) => {
    const counts = newCounts();
    counts.letters.set("a", { count: 50, misses: known, mixups: {} });
    const profile = addHistory(
      MistakeProfile.empty.addCounts(counts).addTest([]),
      [makeResult(timeStamp, history)],
      1000,
    );
    equal(profile.tests, 1);
    const { misses, count } = profile.counts.letters.get("a")!;
    return misses / count;
  };

  // Known: 0% missed. History: 50% missed.
  const older = missRate(0, 500, bad);
  const newer = missRate(0, 1500, bad);
  isTrue(older > 0.1 && older < 0.2, `older ${older}`);
  isTrue(newer > 0.3 && newer < 0.4, `newer ${newer}`);

  // Known: 50% missed. History: 0% missed.
  isTrue(missRate(25, 500, good) > 0.3);
  isTrue(missRate(25, 1500, good) < 0.2);
});

test("a long history does not take long", () => {
  const letters = Object.fromEntries(
    [..."abcdefghijklmnopqrstuvwxyz"].map((v) => [v, [10, 1]]),
  ) as Record<string, [number, number]>;
  const results = Array.from({ length: 20000 }, (_, i) =>
    makeResult(i, letters),
  );
  const startedAt = performance.now();
  addHistory(MistakeProfile.empty, results, 0);
  const elapsed = performance.now() - startedAt;
  isTrue(elapsed < 2000, `${elapsed}ms`);
});
