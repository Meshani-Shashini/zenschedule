import { useSyncExternalStore } from "react";

const SECOND = 1000;
let snapshot = Math.floor(Date.now() / SECOND) * SECOND;
let intervalId = null;
const listeners = new Set();

const getSnapshot = () => snapshot;

const publish = () => {
  const next = Math.floor(Date.now() / SECOND) * SECOND;
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
};

const clearTicker = () => {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
};

const syncVisibility = () => {
  clearTicker();
  if (document.hidden) return;
  publish();
  intervalId = setInterval(publish, SECOND);
};

const subscribe = (listener) => {
  listeners.add(listener);
  if (listeners.size === 1 && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", syncVisibility);
    syncVisibility();
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearTicker();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", syncVisibility);
      }
    }
  };
};

export const useNow = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
