import { LS_KEY } from "./storage";

export const loadSavedRaw = () => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY)) || null;
  } catch {
    return null;
  }
};
