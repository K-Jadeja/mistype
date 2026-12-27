import { test } from "node:test";
import { Layout, loadKeyboard } from "@keybr/keyboard";
import { Feedback, TextInput, textInputSettings } from "@keybr/textinput";
import { deepEqual, equal } from "rich-assert";
import { MistakeTracker } from "./tracker.ts";

const keyboard = loadKeyboard(Layout.EN_US);

type Options = {
  readonly settings?: Partial<typeof textInputSettings>;
  readonly capsLock?: boolean;
};

/**
 * Types with a real text input. Use `<` and `>` to hold the left or the right
 * Shift for the next character, `⌫` to delete a character, and `…` to make
 * a pause before the next character.
 */
function type(
  text: string,
  keys: string,
  { settings = {}, capsLock = false }: Options = {},
): MistakeTracker {
  const input = new TextInput(text, {
    ...textInputSettings,
    spaceSkipsWords: false,
    ...settings,
  } as typeof textInputSettings);
  const tracker = new MistakeTracker(keyboard, text);
  const caps = capsLock ? ["CapsLock"] : [];
  let shift: string | null = null;
  let timeStamp = 0;
  let timeToType = 100;
  for (const key of keys) {
    if (key === "<" || key === ">") {
      shift = key === "<" ? "ShiftLeft" : "ShiftRight";
      tracker.onKeyDown({ code: shift, modifiers: [...caps, "Shift"] });
      continue;
    }
    if (key === "…") {
      timeToType = 400;
      continue;
    }
    const codePoint = key.codePointAt(0)!;
    const event = {
      timeStamp: (timeStamp += timeToType),
      inputType: key === "⌫" ? "clearChar" : "appendChar",
      codePoint: key === "⌫" ? 0 : codePoint,
      timeToType,
    } as const;
    timeToType = 100;
    tracker.onKeyDown({
      code: keyboard.getCombo(codePoint)?.id ?? "Backspace",
      modifiers: shift != null ? [...caps, "Shift"] : caps,
    });
    const { pos } = input;
    const feedback = input.onInput(event);
    tracker.onInput(event, pos, input.pos, feedback === Feedback.Failed);
    if (shift != null) {
      tracker.onKeyUp({ code: shift, modifiers: caps });
      shift = null;
    }
  }
  return tracker;
}

test("no mistakes", () => {
  const { slips, counts } = type("the cat", "the cat");

  deepEqual(slips, []);
  equal(counts.letters.get("t")!.count, 2);
  equal(counts.letters.get("t")!.misses, 0);
  deepEqual(counts.pairs.get("he"), {
    count: 1,
    misses: 0,
    swaps: 0,
    time: 100,
    timed: 1,
  });
  equal(counts.pairs.has("e "), false);
  equal(counts.letters.has(" "), false);
});

test("wrong side shift", () => {
  const { slips, counts } = type("Ab Hi", "<Ab >Hi");

  deepEqual(slips, [
    { kind: "wrongShift", hand: "left", char: "A" },
    { kind: "wrongShift", hand: "right", char: "H" },
  ]);
  deepEqual(counts.shifts.get("A"), {
    count: 1,
    missed: 0,
    held: 0,
    sided: 1,
    wrongSide: 1,
  });
});

test("right side shift", () => {
  const { slips, counts } = type("Ab Hi", ">Ab <Hi");

  deepEqual(slips, []);
  equal(counts.shifts.get("A")!.sided, 1);
  equal(counts.shifts.get("A")!.wrongSide, 0);
});

test("missed shift", () => {
  const { slips, counts } = type("Ab cd", "a>Ab cd");

  deepEqual(slips, [{ kind: "missedShift", char: "A" }]);
  equal(counts.shifts.get("A")!.missed, 1);
  // It is the right key, so the letter itself is fine.
  equal(counts.letters.get("a")!.misses, 0);
});

test("held shift", () => {
  const { slips, counts } = type("The cat", ">T>Hhe cat");

  deepEqual(slips, [{ kind: "heldShift", char: "h" }]);
  equal(counts.shifts.get("T")!.held, 1);
});

