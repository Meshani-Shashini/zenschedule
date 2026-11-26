export const b64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
export const unb64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

export const hashPin = async (code, saltB64) => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  return b64(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: unb64(saltB64), iterations: 150000, hash: "SHA-256" },
    key,
    256
  ));
};
