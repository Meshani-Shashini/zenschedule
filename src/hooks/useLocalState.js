import { useEffect, useState } from "react";

export const useLocalState = (key, initialValue, migrate = (value) => value) => {
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? migrate(JSON.parse(saved)) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // App-level persistence effect remains responsible for visible quota feedback.
    }
  }, [key, value]);

  return [value, setValue];
};
