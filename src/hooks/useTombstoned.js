import { useCallback, useMemo, useState } from "react";
import { activeRecords, replaceTombstonedRecords, updateTombstonedRecords } from "../lib/tombstones";

export const useTombstoned = (initialItems = [], { clock = Date.now } = {}) => {
  const [rawItems, setRawItems] = useState(initialItems);
  const set = useCallback((update) => {
    const now = clock();
    setRawItems((current) => {
      const currentItems = activeRecords(current);
      const proposed = typeof update === "function" ? update(currentItems) : update;
      return updateTombstonedRecords(current, proposed, now);
    });
  }, [clock]);
  const replace = useCallback((replacement) => {
    setRawItems((current) => replaceTombstonedRecords(
      typeof replacement === "function" ? replacement(current) : replacement,
    ));
  }, []);
  const items = useMemo(() => activeRecords(rawItems), [rawItems]);

  return { items, rawItems, set, replace };
};
