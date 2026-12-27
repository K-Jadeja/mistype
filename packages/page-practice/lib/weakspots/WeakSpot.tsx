import { useIntlNumbers } from "@keybr/intl";
import { type WeakSpot } from "@keybr/lesson";
import { Kbd } from "@keybr/widget";
import { type ReactNode } from "react";
import { FormattedMessage } from "react-intl";

const maxChars = 6;

/** Shows letters the same way as they are printed on the keys. */
export function Keys({ text }: { readonly text: string }): ReactNode {
  const upper = text.toLocaleUpperCase();
  return <Kbd>{upper.length === text.length ? upper : text}</Kbd>;
}

/** Shows characters as they are, because the case is important. */
export function Chars({
  chars,
}: {
  readonly chars: readonly string[];
}): ReactNode {
  return chars.slice(0, maxChars).map((char, index) => (
    <span key={char}>
      {index > 0 && " "}
      <Kbd>{char}</Kbd>
    </span>
  ));
}

/** A short name of a weak spot. */
export function WeakSpotName({ spot }: { readonly spot: WeakSpot }): ReactNode {
  switch (spot.kind) {
    case "letter":
      return <Keys text={spot.letter} />;
    case "swap":
    case "pair":
    case "slow":
      return <Keys text={spot.pair} />;
    case "wrongShift":
      return spot.hand === "left" ? (
        <strong>
          <FormattedMessage
            id="adaptive.spot.leftHand"
            defaultMessage="Left-hand capitals"
          />
        </strong>
      ) : (
        <strong>
          <FormattedMessage
            id="adaptive.spot.rightHand"
            defaultMessage="Right-hand capitals"
          />
        </strong>
      );
    case "missedShift":
    case "heldShift":
      return (
        <strong>
          <FormattedMessage
            id="adaptive.spot.capitals"
            defaultMessage="Capitals"
          />
        </strong>
      );
  }
}

/** The name of a weak spot, and what is wrong with it. */
export function WeakSpotDetails({
  spot,
}: {
  readonly spot: WeakSpot;
}): ReactNode {
  return (
    <>
      <WeakSpotName spot={spot} />{" "}
      {"chars" in spot && spot.chars.length > 0 && (
        <>
          <Chars chars={spot.chars} />{" "}
        </>
      )}
      <Reason spot={spot} />
    </>
  );
}

function Reason({ spot }: { readonly spot: WeakSpot }): ReactNode {
  const { formatNumber, formatPercents } = useIntlNumbers();
  const rate =
    "count" in spot && spot.count > 0
      ? formatPercents(Math.min(1, spot.misses / spot.count), 0)
      : "";
  switch (spot.kind) {
    case "letter":
      return spot.instead != null ? (
        <FormattedMessage
          id="adaptive.reason.letterInstead"
          defaultMessage="You miss it {rate} of the time, mostly by hitting {instead}."
          values={{ rate, instead: <Keys text={spot.instead} /> }}
        />
      ) : (
        <FormattedMessage
          id="adaptive.reason.letter"
          defaultMessage="You miss it {rate} of the time."
          values={{ rate }}
        />
      );
    case "swap":
      return (
        <FormattedMessage
          id="adaptive.reason.swap"
          defaultMessage="You type these letters in the wrong order {rate} of the time."
          values={{ rate }}
        />
      );
    case "pair":
      return (
        <FormattedMessage
          id="adaptive.reason.pair"
          defaultMessage="You miss the second letter {rate} of the time."
          values={{ rate }}
        />
      );
    case "slow":
      return (
        <FormattedMessage
          id="adaptive.reason.slow"
          defaultMessage="You type it right, but {ratio} times slower than your usual pair of letters."
          values={{ ratio: formatNumber(spot.ratio, 1) }}
        />
      );
    case "wrongShift":
      return spot.hand === "left" ? (
        <FormattedMessage
          id="adaptive.reason.useRightShift"
          defaultMessage="You use the left Shift {rate} of the time. Hold the right one instead."
          values={{ rate }}
        />
      ) : (
        <FormattedMessage
          id="adaptive.reason.useLeftShift"
          defaultMessage="You use the right Shift {rate} of the time. Hold the left one instead."
          values={{ rate }}
        />
      );
    case "missedShift":
      return (
        <FormattedMessage
          id="adaptive.reason.missedShift"
          defaultMessage="Shift is not down yet, or not anymore, {rate} of the time."
          values={{ rate }}
        />
      );
    case "heldShift":
      return (
        <FormattedMessage
          id="adaptive.reason.heldShift"
          defaultMessage="Shift stays down too long {rate} of the time, so the letter next to it becomes a capital as well."
          values={{ rate }}
        />
      );
  }
}
