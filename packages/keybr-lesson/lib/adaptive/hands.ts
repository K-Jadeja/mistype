import { type Keyboard, type KeyCombo, type Layout } from "@keybr/keyboard";
import { type CodePoint } from "@keybr/unicode";

export type Hand = "left" | "right";

export function handOf(keyboard: Keyboard, codePoint: CodePoint): Hand | null {
  const combo = keyboard.getCombo(codePoint);
  const hand = combo && keyboard.getShape(combo.id)?.hand;
  return hand === "left" || hand === "right" ? hand : null;
}

/** Whether the character is typed with Shift and one other key. */
export function isShifted(combo: KeyCombo | null): combo is KeyCombo {
  return combo != null && combo.shift && !combo.alt && combo.prefix == null;
}

/** The name of a character, the same for its lower and upper case. */
export function baseOf(
  { layout }: { readonly layout: Layout },
  codePoint: CodePoint,
): string {
  const char = String.fromCodePoint(codePoint);
  const lower = layout.language.lowerCase(char);
  return [...lower].length === 1 ? lower : char;
}
