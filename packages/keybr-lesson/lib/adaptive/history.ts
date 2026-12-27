import { type Result, ResultGroups } from "@keybr/result";
import {
  getOrAdd,
  type MistakeCounts,
  newCounts,
  newLetterCount,
} from "./counts.ts";
import { baseOf } from "./hands.ts";
import { type MistakeProfile } from "./profile.ts";
import { MistakeStore } from "./store.ts";

/** The mistakes from any older lessons have faded out anyway. */
const maxResults = 500;

/**
 * Remembers the mistakes from the lessons which were completed on another
 * web site.
 * @param results The lessons in the order they were completed.
 * @param knownUntil The time of the last lesson which we know already.
 */
export function learnFromHistory(
  results: readonly Result[],
  knownUntil: number,
): void {
  for (const { key: layout, results: group } of ResultGroups.byLayout(
    results,
  )) {
    new MistakeStore(layout).update((profile) =>
      addHistory(profile, group, knownUntil),
    );
  }
}

/** The older lessons must not outweigh what we have learned since. */
export function addHistory(
  profile: MistakeProfile,
  results: readonly Result[],
  knownUntil: number,
): MistakeProfile {
  const recent = results.slice(-maxResults);
  const older = recent.filter(({ timeStamp }) => timeStamp <= knownUntil);
  const newer = recent.filter(({ timeStamp }) => timeStamp > knownUntil);
  return newer
    .map(countMistakes)
    .reduce(
      (profile, counts) => profile.addCounts(counts),
      profile.addOlderCounts(older.map(countMistakes)),
    );
}

/**
 * A result has only the number of times each letter was missed. It does not
 * tell which letter was typed instead, or which Shift key was used.
 */
export function countMistakes(result: Result): MistakeCounts {
  const counts = newCounts();
  for (const { codePoint, hitCount, missCount } of result.histogram) {
    const char = String.fromCodePoint(codePoint);
    // A missed capital letter can be a mistake with Shift, or with the letter.
    if (char !== " " && char === baseOf(result, codePoint)) {
      const letter = getOrAdd(counts.letters, char, newLetterCount);
      letter.count += hitCount;
      letter.misses += Math.min(missCount, hitCount);
    }
  }
  return counts;
}
