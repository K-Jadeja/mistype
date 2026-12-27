# Mistype: history from keybr.com

A browser extension which adds your typing history from [keybr.com](https://www.keybr.com/) to
[Mistype](https://k-jadeja.github.io/mistype/), so the very first test there is already made for you. Browsers do not
let a web site read the data of another one, only an extension can do it.

Install it once, there is nothing else to do. New lessons from keybr.com are added every time when you open Mistype, but
not more often than once in five minutes. It works with and without an account on keybr.com.

This is not an official extension of keybr.com.

## Install

It works in Chrome, Edge, Brave and other browsers based on Chromium. It is not in the Chrome Web Store yet, so you
have to add it by hand:

1. [Download the extension](https://k-jadeja.github.io/mistype/extension.zip) and unpack it. Keep the directory, the
   browser loads the extension from it every time.
2. Open `chrome://extensions`.
3. Turn on *Developer mode* in the top right corner.
4. Click *Load unpacked* and select the unpacked directory.
5. Open [Mistype](https://k-jadeja.github.io/mistype/).

## What it does with your data

It reads only the typing history from keybr.com, and gives it only to the addresses listed in
[`manifest.json`](./manifest.json), which are Mistype and a copy of it running on your own computer. Any page at these
addresses can ask for the history. It does not change anything on keybr.com and does not send anything anywhere else.

The history has the speed and the number of mistakes for each letter. It does not have wrong Shift keys, mixed up
letters or slow pairs, because keybr.com does not record them.

If you host your own copy of Mistype, add its address to `manifest.json`.
