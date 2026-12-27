import { type Hand } from "./hands.ts";

/** A single mistake, as it is shown to the user after a test. */
export type Slip =
  | {
      /** One letter was typed instead of another. */
      readonly kind: "mixup";
      readonly letter: string;
      readonly instead: string;
    }
  | {
      /** A letter was left out. */
      readonly kind: "skip";
      readonly letter: string;
    }
  | {
      /** A letter was typed once too many. */
      readonly kind: "repeat";
      readonly letter: string;
    }
  | {
      /** Two letters were typed in the reverse order. */
      readonly kind: "swap";
      readonly pair: string;
    }
  | {
      /** Shift was pressed with the same hand as the character. */
      readonly kind: "wrongShift";
      readonly hand: Hand;
      readonly char: string;
    }
  | {
      /** The character was typed without Shift. */
      readonly kind: "missedShift";
      readonly char: string;
    }
  | {
      /** The character was typed with Shift which belongs to its neighbor. */
      readonly kind: "heldShift";
      readonly char: string;
    };

export type SlipGroup = {
  readonly slip: Slip;
  readonly count: number;
  /** All the different characters in the same kind of a Shift mistake. */
  readonly chars: readonly string[];
};

/** Groups the similar mistakes together, the most frequent first. */
export function groupSlips(slips: readonly Slip[]): SlipGroup[] {
  const groups = new Map<
    string,
    { slip: Slip; count: number; chars: string[] }
  >();
  for (const slip of slips) {
    const char = "char" in slip ? slip.char : null;
    const key = Object.values({ ...slip, char: null }).join(" ");
    let group = groups.get(key);
    if (group == null) {
      groups.set(key, (group = { slip, count: 0, chars: [] }));
    }
    group.count += 1;
    if (char != null && !group.chars.includes(char)) {
      group.chars.push(char);
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}
