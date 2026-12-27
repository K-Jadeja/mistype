import { test } from "node:test";
import { FakeIntlProvider } from "@keybr/intl";
import { lessonProps, type WeakSpot } from "@keybr/lesson";
import { FakeSettingsContext, Settings } from "@keybr/settings";
import { render } from "@testing-library/react";
import { type ReactNode } from "react";
import { equal } from "rich-assert";
import { CheckInsRow, PlanRow, SlipsRow } from "./AdaptiveIndicators.tsx";

function textOf(node: ReactNode, settings = new Settings()): string {
  const r = render(
    <FakeIntlProvider>
      <FakeSettingsContext initialSettings={settings}>
        {node}
      </FakeSettingsContext>
    </FakeIntlProvider>,
  );
  const text = r.container.textContent!;
  r.unmount();
  return text;
}

test("explain the practice", () => {
  const targets: WeakSpot[] = [
    {
      kind: "wrongShift",
      id: "wrongShift:left",
      severity: 0.2,
      hand: "left",
      chars: ["A", "S"],
      misses: 7,
      count: 9,
    },
    {
      kind: "letter",
      id: "letter:r",
      severity: 0.1,
      letter: "r",
      instead: "e",
      misses: 1,
      count: 4,
    },
    { kind: "slow", id: "slow:un", severity: 0.1, pair: "un", ratio: 1.84 },
  ];
  const review: WeakSpot = {
    kind: "swap",
    id: "swap:he",
    severity: 0,
    pair: "he",
    misses: 0,
    count: 0,
  };

  equal(
    textOf(<PlanRow plan={{ kind: "practice", targets, review }} />),
    "This test:" +
      "Left-hand capitals A S You use the left Shift 78% of the time. Hold the right one instead." +
      "R You miss it 25% of the time, mostly by hitting E." +
      "UN You type it right, but 1.8 times slower than your usual pair of letters." +
      "HE You have fixed this one, let’s check that it is still so.",
  );
});

test("show the last mistakes", () => {
  const slips = [
    { kind: "mixup", letter: "r", instead: "e" },
    { kind: "wrongShift", hand: "left", char: "A" },
    { kind: "mixup", letter: "r", instead: "e" },
    { kind: "swap", pair: "he" },
    { kind: "wrongShift", hand: "left", char: "S" },
    { kind: "wrongShift", hand: "left", char: "A" },
  ] as const;

  equal(
    textOf(<SlipsRow slips={slips} />),
    "Last test:left Shift for A S ×3E instead of R ×2swapped HE",
  );
  equal(
    textOf(
      <SlipsRow slips={slips} />,
      new Settings().set(lessonProps.adaptive.shiftSide, false),
    ),
    "Last test:E instead of R ×2swapped HE",
  );
  equal(textOf(<SlipsRow slips={[]} />), "Last test:No mistakes.");
});

test("show the progress only when there is something to compare", () => {
  const a = { timeStamp: 1, speed: 200, accuracy: 0.9 };
  const b = { timeStamp: 2, speed: 250, accuracy: 0.95 };

  equal(textOf(<CheckInsRow checkIns={[a]} />), "");
  equal(
    textOf(<CheckInsRow checkIns={[a, b]} />),
    "Check-ins:Speed 40.0wpm → 50.0wpm, accuracy 90% → 95%, over 2 check-ins on ordinary text.",
  );
});
