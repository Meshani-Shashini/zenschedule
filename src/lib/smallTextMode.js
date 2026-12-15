export const applySmallTextMode = (enabled, root = document.documentElement) => {
  root.classList.toggle("small-text-mode", enabled);
  root.classList.toggle("compact-mode", enabled);
  root.style.setProperty("--fs-scale", enabled ? "0.88" : "1");
};
