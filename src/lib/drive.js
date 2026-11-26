export const loadGoogleIdentity = () => new Promise((resolve, reject) => {
  if (window.google?.accounts) {
    resolve(window.google);
    return;
  }
  const script = document.createElement("script");
  script.src = "https://accounts.google.com/gsi/client";
  script.onload = () => resolve(window.google);
  script.onerror = () => reject(new Error("Can't reach Google. Check your internet connection."));
  document.head.appendChild(script);
});
