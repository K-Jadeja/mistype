import { type WeakSpot } from "./weakspots.ts";

/** What the next adaptive test is about, and why. */
export type AdaptivePlan =
  | {
      /** The first test, nothing is known about the user yet. */
      readonly kind: "first";
    }
  | {
      /** Ordinary text to measure the real progress. */
      readonly kind: "checkIn";
    }
  | {
      /** Ordinary text because there is nothing to fix. */
      readonly kind: "clean";
    }
  | {
      /** The text is full of the weak spots. */
      readonly kind: "practice";
      /** The current weak spots, the worst first. */
      readonly targets: readonly WeakSpot[];
      /** A weak spot fixed some time ago, to check that it is still so. */
      readonly review: WeakSpot | null;
    };

export function practicedSpots(plan: AdaptivePlan): readonly WeakSpot[] {
  if (plan.kind === "practice") {
    const { targets, review } = plan;
    return review != null ? [...targets, review] : targets;
  } else {
    return [];
  }
}
