import { useEffect, useRef, useState } from "react";

export const useNotifications = (saved) => {
  const [notifs, setNotifs] = useState(saved.notifs || []);
  const [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const [notifO, setNotifO] = useState(false);
  const [missedList, setMissedList] = useState([]);
  const [missedOpen, setMissedOpen] = useState(false);
  const [triggerStatus, setTriggerStatus] = useState("checking");
  const [nfTitle, setNfTitle] = useState("");
  const [nfDate, setNfDate] = useState("");
  const [nfTime, setNfTime] = useState("");
  const [nfTried, setNfTried] = useState(false);
  const [cmdIn, setCmdIn] = useState("");
  const [cmdLog, setCmdLog] = useState([]);
  const [testRes, setTestRes] = useState(null);
  const [notifLog, setNotifLog] = useState(saved.notifLog || []);
  const [notifOn, setNotifOn] = useState(!!saved.notifOn);
  const logSeen = useRef({});
  const notifSeen = useRef({});
  const missedApplied = useRef(false);

  useEffect(() => {
    if (notifO && "Notification" in window) setPerm(Notification.permission);
  }, [notifO]);

  return {
    cmdIn, cmdLog, logSeen, missedApplied, missedList, missedOpen, nfDate, nfTime, nfTitle, nfTried,
    notifLog, notifO, notifOn, notifSeen, notifs, perm, setCmdIn, setCmdLog, setMissedList,
    setMissedOpen, setNfDate, setNfTime, setNfTitle, setNfTried, setNotifLog, setNotifO,
    setNotifOn, setNotifs, setPerm, setTestRes, setTriggerStatus, testRes, triggerStatus,
  };
};
