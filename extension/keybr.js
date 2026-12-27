/* global chrome */

// Runs on keybr.com, inside of the hidden page of this extension. Only a page
// of keybr.com can read the history, other web sites have no access to it.

if (
  window.parent !== window &&
  window.location.ancestorOrigins[0] ===
    new URL(chrome.runtime.getURL("/")).origin
) {
  readHistory()
    .catch((err) => ({ error: String(err) }))
    .then((history) =>
      chrome.runtime.sendMessage({ type: "keybr-history", history }),
    );
}

/** Finds the history in the same places and in the same order as keybr.com. */
async function readHistory() {
  return (
    (await readAccountHistory()) ??
    (await readBrowserHistory()) ?? { results: [] }
  );
}

/** Users with an account have their history on the server. */
async function readAccountHistory() {
  const response = await fetch("/_/sync/data");
  if (response.status === 403) {
    return null; // Not logged in.
  }
  if (!response.ok) {
    throw new Error(`keybr.com replied with status ${response.status}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length === 0) {
    return null;
  }
  return { file: bytes.toBase64?.() ?? toBase64(bytes) };
}

/** Everybody else has it in the browser. */
async function readBrowserHistory() {
  // Opening a missing database creates it, and this would break keybr.com.
  const databases = await indexedDB.databases();
  if (!databases.some(({ name }) => name === "history")) {
    return null;
  }
  const db = await toPromise(indexedDB.open("history"));
  try {
    const store = db.transaction("history", "readonly").objectStore("history");
    return { results: await toPromise(store.getAll()) };
  } finally {
    db.close();
  }
}

function toPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
