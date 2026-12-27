import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Layout, loadKeyboard } from "@keybr/keyboard";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { LCG } from "@keybr/rand";
import { makeKeyStatsMap } from "@keybr/result";
import { Settings } from "@keybr/settings";
import { deepEqual, equal, isTrue } from "rich-assert";
import { lessonProps } from "../settings.ts";
import { AdaptiveLesson } from "./adaptive.ts";
import { type MistakeCounts, newCounts } from "./counts.ts";
import { type MistakeProfile } from "./profile.ts";
import { MistakeStore } from "./store.ts";

const layout = Layout.EN_US;
const keyboard = loadKeyboard(layout);
const wordList = JSON.parse(
  readFileSync(
    `${import.meta.dirname}/../../../keybr-content-words/lib/data/words-en.json`,
    "utf-8",
  ),
) as string[];

const checkIn = { timeStamp: 1, speed: 200, accuracy: 0.95 };

function makeLesson(
  change: (profile: MistakeProfile) => MistakeProfile = (v) => v,
  settings = new Settings(),
) {
  const store = new MistakeStore(layout);
  store.update(change);
  return new AdaptiveLesson(
    settings,
    keyboard,
    new FakePhoneticModel(),
    wordList,
    store,
  );
}

/** Ordinary typing with a few mistakes of every kind. */
function makeCounts({
  letters = {},
  swaps = {},
  shifts = {},
}: {
  letters?: Record<string, [misses: number, instead: string]>;
  swaps?: Record<string, number>;
  shifts?: Record<string, { wrongSide?: number; missed?: number }>;
}): MistakeCounts {
  const counts = newCounts();
  for (const letter of "abcdefghijklmnopqrstuvwxyz") {
    const [misses, instead] = letters[letter] ?? [0, ""];
    counts.letters.set(letter, {
      count: 20,
      misses,
      mixups: misses > 0 ? { [instead]: misses } : {},
    });
  }
  for (const [pair, n] of Object.entries(swaps)) {
    counts.pairs.set(pair, {
      count: 10,
      misses: n,
      swaps: n,
      time: 0,
      timed: 0,
    });
  }
  for (const [char, { wrongSide = 0, missed = 0 }] of Object.entries(shifts)) {
    counts.shifts.set(char, {
      count: 9,
      missed,
      held: 0,
      sided: 9,
      wrongSide,
    });
  }
  return counts;
}

function wordsOf(lesson: AdaptiveLesson, seed = 1): string[] {
  const lessonKeys = lesson.update(makeKeyStatsMap(lesson.letters, []));
  return (lesson.generate(lessonKeys, LCG(seed)) as string).split(" ");
}

function shareOf(lesson: AdaptiveLesson, check: (word: string) => boolean) {
  let words = 0;
  let matches = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (const word of wordsOf(lesson, seed)) {
      words += 1;
      matches += check(word) ? 1 : 0;
    }
  }
  return matches / words;
}

test("the first test is ordinary text", () => {
  const lesson = makeLesson();

  deepEqual(lesson.makePlan(), { kind: "first" });

  const text = wordsOf(lesson).join(" ");
  isTrue(text.length >= 149 && text.length < 180);
  isTrue(/^[A-Z]/.test(text));
  isTrue(/^[a-zA-Z'.,?\- ]+$/.test(text));
});

test("the second test is made from the mistakes in the first one", () => {
  const plain = makeLesson();
  const lesson = makeLesson((profile) =>
    profile
      .addCounts(makeCounts({ letters: { v: [4, "b"] }, swaps: { io: 3 } }))
      .addTest([], checkIn),
  );

  const plan = lesson.makePlan();
  equal(plan.kind, "practice");
  if (plan.kind === "practice") {
    deepEqual(
      plan.targets.map(({ id }) => id),
      ["swap:io", "letter:v"],
    );
  }

  for (const part of ["v", "io"]) {
    const check = (word: string) => word.toLowerCase().includes(part);
    isTrue(shareOf(lesson, check) > 0.15);
    isTrue(shareOf(lesson, check) > 2 * shareOf(plain, check));
  }
});

test("practice the left-hand capitals after using the left shift", () => {
  const change = (profile: MistakeProfile) =>
    profile
      .addCounts(
        makeCounts({ shifts: { A: { wrongSide: 7 }, H: { wrongSide: 0 } } }),
      )
      .addTest([], checkIn);
  const lesson = makeLesson(change);

  const plan = lesson.makePlan();
  equal(plan.kind, "practice");
  if (plan.kind === "practice") {
    equal(plan.targets.length, 1);
    const [spot] = plan.targets;
    equal(spot.kind, "wrongShift");
    if (spot.kind === "wrongShift") {
      equal(spot.hand, "left");
      deepEqual(spot.chars, ["A"]);
      equal(spot.misses, 7);
      equal(spot.count, 9);
    }
  }
  isTrue(shareOf(lesson, (word) => /^[QWERTASDFGZXCVB]/.test(word)) > 0.5);

  // The same mistakes, but the user does not care.
  const settings = new Settings().set(lessonProps.adaptive.shiftSide, false);
  equal(makeLesson(change, settings).makePlan().kind, "clean");
});

test("practice shifted punctuation", () => {
  const lesson = makeLesson((profile) =>
    profile
      .addCounts(makeCounts({ shifts: { "?": { missed: 5 } } }))
      .addTest([], checkIn),
  );

  equal(lesson.makePlan().kind, "practice");
  isTrue(shareOf(lesson, (word) => word.endsWith("?")) > 0.2);
});

test("every sixth test is a check-in", () => {
  const lesson = makeLesson((profile) =>
    profile.addCounts(makeCounts({ letters: { v: [4, "b"] } })),
  );
  const kinds = [];
  for (let i = 0; i < 13; i++) {
    kinds.push(lesson.makePlan().kind === "checkIn" ? "C" : "-");
    lesson.mistakes.update((profile) => profile.addTest([]));
  }
  equal(kinds.join(""), "------C-----C");
});

test("review a fixed weak spot later", () => {
  const lesson = makeLesson((profile) => {
    profile = profile.addCounts(makeCounts({})).addTest(["swap:th"]);
    for (let i = 0; i < 7; i++) {
      profile = profile.addTest([]);
    }
    return profile;
  });

  equal(lesson.makePlan().kind, "clean");
  lesson.mistakes.update((profile) => profile.addTest([]));
  const plan = lesson.makePlan();
  equal(plan.kind, "practice");
  if (plan.kind === "practice") {
    equal(plan.targets.length, 0);
    equal(plan.review?.id, "swap:th");
  }
});

test("skip the weak spots which have no words", () => {
  const lesson = makeLesson((profile) =>
    profile.addCounts(makeCounts({ swaps: { qz: 5 } })).addTest([], checkIn),
  );
  equal(lesson.makePlan().kind, "clean");
});

test("start from the mistakes which are known already", () => {
  const lesson = makeLesson((profile) =>
    profile.addCounts(makeCounts({ letters: { r: [8, "e"] } })),
  );
  const plan = lesson.makePlan();
  equal(plan.kind, "practice");
  equal(plan.kind === "practice" && plan.targets[0].id, "letter:r");
});
