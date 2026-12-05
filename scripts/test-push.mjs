import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { validPushEndpoint, validPushKey } from "../src/lib/push-validation.ts";

for (const endpoint of [
  "https://fcm.googleapis.com/fcm/send/random",
  "https://updates.push.services.mozilla.com/wpush/v2/random",
  "https://web.push.apple.com/QAbc",
  "https://bn1.notify.windows.com/w/?token=abc",
]) assert.equal(validPushEndpoint(endpoint), true, endpoint);
for (const endpoint of [
  "http://fcm.googleapis.com/anything", "https://127.0.0.1/private", "https://fcm.googleapis.com.attacker.test/", "https://fcm.googleapis.com:8443/", "https://a:pass@fcm.googleapis.com/", "https://fcm.googleapis.com/#fragment",
]) assert.equal(validPushEndpoint(endpoint), false, endpoint);
const point = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString("base64url");
const auth = Buffer.alloc(16, 2).toString("base64url");
assert.equal(validPushKey(point, 65), true);
assert.equal(validPushKey(auth, 16), true);
assert.equal(validPushKey(point + "=", 65), false);
assert.equal(validPushKey(Buffer.alloc(65, 1).toString("base64url"), 65), false);

const handlers = {};
const shown = [];
const opened = [];
const self = {
  location: { origin: "https://example.test" },
  registration: { showNotification: async (title, options) => { shown.push({ title, ...options }); } },
  clients: { matchAll: async () => [], openWindow: async (url) => { opened.push(url); } },
  addEventListener: (name, callback) => { handlers[name] = callback; },
};
vm.runInNewContext(await readFile(new URL("../public/sw.js", import.meta.url), "utf8"), { self, URL });
let pending;
handlers.push({ data: { json: () => ({ body: "Vous avez une notification.", url: "https://attacker.test" }) }, waitUntil: (promise) => { pending = promise; } });
await pending;
assert.equal(shown[0].title, "BTCsanté+");
assert.equal(shown[0].data.url, "/espace");
handlers.notificationclick({ notification: { data: { url: "https://attacker.test" }, close: () => {} }, waitUntil: (promise) => { pending = promise; } });
await pending;
assert.equal(opened[0], "https://example.test/espace", "clicks cannot navigate to external URLs");
handlers.push({ data: { json: () => ({ title: "Annonce", body: "Information publique", public: true }) }, waitUntil: (promise) => { pending = promise; } });
await pending;
assert.equal(shown[1].data.url, "/");
handlers.push({ data: { json: () => { throw new Error("bad payload"); } }, waitUntil: (promise) => { pending = promise; } });
await pending;
assert.equal(shown[2].body, "Une notification est disponible.");
console.log("Web Push : validation des fournisseurs et notifications sûres vérifiées.");
