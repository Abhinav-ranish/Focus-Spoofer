---
title: Keep Videos Playing When You Switch Tabs | Focus Spoofer
description: Free Chrome extension that keeps TikTok, Twitch and course videos playing when you switch tabs, minimize Chrome or use another window.
url: https://focus.oddworks.us/
---

# Focus Spoofer: keep videos playing when you switch tabs

Focus Spoofer is a free Chrome extension that stops websites from detecting when you switch tabs, minimize the window or click into another app, so videos, streams and timers keep running in the background. It works in Chrome, Brave and Microsoft Edge, needs no account, and only acts on the tabs you turn it on for.

- Install: [Chrome Web Store](https://chromewebstore.google.com/detail/focus-spoofer/ejgeaphjlcnmjgadkcljhchgbaiioihh)
- Check it works: [live tab-switch detection test](https://focus.oddworks.us/test)
- Price: free. No account. Current version: 1.9.0.
- Source: [github.com/Abhinav-ranish/Focus-Spoofer](https://github.com/Abhinav-ranish/Focus-Spoofer)

## Three ways a tab tells on you

Focus Spoofer covers all three on the tabs you turn it on for. Everything else on the page works as normal.

### You switch tabs

Without it, the site notices the moment you open another tab. Videos pause and timers stop.

With Focus Spoofer, the site thinks you never left and keeps running at full speed in the background: `document.hidden` stays `false`, `document.visibilityState` stays `"visible"`, `visibilitychange` and `pagehide` never reach the page, and `requestAnimationFrame` and `requestVideoFrameCallback` keep firing.

### You use another app

Without it, clicking into another window or a second monitor, or moving your mouse off the page, counts as leaving too.

With Focus Spoofer, the page stays focused the whole time: `document.hasFocus()` returns `true` and window-level `blur` and `mouseleave` events are blocked. Menus, forms and other element-level focus and hover events on the page still work normally.

### Your device is tracked

Without it, sites can quietly recognize your device from how it draws graphics, even without cookies.

With Focus Spoofer, tiny random changes to canvas, WebGL and audio output make you look like a different device on every visit. This is on by default and can be turned off in Settings.

## One switch per tab

Click the extension icon and flip the switch for the tab you're on, or tick "Always protect this site" to protect a site every time you visit. Changing it reloads the tab so protection starts before the page's own scripts. The settings page holds always-on sites, fingerprint randomization, and usage statistics that stay off unless you turn them on.

## What it won't do

- **Beat proctoring or anti-cheat.** Exam and anti-cheat software watch far more than a web page can. Focus Spoofer doesn't try to get around them, and you shouldn't rely on it for that.
- **Run everywhere.** It works on regular web pages in Chrome, Brave and Edge. Browser pages like `chrome://`, the Chrome Web Store and the built-in PDF viewer are off limits to every extension.
- **Collect your browsing.** No account, no history, no sites. Usage statistics are off unless you opt in, and even then they're daily counts with no ID. See the [privacy policy](https://focus.oddworks.us/privacy).

## Questions

### How do I stop a website from detecting that I switched tabs?

Install Focus Spoofer, open the site, click the extension icon and turn the switch on. The tab reloads with protection active: `document.hidden` stays false, `visibilitychange` and window `blur` events never reach the page, and `document.hasFocus()` returns true. To protect a site on every visit, tick "Always protect this site".

### Why does a video or lecture pause when I switch tabs?

Many players listen for the Page Visibility API's `visibilitychange` event or the window `blur` event and pause as soon as the tab is hidden. Some also notice that animation frames stop while a tab is in the background. Focus Spoofer answers all three, so the player keeps going.

### Why do TikTok, Twitch or course videos pause when I switch tabs?

Sites like these check whether their tab is still visible and focused, using the Page Visibility API and the window `blur` event, and pause or lower playback when it isn't. Turn Focus Spoofer on for that tab, or tick "Always protect this site", and the page keeps seeing a visible, focused tab, so playback carries on while you work in another tab or window.

### How do I disable the Page Visibility API in Chrome?

Chrome has no setting for it. An extension has to override it inside the page before the site's own scripts run. Focus Spoofer does this at `document_start`, only on the tabs or sites you choose, and leaves every other tab untouched.

### Is Focus Spoofer free, and does it collect my data?

It is free, with no account. Your browsing history, the sites you visit and page content never leave your browser. Optional anonymous usage statistics (daily counts, no identifier) are off unless you turn them on. Details are in the [privacy policy](https://focus.oddworks.us/privacy).

### Which browsers does it work in?

Chrome, Brave and Microsoft Edge on Windows, macOS, Linux and ChromeOS. It is a Manifest V3 extension installed from the Chrome Web Store. Firefox and Safari are not supported.

### How can I check that it's working?

Open the [live tab-switch detection test](https://focus.oddworks.us/test), turn Focus Spoofer on for that tab, switch to another tab for a few seconds and come back. With protection on, the event log stays empty.

### Will it get around exam proctoring or anti-cheat software?

No, and it isn't meant to. Proctoring and anti-cheat tools can watch far more than a web page sees, such as the whole screen, other processes or the camera. Focus Spoofer only changes what a page can learn through the Page Visibility API, focus events and frame timing.

## More

- [Guides on the oddworks blog](https://blog.oddworks.us/): fixes for videos that pause when you switch tabs, tabs that sleep or slow down, and how the Page Visibility API works.
- Made by oddworks. Translated pages: [বাংলা](https://focus.oddworks.us/bn/), [हिन्दी](https://focus.oddworks.us/hi/), [ಕನ್ನಡ](https://focus.oddworks.us/kn/), [മലയാളം](https://focus.oddworks.us/ml/), [Tiếng Việt](https://focus.oddworks.us/vi/), [Bahasa Indonesia](https://focus.oddworks.us/id/), [Español](https://focus.oddworks.us/es/), [Português (Brasil)](https://focus.oddworks.us/pt-br/), [Українська](https://focus.oddworks.us/uk/), [Русский](https://focus.oddworks.us/ru/), [Magyar](https://focus.oddworks.us/hu/), [Türkçe](https://focus.oddworks.us/tr/), [简体中文](https://focus.oddworks.us/zh-cn/), [繁體中文](https://focus.oddworks.us/zh-tw/), [日本語](https://focus.oddworks.us/ja/).
