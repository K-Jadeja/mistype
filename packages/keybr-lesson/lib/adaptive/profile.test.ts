import { test } from "node:test";
import { deepEqual, equal, isTrue } from "rich-assert";
import { type MistakeCounts, newCounts } from "./counts.ts";
import { MistakeProfile } from "./profile.ts";

function letter(count: number, misses: number, instead = "e"): MistakeCounts {
  const counts = newCounts();
  counts.letters.set("r", {
    count,
    misses,
    mixups: misses > 0 ? { [instead]: misses } : {},
  });
  return counts;
}

const missRate = ({ counts }: MistakeProfile) => {
  const { count, misses } = counts.letters.get("r")!;
  return misses / count;
};

test("fixed mistakes fade out", () => {
  let profile = MistakeProfile.empty.addCounts(letter(10, 5));
  equal(missRate(profile), 0.5);

  profile = profile.addCounts(letter(50, 0));
  isTrue(missRate(profile) < 0.05);
});

test("recent mistakes count more", () => {
  const worse = MistakeProfile.empty
    .addCounts(letter(50, 0))
    .addCounts(letter(50, 10));
  const better = MistakeProfile.empty
    .addCounts(letter(50, 10))
    .addCounts(letter(50, 0));
  isTrue(missRate(worse) > missRate(better));
});

test("does not change the previous profile", () => {
  const a = MistakeProfile.empty.addCounts(letter(10, 5));
  a.addCounts(letter(10, 5));
  equal(a.counts.letters.get("r")!.count, 10);
  equal(MistakeProfile.empty.counts.letters.size, 0);
});

test("remember tests and check-ins", () => {
  const checkIn = { timeStamp: 1, speed: 200, accuracy: 0.95 };
  const profile = MistakeProfile.empty
    .addTest([], checkIn)
    .addTest(["letter:r"])
    .addTest(["swap:he"])
    .addTest(["letter:r"]);

  equal(profile.tests, 4);
  deepEqual(profile.checkIns, [checkIn]);
  deepEqual(
    [...profile.practiced],
    [
      ["swap:he", 3],
      ["letter:r", 4],
    ],
  );
});

test("serialize", () => {
  const counts = letter(10, 5);
  counts.pairs.set("he", {
    count: 4,
    misses: 2,
    swaps: 1,
    time: 500,
    timed: 2,
  });
  counts.shifts.set("A", {
    count: 5,
    missed: 1,
    held: 2,
    sided: 3,
    wrongSide: 2,
  });
  const profile = MistakeProfile.empty
    .addCounts(counts)
    .addTest(["swap:he"], { timeStamp: 1, speed: 200, accuracy: 0.95 });

  deepEqual(
    MistakeProfile.fromJSON(JSON.parse(JSON.stringify(profile))),
    profile,
  );
});

test("ignore invalid data", () => {
  for (const json of [null, 1, "x", [], {}, { version: 2 }]) {
    deepEqual(MistakeProfile.fromJSON(json), MistakeProfile.empty);
  }
  deepEqual(
    MistakeProfile.fromJSON({
      version: 1,
      letters: { a: null, b: [1], c: ["1", 2, {}], d: [-1, 0, {}] },
      pairs: { ab: [1, 2, 3] },
      shifts: 1,
      tests: "x",
      practiced: { x: "y" },
      checkIns: [1, [1, 2]],
    }),
    MistakeProfile.empty,
  );
});
