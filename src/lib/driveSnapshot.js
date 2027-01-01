import { gunzipSync, gzipSync } from "fflate";

const MAGIC = new TextEncoder().encode("ZSBKP001");

export const serializeSnapshot = (snapshot) => {
  const json = new TextEncoder().encode(JSON.stringify(snapshot));
  const compressed = gzipSync(json);
  const bytes = new Uint8Array(MAGIC.length + compressed.length);
  bytes.set(MAGIC);
  bytes.set(compressed, MAGIC.length);
  return bytes;
};

export const parseSnapshot = (bytes) => {
  if (!(bytes instanceof Uint8Array) || bytes.length <= MAGIC.length) {
    throw new TypeError("The Drive backup is invalid or incomplete.");
  }
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (bytes[index] !== MAGIC[index]) throw new TypeError("Unsupported Drive backup format.");
  }
  const json = gunzipSync(bytes.subarray(MAGIC.length));
  return JSON.parse(new TextDecoder().decode(json));
};
