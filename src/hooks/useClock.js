import { useEffect, useState } from "react";

export const useClock = (interval = 5000) => {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return clock;
};
