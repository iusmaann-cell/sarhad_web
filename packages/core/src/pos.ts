/**
 * The connection code the owner copies from the website back office into the
 * POS back office. It holds everything the POS server needs to reach this
 * website's database: its address, the public key and the connection key.
 * The POS reads the same format (src/website/connection-code.ts in the POS backend).
 */
const PREFIX = "sarhad-pos.";

export type PosConnection = { url: string; publishableKey: string; key: string };

export function encodePosConnection(c: PosConnection): string {
  const json = JSON.stringify({ v: 1, url: c.url, pub: c.publishableKey, key: c.key });
  return PREFIX + btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
