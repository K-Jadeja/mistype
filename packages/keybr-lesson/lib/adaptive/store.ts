import { Layout } from "@keybr/keyboard";
import { type AnyProp, Preferences } from "@keybr/settings";
import { MistakeProfile } from "./profile.ts";

/**
 * Keeps the mistakes in the browser. Each keyboard layout has its own mistakes
 * because the fingers have to learn each of them separately.
 */
export class MistakeStore {
  /** Forgets the mistakes of all keyboard layouts. */
  static clearAll(): void {
    for (const layout of Layout.ALL) {
      Preferences.set(mistakesProp(layout), null);
    }
  }

  readonly #prop: AnyProp<MistakeProfile | null>;
  #profile: MistakeProfile;
  #saved = true;

  constructor(layout: Layout) {
    this.#prop = mistakesProp(layout);
    this.#profile = this.#load() ?? MistakeProfile.empty;
  }

  get profile(): MistakeProfile {
    return this.#profile;
  }

  update(change: (profile: MistakeProfile) => MistakeProfile): void {
    // Another browser tab may have changed it.
    this.#profile = change(this.#load() ?? this.#profile);
    try {
      Preferences.set(this.#prop, this.#profile);
      this.#saved = true;
    } catch (err) {
      // The storage is full or disabled, so remember until the page is closed.
      this.#saved = false;
      console.error("Cannot save the typing mistakes", err);
    }
  }

  clear(): void {
    this.update(() => MistakeProfile.empty);
  }

  #load(): MistakeProfile | null {
    if (this.#saved) {
      try {
        return Preferences.get(this.#prop);
      } catch {
        this.#saved = false;
      }
    }
    return null;
  }
}

function mistakesProp({ id }: Layout): AnyProp<MistakeProfile | null> {
  return {
    key: `mistakes.${id}`,
    defaultValue: null,
    toJson: (value) => value?.toJSON(),
    fromJson: (value) =>
      value != null ? MistakeProfile.fromJSON(value) : null,
  };
}
