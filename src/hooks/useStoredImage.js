import { useEffect, useState } from "react";
import { getImage } from "../lib/imageStore";

export const useStoredImage = (receiptId, inlineFallback) => {
  const [stored, setStored] = useState({ receiptId: null, dataUrl: null });

  useEffect(() => {
    if (!receiptId) return;
    let active = true;
    getImage(receiptId).then((dataUrl) => {
      if (active) setStored({ receiptId, dataUrl });
    });
    return () => { active = false; };
  }, [receiptId]);

  if (!receiptId) return inlineFallback || null;
  return stored.receiptId === receiptId ? stored.dataUrl || inlineFallback || null : inlineFallback || null;
};
