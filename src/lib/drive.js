const GOOGLE_IDENTITY_URL = "https://accounts.google.com/gsi/client";
let googleIdentityPromise;

export const loadGoogleIdentity = () => {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (googleIdentityPromise) return googleIdentityPromise;

  googleIdentityPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GOOGLE_IDENTITY_URL}"]`);
    const script = existing || document.createElement("script");
    const onLoad = () => {
      if (window.google?.accounts?.oauth2) resolve(window.google);
      else {
        script.remove();
        reject(new Error("Google Identity Services loaded without its OAuth API."));
      }
    };
    const onError = () => {
      script.remove();
      reject(new Error("Google Identity Services could not be loaded."));
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      script.src = GOOGLE_IDENTITY_URL;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }).catch((error) => {
    googleIdentityPromise = undefined;
    throw error;
  });

  return googleIdentityPromise;
};
