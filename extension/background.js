/* global chrome */

// Opens keybr.com in a hidden page, and passes the history from there
// to the typing tests.

const timeout = 5000;

let current = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "get-history") {
    // Several tabs may ask at the same time.
    current ??= readHistory().finally(() => {
      current = null;
    });
    current.then(sendResponse, (err) => sendResponse({ error: String(err) }));
    return true; // Will respond later.
  }
});

async function readHistory() {
  const history = Promise.withResolvers();
  const listener = (message) => {
    if (message.type === "keybr-history") {
      history.resolve(message.history);
    }
  };
  const timer = setTimeout(() => {
    history.reject(new Error("keybr.com does not respond"));
  }, timeout);
  chrome.runtime.onMessage.addListener(listener);
  try {
    if (await chrome.offscreen.hasDocument()) {
      await chrome.offscreen.closeDocument();
    }
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["IFRAME_SCRIPTING"],
      justification: "Read the typing history from keybr.com.",
    });
    return await history.promise;
  } finally {
    clearTimeout(timer);
    chrome.runtime.onMessage.removeListener(listener);
    await chrome.offscreen.closeDocument().catch(() => {});
  }
}
