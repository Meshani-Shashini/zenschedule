import { useEffect, useState } from "react";
import { useVault } from "../components/VaultProvider";

export const useLocalState = (key, initialValue, migrate = (value) => value) => {
  const vault = useVault();
  const encrypted = !!vault?.active;
  const [value, setValue] = useState(() => {
    if (encrypted) return initialValue;
    try {
      const saved = localStorage.getItem(key);
      return saved ? migrate(JSON.parse(saved)) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const [loaded, setLoaded] = useState(!encrypted);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!encrypted) {
      setLoaded(true);
      return undefined;
    }

    let active = true;
    vault.readValue(key, initialValue)
      .then((saved) => {
        if (!active) return;
        setValue(migrate(saved));
        setLoaded(true);
      })
      .catch((error) => {
        console.error("Could not read encrypted local state:", error);
        if (active) {
          setLoadFailed(true);
          setLoaded(true);
        }
      });

    return () => { active = false; };
  }, [encrypted, key, vault?.readValue]);

  useEffect(() => {
    if (!loaded || loadFailed) return undefined;
    if (encrypted) {
      const timer = setTimeout(() => {
        vault.writeValue(key, value).catch((error) => {
          console.error("Could not write encrypted local state:", error);
        });
      }, 500);
      return () => clearTimeout(timer);
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // App-level persistence effect remains responsible for visible quota feedback.
    }
    return undefined;
  }, [encrypted, key, loadFailed, loaded, value, vault?.writeValue]);

  return [value, setValue];
};
