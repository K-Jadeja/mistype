import { test } from "node:test";
import { Layout } from "@keybr/keyboard";
import { MistakeStore } from "@keybr/lesson";
import { type Result, ResultFaker } from "@keybr/result";
import { formatFile, resultToJson } from "@keybr/result-io";
import { Histogram } from "@keybr/textinput";
import { deepEqual, equal, isNull, throws } from "rich-assert";
import { FakeResultStorage } from "../fake/index.ts";
import {
  type KeybrHistory,
  parseHistory,
  withKeybrHistory,
} from "./keybrhistory.ts";

const now = Math.round(Date.now() / 1000) * 1000;
const faker = new ResultFaker({ timeStamp: now - 1000000 });

let requests = 0;
let uninstall = () => {};

/** Does the same as the real extension. */
function installExtension(history: () => KeybrHistory) {
  const listener = ({ data }: MessageEvent) => {
    if (data?.type === "get-keybr-history") {
      requests += 1;
      window.dispatchEvent(
        new window.MessageEvent("message", {
          source: window,
          data: { type: "keybr-history", history: history() },
        }),
      );
    }
  };
  document.documentElement.dataset["keybrHistory"] = "";
  window.addEventListener("message", listener);
  uninstall = () => {
    delete document.documentElement.dataset["keybrHistory"];
    window.removeEventListener("message", listener);
  };
}

function skipInterval() {
  window.localStorage.setItem("keybrHistory.checkedAt", "1");
}

const times = (results: readonly Result[]) =>
  results.map(({ timeStamp }) => timeStamp);

test.beforeEach(() => {
  window.localStorage.clear();
  requests = 0;
});

test.afterEach(() => {
  uninstall();
});

test("do nothing without the extension", async () => {
  const own = faker.nextResultList(2);
  const storage = withKeybrHistory(new FakeResultStorage([...own]));

  deepEqual(await storage.load(), own);
  await storage.clear();
  deepEqual(await storage.load(), []);
  equal(window.localStorage.length, 0);
});

test("add the history in the right order, only once", async () => {
  // Arrange.

  const [a, b, c, d] = faker.nextResultList(4);
  const history = [resultToJson(c), resultToJson(a), resultToJson(b)];
  const counts: number[] = [];
  const raw = new FakeResultStorage([b, d]);
  const storage = withKeybrHistory(raw, (count) => counts.push(count));
  installExtension(() => ({ results: history }));

  // Act, assert.

  deepEqual(times(await storage.load()), times([a, b, c, d]));
  equal((await raw.load()).length, 4);
  deepEqual(counts, [2]);

  // Do not ask too often.

  equal((await storage.load()).length, 4);
  equal(requests, 1);

  // Nothing is new.

  skipInterval();
  equal((await storage.load()).length, 4);
  equal(requests, 2);
  deepEqual(counts, [2]);

  // One more lesson was completed on keybr.com.

  skipInterval();
  history.push(resultToJson(faker.nextResult()));
  equal((await storage.load()).length, 5);
  deepEqual(counts, [2, 1]);
});

test("recognize the same lessons of a user with an account", async () => {
  // Our copy has milliseconds, and the file from the server has not.
  const own = faker.nextResult({ timeStamp: now + 499 });
  const other = faker.nextResult({ timeStamp: now + 5000 });
  const file = Buffer.from(formatFile([own, other])).toString("base64");
  const storage = withKeybrHistory(new FakeResultStorage([own]));
  installExtension(() => ({ file }));

  deepEqual(times(await storage.load()), times([own, other]));
});

test("learn from the mistakes in the history", async () => {
  const sample = { hitCount: 20, timeToType: 200 };
  const histogram = new Histogram([
    { ...sample, codePoint: 0x0061, missCount: 0 },
    { ...sample, codePoint: 0x0062, missCount: 0 },
    { ...sample, codePoint: 0x0063, missCount: 10 },
  ]);
  const storage = withKeybrHistory(new FakeResultStorage());
  const layout = Layout.EN_DVORAK;
  installExtension(() => ({
    results: [
      resultToJson(faker.nextResult({ histogram })),
      resultToJson(faker.nextResult({ layout })),
    ],
  }));

  await storage.load();

  const lettersOf = (layout: Layout) =>
    new MistakeStore(layout).profile.counts.letters;
  deepEqual(
    [...lettersOf(Layout.EN_US)],
    [
      ["a", { count: 20, misses: 0, mixups: {} }],
      ["b", { count: 20, misses: 0, mixups: {} }],
      ["c", { count: 20, misses: 10, mixups: {} }],
    ],
  );
  equal(lettersOf(layout).size, 10);
  equal(lettersOf(Layout.EN_UK).size, 0);
});

test("do not bring back the deleted lessons", async () => {
  const history = [resultToJson(faker.nextResult({ timeStamp: now - 5000 }))];
  const storage = withKeybrHistory(new FakeResultStorage());
  installExtension(() => ({ results: history }));

  equal((await storage.load()).length, 1);

  await storage.clear();
  skipInterval();
  equal((await storage.load()).length, 0);

  skipInterval();
  history.push(resultToJson(faker.nextResult({ timeStamp: now + 60000 })));
  equal((await storage.load()).length, 1);
});

test("send a long history in parts, continue after a failure", async () => {
  const sizes: number[] = [];
  let fail = true;
  const raw = new (class extends FakeResultStorage {
    override async append(results: readonly Result[]) {
      if (fail && sizes.length === 2) {
        throw new Error("Offline");
      }
      sizes.push(results.length);
      await super.append(results);
    }
  })();
  const history = faker.nextResultList(2500).map(resultToJson);
  const storage = withKeybrHistory(raw);
  installExtension(() => ({ results: history }));

  equal((await storage.load()).length, 2000);

  fail = false;
  skipInterval();
  equal((await storage.load()).length, 2500);
  deepEqual(sizes, [1000, 1000, 500]);
});

test("ignore errors of the extension", async () => {
  const own = faker.nextResultList(2);
  const storage = withKeybrHistory(new FakeResultStorage([...own]));
  installExtension(() => ({ error: "Error: keybr.com does not respond" }));

  deepEqual(await storage.load(), own);
  isNull(window.localStorage.getItem("mistakes.en-us"));
});

test("parse history", () => {
  const result = faker.nextResult();

  deepEqual(parseHistory({ results: [] }), []);
  deepEqual(
    parseHistory({ results: [null, { probe: 1 }, resultToJson(result)] }),
    [result],
  );
  deepEqual(parseHistory({ file: "" }), []);
  throws(() => parseHistory({ file: btoa("something else") }));
  throws(() => parseHistory({ error: "Error" }));
});
