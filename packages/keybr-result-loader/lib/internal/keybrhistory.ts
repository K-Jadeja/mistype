import { learnFromHistory } from "@keybr/lesson";
import { recoverResults, type Result } from "@keybr/result";
import { parseFile, resultFromJson } from "@keybr/result-io";
import { numberProp, Preferences } from "@keybr/settings";
import { type ProgressListener, type ResultStorage } from "./types.ts";

/** What the browser extension has found on keybr.com. */
export type KeybrHistory = {
  /** The history of a user with an account, a binary file in base64. */
  readonly file?: string;
  /** The history of an anonymous user. */
  readonly results?: readonly unknown[];
  readonly error?: string;
};

/** Do not visit keybr.com every time a page is opened. */
const checkInterval = 5 * 60 * 1000;
const timeout = 7000;
/** The server does not accept too many results in one request. */
const batchSize = 1000;

const checkedAtProp = numberProp("keybrHistory.checkedAt", 0);
const clearedAtProp = numberProp("keybrHistory.clearedAt", 0);

/**
 * Adds the new lessons from keybr.com every time when the results are loaded.
 * It needs the browser extension, because only an extension can read the data
 * of another web site.
 */
export function withKeybrHistory(
  storage: ResultStorage,
  onImport: (count: number) => void = () => {},
): ResultStorage {
  const load = async (pl?: ProgressListener): Promise<Result[]> => {
    const results = await storage.load(pl);
    const now = Date.now();
    if (Math.abs(now - Preferences.get(checkedAtProp)) < checkInterval) {
      return results;
    }
    Preferences.set(checkedAtProp, now);
    let imported: Result[] = [];
    try {
      const history = findNew(parseHistory(await requestHistory()), results);
      while (imported.length < history.length) {
        const batch = history.slice(
          imported.length,
          imported.length + batchSize,
        );
        await storage.append(batch);
        imported = [...imported, ...batch];
      }
    } catch (err) {
      // The next time it will continue from where it has stopped.
      console.warn("Cannot add the history from keybr.com", err);
    }
    if (imported.length === 0) {
      return results;
    }
    learnFromHistory(imported, results.at(-1)?.timeStamp ?? 0);
    onImport(imported.length);
    return [...results, ...imported].sort(byTime);
  };

  return {
    load: async (pl) => {
      if (!hasExtension()) {
        return await storage.load(pl);
      }
      if (navigator.locks == null) {
        return await load(pl);
      }
      // Another browser tab must not add the same lessons at the same time.
      return await navigator.locks.request(
        "keybrHistory",
        async () => await load(pl),
      );
    },
    append: (results, pl) => storage.append(results, pl),
    clear: async () => {
      if (Preferences.get(checkedAtProp) > 0) {
        // Do not bring back what the user has just deleted.
        Preferences.set(clearedAtProp, Date.now());
      }
      await storage.clear();
    },
  };
}

/** The extension leaves this mark before the page is loaded. */
function hasExtension(): boolean {
  return document.documentElement.dataset["keybrHistory"] != null;
}

function requestHistory(): Promise<KeybrHistory> {
  return new Promise((resolve, reject) => {
    const listener = ({ source, data }: MessageEvent) => {
      if (source === window && data?.type === "keybr-history") {
        done();
        resolve(data.history);
      }
    };
    const timer = setTimeout(() => {
      done();
      reject(new Error("The extension does not respond"));
    }, timeout);
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("message", listener);
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "get-keybr-history" }, window.location.origin);
  });
}

export function parseHistory({ file, results, error }: KeybrHistory): Result[] {
  if (error != null) {
    throw new Error(error);
  }
  if (file != null) {
    return recoverResults([
      ...parseFile(Uint8Array.from(atob(file), (v) => v.charCodeAt(0))),
    ]);
  }
  return recoverResults(
    (results ?? [])
      .map((json) => resultFromJson(json as any))
      .filter((result) => result != null),
  );
}

function findNew(
  history: readonly Result[],
  results: readonly Result[],
): Result[] {
  // Results are stored with a precision of one second for users with
  // an account.
  const seconds = ({ timeStamp }: Result) => Math.round(timeStamp / 1000);
  const known = new Set(results.map(seconds));
  const clearedAt = Preferences.get(clearedAtProp);
  return history
    .filter(
      (result) => result.timeStamp > clearedAt && !known.has(seconds(result)),
    )
    .sort(byTime);
}

function byTime(a: Result, b: Result): number {
  return a.timeStamp - b.timeStamp;
}
