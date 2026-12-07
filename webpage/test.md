---
title: Tab-switch detection test | Focus Spoofer
description: Live page that shows whether a website can detect you switching tabs, leaving the window or fingerprinting your canvas, WebGL and audio.
url: https://focus.oddworks.us/test
---

# Tab-switch detection test

This page at https://focus.oddworks.us/test shows, live, what a website can detect when you leave its tab. Press start, leave the tab when the countdown hits zero, then come back. The page reports how long you were away, how you left (a guess from your last mouse and keyboard activity on the page), and every focus and visibility event it caught. The test runs in the browser; open it in a real browser to use it.

To check [Focus Spoofer](https://focus.oddworks.us/), run the test once with the extension off and once with it on. With protection on, nothing fires: the event log stays empty.

## What each check means

| Check | Without protection, after a tab switch | With Focus Spoofer |
|---|---|---|
| `visibilitychange` / `document.hidden` | Log shows "Visibility: hidden", then "visible" | No entries; `hidden` stays `false` |
| Window `blur` / `focus` | Log shows "Window blurred", then "focused" | No entries |
| `document.hasFocus()` | `false` while you're away | Always `true` |
| Canvas, WebGL, audio hash | Same value on every reload (a stable fingerprint) | Changes on every reload, unless fingerprint randomization is off in Settings |

## Fingerprint check

The page also computes hashes from how your device draws a canvas, renders WebGL and processes audio. Reload with the extension off and they stay the same. Turn it on and they change on every load.

## What a page can't see

No web page can see which site you went to or read your other tabs. It only knows that it lost focus or was hidden, when, and for how long.

Other signals exist that no browser extension can hide from every site, such as server-side activity timing. The [FAQ](https://focus.oddworks.us/#faq) covers what Focus Spoofer does and doesn't cover, and the blog explains [how to read the test results](https://blog.oddworks.us/how-to-read-tab-switch-test-results/).
