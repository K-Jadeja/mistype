import { filterText, type Keyboard } from "@keybr/keyboard";
import { type CodePoint, toCodePoints } from "@keybr/unicode";
import {
  getOrAdd,
  type MistakeCounts,
  newCounts,
  newLetterCount,
  newPairCount,
  newShiftCount,
} from "./counts.ts";
import { baseOf, type Hand, handOf, isShifted } from "./hands.ts";
import { type Slip } from "./slips.ts";

const space = 0x0020;

/** Ignore pauses and key bounces when measuring speed, in milliseconds. */
const minTimeToType = 40;
const maxTimeToType = 2000;
/** It takes longer than this to notice a mistake, relative to the average. */
const reactionTime = 1.5;

type KeyEvent = {
  readonly code: string;
  readonly modifiers: readonly string[];
};

type InputEvent = {
  readonly inputType:
    "appendChar" | "appendLineBreak" | "clearChar" | "clearWord";
  readonly codePoint: CodePoint;
  readonly timeToType: number;
};

/**
 * Finds out what went wrong with each mistake in a single test.
 *
 * Only the first attempt at each position counts. What the user types while
 * noticing and correcting a mistake says nothing about their habits.
 */
export class MistakeTracker {
  readonly counts: MistakeCounts = newCounts();
  /** The same mistakes in the order they were made. */
  readonly slips: Slip[] = [];
  readonly #keyboard: Keyboard;
  readonly #text: readonly CodePoint[];
  /** The positions which already had their first attempt. */
  readonly #judged = new Set<number>();
  readonly #shiftKeys = new Set<Hand>();
  #capsLock = false;
  /** Everything typed since the cursor has moved the last time. */
  #typed: CodePoint[] = [];
  /** The last position which was typed right at the first attempt. */
  #lastHit = -1;
  /** A mistake which can only be explained by the next typed character. */
  #pending: {
    readonly pos: number;
    readonly typed: CodePoint;
    readonly corrected: boolean;
  } | null = null;
  /** The total time of all measured characters, in milliseconds. */
  #time = 0;
  #timed = 0;

  constructor(keyboard: Keyboard, text: string) {
    this.#keyboard = keyboard;
    this.#text = [...toCodePoints(text)];
  }

  onKeyDown({ code, modifiers }: KeyEvent): void {
    this.#capsLock = modifiers.includes("CapsLock");
    switch (code) {
      case "ShiftLeft":
        this.#shiftKeys.add("left");
        break;
      case "ShiftRight":
        this.#shiftKeys.add("right");
        break;
      default:
        if (!modifiers.includes("Shift")) {
          // We have missed a key up event, for example on a window switch.
          this.#shiftKeys.clear();
        }
        break;
    }
  }

  onKeyUp({ code }: KeyEvent): void {
    switch (code) {
      case "ShiftLeft":
        this.#shiftKeys.delete("left");
        break;
      case "ShiftRight":
        this.#shiftKeys.delete("right");
        break;
    }
  }

  /**
   * @param event What was typed.
   * @param before The cursor position before the event.
   * @param after The cursor position after the event.
   * @param failed Whether the text input reported a mistake.
   */
  onInput(
    { inputType, codePoint, timeToType }: InputEvent,
    before: number,
    after: number,
    failed: boolean,
  ): void {
    if (inputType === "clearChar" || inputType === "clearWord") {
      this.#lastHit = -1;
      this.#typed = [];
      if (this.#pending != null) {
        this.#pending = { ...this.#pending, corrected: true };
      }
      return;
    }

    const typed = inputType === "appendLineBreak" ? space : codePoint;
    const expected = this.#text[before];

    this.#resolvePending(typed, timeToType);

    this.#typed.push(typed);
    const skipped = after > before + 1 && !this.#hasTyped(before + 1, after);
    if (after !== before) {
      this.#typed = [];
    }

    if (skipped) {
      // The rest of the word is skipped with the space key.
      for (let pos = before; pos < after; pos++) {
        this.#judged.add(pos);
      }
      return;
    }

    if (timeToType >= minTimeToType && timeToType <= maxTimeToType) {
      this.#time += timeToType;
      this.#timed += 1;
    }

    if (!this.#judged.has(before)) {
      if (typed === expected || typed === filterText.normalize(expected)) {
        this.#judged.add(before);
        this.#hit(before, timeToType);
      } else if (failed) {
        this.#judged.add(before);
        this.#miss(before, typed);
      }
    }

    // The text input can forgive a mistake and move by many characters.
    for (let pos = before + 1; pos < after; pos++) {
      if (!this.#judged.has(pos)) {
        this.#judged.add(pos);
        this.#hit(pos, 0);
      }
    }
  }

  /** Whether the last typed characters are the given part of the text. */
  #hasTyped(begin: number, end: number): boolean {
    const typed = this.#typed.slice(begin - end);
    return (
      typed.length === end - begin &&
      typed.every(
        (v, i) =>
          v === this.#text[begin + i] ||
          v === filterText.normalize(this.#text[begin + i]),
      )
    );
  }

  #hit(pos: number, timeToType: number): void {
    const { [pos]: expected, [pos - 1]: prev = space } = this.#text;
    if (expected === space) {
      this.#lastHit = pos;
      return;
    }

    this.#letter(expected).count += 1;

    const combo = this.#keyboard.getCombo(expected);
    if (isShifted(combo)) {
      if (!this.#capsLock) {
        const shift = this.#shift(expected);
        shift.count += 1;
        const hand = handOf(this.#keyboard, expected);
        const [shiftKey] = this.#shiftKeys;
        if (timeToType > 0 && this.#shiftKeys.size === 1 && hand != null) {
          shift.sided += 1;
          if (shiftKey === hand) {
            shift.wrongSide += 1;
            this.slips.push({
              kind: "wrongShift",
              hand,
              char: String.fromCodePoint(expected),
            });
          }
        }
      }
    } else if (prev !== space && !this.#isShifted(prev)) {
      const pair = this.#pair(prev, expected);
      pair.count += 1;
      if (
        this.#lastHit === pos - 1 &&
        timeToType >= minTimeToType &&
        timeToType <= maxTimeToType
      ) {
        pair.time += timeToType;
        pair.timed += 1;
      }
    }

    this.#lastHit = pos;
  }

  #miss(pos: number, typed: CodePoint): void {
    const {
      [pos]: expected,
      [pos - 1]: prev = space,
      [pos + 1]: next = space,
    } = this.#text;
    if (expected === space || typed === space) {
      return;
    }

    const a = this.#keyboard.getCombo(expected);
    const b = this.#keyboard.getCombo(typed);
    if (
      a != null &&
      b != null &&
      a.id === b.id &&
      a.alt === b.alt &&
      a.shift !== b.shift
    ) {
      // The right key, only Shift was wrong.
      if (this.#capsLock) {
        return;
      }
      this.#letter(expected).count += 1;
      if (isShifted(a)) {
        const shift = this.#shift(expected);
        shift.count += 1;
        shift.missed += 1;
        this.slips.push({
          kind: "missedShift",
          char: String.fromCodePoint(expected),
        });
        return;
      }
      if (this.#isShifted(prev)) {
        this.#shift(prev).held += 1; // Released too late.
      } else if (this.#isShifted(next)) {
        this.#shift(next).held += 1; // Pressed too early.
      }
      this.slips.push({
        kind: "heldShift",
        char: String.fromCodePoint(expected),
      });
      return;
    }

    if (typed === next || typed === prev) {
      this.#pending = { pos, typed, corrected: false };
      return;
    }

    this.#mixup(pos, typed);
  }

  /**
   * The next or the previous letter was typed instead of the expected one.
   * Find out whether the user has swapped two letters, skipped a letter,
   * pressed a key once too many, or just hit a wrong key.
   */
  #resolvePending(typed: CodePoint, timeToType: number): void {
    if (this.#pending == null) {
      return;
    }
    const { pos, typed: wrong, corrected } = this.#pending;
    this.#pending = null;
    const {
      [pos]: expected,
      [pos - 1]: prev = space,
      [pos + 1]: next = space,
      [pos + 2]: afterNext = space,
    } = this.#text;
    if (typed === expected && !corrected && this.#isQuick(timeToType)) {
      if (wrong === next) {
        const pair = this.#pair(expected, next);
        pair.count += 1;
        pair.misses += 1;
        pair.swaps += 1;
        // The next position is a consequence of the same mistake.
        this.#judged.add(pos + 1);
        this.slips.push({
          kind: "swap",
          pair: baseOf(this.#keyboard, expected) + baseOf(this.#keyboard, next),
        });
      } else {
        const pair = this.#pair(prev, expected);
        pair.count += 1;
        pair.misses += 1;
        this.slips.push({
          kind: "repeat",
          letter: baseOf(this.#keyboard, prev),
        });
      }
    } else if (wrong === next && typed === afterNext) {
      const letter = this.#letter(expected);
      letter.count += 1;
      letter.misses += 1;
      this.slips.push({
        kind: "skip",
        letter: baseOf(this.#keyboard, expected),
      });
    } else {
      this.#mixup(pos, wrong);
    }
  }

  #mixup(pos: number, typed: CodePoint): void {
    const { [pos]: expected, [pos - 1]: prev = space } = this.#text;
    const letter = this.#letter(expected);
    const instead = baseOf(this.#keyboard, typed);
    letter.count += 1;
    letter.misses += 1;
    letter.mixups[instead] = (letter.mixups[instead] ?? 0) + 1;
    this.slips.push({
      kind: "mixup",
      letter: baseOf(this.#keyboard, expected),
      instead,
    });
    if (prev !== space) {
      const pair = this.#pair(prev, expected);
      pair.count += 1;
      pair.misses += 1;
    }
  }

  /**
   * Swapped letters are typed in one go. If there was a pause, then the user
   * has noticed a wrong key and corrected it.
   */
  #isQuick(timeToType: number): boolean {
    return (
      this.#timed < 5 || timeToType <= (this.#time / this.#timed) * reactionTime
    );
  }

  #letter(codePoint: CodePoint) {
    return getOrAdd(
      this.counts.letters,
      baseOf(this.#keyboard, codePoint),
      newLetterCount,
    );
  }

  #pair(a: CodePoint, b: CodePoint) {
    return getOrAdd(
      this.counts.pairs,
      baseOf(this.#keyboard, a) + baseOf(this.#keyboard, b),
      newPairCount,
    );
  }

  #shift(codePoint: CodePoint) {
    return getOrAdd(
      this.counts.shifts,
      String.fromCodePoint(codePoint),
      newShiftCount,
    );
  }

  #isShifted(codePoint: CodePoint): boolean {
    return isShifted(this.#keyboard.getCombo(codePoint));
  }
}
