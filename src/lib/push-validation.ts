/** Push endpoints are bearer capabilities. Limit hosts to known browser push
 * services so a submitted endpoint cannot be used to probe internal services. */
export function validPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const provider = host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
    return value.length <= 2048 && url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash && provider;
  } catch { return false; }
}

export function validPushKey(value: string, bytes: number) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === bytes && decoded.toString("base64url") === value && (bytes !== 65 || decoded[0] === 4);
}
