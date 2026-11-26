export const loadTesseract = async () => {
  if (window.Tesseract) return window.Tesseract;
  const module = await import("tesseract.js");
  return module.default || module;
};
