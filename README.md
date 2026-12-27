# [Mistype](https://k-jadeja.github.io/mistype/)

[![CI](https://github.com/K-Jadeja/mistype/actions/workflows/ci.yml/badge.svg)](https://github.com/K-Jadeja/mistype/actions/workflows/ci.yml)

**Typing tests that learn from your mistakes.** Mistype finds out what goes wrong when you type, and makes each next
test from it.

**[Try it →](https://k-jadeja.github.io/mistype/)** No account, no ads, no trackers. Everything stays in your browser.

<p align="center">
    <img src="assets/screenshot.png" alt="A typing test made from the mistakes in the previous ones" width="800"/>
</p>

## What it does

Most typing sites tell you how fast you are. Some also find the letters which are slow. Mistype finds out *what went
wrong*:

* **Shift.** Holding Shift with the wrong hand, releasing it too early, or keeping it down for too long.
* **Mixed up letters.** Which letter you hit instead of the right one.
* **Pairs.** Letters typed in the wrong order, and pairs which are slow even if each letter is fast.

Then it picks real words which practice exactly that. Recent mistakes count more than the old ones. A weak spot which
you have fixed goes away, and comes back later to check that it is still fixed. The tests are difficult on purpose, so
every sixth one is a check-in with ordinary text, which shows your real progress.

Have you practiced on keybr.com before? Install the [browser extension](./extension/README.md), and your history from
there is added automatically, so the very first test is made from it.

## How it works

```
keystrokes ──▶ MistakeTracker ──▶ MistakeProfile ──▶ findWeakSpots ──▶ AdaptiveLesson ──▶ next test
               what went wrong    fades with time     what is worst     words which practice it
```

The code is in [`packages/keybr-lesson/lib/adaptive`](./packages/keybr-lesson/lib/adaptive), and it does not depend on
the user interface.

## Based on keybr.com

Mistype is a modified version of [keybr.com](https://github.com/aradzie/keybr.com) by Aliaksandr Radzivanovich, changed
since December 2026. The user interface, the languages, the keyboard layouts, the guided lessons and the statistics
come from there. It is a separate project, not affiliated with keybr.com. What is new here:

* the adaptive tests,
* the browser extension which adds the history from keybr.com,
* a version of the site which is made of static files and does not need a server.

## Run it on your computer

You need [NodeJS](https://nodejs.org/) v26. To build the site as it is on GitHub Pages:

```shell
npm install
env STATIC_SITE_URL=http://localhost:8080/ npm run build-site
npx http-server build/site
```

Accounts, high scores and multiplayer from keybr.com need a server, so they are not on the public site.
[Getting started](./docs/getting_started.md) explains how to run everything, and how to run the tests.

## Contribute

[Report a problem or suggest an idea](https://github.com/K-Jadeja/mistype/issues). New languages, layouts and
translations are better sent to [keybr.com](https://github.com/aradzie/keybr.com), so that everybody gets them.

## License

Released under the [GNU Affero General Public License v3.0](./LICENSE), the same as keybr.com.
