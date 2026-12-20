export const applySmallTextMode = (enabled, root = document.documentElement) => {
  root.classList.toggle("small-text-mode", enabled);
  root.classList.toggle("compact-mode", enabled);
  root.style.setProperty("--fs-scale", enabled ? "0.88" : "1");
};

export const applyFontSize = (fontSize, root = document.documentElement) => {
  const scale = fontSize === "small" ? "0.92" : fontSize === "large" ? "1.12" : "1";
  root.dataset.fontSize = fontSize === "small" || fontSize === "large" ? fontSize : "medium";
  root.style.setProperty("--zs-font-scale", scale);
  root.style.setProperty("--fs-scale", scale);
};
