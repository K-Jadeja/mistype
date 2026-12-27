import { useIntlNumbers } from "@keybr/intl";
import {
  type AdaptivePlan,
  type CheckIn,
  groupSlips,
  lessonProps,
  type Slip,
  type SlipGroup,
} from "@keybr/lesson";
import { IndicatorRow, names, useFormatter } from "@keybr/lesson-ui";
import { useSettings } from "@keybr/settings";
import { memo, type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import {
  Chars,
  Keys,
  WeakSpotDetails,
  WeakSpotName,
} from "../weakspots/WeakSpot.tsx";
import * as styles from "./AdaptiveIndicators.module.less";

const maxSlips = 5;

/** Explains what this test is about and why. */
export const PlanRow = memo(function PlanRow({
  plan,
}: {
  readonly plan: AdaptivePlan;
}): ReactNode {
  const { formatMessage } = useIntl();
  return (
    <IndicatorRow
      id={names.plan}
      name={formatMessage({
        id: "t_This_test",
        defaultMessage: "This test",
      })}
    >
      <div className={styles.lines}>
        <PlanDetails plan={plan} />
      </div>
    </IndicatorRow>
  );
});

function PlanDetails({ plan }: { readonly plan: AdaptivePlan }): ReactNode {
  switch (plan.kind) {
    case "first":
      return (
        <FormattedMessage
          id="adaptive.plan.first"
          defaultMessage="Ordinary text, to see how you type. The next tests will be made from your mistakes."
        />
      );
    case "checkIn":
      return (
        <FormattedMessage
          id="adaptive.plan.checkIn"
          defaultMessage="Check-in. This is ordinary text not aimed at your mistakes, to measure your real progress."
        />
      );
    case "clean":
      return (
        <FormattedMessage
          id="adaptive.plan.clean"
          defaultMessage="No weak spots found, so this is ordinary text."
        />
      );
    case "practice":
      return (
        <>
          {plan.targets.map((spot) => (
            <div key={spot.id} className={styles.line}>
              <WeakSpotDetails spot={spot} />
            </div>
          ))}
          {plan.review != null && (
            <div className={styles.line}>
              <WeakSpotName spot={plan.review} />{" "}
              <FormattedMessage
                id="adaptive.plan.review"
                defaultMessage="You have fixed this one, let’s check that it is still so."
              />
            </div>
          )}
        </>
      );
  }
}

/** Shows what went wrong in the previous test. */
export const SlipsRow = memo(function SlipsRow({
  slips,
}: {
  readonly slips: readonly Slip[];
}): ReactNode {
  const { formatMessage } = useIntl();
  const { settings } = useSettings();
  const shiftSide = settings.get(lessonProps.adaptive.shiftSide);
  const groups = groupSlips(
    slips.filter(({ kind }) => kind !== "wrongShift" || shiftSide),
  );
  const rest = groups
    .slice(maxSlips)
    .reduce((acc, { count }) => acc + count, 0);
  return (
    <IndicatorRow
      name={formatMessage({
        id: "t_Last_test",
        defaultMessage: "Last test",
      })}
    >
      <div className={styles.lines}>
        {groups.length === 0 && (
          <FormattedMessage
            id="adaptive.slips.none"
            defaultMessage="No mistakes."
          />
        )}
        {groups.slice(0, maxSlips).map((group, index) => (
          <span key={index} className={styles.slip}>
            <SlipDetails group={group} />
            {group.count > 1 && ` ×${group.count}`}
          </span>
        ))}
        {rest > 0 && (
          <FormattedMessage
            id="adaptive.slips.rest"
            defaultMessage="and {count} more"
            values={{ count: rest }}
          />
        )}
      </div>
    </IndicatorRow>
  );
});

function SlipDetails({
  group: { slip, chars },
}: {
  readonly group: SlipGroup;
}): ReactNode {
  switch (slip.kind) {
    case "mixup":
      return (
        <FormattedMessage
          id="adaptive.slip.mixup"
          defaultMessage="{instead} instead of {letter}"
          values={{
            instead: <Keys text={slip.instead} />,
            letter: <Keys text={slip.letter} />,
          }}
        />
      );
    case "skip":
      return (
        <FormattedMessage
          id="adaptive.slip.skip"
          defaultMessage="skipped {letter}"
          values={{ letter: <Keys text={slip.letter} /> }}
        />
      );
    case "repeat":
      return (
        <FormattedMessage
          id="adaptive.slip.repeat"
          defaultMessage="extra {letter}"
          values={{ letter: <Keys text={slip.letter} /> }}
        />
      );
    case "swap":
      return (
        <FormattedMessage
          id="adaptive.slip.swap"
          defaultMessage="swapped {pair}"
          values={{ pair: <Keys text={slip.pair} /> }}
        />
      );
    case "wrongShift":
      return slip.hand === "left" ? (
        <FormattedMessage
          id="adaptive.slip.leftShift"
          defaultMessage="left Shift for {letter}"
          values={{ letter: <Chars chars={chars} /> }}
        />
      ) : (
        <FormattedMessage
          id="adaptive.slip.rightShift"
          defaultMessage="right Shift for {letter}"
          values={{ letter: <Chars chars={chars} /> }}
        />
      );
    case "missedShift":
      return (
        <FormattedMessage
          id="adaptive.slip.missedShift"
          defaultMessage="no Shift for {letter}"
          values={{ letter: <Chars chars={chars} /> }}
        />
      );
    case "heldShift":
      return (
        <FormattedMessage
          id="adaptive.slip.heldShift"
          defaultMessage="Shift still down on {letter}"
          values={{ letter: <Chars chars={chars} /> }}
        />
      );
  }
}

/** Shows the real progress, measured only with ordinary text. */
export const CheckInsRow = memo(function CheckInsRow({
  checkIns,
}: {
  readonly checkIns: readonly CheckIn[];
}): ReactNode {
  const { formatMessage } = useIntl();
  const { formatPercents } = useIntlNumbers();
  const { formatSpeed } = useFormatter();
  const first = checkIns.at(0);
  const last = checkIns.at(-1);
  if (first == null || last == null || first === last) {
    return null;
  }
  return (
    <IndicatorRow
      name={formatMessage({
        id: "t_Check-ins",
        defaultMessage: "Check-ins",
      })}
    >
      <div className={styles.lines}>
        <FormattedMessage
          id="adaptive.checkIns"
          defaultMessage="Speed {speeda} → {speedb}, accuracy {accuracya} → {accuracyb}, over {count} check-ins on ordinary text."
          values={{
            speeda: formatSpeed(first.speed),
            speedb: <strong>{formatSpeed(last.speed)}</strong>,
            accuracya: formatPercents(first.accuracy, 1),
            accuracyb: <strong>{formatPercents(last.accuracy, 1)}</strong>,
            count: checkIns.length,
          }}
        />
      </div>
    </IndicatorRow>
  );
});
