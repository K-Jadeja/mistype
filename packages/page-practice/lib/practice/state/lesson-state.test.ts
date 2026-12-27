import { afterEach, test } from "node:test";
import { Layout, loadKeyboard } from "@keybr/keyboard";
import {
  AdaptiveLesson,
  CustomTextLesson,
  type Lesson,
  lessonProps,
  LessonType,
  MistakeStore,
} from "@keybr/lesson";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { Settings } from "@keybr/settings";
import { flattenStyledText } from "@keybr/textinput";
import { type IKeyboardEvent } from "@keybr/textinput-events";
import { deepEqual, equal, isTrue } from "rich-assert";
import { LessonState } from "./lesson-state.ts";
import { Progress } from "./progress.ts";

const layout = Layout.EN_US;
const keyboard = loadKeyboard(layout);
const wordList =
  "sad fad add ask fast sofa lake hill moon jump pull noon".split(" ");

let now = 1000;

afterEach(() => {
  localStorage.clear();
});

function makeAdaptiveLesson() {
  return new AdaptiveLesson(
    new Settings(),
    keyboard,
    new FakePhoneticModel(),
    wordList,
    new MistakeStore(layout),
  );
}

/** Types the whole text using only the left Shift. */
function typeAll(lesson: Lesson): LessonState {
  const state = new LessonState(
    new Progress(lesson.settings, lesson),
    () => {},
  );
  const key = (
    type: "keydown" | "keyup",
    code: string,
    key: string,
    shift: boolean,
  ): IKeyboardEvent => ({
    type,
    timeStamp: now,
    code,
    key,
    modifiers: shift ? ["Shift"] : [],
  });
  for (const char of flattenStyledText(state.textInput.text)) {
    const { id, shift } = keyboard.getCombo(char.codePointAt(0)!)!;
    now += 150;
    if (shift) {
      state.onKeyDown(key("keydown", "ShiftLeft", "Shift", true));
    }
    state.onKeyDown(key("keydown", id, char, shift));
    state.onInput({
      type: "input",
      timeStamp: now,
      inputType: "appendChar",
      codePoint: char.codePointAt(0)!,
      timeToType: 150,
    });
    if (shift) {
      state.onKeyUp(key("keyup", "ShiftLeft", "Shift", false));
    }
  }
  return state;
}

test("the next test is made from the mistakes in the previous one", () => {
  const first = typeAll(makeAdaptiveLesson());
  equal(first.plan?.kind, "first");
  equal(first.mistakes.profile.checkIns.length, 1);

  // Complete more tests, the mistakes survive a page reload.
  for (let i = 0; i < 3; i++) {
    typeAll(makeAdaptiveLesson());
  }
  const lesson = makeAdaptiveLesson();
  equal(lesson.mistakes.profile.tests, 4);
  equal(lesson.mistakes.profile.checkIns.length, 1);
  const plan = lesson.makePlan();
  equal(plan.kind, "practice");
  if (plan.kind === "practice") {
    deepEqual(
      plan.targets.map(({ id }) => id),
      ["wrongShift:left"],
    );
  }
});

test("learn from the mistakes in other lessons", () => {
  const settings = new Settings()
    .set(lessonProps.type, LessonType.CUSTOM)
    .set(lessonProps.customText.content, "Ask Dad Add Sad Fad")
    .set(lessonProps.customText.lettersOnly, false)
    .set(lessonProps.customText.lowercase, false);
  const state = typeAll(
    new CustomTextLesson(settings, keyboard, new FakePhoneticModel()),
  );

  equal(state.plan, null);
  isTrue(state.tracker.slips.length > 0);
  const { profile } = new MistakeStore(layout);
  equal(profile.tests, 0);
  isTrue(profile.counts.shifts.get("A")!.wrongSide > 0);
});

test("forget the mistakes", () => {
  typeAll(makeAdaptiveLesson());
  equal(new MistakeStore(layout).profile.tests, 1);

  MistakeStore.clearAll();
  equal(new MistakeStore(layout).profile.tests, 0);
});
