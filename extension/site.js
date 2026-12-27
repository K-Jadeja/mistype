/* global chrome */

// Runs on the page with the typing tests, passes the history to it.

// Tells the page that the extension is installed.
document.documentElement.dataset.keybrHistory = "";

window.addEventListener("message", async ({ source, data }) => {
  if (source === window && data?.type === "get-keybr-history") {
    let history;
    try {
      history = await chrome.runtime.sendMessage({ type: "get-history" });
    } catch (err) {
      history = { error: String(err) }; // The extension was just updated.
    }
    window.postMessage(
      { type: "keybr-history", history },
      window.location.origin,
    );
  }
});