test("shifted punctuation", () => {
  const { slips } = type("so? no", "so/<? no");

  deepEqual(slips, [{ kind: "missedShift", char: "?" }]);
});

test("ignore shift when caps lock is on", () => {
  const { slips, counts } = type("The cat", "THhEe CcAaTt", {
    capsLock: true,
  });

  deepEqual(
    slips.filter(({ kind }) => kind.endsWith("Shift")),
    [],
  );
  equal(counts.shifts.size, 0);
});

test("mixed up letters", () => {
  const { slips, counts } = type("bird fly", "bitrd fly");

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "t" }]);
  deepEqual(counts.letters.get("r"), {
    count: 1,
    misses: 1,
    mixups: { t: 1 },
  });
  equal(counts.pairs.get("ir")!.misses, 1);
});

test("swapped letters", () => {
  const { slips, counts } = type("the cat", "tehe cat");

  deepEqual(slips, [{ kind: "swap", pair: "he" }]);
  equal(counts.pairs.get("he")!.swaps, 1);
  equal(counts.letters.get("h")?.misses ?? 0, 0);
});

test("swapped letters are one mistake even if noticed late", () => {
  const { slips } = type("then cat", "tehnen cat");

  deepEqual(slips, [{ kind: "swap", pair: "he" }]);
});

test("a wrong key which happens to be the next letter", () => {
  // Noticed `e` instead of `r`, then typed `re`.
  const { slips, counts } = type("we were real", "we were e…real");

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "e" }]);
  equal(counts.pairs.get("re")!.swaps, 0);
});

test("a wrong key which happens to be the next letter, deleted", () => {
  const { slips } = type("we were real", "we were e⌫real", {
    settings: { stopOnError: false, forgiveErrors: false } as never,
  });

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "e" }]);
});

test("skipped letter", () => {
  const { slips, counts } = type("then cat", "ten cat");

  deepEqual(slips, [{ kind: "skip", letter: "h" }]);
  equal(counts.letters.get("h")!.misses, 1);
  equal(counts.letters.get("e")!.misses, 0);
});

test("repeated letter", () => {
  const { slips, counts } = type("the cat", "tthe cat");

  deepEqual(slips, [{ kind: "repeat", letter: "t" }]);
  equal(counts.pairs.get("th")!.misses, 1);
  equal(counts.letters.get("h")?.misses ?? 0, 0);
});

test("a wrong key which happens to be the previous letter", () => {
  // Noticed `e` instead of `r`, then typed `r`.
  const { slips } = type("we saw her", "we saw hee…r");
  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "e" }]);

  // Did not notice, and kept typing.
  deepEqual(type("her cats sat", "hee cats sat").slips, [
    { kind: "mixup", letter: "r", instead: "e" },
  ]);
});

test("only the first attempt counts", () => {
  const { slips, counts } = type("bird fly", "bitttyrd fly");

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "t" }]);
  equal(counts.letters.get("r")!.count, 1);
});

test("replaced letter forgiven by the text input", () => {
  const { slips, counts } = type("birds fly", "bitds fly");

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "t" }]);
  equal(counts.letters.get("d")!.count, 1);
  equal(counts.letters.get("d")!.misses, 0);
});

test("mistakes corrected with the delete key", () => {
  const { slips, counts } = type("bird fly", "bitd⌫⌫rd fly", {
    settings: { stopOnError: false, forgiveErrors: false } as never,
  });

  deepEqual(slips, [{ kind: "mixup", letter: "r", instead: "t" }]);
  equal(counts.letters.get("r")!.count, 1);
  equal(counts.letters.get("d")!.misses, 0);
});

test("skipped words are not mistakes in the letters", () => {
  const { slips, counts } = type("bird fly", "bi fly", {
    settings: { spaceSkipsWords: true },
  });

  deepEqual(slips, []);
  equal(counts.letters.has("r"), false);
  equal(counts.letters.get("f")!.count, 1);
});
