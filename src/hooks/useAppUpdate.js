import { useEffect } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

export const useAppUpdate = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;

    let active = true;
    const checkForUpdates = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (active && registration) await registration.update();
      } catch (error) {
        console.error("Service worker update check failed:", error);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkForUpdates();
    };

    checkForUpdates();
    const intervalId = window.setInterval(checkForUpdates, 30 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const update = () => updateServiceWorker(true);
  const dismiss = () => {
    setNeedRefresh(false);
    setOfflineReady(false);
  };

  return { needRefresh, offlineReady, update, dismiss };
};
