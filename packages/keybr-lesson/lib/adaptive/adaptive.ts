import { type WordList } from "@keybr/content";
import { type Keyboard } from "@keybr/keyboard";
import { type PhoneticModel } from "@keybr/phonetic-model";
import {
  randomSample,
  type RNG,
  type RNGStream,
  weightedRandomSample,
} from "@keybr/rand";
import { type KeyStatsMap } from "@keybr/result";
import { type Settings } from "@keybr/settings";
import { toCodePoints } from "@keybr/unicode";
import { filterWordList } from "../dictionary.ts";
import { LessonKeys } from "../key.ts";
import { Lesson } from "../lesson.ts";
import { lessonProps } from "../settings.ts";
import { Target } from "../target.ts";
import { handOf } from "./hands.ts";
import { type AdaptivePlan, practicedSpots } from "./plan.ts";
import { type MistakeProfile } from "./profile.ts";
import { type MistakeStore } from "./store.ts";
import {
  findWeakSpots,
  restoreWeakSpot,
  type WeakSpot,
  type WeakSpotKind,
} from "./weakspots.ts";

/** Every n-th test is an ordinary text which is not aimed at any mistakes. */
const checkInInterval = 6;
/** Check on a fixed weak spot after this many tests without it. */
const reviewInterval = 8;
const maxTargets = 3;
const maxTargetsPerKind = 2;
/** The part of the text which is aimed at the weak spots. */
const targetedShare = 0.6;

/** Prefer well known words, but have enough of them to choose from. */
const commonWords = 500;
const knownWords = 3000;
const minPoolSize = 20;

/**
 * Generates tests from the mistakes made in all the previous tests.
 */
export class AdaptiveLesson extends Lesson {
  readonly mistakes: MistakeStore;
  readonly wordList: WordList;

  constructor(
    settings: Settings,
    keyboard: Keyboard,
    model: PhoneticModel,
    wordList: WordList,
    mistakes: MistakeStore,
  ) {
    super(settings, keyboard, model);
    this.mistakes = mistakes;
    this.wordList = filterWordList(wordList, this.codePoints).filter(
      (word) => word.length > 1,
    );
  }

  override get letters() {
    return this.model.letters;
  }

  override update(keyStatsMap: KeyStatsMap) {
    return LessonKeys.includeAll(keyStatsMap, new Target(this.settings));
  }

  override generate(lessonKeys: LessonKeys, rng: RNGStream) {
    return this.generateText(this.makePlan(), rng);
  }

  findWeakSpots(profile: MistakeProfile = this.mistakes.profile): WeakSpot[] {
    return findWeakSpots(profile.counts, this.keyboard, {
      shiftSide: this.settings.get(lessonProps.adaptive.shiftSide),
    });
  }

  /** Always returns the same plan until a new test is completed. */
  makePlan(): AdaptivePlan {
    const { profile } = this.mistakes;
    const { tests, practiced } = profile;

    if (tests === 0 && profile.counts.letters.size === 0) {
      return { kind: "first" };
    }
    if (tests > 0 && tests % checkInInterval === 0) {
      return { kind: "checkIn" };
    }

    const targets: WeakSpot[] = [];
    const weak = this.findWeakSpots(profile);
    const kinds = new Map<WeakSpotKind, number>();
    for (const spot of weak) {
      const count = kinds.get(spot.kind) ?? 0;
      if (count < maxTargetsPerKind && this.#findWords(spot).length > 0) {
        kinds.set(spot.kind, count + 1);
        targets.push(spot);
        if (targets.length === maxTargets) {
          break;
        }
      }
    }

    let review: WeakSpot | null = null;
    for (const [id, test] of practiced) {
      if (tests - test >= reviewInterval && !weak.some((v) => v.id === id)) {
        const spot = this.#restore(id);
        if (spot != null && this.#findWords(spot).length > 0) {
          review = spot;
          break;
        }
      }
    }

    if (targets.length === 0 && review == null) {
      return { kind: "clean" };
    }
    return { kind: "practice", targets, review };
  }

  generateText(plan: AdaptivePlan, rng: RNG): string {
    const length =
      150 + Math.round(this.settings.get(lessonProps.length) * 150);
    const pools = practicedSpots(plan).map((spot, index) => ({
      spot,
      words: this.#findWords(spot),
      // The worst weak spots get more words, a review gets the least.
      weight: spot.severity > 0 ? 1 / (index + 1) : 0.25,
      length: 0,
    }));
    const common = this.wordList
      .slice(0, commonWords)
      .map((word) => ({ word, weight: 1 }));
    const used = new Set<string>();
    const words: string[] = [];
    let totalLength = 0;
    let targetedLength = 0;
    let newSentence = true;

    while (totalLength < length) {
      const pool =
        pools.length > 0 && targetedLength <= totalLength * targetedShare
          ? pools.reduce((a, b) =>
              b.length / b.weight < a.length / a.weight ? b : a,
            )
          : null;
      let word = this.#nextWord(pool?.words ?? common, used, rng);
      used.add(word);

      if (newSentence || rng() < 0.08 || needsCapital(pool?.spot)) {
        word = this.#capitalize(word);
      }
      const mark = this.#nextMark(pool?.spot, rng);
      word += mark;
      newSentence = /[.?!]/.test(mark);

      words.push(word);
      totalLength += word.length + 1;
      if (pool != null) {
        pool.length += word.length + 1;
        targetedLength += word.length + 1;
      }
    }

    return words.join(" ");
  }

