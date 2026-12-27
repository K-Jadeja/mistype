import { keyboardProps, type KeyId } from "@keybr/keyboard";
import {
  AdaptiveLesson,
  type AdaptivePlan,
  type DailyGoal,
  Lesson,
  type LessonKeys,
  lessonProps,
  MistakeStore,
  MistakeTracker,
  practicedSpots,
  type Slip,
} from "@keybr/lesson";
import {
  type KeyStatsMap,
  Result,
  type StreakList,
  type SummaryStats,
} from "@keybr/result";
import { type Settings } from "@keybr/settings";
import {
  Feedback,
  flattenStyledText,
  type LineList,
  makeStats,
  type StyledText,
  type TextDisplaySettings,
  TextInput,
  type TextInputSettings,
  toTextDisplaySettings,
  toTextInputSettings,
} from "@keybr/textinput";
import { type IInputEvent, type IKeyboardEvent } from "@keybr/textinput-events";
import { type CodePoint } from "@keybr/unicode";
import { type LastLesson } from "./last-lesson.ts";
import { type Progress } from "./progress.ts";

export class LessonState {
  readonly #onResult: (result: Result, textInput: TextInput) => void;
  readonly settings: Settings;
  readonly lesson: Lesson;
  readonly textInputSettings: TextInputSettings;
  readonly textDisplaySettings: TextDisplaySettings;
  readonly keyStatsMap: KeyStatsMap;
  readonly summaryStats: SummaryStats;
  readonly streakList: StreakList;
  readonly dailyGoal: DailyGoal;
  readonly lessonKeys: LessonKeys;
  readonly mistakes: MistakeStore;
  /** What this test is about, if it is an adaptive one. */
  readonly plan: AdaptivePlan | null;

  lastLesson: LastLesson | null = null;
  /** The mistakes of the previous test, shown until the end of this one. */
  lastSlips: readonly Slip[] | null = null;

  textInput!: TextInput; // Mutable.
  tracker!: MistakeTracker; // Mutable.
  lines!: LineList; // Mutable.
  suffix!: readonly CodePoint[]; // Mutable.
  depressedKeys: readonly KeyId[] = []; // Mutable.

  constructor(
    progress: Progress,
    onResult: (result: Result, textInput: TextInput) => void,
  ) {
    this.#onResult = onResult;
    this.settings = progress.settings;
    this.lesson = progress.lesson;
    this.textInputSettings = toTextInputSettings(this.settings);
    this.textDisplaySettings = toTextDisplaySettings(this.settings);
    this.keyStatsMap = progress.keyStatsMap.copy();
    this.summaryStats = progress.summaryStats.copy();
    this.streakList = progress.streakList.copy();
    this.dailyGoal = progress.dailyGoal.copy();
    this.lessonKeys = this.lesson.update(this.keyStatsMap);
    if (this.lesson instanceof AdaptiveLesson) {
      this.mistakes = this.lesson.mistakes;
      this.plan = this.lesson.makePlan();
    } else {
      this.mistakes = new MistakeStore(this.lesson.keyboard.layout);
      this.plan = null;
    }
    this.#reset(this.lesson.generate(this.lessonKeys, Lesson.rng));
  }

  setLastLesson(lastLesson: LastLesson | null) {
    this.lastLesson = lastLesson;
    this.lastSlips = lastLesson?.slips ?? null;
  }

  resetLesson() {
    this.#reset(this.textInput.text);
  }

  skipLesson() {
    this.#reset(this.lesson.generate(this.lessonKeys, Lesson.rng));
  }

  onKeyDown(event: IKeyboardEvent) {
    this.tracker.onKeyDown(event);
  }

  onKeyUp(event: IKeyboardEvent) {
    this.tracker.onKeyUp(event);
  }

  onInput(event: IInputEvent): Feedback {
    const { pos } = this.textInput;
    const feedback = this.textInput.onInput(event);
    this.tracker.onInput(
      event,
      pos,
      this.textInput.pos,
      feedback === Feedback.Failed,
    );
    this.lines = this.textInput.lines;
    this.suffix = this.textInput.remaining.map(({ codePoint }) => codePoint);
    if (this.textInput.completed) {
      const result = this.#makeResult();
      if (result.validate()) {
        this.#saveMistakes(result);
      }
      this.#onResult(result, this.textInput);
    }
    return feedback;
  }

  #reset(fragment: StyledText) {
    this.textInput = new TextInput(fragment, this.textInputSettings);
    this.tracker = new MistakeTracker(
      this.lesson.keyboard,
      flattenStyledText(fragment),
    );
    this.lines = this.textInput.lines;
    this.suffix = this.textInput.remaining.map(({ codePoint }) => codePoint);
  }

  #saveMistakes({ timeStamp, speed, accuracy }: Result) {
    const { plan } = this;
    const { counts } = this.tracker;
    this.mistakes.update((profile) => {
      profile = profile.addCounts(counts);
      if (plan != null) {
        // Only ordinary text shows the real progress. The text which is full
        // of the weak spots is always slower.
        const isCheckIn = plan.kind === "first" || plan.kind === "checkIn";
        profile = profile.addTest(
          practicedSpots(plan).map(({ id }) => id),
          isCheckIn ? { timeStamp, speed, accuracy } : null,
        );
      }
      return profile;
    });
  }

  #makeResult(timeStamp = Date.now()) {
    return Result.fromStats(
      this.settings.get(keyboardProps.layout),
      this.settings.get(lessonProps.type).textType,
      timeStamp,
      makeStats(this.textInput.steps),
    );
  }
}
