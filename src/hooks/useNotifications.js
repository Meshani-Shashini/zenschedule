import { useEffect, useRef, useState } from "react";
import { useTombstoned } from "./useTombstoned";

export const appendNotificationLogRows = (activeRows, incomingRows, knownRows = [], limit = 100) => {
  const knownIds = new Set([...knownRows, ...activeRows].map((row) => row.id));
  const knownKeys = new Set([...knownRows, ...activeRows].map((row) => row.key).filter(Boolean));
  const appended = [];

  for (const row of incomingRows) {
    if (knownIds.has(row.id) || (row.key && knownKeys.has(row.key))) continue;
    appended.push(row);
    knownIds.add(row.id);
    if (row.key) knownKeys.add(row.key);
  }

  return [...activeRows, ...appended].slice(-limit);
};

export const setBrowserNotificationEnabled = async ({
  enabled,
  permission,
  requestPermission,
  clearTriggers,
}) => {
  if (!enabled) {
    await clearTriggers();
    return { enabled: false, permission };
  }
  if (permission === "denied") return { enabled: false, permission };
  const nextPermission = permission === "default"
    ? await requestPermission()
    : permission;
  return {
    enabled: nextPermission === "granted",
    permission: nextPermission,
  };
};

export const useNotifications = (saved) => {
  const notificationsCollection = useTombstoned(saved.notifs || []);
  const { items: notifs, rawItems: rawNotifs, set: setNotifs, replace: replaceNotifs } = notificationsCollection;
  const [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const [notifO, setNotifO] = useState(false);
  const [missedList, setMissedList] = useState([]);
  const [missedOpen, setMissedOpen] = useState(false);
  const [triggerStatus, setTriggerStatus] = useState("checking");
  const [triggerSupported, setTriggerSupported] = useState(false);
  const [nfTitle, setNfTitle] = useState("");
  const [nfDate, setNfDate] = useState("");
  const [nfTime, setNfTime] = useState("");
  const [nfTried, setNfTried] = useState(false);
  const [cmdIn, setCmdIn] = useState("");
  const [cmdLog, setCmdLog] = useState([]);
  const [testRes, setTestRes] = useState(null);
  const notificationLogCollection = useTombstoned(saved.notifLog || []);
  const { items: notifLog, rawItems: rawNotifLog, set: setNotifLog, replace: replaceNotifLog } = notificationLogCollection;
  const [notifOn, setNotifOn] = useState(!!saved.notifOn);
  const logSeen = useRef({});
  const notifSeen = useRef({});
  const missedApplied = useRef(false);

  useEffect(() => {
    if (notifO && "Notification" in window) setPerm(Notification.permission);
  }, [notifO]);

  return {
    cmdIn, cmdLog, logSeen, missedApplied, missedList, missedOpen, nfDate, nfTime, nfTitle, nfTried,
    notifLog, rawNotifLog, notifO, notifOn, notifSeen, notifs, rawNotifs, perm, setCmdIn, setCmdLog, setMissedList,
    setMissedOpen, setNfDate, setNfTime, setNfTitle, setNfTried, setNotifLog, setNotifO,
    replaceNotifLog, replaceNotifs, setNotifOn, setNotifs, setPerm, setTestRes,
    setTriggerStatus, setTriggerSupported, testRes, triggerStatus, triggerSupported,
  };
};
