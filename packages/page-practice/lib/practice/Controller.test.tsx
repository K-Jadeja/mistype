import { test } from "node:test";
import { FakeIntlProvider } from "@keybr/intl";
import { lessonProps, LessonType } from "@keybr/lesson";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import { FakeResultContext, useResults } from "@keybr/result";
import { FakeSettingsContext, Settings } from "@keybr/settings";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { equal, isFalse, isTrue, notEqual } from "rich-assert";
import { PracticeScreen } from "./PracticeScreen.tsx";

const timeout = 10000; // The first render is slow on a busy machine.

test("complete a few lessons", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;

  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext
        initialSettings={new Settings().set(
          lessonProps.type,
          LessonType.ADAPTIVE,
        )}
      >
        <FakeResultContext>
          <PracticeScreen />
          <ResultCount />
        </FakeResultContext>
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );
  await r.findByTitle("Change lesson settings", { exact: false }, { timeout });

  const input = r.container.querySelector("textarea")!;
  const count = () => Number(r.getByTitle("result count").textContent);
  const getText = () =>
    input
      .parentElement!.parentElement!.querySelector("[dir]")!
      .textContent!.replaceAll(/[\uE000\u00B7]/g, " ")
      .trim();
  let timeStamp = 1000;
  const type = (key: string) => {
    timeStamp += 100;
    const code = /[a-z]/i.test(key) ? `Key${key.toUpperCase()}` : "Space";
    for (const [type, init] of [
      ["keydown", { code, key }],
      ["input", { inputType: "insertText", data: key }],
      ["keyup", { code, key }],
    ] as const) {
      // Not all of these properties are supported by jsdom.
      const event = new window.Event(type, { bubbles: true });
      for (const [name, value] of Object.entries({
        getModifierState: () => false,
        ...init,
        timeStamp,
      })) {
        Object.defineProperty(event, name, { value });
      }
      fireEvent(input, event);
    }
  };

  // All keys are ignored until the text is focused. Try again if the event
  // listeners are not attached yet.
  await waitFor(
    () => {
      act(() => {
        input.blur();
        input.focus();
      });
      isFalse(r.container.textContent!.includes("Click or press Enter"));
    },
    { timeout },
  );

  equal(count(), 0);
  isFalse(r.container.textContent!.includes("Last test:"));

  for (let n = 1; n <= 3; n++) {
    const text = getText();
    await act(async () => {
      for (const char of text) {
        type(char);
      }
    });

    // The result is added to all the previous ones, and there is a new text.
    equal(count(), n);
    notEqual(getText(), text);
    isTrue(r.container.textContent!.includes("Last test:"));
  }

  r.unmount();
});

function ResultCount() {
  return <span title="result count">{useResults().results.length}</span>;
}
