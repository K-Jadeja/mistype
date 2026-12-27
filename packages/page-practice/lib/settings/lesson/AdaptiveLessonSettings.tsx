import { type AdaptiveLesson, lessonProps } from "@keybr/lesson";
import { useSettings } from "@keybr/settings";
import {
  Button,
  CheckBox,
  Description,
  Explainer,
  Field,
  FieldList,
  FieldSet,
  Icon,
  Para,
} from "@keybr/widget";
import { mdiDeleteForever } from "@mdi/js";
import { type ReactNode } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { WeakSpotDetails } from "../../weakspots/WeakSpot.tsx";
import { LessonLengthProp } from "./LessonLengthProp.tsx";
import { TargetSpeedProp } from "./TargetSpeedProp.tsx";

const maxSpots = 10;

export function AdaptiveLessonSettings({
  lesson,
}: {
  readonly lesson: AdaptiveLesson;
}): ReactNode {
  const { formatMessage } = useIntl();
  return (
    <>
      <Explainer>
        <Description>
          <FormattedMessage
            id="lessonType.adaptive.description"
            defaultMessage="Every test is made from the mistakes you made in the previous ones. It finds the letters you mix up, the pairs you swap or type slowly, and the wrong use of Shift, then picks real words which practice exactly that. All keys are included by default."
          />
        </Description>
      </Explainer>
      <FieldSet
        legend={formatMessage({
          id: "t_Weak_spots",
          defaultMessage: "Weak spots",
        })}
      >
        <WeakSpotList lesson={lesson} />
      </FieldSet>
      <FieldSet
        legend={formatMessage({
          id: "t_Lesson_options",
          defaultMessage: "Lesson options",
        })}
      >
        <TargetSpeedProp />
        <ShiftSideProp />
        <LessonLengthProp />
      </FieldSet>
    </>
  );
}

function WeakSpotList({
  lesson,
}: {
  readonly lesson: AdaptiveLesson;
}): ReactNode {
  const { formatMessage } = useIntl();
  const { settings, updateSettings } = useSettings();
  const spots = lesson.findWeakSpots().slice(0, maxSpots);
  const isEmpty = lesson.mistakes.profile.counts.letters.size === 0;
  return (
    <>
      {spots.length > 0 ? (
        spots.map((spot) => (
          <Para key={spot.id}>
            <WeakSpotDetails spot={spot} />
          </Para>
        ))
      ) : (
        <Para>
          <FormattedMessage
            id="adaptive.spots.none"
            defaultMessage="Nothing found yet. Complete a few tests first."
          />
        </Para>
      )}
      <FieldList>
        <Field>
          <Button
            size={16}
            icon={<Icon shape={mdiDeleteForever} />}
            label={formatMessage({
              id: "t_Forget_mistakes",
              defaultMessage: "Forget mistakes",
            })}
            title={formatMessage({
              id: "adaptive.forget.description",
              defaultMessage: "Delete everything learned from your mistakes.",
            })}
            disabled={isEmpty}
            onClick={() => {
              const message = formatMessage({
                id: "adaptive.forget.message",
                defaultMessage:
                  "Are you sure you want to delete everything learned from your mistakes? " +
                  "This operation is permanent and cannot be undone!",
              });
              if (window.confirm(message)) {
                lesson.mistakes.clear();
                // A new settings object makes the lesson load again.
                updateSettings(
                  settings.set(
                    lessonProps.type,
                    settings.get(lessonProps.type),
                  ),
                );
              }
            }}
          />
        </Field>
      </FieldList>
      <Explainer>
        <Description>
          <FormattedMessage
            id="adaptive.spots.description"
            defaultMessage="Mistakes from all kinds of lessons are included. Recent mistakes count more than the old ones. They are kept only in this browser, separately for each keyboard layout."
          />
        </Description>
      </Explainer>
    </>
  );
}

function ShiftSideProp(): ReactNode {
  const { formatMessage } = useIntl();
  const { settings, updateSettings } = useSettings();
  return (
    <>
      <FieldList>
        <Field>
          <CheckBox
            label={formatMessage({
              id: "t_Check_which_Shift_",
              defaultMessage: "Check which Shift key I use",
            })}
            checked={settings.get(lessonProps.adaptive.shiftSide)}
            onChange={(value) => {
              updateSettings(
                settings.set(lessonProps.adaptive.shiftSide, value),
              );
            }}
          />
        </Field>
      </FieldList>
      <Explainer>
        <Description>
          <FormattedMessage
            id="settings.shiftSide.description"
            defaultMessage="In touch typing you hold Shift with the opposite hand, for example the right Shift for the letter A. Disable this option if you use only one Shift key on purpose."
          />
        </Description>
      </Explainer>
    </>
  );
}
