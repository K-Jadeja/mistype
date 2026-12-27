# keybr.com history

A browser extension which brings your typing history from [keybr.com](https://www.keybr.com/) to the adaptive typing
tests. Browsers do not let a web site read the data of another one, only an extension can do it.

Install it once, there is nothing else to do. New lessons from keybr.com are added every time when you open the typing
tests, but not more often than once in five minutes. It works with and without an account on keybr.com.

## Install

It works in Chrome, Edge, Brave and other browsers based on Chromium.

1. Open `chrome://extensions`.
2. Turn on *Developer mode* in the top right corner.
3. Click *Load unpacked* and select this directory.

## What it does with your data

It reads only the typing history from keybr.com, and gives it only to the addresses listed in
[`manifest.json`](./manifest.json). It does not change anything on keybr.com and does not send anything anywhere else.
If you are logged in to the typing tests, then the added lessons are saved in your account there, the same as any other
lessons.

The history has the speed and the number of mistakes for each letter. It does not have wrong Shift keys, mixed up
letters or slow pairs, because keybr.com does not record them.

## Before publishing

Replace `http://localhost:3000/*` in `manifest.json` with the address of your web site. Any page at the listed address
can ask for the history.
