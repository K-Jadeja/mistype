> **This is a modified version of [keybr.com](https://github.com/aradzie/keybr.com) by Aliaksandr Radzivanovich,
> changed since December 2026.** It adds adaptive tests, which are made from your own mistakes.
> It has the same license as the original, the GNU Affero General Public License v3.0.

## Adaptive tests

The original finds the letters which are slow. Adaptive tests also find out *what went wrong*, and make the next test
from it:

* **Shift.** Holding Shift with the wrong hand, releasing it too early, or keeping it down for too long.
* **Mixed up letters.** Which letter you hit instead of the right one.
* **Pairs.** Letters typed in the wrong order, and pairs which are slow even if each letter is fast.

Recent mistakes count more than the old ones. A weak spot which you have fixed goes away, and comes back later to check
that it is still fixed. The tests are difficult on purpose, so every sixth one is a check-in with ordinary text, which
shows your real progress.

Have you practiced on keybr.com before? Install the [browser extension](./extension/README.md), and your history from
there is added automatically, so the very first test is made from it.

Mistakes are kept only in your browser. The code is in [`packages/keybr-lesson/lib/adaptive`](./packages/keybr-lesson/lib/adaptive).

---

[![CI](https://github.com/aradzie/keybr.com/actions/workflows/ci.yml/badge.svg)](https://github.com/aradzie/keybr.com/actions/workflows/ci.yml)

# [keybr.com](https://www.keybr.com/) is not (just) a typing test

<p align="center">
    <img src="assets/screenshot.png" alt="screenshot" width="600"/>
</p>

It's the smartest way to learn touch typing and improve your typing speed.
On the surface, it looks pretty simple: it shows you a piece of text, and you type it out.
But the devil is in the details — keybr.com offers a few unique features:

* keybr.com tracks every single keystroke and computes statistics for each individual key.
* It automatically generates lessons that focus on your weakest keys.
* You can set your own target typing speed, and it tracks your progress toward that goal.
* It starts with a small set of the most frequent letters in your language.
* More letters are added once you reach the target speed with the current ones.
* It can even predict how many more lessons you will need to complete to reach your target speed.
* It provides a beautiful profile page with detailed graphs showing your learning progress.
* It offers plenty of modes and configuration options.

<p align="center">
    <img src="docs/assets/graph.png" alt="screenshot" width="600"/>
</p>

## Can I contribute?

Yes!

* **[Give us a ⭐️.](https://github.com/aradzie/keybr.com)** Help this project gain visibility and stand out.
* **[Report a bug.](https://github.com/aradzie/keybr.com/issues)** If something is not working, let us know.
* **[Suggest a feature.](https://github.com/aradzie/keybr.com/issues)** We are open to new ideas.
* **[Translate.](./docs/translations.md)** If you want to see keybr.com in your language.
* **[Getting started.](./docs/getting_started.md)** Launch a local instance of keybr.com, make a pull request.
* **[Add a keyboard.](docs/custom_keyboard.md)** Add a custom keyboard to keybr.com
* **[Add a language.](docs/custom_language.md)** Add a custom language to keybr.com
* **[Join our Discord server](https://discord.gg/gY4RA4enVH).** To discuss things in a less formal way.

## License

Released under the GNU Affero General Public License v3.0.
