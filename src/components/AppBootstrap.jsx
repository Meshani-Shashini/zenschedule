import { useState } from "react";
import { loadSavedRaw } from "../lib/bootstrap";
import App from "../App";

export const AppBootstrap = () => {
  const [savedRaw] = useState(loadSavedRaw);
  return <App savedRaw={savedRaw} />;
};