  #nextWord(
    words: readonly WeightedWord[],
    used: ReadonlySet<string>,
    rng: RNG,
  ): string {
    if (words.length === 0) {
      return "?";
    }
    const unused = words.filter(({ word }) => !used.has(word));
    return weightedRandomSample(
      unused.length > 0 ? unused : words,
      ({ weight }) => weight,
      rng,
    ).word;
  }

  /** Punctuation makes the text natural, and most of it needs Shift. */
  #nextMark(spot: WeakSpot | undefined, rng: RNG): string {
    const marks = findMarks(spot).filter((mark) => this.#canType(mark));
    if (marks.length > 0 && rng() < 0.5) {
      return randomSample(marks, rng);
    }
    const r = rng();
    const mark = r < 0.1 ? "." : r < 0.17 ? "," : r < 0.21 ? "?" : "";
    return this.#canType(mark) ? mark : "";
  }

  #capitalize(word: string): string {
    const { language } = this.keyboard.layout;
    const [first] = word;
    const upper = language.upperCase(first);
    return this.#canType(upper) ? upper + word.substring(first.length) : word;
  }

  #canType(text: string): boolean {
    return [...toCodePoints(text)].every((v) => this.codePoints.has(v));
  }

  #restore(id: string): WeakSpot | null {
    if (
      id.startsWith("wrongShift:") &&
      !this.settings.get(lessonProps.adaptive.shiftSide)
    ) {
      return null;
    }
    return restoreWeakSpot(id);
  }

  /** Finds the words to practice the given weak spot. */
  #findWords(spot: WeakSpot): readonly WeightedWord[] {
    const weigh = this.#wordWeight(spot);
    const result: WeightedWord[] = [];
    for (let i = 0; i < this.wordList.length; i++) {
      if (i >= knownWords && result.length >= minPoolSize) {
        break;
      }
      const word = this.wordList[i];
      const weight = weigh(word);
      if (weight > 0) {
        result.push({ word, weight });
      }
    }
    return result;
  }

  #wordWeight(spot: WeakSpot): (word: string) => number {
    const { language } = this.keyboard.layout;
    switch (spot.kind) {
      case "letter": {
        const { letter, instead } = spot;
        if (isMark(letter)) {
          return () => 1; // It is appended to a word.
        }
        return (word) => {
          const count = word.split(letter).length - 1;
          // Words with both of the confused letters are the best practice.
          return count > 0 && instead != null && word.includes(instead)
            ? count * 3
            : count;
        };
      }
      case "swap":
      case "pair":
      case "slow": {
        const { pair } = spot;
        return (word) => word.split(pair).length - 1;
      }
      case "wrongShift":
      case "missedShift":
      case "heldShift": {
        const hand = spot.kind === "wrongShift" ? spot.hand : null;
        const { chars } = spot;
        const cache = new Map<string, number>();
        return (word) => {
          const [first] = word;
          let weight = cache.get(first);
          if (weight == null) {
            const upper = language.upperCase(first);
            weight =
              upper === first ||
              !this.#canType(upper) ||
              (hand != null &&
                handOf(this.keyboard, upper.codePointAt(0)!) !== hand)
                ? 0
                : chars.includes(upper)
                  ? 4
                  : 1;
            cache.set(first, weight);
          }
          return weight;
        };
      }
    }
  }
}

type WeightedWord = { readonly word: string; readonly weight: number };

function needsCapital(spot: WeakSpot | undefined): boolean {
  switch (spot?.kind) {
    case "wrongShift":
    case "missedShift":
    case "heldShift":
      return true;
    default:
      return false;
  }
}

/** Whether it is a punctuation mark which can follow any word. */
function isMark(char: string): boolean {
  return ".,;:!?".includes(char);
}

/** Finds the punctuation marks which are a part of the weak spot. */
function findMarks(spot: WeakSpot | undefined): readonly string[] {
  switch (spot?.kind) {
    case "letter":
      return [spot.letter].filter(isMark);
    case "wrongShift":
    case "missedShift":
    case "heldShift":
      return spot.chars.filter(isMark);
    default:
      return [];
  }
}
