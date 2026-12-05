import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

// Exercise the service worker without a browser or a production database.
const handlers = {};
const stored = [];
const deleted = [];
const fallback = { body: "offline notice" };
let network = async () => ({ body: "network" });
const self = {
  location: { origin: "https://example.test" },
  clients: { claim: async () => {} },
  skipWaiting: () => {},
  addEventListener: (name, fn) => { handlers[name] = fn; },
};
const caches = {
  open: async () => ({
    add: async (url) => stored.push(url),
    match: async (url) => url === "/offline.html" ? fallback : undefined,
  }),
  keys: async () => ["btcsante-plus-shell-v1", "btcsante-plus-shell-v2", "unrelated-cache"],
  delete: async (key) => { deleted.push(key); },
};
vm.runInNewContext(await readFile(new URL("../public/sw.js", import.meta.url), "utf8"), {
  self, caches, URL, Response, fetch: (...args) => network(...args),
});

let pending;
handlers.install({ waitUntil: (promise) => { pending = promise; } });
await pending;
assert.deepEqual(stored, ["/offline.html"], "only the static offline notice is cached");
handlers.activate({ waitUntil: (promise) => { pending = promise; } });
await pending;
assert.deepEqual(deleted, ["btcsante-plus-shell-v1"], "old app cache is removed without deleting unrelated caches");

function fetchEvent(url, mode = "navigate", method = "GET") {
  let response;
  handlers.fetch({ request: { url, mode, method }, respondWith: (promise) => { response = promise; } });
  return response;
}
assert.equal(fetchEvent("https://example.test/api/bootstrap"), undefined, "API is never intercepted");
assert.equal(fetchEvent("https://example.test/documents", "cors"), undefined, "non-navigation requests are never cached");
assert.equal(fetchEvent("https://example.test/espace", "navigate", "POST"), undefined, "mutations are not intercepted");
assert.equal(fetchEvent("https://other.test/", "navigate"), undefined, "external requests are not intercepted");
assert.equal((await fetchEvent("https://example.test/espace")).body, "network", "navigation uses the network");
network = async () => { throw new Error("offline"); };
assert.equal(await fetchEvent("https://example.test/espace"), fallback, "offline navigation shows a generic notice");
assert.deepEqual(stored, ["/offline.html"], "personal pages were not cached");
console.log("PWA: offline fallback and cache privacy checks passed.");
