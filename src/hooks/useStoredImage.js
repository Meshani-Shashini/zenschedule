import { useEffect, useState } from "react";
import { getImage, isImageDataUrl } from "../lib/imageStore";

export const useStoredImage = (receiptId, inlineFallback) => {
  const [stored, setStored] = useState({ receiptId: null, dataUrl: null });

  useEffect(() => {
    if (!receiptId) return;
    let active = true;
    const loadImage = () => getImage(receiptId).then((dataUrl) => {
      if (active) setStored({ receiptId, dataUrl });
    });
    window.addEventListener("zs-image-key-change", loadImage);
    loadImage();
    return () => {
      active = false;
      window.removeEventListener("zs-image-key-change", loadImage);
    };
  }, [receiptId]);

  const safeFallback = isImageDataUrl(inlineFallback) ? inlineFallback : null;
  if (!receiptId) return safeFallback;
  return stored.receiptId === receiptId ? stored.dataUrl || safeFallback : safeFallback;
};
