import React, { useState, useMemo, useEffect, useRef } from "react";
import { fmt, maskDate, p2, parseTimeS } from "./lib/time";
import { addDays, addMon, isoOf, parseDateS, streakOf } from "./lib/dates";
import { nextId, parse, parseNotifArgs } from "./lib/parse";
import { byPriority } from "./lib/priority";
import { baseAmt } from "./lib/finance";
import { migrate } from "./lib/storage";
import { medicationRefillNeeded, migrateMedications } from "./lib/medications";
import { removeTaskTargets, taskSeriesTargets } from "./lib/taskDelete";
import { taskStatus, taskStatusCounts } from "./lib/taskStatus";
import { missedRemindersBetween, syncNotificationTriggers } from "./lib/reminders";
import { validate } from "./lib/validate";
import { inWH, whSpan, whStats } from "./lib/workingHours";
import { parseVoice } from "./lib/voice";
import { loadTesseract } from "./lib/ocr";
import { loadGoogleIdentity } from "./lib/drive";
import { hashPin } from "./lib/security";
import { Card } from "./components/Card";
import { Chip } from "./components/Chip";
import { Empty } from "./components/Empty";
import { Bar } from "./components/Bar";
import { Err } from "./components/Err";
import { Sheet } from "./components/Sheet";
import { TaskRow } from "./components/TaskRow";

const mkIcon = (d) => ({ size = 24, color = "currentColor" }) => React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", style: { stroke: color }, strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", dangerouslySetInnerHTML: { __html: d } });
const CalendarClock = mkIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><circle cx="12" cy="16" r="3"/><path d="M12 15v1.5l1 .5"/>');
const Terminal = mkIcon('<path d="m4 17 6-6-6-6M12 19h8"/>');
const HeartPulse = mkIcon('<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/><path d="M3.2 12h4.4l1.4-2 2 4 1.4-2h5.4"/>');
const LayoutGrid = mkIcon('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>');
const Plus = mkIcon('<path d="M5 12h14M12 5v14"/>');
const Camera = mkIcon('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>');
const WifiOff = mkIcon('<path d="M12 20h.01M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8a15 15 0 0 0-10-3.8M5 12.9a10 10 0 0 1 5-2.7M19 12.9a10 10 0 0 0-2-1.5M2 2l20 20"/>');
const Check = mkIcon('<path d="M20 6 9 17l-5-5"/>');
const ChevronDown = mkIcon('<path d="m6 9 6 6 6-6"/>');
const ChevronUp = mkIcon('<path d="m18 15-6-6-6 6"/>');
const AlertTriangle = mkIcon('<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3M12 9v4M12 17h.01"/>');
const Droplet = mkIcon('<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>');
const X = mkIcon('<path d="M18 6 6 18M6 6l12 12"/>');
const Delete = mkIcon('<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6"/>');
const Minus = mkIcon('<path d="M5 12h14"/>');
const Pencil = mkIcon('<path d="M17 3a2.85 2.85 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>');
const Search = mkIcon('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>');
const Eye = mkIcon('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>');
const ChevronLeft = mkIcon('<path d="m15 18-6-6 6-6"/>');
const ChevronRight = mkIcon('<path d="m9 18 6-6-6-6"/>');
const CalendarDays = mkIcon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>');
const Sun = mkIcon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
const Moon = mkIcon('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>');
const Bell = mkIcon('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>');
const Gear = mkIcon('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>');
const Download = mkIcon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>');
const Mic = mkIcon('<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>');
const Cloud = mkIcon('<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/>');
const List = mkIcon('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>');

const C = { bg: "var(--bg)", card: "var(--card)", line: "var(--line)", blue: "var(--blue)", em: "var(--em)", am: "var(--am)", red: "var(--red)", t1: "var(--t1)", t2: "var(--t2)", t3: "var(--t3)", deep: "var(--deep)" };
const CATS = ["Personal", "Official", "Health", "Fitness", "Home", "Finance", "Maintenance", "Entertainment"];
const CODES = { PT: "Personal", PS: "Personal", OT: "Official", OM: "Official", HC: "Health", FN: "Fitness", HM: "Home", FI: "Finance", MT: "Maintenance", EN: "Entertainment" };
const CODE_NAMES = { PT: "Personal task", PS: "Personal shopping", OT: "Official task", OM: "Official meeting", HC: "Health care", FN: "Fitness", HM: "Home", FI: "Finance", MT: "Maintenance", EN: "Entertainment" };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MEALS = [["Breakfast", 0], ["Lunch", 300], ["Dinner", 660], ["Bedtime", 900]];
const all7 = [1, 1, 1, 1, 1, 1, 1];

const LS_KEY = "zs_data_v1";
const LAST_ACTIVE_KEY = "zs_last_active";
const MISSED_PENDING_KEY = "zs_missed_pending";
let pageMissedReminders = null;
const choreRe = /\b(clean|water|plant|laundry|trash|garbage|vacuum|mop|dish|sweep|dust|garden|bed)\b/i;
const CREDIT_LIMIT = 150000;
const REM_DEF = { Personal: 30, Official: 30, Health: 30, Finance: 2880, Maintenance: 4320 };
const REM_OPTS = [[15, "15 min before"], [30, "30 min before"], [60, "1 hour before"], [1440, "1 day before"], [2880, "2 days before"], [4320, "3 days before"], [10080, "1 week before"], [20160, "2 weeks before"]];
const CURS = ["LKR", "INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED", "JPY"];
const detectCur = () => { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "", rg = ((navigator.language || "").split("-")[1] || "").toUpperCase(); if (/Colombo/.test(tz) || rg === "LK") return "LKR"; if (/Kolkata|Calcutta/.test(tz) || rg === "IN") return "INR"; return { GB: "GBP", AU: "AUD", CA: "CAD", SG: "SGD", AE: "AED", JP: "JPY", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR" }[rg] || "USD"; } catch (e) { return "USD"; } };
const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CLI_TPL = { PT: ["Dinner", "withfriends", "21:00", 120, "High"], PS: ["Shopping", "groceries", "18:00", 60, "Medium"], OT: ["ProjectTask", "officeWork", "09:00", 180, "High"], OM: ["TeamMeeting", "discussion", "10:30", 45, "High"], HC: ["DoctorCheckup", "hospital", "15:00", 30, "Medium"], FN: ["GymWorkout", "cardio", "07:00", 60, "Low"], HM: ["HomeCleaning", "livingroom", "16:00", 90, "Low"], FI: ["BillPayment", "onlineBank", "12:00", 15, "High"], MT: ["CarMaintenance", "garage", "11:00", 120, "Medium"], EN: ["MovieNight", "withfamily", "19:30", 120, "Low"] };
const cliTemplate = (k) => { const t = CLI_TPL[k] || CLI_TPL.PT, d = new Date(); d.setDate(d.getDate() + 1); return "=" + k + t[0] + "," + t[1] + "," + String(d.getDate()).padStart(2, "0") + MON3[d.getMonth()] + String(d.getFullYear()).slice(2) + "," + t[2] + "," + t[3] + "," + t[4]; };

const loadTess = loadTesseract;
const scale = (file, w) => new Promise((res, rej) => { const r = new FileReader(); r.onerror = rej; r.onload = () => { const im = new Image(); im.onerror = () => rej(new Error("Could not open this image.")); im.onload = () => { const k = Math.min(1, w / im.width); const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85)); }; im.src = r.result; }; r.readAsDataURL(file); });
function analyze(text, mode) {
const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 1);
if (!lines.length) return { code: mode === "rx" ? "HC" : mode === "receipt" ? "FI" : "OT", title: mode === "rx" ? "Doctor consultation note" : mode === "receipt" ? "Scanned receipt" : "Scanned document", summary: "No readable text found in the image" };
const low = text.toLowerCase();
const rxR = /\b(rx|prescri\w*|tablets?|capsules?|mg|mcg|dose|daily|twice|doctor|dr\.?|patient|diagnos\w*|follow.?up|refill)\b/g;
const rcR = /\b(receipt|invoice|total|subtotal|amount|cash|change|tax|vat|qty|bill|paid)\b/g;
const a = (low.match(rxR) || []).length, b = (low.match(rcR) || []).length;
const type = mode !== "auto" ? mode : a > b ? "rx" : b > 0 ? "receipt" : "doc";
const date = (text.match(/\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/) || [])[1];
if (type === "receipt") {
const tl = lines.filter((l) => /total|amount|due|paid/i.test(l) && !/sub/i.test(l));
let amt = (tl.map((l) => l.match(/\d[\d,]*\.\d{2}/g)).filter(Boolean).pop() || []).pop();
if (!amt) amt = (text.match(/\d[\d,]*\.\d{2}/g) || []).sort((x, y) => parseFloat(y.replace(/,/g, "")) - parseFloat(x.replace(/,/g, "")))[0];
return { code: "FI", title: "Scanned receipt" + (amt ? " \u00b7 " + amt : ""), summary: [lines[0], amt && "Total " + amt, date].filter(Boolean).join(" \u00b7 ") };
}
if (type === "rx") {
const meds = lines.filter((l) => /\d+\s*(mg|mcg|ml|g)\b|\b(tab|cap)/i.test(l)).slice(0, 4);
const fu = lines.find((l) => /follow.?up|review|next visit/i.test(l));
return { code: "HC", title: "Doctor consultation note", summary: [...meds, fu, date].filter(Boolean).join(" \u00b7 ") || lines.slice(0, 3).join(" \u00b7 ") };
}
return { code: "OT", title: "Scanned document", summary: lines.slice(0, 3).join(" \u00b7 ") };
}
const detectPlatform = () => {
// Native shells first: Capacitor / Cordova use the real OS status bar, so no mock is drawn.
const cap = window.Capacitor;
if (cap && cap.getPlatform) { const p = cap.getPlatform(); if (p === "ios" || p === "android") return p; }
const cp = window.cordova && window.device && String(window.device.platform || "").toLowerCase();
if (cp === "ios" || cp === "android") return cp;
const ua = navigator.userAgent || "";
if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
if (/Android/i.test(ua)) return "android";
return null;
};
const REAL = detectPlatform();
const FONTS = { ios: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif', android: 'Roboto, "Noto Sans", system-ui, sans-serif' };
const PCSS = `
.zs input,.zs select,.zs textarea,.zs button{font-family:inherit}
.ios .zs-card{border-radius:20px}
.ios .rounded-xl{border-radius:14px}
.ios button{transition:opacity .15s}
.ios button:active{opacity:.55}
.android .zs-card{border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 6px 2px rgba(0,0,0,.3)}
.android .zs-chip{border-radius:8px}
.android .rounded-xl{border-radius:10px}
html.compact-mode{font-size:87%}
html.compact-mode svg{zoom:.88}
html.compact-mode .p-4{padding:.75rem}html.compact-mode .p-3{padding:.5rem}html.compact-mode .px-4{padding-left:.75rem;padding-right:.75rem}html.compact-mode .px-3{padding-left:.5rem;padding-right:.5rem}
html.compact-mode .py-3{padding-top:.5rem;padding-bottom:.5rem}html.compact-mode .py-2\\.5{padding-top:.375rem;padding-bottom:.375rem}html.compact-mode .py-2{padding-top:.25rem;padding-bottom:.25rem}
html.compact-mode .space-y-4>:not([hidden])~:not([hidden]){margin-top:.625rem!important}html.compact-mode .space-y-3>:not([hidden])~:not([hidden]){margin-top:.5rem!important}html.compact-mode .space-y-2>:not([hidden])~:not([hidden]){margin-top:.375rem!important}
html.compact-mode .gap-3{gap:.5rem}html.compact-mode .gap-2{gap:.375rem}html.compact-mode .mt-2{margin-top:.375rem}html.compact-mode .pb-2{padding-bottom:.375rem}
@keyframes zsShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
@keyframes zsShrink{from{width:100%}to{width:0}}
@keyframes zsRing{0%,100%{transform:rotate(0)}20%{transform:rotate(-18deg)}40%{transform:rotate(18deg)}60%{transform:rotate(-10deg)}}
.zs-ring{display:inline-flex;animation:zsRing 1s infinite}
.android button{position:relative;overflow:hidden}
.android button::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.3) 10%,transparent 10.01%) no-repeat 50%;transform:scale(10);opacity:0;transition:transform .5s,opacity 1s}
.android button:active::after{transform:scale(0);opacity:1;transition:0s}
`;
const StatusBar = ({ plat, time }) => {
const ios = plat === "ios";
return (
<div className="relative flex items-center justify-between" style={{ height: "var(--sb)", padding: ios ? "8px 28px 0 32px" : "0 18px", color: C.t1 }}>
<span className="font-semibold tabular-nums leading-none" style={{ fontSize: ios ? 15 : 13 }}>{time}</span>
<span className="absolute left-1/2 rounded-full" style={{ transform: "translateX(-50%)", top: ios ? 11 : 9, width: ios ? 112 : 12, height: ios ? 32 : 12, background: "#000" }} />
<div className="flex items-center shrink-0" style={{ gap: 6 }}>
<svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-label="Signal"><rect x="0" y="7" width="3" height="4" rx=".8" /><rect x="4.7" y="5" width="3" height="6" rx=".8" /><rect x="9.4" y="2.5" width="3" height="8.5" rx=".8" /><rect x="14" y="0" width="3" height="11" rx=".8" /></svg>
<span className="font-semibold leading-none" style={{ fontSize: ios ? 12 : 11 }}>5G</span>
<svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-label="Battery"><rect x=".5" y=".5" width="22" height="11" rx="3.2" stroke="currentColor" opacity=".45" /><rect x="2" y="2" width="19" height="8" rx="2" fill="currentColor" /><path d="M24 4v4c.8-.3 1.5-1.1 1.5-2S24.8 4.3 24 4z" fill="currentColor" opacity=".5" /></svg>
</div>
</div>
);
};
const LIM = { title: 30, notes: 90 };
const isoToFmt = (iso, f) => { const [y, m, d] = iso.split("-"); return f === "DMY" ? d + "/" + m + "/" + y : y + "/" + m + "/" + d; };
const maskTime = (v) => { const d = String(v).replace(/\D/g, "").slice(0, 4); return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d; };
const SEC_KEY = "zs_sec";
const loadSec = () => { try { return JSON.parse(localStorage.getItem(SEC_KEY)); } catch (e) { return null; } };
const saveSec = (n) => { try { if (n) localStorage.setItem(SEC_KEY, JSON.stringify(n)); else localStorage.removeItem(SEC_KEY); } catch (e) {} };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const bioCheck = async () => { try { return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch (e) { return false; } };
const b64u = (buf) => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const credObj = (c) => (typeof c === "string" ? { id: c, pk: "", alg: -7 } : c);
const derToRaw = (der) => { const b = new Uint8Array(der); let o = 2; if (b[1] & 0x80) o += b[1] & 0x7f; const rl = b[o + 1], r = b.slice(o + 2, o + 2 + rl); o += 2 + rl; const sl = b[o + 1], sg = b.slice(o + 2, o + 2 + sl), fix = (x) => { while (x.length > 32 && x[0] === 0) x = x.slice(1); const z = new Uint8Array(32); z.set(x, 32 - x.length); return z; }, out = new Uint8Array(64); out.set(fix(r), 0); out.set(fix(sg), 32); return out; };
const bioEnroll = async () => { const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: "ZenSchedule", id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "zenschedule-user", displayName: "ZenSchedule" }, pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, attestation: "none", timeout: 60000 } }); const r = cred.response, pk = r.getPublicKey ? r.getPublicKey() : null; return { id: b64(cred.rawId), pk: pk ? b64(pk) : "", alg: r.getPublicKeyAlgorithm ? r.getPublicKeyAlgorithm() : -7 }; };
const bioAuth = async (cred) => { const c = credObj(cred), challenge = crypto.getRandomValues(new Uint8Array(32)); const a = await navigator.credentials.get({ publicKey: { challenge, rpId: location.hostname, allowCredentials: [{ type: "public-key", id: unb64(c.id), transports: ["internal", "hybrid"] }], userVerification: "required", timeout: 60000 } }); if (!c.pk) return true; const r = a.response, ad = new Uint8Array(r.authenticatorData), cd = JSON.parse(new TextDecoder().decode(r.clientDataJSON)), bad = () => Object.assign(new Error("verify"), { name: "VerifyError" }); if (cd.type !== "webauthn.get" || cd.challenge !== b64u(challenge) || !(ad[32] & 4)) throw bad(); const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", r.clientDataJSON)), data = new Uint8Array(ad.length + 32); data.set(ad); data.set(hash, ad.length); const spki = unb64(c.pk), ok = c.alg === -7 ? await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]), derToRaw(r.signature), data) : await crypto.subtle.verify("RSASSA-PKCS1-v1_5", await crypto.subtle.importKey("spki", spki, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]), r.signature, data); if (!ok) throw bad(); return true; };
const bioErrMsg = (e) => ({ NotAllowedError: "Biometric check was cancelled or denied.", NotSupportedError: "Biometrics aren't supported here.", SecurityError: "Biometrics need a secure (https) connection.", InvalidStateError: "A biometric credential already exists. Please try again.", VerifyError: "Biometric verification failed." }[e && e.name] || "Biometric check failed.");
const DEFAULT_WH = { start: 540, end: 1020 };
const getWH = (isOverridden, custom) => (isOverridden && custom ? custom : DEFAULT_WH);
const hm = (n) => Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
const SHORTCUTS = {
  m1: { title: "Team meeting", code: "OM", dur: 30 }, m2: { title: "Client meeting", code: "OM", dur: 60 }, m3: { title: "Project review", code: "OM", dur: 45 },
  gym: { title: "Gym workout", code: "FN", dur: 45, heavy: true }, run: { title: "Morning run", code: "FN", dur: 30, heavy: false }, yoga: { title: "Yoga", code: "FN", dur: 30, heavy: false },
  meds: { title: "Take medicines", code: "HC", dur: 15 }, vit: { title: "Take vitamins", code: "HC", dur: 15 }, doc: { title: "Doctor appointment", code: "HC", dur: 60 },
  bill: { title: "Pay bill", code: "FI" }, rent: { title: "Pay rent", code: "FI" }, groc: { title: "Buy groceries", code: "PS", dur: 60 },
  clean: { title: "Clean room", code: "HM", dur: 30 }, water: { title: "Water plants", code: "HM", dur: 15 }, lunch: { title: "Lunch", code: "PT", dur: 45 }, call: { title: "Phone call", code: "PT", dur: 15 },
};
const expandShortcut = (raw) => (/\s$/.test(raw) ? SHORTCUTS[raw.trim().toLowerCase()] || null : null);
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const readLastActive = () => { try { const value = Number(localStorage.getItem(LAST_ACTIVE_KEY)); return value > 0 ? value : Date.now(); } catch (e) { return Date.now(); } };
const saveLastActive = (value) => { try { localStorage.setItem(LAST_ACTIVE_KEY, String(value)); } catch (e) {} };
const readPendingMissed = () => { try { const value = JSON.parse(localStorage.getItem(MISSED_PENDING_KEY) || "[]"); return Array.isArray(value) ? value.filter((event) => event && typeof event.key === "string" && Number.isFinite(event.when)) : []; } catch (e) { return []; } };
const DURS = [15, 30, 45, 60, 90, 120, 180];
const PRI_BG = { High: "#EF444426", Medium: "#F59E0B26", Low: "#10B98126" };
const makeMigrationDefaults = (today, existing = false) => ({
  extras: [], backlog: [], done: {}, taken: {},
  medications: [], freq: {},
  shift: 0, consultState: {}, off: {}, compact: false, snz: {}, dis: {}, remDef: REM_DEF,
  baseCur: detectCur(), autoRead: false, restS: 22, restE: 6,
  ledger: [], budget: 0, creditOpen: 0, mCredit: false,
  habits: [{ id: "h1", name: "Drink water", log: [] }, { id: "h2", name: "Workout", log: [] }, { id: "h3", name: "Read", log: [] }],
  goals: [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }],
  surplus: 0, notifOn: false, notifLog: [],
  checks: [{ id: "c1", text: "Milk", list: "Groceries", done: false }, { id: "c2", text: "Eggs", list: "Groceries", done: false }, { id: "c3", text: "Take out the trash", list: "Tasks", done: false }],
  notifs: [], touched: [], skipped: {}, creditPaid: 0, smallText: false, emg: {}, vitals: [], savedAt: 0,
});
const SAVED_RAW = (() => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || null; } catch (e) { return null; } })();
const SAVED = migrate(SAVED_RAW, makeMigrationDefaults(isoOf(new Date()), !!SAVED_RAW));

function App() {
const [clock, setClock] = useState(new Date());
const todayNow = isoOf(clock);
const [mDateS, setMDateS] = useState(() => isoToFmt(isoOf(new Date()), "DMY"));
const [durCustom, setDurCustom] = useState(false);
const [badge, setBadge] = useState(false);
const draftInit = useRef(false);
const cliRef = useRef(null);
const cliRef2 = useRef(null);
const stripRef = useRef(null);
const [stripBase, setStripBase] = useState(todayNow);
const [padVal, setPadVal] = useState("");
const [padErr, setPadErr] = useState("");
const [padShake, setPadShake] = useState(0);
const [padBusy, setPadBusy] = useState(false);
const [fails, setFails] = useState(() => { try { const x = JSON.parse(localStorage.getItem("zs_lock") || "{}"); return Number.isInteger(x.fails) && x.fails >= 0 ? x.fails : 0; } catch (e) { return 0; } });
const [lockUntil, setLockUntil] = useState(() => { try { const x = JSON.parse(localStorage.getItem("zs_lock") || "{}"); return Number.isFinite(x.lockUntil) ? x.lockUntil : 0; } catch (e) { return 0; } });
const [, setLockTick] = useState(0);
const [bioAvail, setBioAvail] = useState(false);
const [setup, setSetup] = useState(null);
const bioAuto = useRef(false);
const [navO, setNavO] = useState(false);
const [gatePin, setGatePin] = useState("");
const [settingsUnlocked, setSettingsUnlocked] = useState(false);
const [reportsUnlocked, setReportsUnlocked] = useState(false);
const [repF, setRepF] = useState({ p: "month", c: "All" });
const [repLock, setRepLock] = useState(() => lsGet("zs_replock", "0") === "1");
const [setLock, setSetLock] = useState(() => lsGet("zs_setlock", "1") === "1");
const [workHrs, setWorkHrs] = useState(() => { try { const v = JSON.parse(lsGet("zs_wh", "null")); return v && v.start >= 0 && v.end >= 0 ? v : { ...DEFAULT_WH }; } catch (e) { return { ...DEFAULT_WH }; } });
const [isOverridden, setIsOverridden] = useState(() => lsGet("zs_whover", "0") === "1");
const [tab, setTab] = useState("agenda");
const [plat, setPlat] = useState(REAL || "ios");
const [shift, setShift] = useState(SAVED.shift || 0);
const [done, setDone] = useState(() => SAVED.done || {});
const [medications, setMedications] = useState(() => migrateMedications(SAVED.medications, []));
const [freq, setFreq] = useState(() => SAVED.freq || {});
const [backlog, setBacklog] = useState(() => SAVED.backlog || []);
const [extras, setExtras] = useState(() => SAVED.extras || []);
const [cli, setCli] = useState("");
const [aCat, setACat] = useState(null);
const [area, setArea] = useState(null);
const [drawer, setDrawer] = useState(true);
const [consult, setConsult] = useState(null);
const [consultState, setConsultState] = useState(SAVED.consultState || {});
const [cForm, setCForm] = useState({ follow: null, note: "" });
const [manual, setManual] = useState(false);
const [mCode, setMCode] = useState("PT");
const [mTitle, setMTitle] = useState("");
const [mNum, setMNum] = useState("");
const [mNotes, setMNotes] = useState("");
const [mDate, setMDate] = useState(() => isoOf(new Date()));
const [mHH, setMHH] = useState(() => p2(new Date().getHours()));
const [mMM, setMMM] = useState(() => p2(new Date().getMinutes()));
const [mPri, setMPri] = useState("Medium");
const [sortPri, setSortPri] = useState(() => localStorage.getItem("zs_sortpri") !== "0"), [priSheet, setPriSheet] = useState(null);
useEffect(() => { try { localStorage.setItem("zs_sortpri", sortPri ? "1" : "0"); } catch (e) {} }, [sortPri]);
const [mSched, setMSched] = useState(true);
const [mAlreadyDid, setMAlreadyDid] = useState(false);
const [mKeys, setMKeys] = useState(false);
const [toast, setToast] = useState("");
const [scan, setScan] = useState(null);
const [openB, setOpenB] = useState(null);
const [q, setQ] = useState("");
const [sortBy, setSortBy] = useState("time");
const [compact, setCompact] = useState(!!SAVED.compact);
const [ed, setEd] = useState(null);
const [off, setOff] = useState(SAVED.off || {});
const [secs, setSecs] = useState(false);
const [remDef, setRemDef] = useState(SAVED.remDef || REM_DEF), [baseCur, setBaseCur] = useState(SAVED.baseCur || detectCur()), [autoRead, setAutoRead] = useState(!!SAVED.autoRead);
const [notifs, setNotifs] = useState(SAVED.notifs || []), [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "unsupported")), [notifO, setNotifO] = useState(false), [missedList, setMissedList] = useState([]), [missedOpen, setMissedOpen] = useState(false), [triggerStatus, setTriggerStatus] = useState("checking"), [nfTitle, setNfTitle] = useState(""), [nfDate, setNfDate] = useState(""), [nfTime, setNfTime] = useState(""), [nfTried, setNfTried] = useState(false), [cmdIn, setCmdIn] = useState(""), [cmdLog, setCmdLog] = useState([]), [testRes, setTestRes] = useState(null);
const [snack, setSnack] = useState(null), [snackSec, setSnackSec] = useState(5), [notifLog, setNotifLog] = useState(SAVED.notifLog || []), logSeen = useRef({});
const [checks, setChecks] = useState(() => SAVED.checks || [{ id: "c1", text: "Milk", list: "Groceries", done: false }, { id: "c2", text: "Eggs", list: "Groceries", done: false }, { id: "c3", text: "Take out the trash", list: "Tasks", done: false }]);
const [histO, setHistO] = useState(false), [histF, setHistF] = useState("y"), [chkO, setChkO] = useState(false), [chkList, setChkList] = useState("Tasks"), [chkIn, setChkIn] = useState(""), [mEndS, setMEndS] = useState("");
useEffect(() => { if (!snack) return; setSnackSec(5); const i = setInterval(() => setSnackSec((x) => Math.max(0, x - 1)), 1000), t = setTimeout(() => setSnack(null), 5000); return () => { clearInterval(i); clearTimeout(t); }; }, [snack]);
useEffect(() => { setMEndS(""); }, [mCode]);
const [touched, setTouched] = useState(SAVED.touched || []), [skipped, setSkipped] = useState(SAVED.skipped || {});
const [creditPaid, setCreditPaid] = useState(SAVED.creditPaid || 0), [cpAmt, setCpAmt] = useState(""), [smallText, setSmallText] = useState(!!SAVED.smallText), [emg, setEmg] = useState(SAVED.emg || {}), [vitals, setVitals] = useState(SAVED.vitals || []), [vf, setVf] = useState({ type: "Blood pressure", val: "" });
const [sec, setSec] = useState(() => loadSec()), [locked, setLocked] = useState(() => { const x = loadSec(); return !!(x && x.hash) || !!(SAVED.pin && SAVED.pin !== "set"); }), [unl, setUnl] = useState(""), [pinIn, setPinIn] = useState(""), [emgO, setEmgO] = useState(false), [vitO, setVitO] = useState(false), [mRepM, setMRepM] = useState(false);
const [updateAvailable, setUpdateAvailable] = useState(false);
const legacyPin = SAVED.pin && SAVED.pin !== "set" ? String(SAVED.pin) : "", pin = (sec && sec.hash) || legacyPin ? "set" : "", secLen = (sec && sec.len) || legacyPin.length || 4, bioOn = !!(sec && sec.mode === "bio" && sec.cred);
useEffect(() => { document.documentElement.classList.toggle("compact-mode", smallText); }, [smallText]);
useEffect(() => { const q = new URLSearchParams(location.search); if (q.get("add")) setManual(true); }, []);
const [habits, setHabits] = useState(() => SAVED.habits || [{ id: "h1", name: "Drink water", log: [] }, { id: "h2", name: "Workout", log: [] }, { id: "h3", name: "Read", log: [] }]);
const [goals, setGoals] = useState(() => (SAVED.goals || [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }]).map((g) => ({ ...g, saved: Math.min(g.saved, g.target) })));
const [surplus, setSurplus] = useState(() => (SAVED.surplus || 0) + (SAVED.goals || []).reduce((a, g) => a + Math.max(0, g.saved - g.target), 0));
const [notifOn, setNotifOn] = useState(!!SAVED.notifOn), [repO, setRepO] = useState(false), [hgO, setHgO] = useState(false), [rcView, setRcView] = useState(""), [mRc, setMRc] = useState(""), [hName, setHName] = useState(""), [gForm, setGForm] = useState({ name: "", target: "" }), [gAdd, setGAdd] = useState({});
const notifSeen = useRef({});
const [ledger, setLedger] = useState(() => SAVED.ledger || []);
const [budget, setBudget] = useState(SAVED.budget ?? 0), [creditOpen, setCreditOpen] = useState(SAVED.creditOpen ?? 0), [budEdit, setBudEdit] = useState(false), [mCredit, setMCredit] = useState(false), [txf, setTxf] = useState({ name: "", amt: "", inc: false, credit: false });
const [mPay, setMPay] = useState("Pending"), [micHelp, setMicHelp] = useState(false), [mDur, setMDur] = useState(""), [mHeavy, setMHeavy] = useState(true), [mRep, setMRep] = useState("once"), [restS, setRestS] = useState(SAVED.restS ?? 22), [restE, setRestE] = useState(SAVED.restE ?? 6);
const [vp, setVp] = useState(null), [mRem, setMRem] = useState("default"), [mRemC, setMRemC] = useState(""), [mAmt, setMAmt] = useState(""), [mCur, setMCur] = useState(SAVED.baseCur || detectCur()), [mRate, setMRate] = useState("");
const [selDate, setSelDate] = useState(todayNow);
const [cal, setCal] = useState(null), [calDay, setCalDay] = useState(todayNow);
const [mMode, setMMode] = useState("form");
const [mTried, setMTried] = useState(false);
const [theme, setTheme] = useState(() => { try { return localStorage.getItem("zs_theme") || "dark"; } catch (e) { return "dark"; } });
const [undo, setUndo] = useState(null), [snz, setSnz] = useState(SAVED.snz || {}), [dis, setDis] = useState(SAVED.dis || {}), [exp, setExp] = useState(false), [taken, setTaken] = useState(SAVED.taken || {});
const [medSheet, setMedSheet] = useState(false), [medEdit, setMedEdit] = useState(null);
const [deleteChoice, setDeleteChoice] = useState(null);
const [medForm, setMedForm] = useState({ name: "", dose: "", meal: "Breakfast", off: "0", days: all7, total: "30", day: "0", fasting: false });
useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem("zs_theme", theme); } catch (e) {} const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = theme === "dark" ? "#0D0F12" : theme === "oled" ? "#000000" : "#F4F6F9"; }, [theme]);
const [dv, setDv] = useState(() => { try { return JSON.parse(localStorage.getItem("zs_drive")) || {}; } catch (e) { return {}; } });
const [dOpen, setDOpen] = useState(false), [dBusy, setDBusy] = useState(false), [dErr, setDErr] = useState(""), [listen, setListen] = useState(false);
const tok = useRef(null), snap = useRef({}), savedAt = useRef(0), first = useRef(true), recRef = useRef(null), missedApplied = useRef(false);
const patchDv = (p) => setDv((v) => { const n = { ...v, ...p }; try { localStorage.setItem("zs_drive", JSON.stringify(n)); } catch (e) {} return n; });
useEffect(() => {
if (first.current) { first.current = false; savedAt.current = SAVED.savedAt || 0; }
else savedAt.current = Date.now();
const payload = { version:4, extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals, savedAt: savedAt.current };
snap.current = payload;
const timer = setTimeout(() => {
try { localStorage.setItem(LS_KEY, JSON.stringify(payload)); }
catch (e) { flash("Storage is full. Export a backup or remove receipt/scan images"); }
}, 500);
return () => clearTimeout(timer);
}, [extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals]);
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const loadGsi = (cb, er) => loadGoogleIdentity().then(cb).catch(er);
useEffect(() => { if (dOpen) loadGsi(); }, [dOpen]);
const getToken = () => new Promise((res, rej) => {
console.log("Google Client ID defined:", Boolean(GOOGLE_CLIENT_ID));
if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith("YOUR_GOOGLE_CLIENT_ID")) return rej(new Error("Google Client ID is missing. Check VITE_GOOGLE_CLIENT_ID in .env and restart the dev server."));
if (tok.current && tok.current.exp > Date.now() + 60000) return res(tok.current.t);
loadGsi(() => { try { window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: "https://www.googleapis.com/auth/drive.appdata", callback: (r) => { if (r.error) return rej(new Error(r.error_description || r.error)); tok.current = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; res(r.access_token); }, error_callback: (e) => rej(new Error(e.type === "popup_closed" ? "Sign-in was cancelled." : "Sign-in failed. Allow pop-ups for Google sign-in."))}).requestAccessToken(); } catch (e) { rej(e); } }, rej);
});
const applyData = (raw) => {
const d = migrate(raw, makeMigrationDefaults(todayNow));
setExtras(d.extras); setBacklog(d.backlog); setDone(d.done); setTaken(d.taken);
setMedications(migrateMedications(d.medications, []));
setFreq(d.freq); setShift(d.shift); setConsultState(d.consultState); setOff(d.off); setCompact(d.compact);
setSnz(d.snz); setDis(d.dis); setRemDef(d.remDef); setBaseCur(d.baseCur); setAutoRead(d.autoRead);
setRestS(d.restS); setRestE(d.restE); setLedger(d.ledger); setBudget(d.budget); setCreditOpen(d.creditOpen); setMCredit(d.mCredit); setSkipped(d.skipped || {});
setHabits(d.habits); setGoals(d.goals); setSurplus(d.surplus); setNotifOn(d.notifOn); setNotifLog(d.notifLog); setChecks(d.checks);
setNotifs(d.notifs); setTouched(d.touched); setCreditPaid(d.creditPaid); setSmallText(d.smallText); setEmg(d.emg); setVitals(d.vitals);
};
const sync = async () => { setDBusy(true); setDErr(""); try {
const H = { Authorization: "Bearer " + (await getToken()) }, API = "https://www.googleapis.com/", ok = (r) => { if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 403 ? " (is the Drive API enabled?)" : "")); return r; };
const q = await (await ok(await fetch(API + "drive/v3/files?spaces=appDataFolder&fields=files(id)&q=" + encodeURIComponent("name='zs_data_v1.json'"), { headers: H }))).json();
const f = q.files && q.files[0], local = snap.current; let res = "Backed up";
if (f) { const r = await (await ok(await fetch(API + "drive/v3/files/" + f.id + "?alt=media", { headers: H }))).json(); if (r && r.extras && (r.savedAt || 0) > (local.savedAt || 0)) { applyData(r); res = "Restored newer backup"; } else await ok(await fetch(API + "upload/drive/v3/files/" + f.id + "?uploadType=media", { method: "PATCH", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(local) })); }
else { const b = "zsb", mp = "--" + b + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify({ name: "zs_data_v1.json", parents: ["appDataFolder"] }) + "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify(local) + "\r\n--" + b + "--"; await ok(await fetch(API + "upload/drive/v3/files?uploadType=multipart", { method: "POST", headers: { ...H, "Content-Type": "multipart/related; boundary=" + b }, body: mp })); }
patchDv({ linked: true, last: Date.now() }); flash(res + " \u00b7 Google Drive");
} catch (e) { setDErr(e.message || "Sync failed"); } finally { setDBusy(false); } };
const driveOff = () => { try { window.google.accounts.oauth2.revoke(tok.current.t); } catch (e) {} tok.current = null; patchDv({ linked: false, last: null }); setDErr(""); };
const connected = !!(tok.current && tok.current.exp > clock.getTime());
const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
const dStatus = connected ? "Connected to Google Drive \u2022 Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet") : dv.linked ? "Linked to Google Drive \u2022 Sign in again to sync" : "Not connected to Google Drive";
useEffect(() => { if (!connected || dv.auto === false) return; const i = setTimeout(sync, 8000); return () => clearTimeout(i); }, [extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals]);
const startVoice = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { flash("Voice input isn't supported in this browser. Try Chrome or Safari."); return; } if (listen) { recRef.current && recRef.current.stop(); return; } const r = new SR(); r.lang = navigator.language || "en-US"; r.interimResults = true; r.continuous = false; r.onstart = () => setListen(true); r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim(); setMTitle((t.charAt(0).toUpperCase() + t.slice(1)).slice(0, LIM.title)); if (e.results[e.results.length - 1].isFinal) { const pv = parseVoice(t, { baseCur, today: todayNow, weekday: clock.getDay() }); setMTitle(pv.title.slice(0, LIM.title)); setMNotes(pv.notes.slice(0, LIM.notes)); setMCode(pv.code); if (pv.amt != null) { setMAmt(String(pv.amt)); setMCur(pv.cur); if (pv.cur === baseCur) setMRate(""); } if (pv.date) setMDate(pv.date); if (pv.time != null) { setMSched(true); setMHH(p2(Math.floor(pv.time / 60))); setMMM(p2(pv.time % 60)); } setVp({ heard: t, ...pv }); } }; r.onerror = (e) => { setListen(false); if (e.error === "not-allowed" || e.error === "service-not-allowed") setMicHelp(true); else flash(e.error === "no-speech" ? "I didn't hear anything. Tap Voice Add and try again." : "Didn't catch that. Please try again."); }; r.onend = () => setListen(false); recRef.current = r; try { r.start(); } catch (e) { setListen(false); } };
useEffect(() => { if (!undo) return; const i = setTimeout(() => setUndo(null), 5000); return () => clearTimeout(i); }, [undo]);
useEffect(() => { const i = setInterval(() => setClock(new Date()), 5000); return () => clearInterval(i); }, []);
useEffect(() => {
if (!("serviceWorker" in navigator)) return;
const onMessage = (event) => { if (event.data && event.data.type === "ZENSCHEDULE_UPDATED") setUpdateAvailable(true); };
navigator.serviceWorker.addEventListener("message", onMessage);
return () => navigator.serviceWorker.removeEventListener("message", onMessage);
}, []);

const tasks = useMemo(() => [...extras].sort((a, b) => a.t - b.t), [extras]);
const allItems = [...tasks, ...backlog];
const anchors = useMemo(() => Object.fromEntries(MEALS.map(([n, o]) => [n, 480 + shift + o])), [shift]);
const doses = useMemo(() => medications.map((m) => ({ ...m, at: anchors[m.meal] + m.off })), [medications, anchors]);
const todayDoses = useMemo(() => doses.filter((m) => (freq[m.id] || m.days)[(new Date(selDate + "T00:00:00").getDay() + 6) % 7]), [doses, freq, selDate]);
const mealCards = useMemo(() => MEALS.map(([n]) => ({ n, items: todayDoses.filter((d) => d.meal === n) })).filter((x) => x.items.length), [todayDoses]);
const todayTasks = useMemo(() => tasks.filter((t) => t.date === selDate && !off[t.cat]).sort(sortPri ? byPriority : (a, b) => a.t - b.t), [tasks, off, selDate, sortPri]);
const vBacklog = useMemo(() => backlog.filter((b) => !off[b.cat]), [backlog, off]);
const secCats = CATS.map((c) => [c, allItems.filter((t) => t.cat === c).length + (c === "Health" ? medications.length : 0)]).filter((x) => x[1]);
const agendaCats = useMemo(() => CATS.map((c) => [c, todayTasks.filter((t) => t.cat === c && !done[t.id] && !skipped[t.id]).length, todayTasks.filter((t) => t.cat === c).length]).filter((x) => x[2]), [todayTasks, done, skipped]);
const selCat = agendaCats.some((x) => x[0] === aCat) ? aCat : null;
const shown = todayTasks.filter((t) => !selCat || t.cat === selCat);
const agendaDates = [...new Set(shown.map((t) => t.date))].sort();
const areaTiles = useMemo(() => CATS.map((c) => [c, allItems.filter((t) => t.cat === c).length]).filter((x) => x[1] && !off[x[0]]), [tasks, backlog, off]);
const selArea = areaTiles.some((x) => x[0] === area) ? area : null;
const PRI = { High: 0, Medium: 1, Low: 2 };
const areaList = useMemo(() => {
const s = q.trim().toLowerCase();
const tk = (t) => (t.t != null ? t.date + fmt(t.t) : "9999");
const cmp = { time: (a, b) => tk(a).localeCompare(tk(b)), priority: (a, b) => PRI[a.pri || "Medium"] - PRI[b.pri || "Medium"] || tk(a).localeCompare(tk(b)), category: (a, b) => a.cat.localeCompare(b.cat) || tk(a).localeCompare(tk(b)) }[sortBy];
return [...tasks, ...backlog].filter((t) => !off[t.cat] && (!selArea || t.cat === selArea) && (!s || t.title.toLowerCase().includes(s) || t.id.toLowerCase().includes(s))).sort(cmp);
}, [tasks, backlog, selArea, q, sortBy, off]);
const preview = parse(cli, allItems);

const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2600); };
const toMin = (s) => { const m = s && s.match(/^(\d{1,2}):(\d{2})$/); if (!m) return null; const h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null; };
const create = ({ code, title, notes = "", date, time, pri, extra = {}, completed = false }) => {
const cat = CODES[code];
const p = pri ? pri[0].toUpperCase() + pri.slice(1).toLowerCase() : "Medium";
if (time != null) {
const id = nextId(code, allItems);
setExtras((e) => [...e, { id, cat, title, notes, t: time, flex: false, date: date || selDate, pri: p, ...extra }]);
if (completed) setDone((d) => ({ ...d, [id]: date || selDate }));
flash(completed ? id + " logged as completed" : id + " scheduled" + ((date || selDate) !== todayNow ? " on " + (date || selDate) : " today") + " at " + fmt(time));
} else {
const id = nextId("BK", allItems);
setBacklog((b) => [...b, { id, cat, title, notes: notes || (date ? "Due " + date : ""), pri: p, ...extra }]);
flash(id + " saved to backlog");
}
};
const categoryCode = (category) => ({ Personal:"PT", Official:"OT", Health:"HC", Fitness:"FN", Home:"HM", Finance:"FI", Maintenance:"MT", Entertainment:"EN" }[category] || "OT");
const addBacklog = (cat, title, notes = "") => create({ code: categoryCode(cat), title, notes });
const schedule = (item) => {
const used = new Set(tasks.filter((t) => t.date === selDate).map((t) => t.t));
let t = 720;
while (used.has(t)) t += 30;
setExtras((e) => [...e, { ...item, t, flex: true, date: selDate, pri: item.pri || "Medium" }]);
setBacklog((b) => b.filter((x) => x.id !== item.id));
};
const isLocked = (id) => !!done[id] && done[id] !== todayNow;
const toggleDone = (t) => {
setTouched((x) => (x.includes(t.id) ? x : [...x, t.id]));
if (done[t.id]) {
  if (isLocked(t.id) && !confirm("Unlock this past completed item and correct it?")) return;
  setDone((d) => { const n = { ...d }; delete n[t.id]; return n; });
  setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
  setUndo(null);
  return;
}
setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
setDone((d) => ({ ...d, [t.id]: todayNow }));
setUndo({ id: t.id, title: t.title, k: Date.now() });
};
const undoDone = () => { setDone((d) => { const n = { ...d }; delete n[undo.id]; return n; }); setUndo(null); };
const completeTask = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and mark it completed again?")) return;
  setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; });
  setDone((d) => ({ ...d, [task.id]: todayNow }));
  setUndo({ id: task.id, title: task.title, k: Date.now() });
};
const skipTask = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and mark it skipped?")) return;
  setDone((d) => { const n = { ...d }; delete n[task.id]; return n; });
  setSkipped((s) => ({ ...s, [task.id]: todayNow }));
  startSnack("Skipped " + task.title, () => setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; }));
};
const carryTaskToToday = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and carry it to today?")) return;
  setExtras((items) => items.map((item) => item.id === task.id ? { ...item, date: todayNow } : item));
  setDone((d) => { const n = { ...d }; delete n[task.id]; return n; });
  setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; });
  setTouched((x) => x.filter((id) => id !== task.id));
  flash("Carried over to " + isoToFmt(todayNow, "DMY"));
};
const nowMin = clock.getHours() * 60 + clock.getMinutes();
const grpOf = (c) => (c === "Fitness" ? "Health" : REM_DEF[c] != null ? c : c === "Official" ? "Official" : "Personal");
const remOf = (t) => (t.rem != null ? t.rem : remDef[grpOf(t.cat)] || 30);
const remLabel = (m) => (m % 10080 === 0 ? m / 10080 + " week" + (m > 10080 ? "s" : "") : m % 1440 === 0 ? m / 1440 + " day" + (m > 1440 ? "s" : "") : m % 60 === 0 ? m / 60 + " hour" + (m > 60 ? "s" : "") : m + " min");
const inRest = (m) => (restS > restE ? m >= restS * 60 || m < restE * 60 : m >= restS * 60 && m < restE * 60);
const homeClashes = (date, time, selfId) => { const o = tasks.filter((t) => t.cat === "Home" && t.id !== selfId && t.date === date && t.t != null && Math.abs(t.t - time) < 30), r = o.map((t) => "Overlaps with \u201c" + t.title + "\u201d at " + fmt(t.t)); if (inRest(time)) r.push("Falls within your rest period (" + p2(restS) + ":00\u2013" + p2(restE) + ":00)"); return r; };
const mTime = +mHH * 60 + +mMM, mHomeWarn = mCode === "HM" && mSched ? homeClashes(mDate, mTime, null) : [];
const isPastSchedule = (date, time) => date < todayNow || (date === todayNow && time <= nowMin);
const mPastWarning = mSched && !mAlreadyDid && isPastSchedule(mDate, mTime);
const choreSug = /water|dish|bed|trash|garbage/i.test(mTitle) ? "daily" : "weekly";
const hhmmToMin = (str) => { const [h, mi] = String(str).split(":"); return +h * 60 + +mi; };
const defDur = 30, durEff = mEndS ? hhmmToMin(mEndS) - mTime : +mDur || defDur, endEff = mTime + durEff;
const dfmt = "DMY", tstep = 15; // single global date format (DD/MM/YYYY) and fixed 15-minute step
useEffect(() => { setMDateS(isoToFmt(mDate, dfmt)); }, [mDate, dfmt]);
useEffect(() => { const m = +mMM; if (m % tstep) { const up = Math.ceil(m / tstep) * tstep; if (up >= 60) { setMMM("00"); setMHH(p2((+mHH + 1) % 24)); } else setMMM(p2(up)); } }, [tstep, dfmt]);
useEffect(() => { if (!draftInit.current) { draftInit.current = true; try { const d = JSON.parse(localStorage.getItem("zs_draft") || "null"); if (d && d.mDate) { setMDate(d.mDate); setMHH(d.mHH); setMMM(d.mMM); setMDur(d.mDur || ""); setMEndS(d.mEndS || ""); } } catch (e) {} return; } const t = setTimeout(() => { try { localStorage.setItem("zs_draft", JSON.stringify({ mDate, mHH, mMM, mDur, mEndS })); setBadge(true); setTimeout(() => setBadge(false), 2000); } catch (e) {} }, 400); return () => clearTimeout(t); }, [mDate, mHH, mMM, mDur, mEndS, todayNow]);
const minOpts = (cur) => [...new Set([...Array.from({ length: 60 / tstep }, (_, i) => p2(i * tstep)), cur])].sort();
const dfErr = parseDateS(mDateS, "DMY") ? "" : mDateS.length < 10 ? "Enter the date as DD/MM/YYYY" : "That date doesn't exist. Use DD/MM/YYYY";
useEffect(() => { if (notifO && "Notification" in window) setPerm(Notification.permission); }, [notifO]);
const validateNotif = (title, dateIso, minutes) => { if (!String(title).trim()) return "Title is required"; if (String(title).trim().length > 40) return "Title is too long (max 40 characters)"; if (!dateIso) return "Date must be in DD/MM/YYYY format"; if (minutes == null) return "Time must be in 24-hour HH:mm format (e.g. 14:30)"; if (new Date(dateIso + "T00:00:00").getTime() + minutes * 60000 <= Date.now()) return "That date and time is in the past"; return ""; };
const saveNotif = (title, dateIso, minutes) => { const err = validateNotif(title, dateIso, minutes); if (err) return err; setNotifs((n) => [...n, { id: "N" + Date.now().toString(36), title: String(title).trim(), date: dateIso, t: minutes }]); return ""; };
const sysNotify = (title, body) => { const o = { body, icon: "icon-192.png", tag: "zs-" + Date.now() }; const reg = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : Promise.resolve(null); return reg.then((r) => (r ? r.showNotification(title, o) : new Notification(title, o))); };
const testNotif = async () => { let msg, ok = false; if (!("Notification" in window)) msg = "This browser doesn't support notifications."; else { let p = Notification.permission; if (p === "default") { p = await Notification.requestPermission(); setPerm(p); } if (p !== "granted") msg = "Notifications are blocked. Allow them in your browser's site settings, then test again."; else { try { await sysNotify("ZenSchedule test", "If you can see this, notifications are working \u2713"); ok = true; msg = "Test notification sent at " + fmt(nowMin) + ". If nothing appeared, check Do Not Disturb and your device's notification settings."; } catch (e) { msg = "Couldn't show the notification: " + (e && e.message ? e.message : "unknown error"); } } } setTestRes({ ok, msg }); flash(ok ? "Test notification sent" : "Test failed"); return { ok, msg }; };
const parseCmd = (line) => { const [c, ...r] = line.trim().split(/\s+/); return { cmd: (c || "").toLowerCase(), body: r.join(" ") }; };
const sortedN = [...notifs].sort((a, b) => (a.date + p2(Math.floor(a.t / 60)) + p2(a.t % 60)).localeCompare(b.date + p2(Math.floor(b.t / 60)) + p2(b.t % 60)));
const runCmd = async (line) => { if (!line.trim()) return; const { cmd, body } = parseCmd(line); let out = "", ok = true; if (cmd === "help") out = 'notify "Title" DD/MM/YYYY HH:mm   schedule a notification\nnotify "Title" tomorrow 09:00      relative date\nlist                              show scheduled\ndelete <number|id>                remove one\ntest                              send a test alert\nstatus                            permission status\nclear                             clear this screen'; else if (["notify", "add", "set", "schedule"].includes(cmd)) { const a = parseNotifArgs(body, todayNow), err = saveNotif(a.title, a.date, a.minutes); if (err) { ok = false; out = "\u2717 " + err + '\n  usage: notify "Title" DD/MM/YYYY HH:mm'; } else out = '\u2713 Scheduled "' + a.title + '" for ' + isoToFmt(a.date, "DMY") + " " + fmt(a.minutes); } else if (cmd === "list") out = sortedN.length ? sortedN.map((n, i) => i + 1 + ". [" + n.id + "] " + n.title + " \u2014 " + isoToFmt(n.date, "DMY") + " " + fmt(n.t)).join("\n") : "No notifications scheduled."; else if (cmd === "delete" || cmd === "rm") { const k = body.trim(), it = sortedN[+k - 1] || sortedN.find((n) => n.id.toLowerCase() === k.toLowerCase()); if (!it) { ok = false; out = "\u2717 No notification matches \"" + k + "\". Use list to see numbers."; } else { setNotifs((n) => n.filter((x) => x.id !== it.id)); out = '\u2713 Deleted "' + it.title + '"'; } } else if (cmd === "status" || cmd === "perm") out = "Notification permission: " + perm; else if (cmd === "test") { const r = await testNotif(); ok = r.ok; out = (r.ok ? "\u2713 " : "\u2717 ") + r.msg; } else if (cmd === "clear") { setCmdLog([]); setCmdIn(""); return; } else { ok = false; out = "\u2717 Unknown command \"" + cmd + "\". Type help."; } setCmdLog((l) => [...l, { c: line.trim(), o: out, ok }].slice(-30)); setCmdIn(""); if (cmd !== "help" && cmd !== "list" && cmd !== "test") flash(out.split("\n")[0]); };
useEffect(() => { try { localStorage.setItem("zs_replock", repLock ? "1" : "0"); localStorage.setItem("zs_setlock", setLock ? "1" : "0"); } catch (e) {} }, [repLock, setLock]);
useEffect(() => { if (tab !== "settings") setSettingsUnlocked(false); if (tab !== "reports") setReportsUnlocked(false); setGatePin(""); }, [tab]);
const hasReportAccess = !pin || !repLock || reportsUnlocked, hasSettingsAccess = !pin || !setLock || settingsUnlocked;
useEffect(() => { try { localStorage.setItem("zs_wh", JSON.stringify(workHrs)); localStorage.setItem("zs_whover", isOverridden ? "1" : "0"); } catch (e) {} }, [workHrs, isOverridden]);
const effWH = getWH(isOverridden, workHrs), effSpan = whSpan(effWH);
const setWhPart = (k, part, val) => { const cur = workHrs[k], h = part === "h" ? +val : Math.floor(cur / 60), mi = part === "m" ? +val : cur % 60, nx = { ...workHrs, [k]: h * 60 + mi }; if (nx.start === nx.end) { flash("Start and end times can't be the same"); return; } setWorkHrs(nx); };
const applyTemplate = (t) => { setMTitle(t.title); setMCode(t.code); if (t.dur) { setMDur(String(t.dur)); setMEndS(""); } if (t.heavy !== undefined) setMHeavy(t.heavy); flash("Shortcut expanded: " + t.title + (t.dur ? " \u00b7 " + t.dur + " min" : "")); };
const recentTitles = [...new Set([...extras].reverse().map((t) => t.title))].slice(0, 40);
const pickRecent = (title) => { const it = [...extras].reverse().find((t) => t.title === title); setMTitle(title); if (!it) return; const k = Object.keys(CODES).find((c) => CODES[c] === it.cat); if (k) setMCode(k); if (it.dur) { setMDur(String(it.dur)); setMEndS(""); } if (it.pri) setMPri(it.pri); if (it.notes) setMNotes(String(it.notes).slice(0, LIM.notes)); };
const completeDate = () => { const d = mDateS.replace(/\D/g, ""), now = new Date(), Y = now.getFullYear(), M = p2(now.getMonth() + 1); let out = null; if (dfmt === "DMY") { if (d.length === 2) out = d + "/" + M + "/" + Y; else if (d.length === 4) out = d.slice(0, 2) + "/" + d.slice(2) + "/" + Y; } else if (d.length === 2) out = Y + "/" + M + "/" + d; else if (d.length === 4 && !d.startsWith("20")) out = Y + "/" + d.slice(0, 2) + "/" + d.slice(2); if (out) { setMDateS(out); const iso = parseDateS(out, dfmt); if (iso) setMDate(iso); } };
const fillCli = (k, ref) => { setCli(cliTemplate(k)); setTimeout(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(1 + k.length, 1 + k.length + (CLI_TPL[k] || CLI_TPL.PT)[0].length); } }, 0); };
const PRI_COL = { High: C.red, Medium: C.am, Low: C.em };
const openPri = (t) => { if (isLocked(t.id) && !confirm("Unlock this past completed item and change its priority?")) return; setDone((d) => isLocked(t.id) ? (() => { const n = { ...d }; delete n[t.id]; return n; })() : d); setPriSheet(t.id); };
const setPri = (id, p) => { const f = (x) => (x.id === id ? { ...x, pri: p } : x); setExtras((e) => e.map(f)); setBacklog((b) => b.map(f)); setPriSheet(null); flash("Priority set to " + p + (sortPri ? " \u00b7 list re-sorted" : "")); };
const priBadge = (t) => { const p = t.pri || "Medium"; return <span role="button" tabIndex={0} aria-label={"Priority " + p + ". Tap to change"} onClick={(e) => { e.stopPropagation(); openPri(t); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); openPri(t); } }} className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ml-1.5 cursor-pointer align-middle" style={{ background: PRI_BG[p], color: PRI_COL[p] }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: PRI_COL[p] }} />{p} {"\u25be"}</span>; };
const hasEnd = mSched;
const endErr = hasEnd ? (durEff <= 0 ? "End time can't be earlier than the start time" : endEff >= 1440 ? "End time must be before 24:00. Shorten the duration or start earlier" : "") : "";
const durErr = mCode === "FN" && durEff > 0 ? (durEff < 5 ? "Workout duration must be at least 5 minutes" : durEff > 180 ? "Workout duration can't exceed 3 hours (180 min)" : "") : "";
const burnout = mCode === "FN" && mHeavy && (() => { const dN = (d) => Math.round(new Date(d + "T00:00:00") / 864e5), all = [...tasks.filter((t) => t.cat === "Fitness" && t.heavy && t.date).map((t) => dN(t.date)), dN(mDate)], x = dN(mDate); if (all.filter((d) => d === x).length > 3) return true; for (let st = x - 6; st <= x; st++) if (all.filter((d) => d >= st && d <= st + 6).length > 3) return true; return false; })();
const say12 = (m) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = m % 60, h12 = h % 12 || 12; return h12 + (mi ? ":" + String(mi).padStart(2, "0") : "") + " " + (h < 12 ? "AM" : "PM"); };
const spokenTimes = (str) => String(str || "").replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h, mi) => say12(+h * 60 + +mi));
const readText = (a) => a.kind + ": " + spokenTimes(a.title) + ", at " + say12(a.at) + (a.notes ? ". " + spokenTimes(a.notes) : "") + (a.mins > 1 ? ". Starts in " + remLabel(Math.round(a.mins)) : ".");
const speak = (txt) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = navigator.language || "en-US"; speechSynthesis.speak(u); } catch (e) { flash("Read aloud isn't supported in this browser."); } };
const isPaid = (t) => !!done[t.id] || t.pay === "Paid", fm = (n) => Math.round(n).toLocaleString();
const finItems = todayTasks.filter((t) => t.amt != null), sumOf = (a) => a.reduce((x, t) => x + baseAmt(t, baseCur), 0);
const finTotal = { n: finItems.length, sum: sumOf(finItems), paid: sumOf(finItems.filter(isPaid)), pend: sumOf(finItems.filter((t) => !isPaid(t))) }, finAllPend = sumOf(tasks.filter((t) => t.amt != null && !isPaid(t)));
const monthKey = todayNow.slice(0, 7);
const fRows = [...ledger.filter((l) => l.date.startsWith(monthKey)).map((l) => ({ k: l.id, name: l.name, amt: l.amt, inc: l.inc, credit: l.credit, led: true })), ...tasks.filter((t) => t.amt != null && (t.date || "").startsWith(monthKey)).map((t) => ({ k: t.id, name: t.title, amt: baseAmt(t, baseCur), inc: false, credit: !!t.credit, rcpt: t.rcpt }))];
const totInc = fRows.filter((r) => r.inc).reduce((a, r) => a + r.amt, 0), totExp = fRows.filter((r) => !r.inc).reduce((a, r) => a + r.amt, 0), net = totInc - totExp;
const credUsed = Math.max(0, creditOpen + fRows.filter((r) => !r.inc && r.credit).reduce((a, r) => a + r.amt, 0) - creditPaid);
const bPct = budget > 0 ? Math.min(100, Math.round((totExp / budget) * 100)) : 0, cPct = Math.min(100, Math.round((credUsed / CREDIT_LIMIT) * 100));
const addTx = () => { if (!txf.name.trim() || !(+txf.amt > 0)) { flash("Enter a name and an amount"); return; } setLedger((l) => [...l, { id: "L" + Date.now(), name: txf.name.trim(), amt: +txf.amt, inc: txf.inc, credit: !txf.inc && txf.credit, date: todayNow }]); setTxf({ name: "", amt: "", inc: false, credit: false }); flash("Added to Finance overview"); };
const startSnack = (text, fn) => setSnack({ text, fn, k: Date.now() });
const deleteTaskItems = (item, scope = "one") => {
  const all = [...extras, ...backlog];
  const targets = taskSeriesTargets(all, item, scope);
  if (!targets.length) return;
  const scheduled = extras.filter((task) => targets.some((target) => target.id === task.id));
  const unassigned = backlog.filter((task) => targets.some((target) => target.id === task.id));
  const ids = targets.map((target) => target.id);
  const removedDone = {};
  ids.forEach((id) => { if (done[id]) removedDone[id] = done[id]; });
  const removedSkipped = {};
  ids.forEach((id) => { if (skipped[id]) removedSkipped[id] = skipped[id]; });
  setExtras((items) => removeTaskTargets(items, targets));
  setBacklog((items) => removeTaskTargets(items, targets));
  setDone((records) => {
    const next = { ...records };
    ids.forEach((id) => delete next[id]);
    return next;
  });
  setSkipped((records) => {
    const next = { ...records };
    ids.forEach((id) => delete next[id]);
    return next;
  });
  setTouched((items) => items.filter((id) => !ids.includes(id)));
  setEd(null);
  setDeleteChoice(null);
  startSnack(
    targets.length === 1 ? "Deleted " + item.title : "Deleted " + targets.length + " occurrences",
    () => {
      setExtras((items) => [...items, ...scheduled.filter((task) => !items.some((existing) => existing.id === task.id))]);
      setBacklog((items) => [...items, ...unassigned.filter((task) => !items.some((existing) => existing.id === task.id))]);
      setDone((records) => ({ ...records, ...removedDone }));
      setSkipped((records) => ({ ...records, ...removedSkipped }));
    },
  );
};
const openDeleteChoice = (item) => {
  if (!item) return;
  if (isLocked(item.id) && !confirm("Delete this completed past item? This removes its completed record too.")) return;
  setEd(null);
  if (item.seriesId) setDeleteChoice(item);
  else deleteTaskItems(item, "one");
};
const addCheck = () => { if (!chkIn.trim()) return; setChecks((c) => [...c, { id: "c" + Date.now(), text: chkIn.trim().slice(0, 40), list: chkList, done: false }]); setChkIn(""); };
const toggleCheck = (it) => { setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x))); if (!it.done) startSnack("\u201c" + it.text + "\u201d completed", () => setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done: false } : x)))); };
const delCheck = (it) => { setChecks((c) => c.filter((x) => x.id !== it.id)); startSnack("Deleted \u201c" + it.text + "\u201d", () => setChecks((c) => [...c, it])); };
const delHist = (items) => { if (!items.length) return; const tI = items.filter((i) => i.kind === "task").map((i) => i.id), nI = items.filter((i) => i.kind === "alert").map((i) => i.id), sT = extras.filter((t) => tI.includes(t.id)), sN = notifLog.filter((n) => nI.includes(n.id)), sD = {}; tI.forEach((id) => { if (done[id]) sD[id] = done[id]; }); setExtras((e) => e.filter((t) => !tI.includes(t.id))); setNotifLog((l) => l.filter((n) => !nI.includes(n.id))); setDone((d) => { const n = { ...d }; tI.forEach((id) => delete n[id]); return n; }); startSnack(items.length === 1 ? "Deleted \u201c" + items[0].text + "\u201d" : "Deleted " + items.length + " items", () => { setExtras((e) => [...e, ...sT]); setNotifLog((l) => [...l, ...sN]); setDone((d) => ({ ...d, ...sD })); }); };
const payCredit = () => { const v = +cpAmt; if (!(v > 0)) { flash("Enter a payment amount"); return; } if (v > credUsed) { flash("Payment is more than the credit balance"); return; } setCreditPaid((x) => x + v); setCpAmt(""); flash("Credit payment recorded"); };
const getRate = () => { fetch("https://open.er-api.com/v6/latest/" + mCur).then((r) => r.json()).then((d) => { const v = d.rates && d.rates[baseCur]; if (v) { setMRate(String(+v.toFixed(4))); flash("Live rate loaded"); } else flash("Rate not available. Enter it manually."); }).catch(() => flash("You're offline. Enter the rate manually.")); };
const adh = doses.map((m) => { let exp = 0, tk = 0; const schedule = freq[m.id] || m.days; for (let k = 0; k < 7; k++) { const d = addDays(todayNow, -k), w = (new Date(d + "T00:00:00").getDay() + 6) % 7; if (schedule[w]) { exp++; if (taken[m.id + "|" + d]) tk++; } } return { id: m.id, name: m.name, exp, taken: tk, pct: exp ? Math.round((tk / exp) * 100) : 0, refill: medicationRefillNeeded(m) }; });
const emptyMedForm = () => ({ name: "", dose: "", meal: "Breakfast", off: "0", days: [...all7], total: "30", day: "0", fasting: false });
const openMedForm = (medicine = null) => {
  setMedEdit(medicine ? medicine.id : null);
  setMedForm(medicine ? { name: medicine.name, dose: medicine.dose, meal: medicine.meal, off: String(medicine.off), days: [...(freq[medicine.id] || medicine.days)], total: String(medicine.total), day: String(medicine.day), fasting: !!medicine.fasting } : emptyMedForm());
  setMedSheet(true);
};
const saveMedication = () => {
  if (!medForm.name.trim()) { flash("Medication name is required"); return; }
  const total = Math.max(0, Math.floor(+medForm.total || 0));
  const day = Math.min(total, Math.max(0, Math.floor(+medForm.day || 0)));
  const medicine = {
    id: medEdit || "med-" + Date.now().toString(36),
    name: medForm.name.trim().slice(0, 60),
    dose: medForm.dose.trim().slice(0, 30),
    meal: medForm.meal,
    off: Number.isFinite(+medForm.off) ? Math.floor(+medForm.off) : 0,
    days: medForm.days.map((value) => value ? 1 : 0),
    total,
    day,
    fasting: !!medForm.fasting,
  };
  if (medEdit) setMedications((items) => items.map((item) => item.id === medEdit ? medicine : item));
  else setMedications((items) => [...items, medicine]);
  setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
  setMedSheet(false); setMedEdit(null); setMedForm(emptyMedForm());
  flash(medEdit ? "Medication updated" : "Medication added");
};
const deleteMedication = (medicine) => {
  setMedications((items) => items.filter((item) => item.id !== medicine.id));
  setFreq((schedule) => { const next = { ...schedule }; delete next[medicine.id]; return next; });
  setTaken((records) => { const next = { ...records }; Object.keys(next).forEach((key) => { if (key.startsWith(medicine.id + "|")) delete next[key]; }); return next; });
  startSnack("Deleted " + medicine.name, () => {
    setMedications((items) => [...items, medicine]);
    setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
  });
};
const shareToday = () => { const L = todayTasks.map((t) => (t.t != null ? fmt(t.t) + " " : "") + t.title + (done[t.id] ? " \u2713" : "")); window.open("https://wa.me/?text=" + encodeURIComponent("ZenSchedule \u00b7 " + selDate + "\n" + (L.join("\n") || "No tasks")), "_blank"); };
const backupJson = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([localStorage.getItem(LS_KEY) || "{}"], { type: "application/json" })); a.download = "zenschedule-backup-" + todayNow + ".json"; document.body.appendChild(a); a.click(); a.remove(); };
const restoreJson = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; f.text().then((tx) => { const o = JSON.parse(tx); if (!o || typeof o !== "object") throw 0; const d = migrate(o, makeMigrationDefaults(todayNow)); applyData(d); localStorage.setItem(LS_KEY, JSON.stringify(d)); flash("Backup restored"); }).catch(() => flash("That isn't a valid ZenSchedule backup")); };
const clearAll = () => { if (confirm("Delete ALL ZenSchedule data on this device? This can't be undone.")) { localStorage.removeItem(LS_KEY); localStorage.removeItem(LAST_ACTIVE_KEY); localStorage.removeItem(MISSED_PENDING_KEY); location.reload(); } };
const toggleHabit = (id) => setHabits((hs) => hs.map((h) => (h.id === id ? { ...h, log: h.log.includes(todayNow) ? h.log.filter((d) => d !== todayNow) : [...h.log, todayNow] } : h)));
const addHabit = () => { if (!hName.trim()) return; setHabits((h) => [...h, { id: "h" + Date.now(), name: hName.trim().slice(0, 30), log: [] }]); setHName(""); };
const addGoal = () => { if (!gForm.name.trim() || !(+gForm.target > 0)) { flash("Enter a goal name and target amount"); return; } const target = +gForm.target, take = Math.min(surplus, target); setGoals((g) => [...g, { id: "g" + Date.now(), name: gForm.name.trim().slice(0, 30), target, saved: take }]); if (take > 0) { setSurplus((x) => x - take); flash(fm(take) + " allocated from Unallocated Surplus"); } setGForm({ name: "", target: "" }); };
const allocGoal = (id) => { const v = +gAdd[id]; if (!(v > 0)) { flash("Enter an amount to save"); return; } const i0 = goals.findIndex((g) => g.id === id), order = [...goals.slice(i0), ...goals.slice(0, i0)], add = {}; let left = v; for (const g of order) { if (left <= 0) break; const put = Math.min(Math.max(0, g.target - g.saved), left); if (put > 0) { add[g.id] = put; left -= put; } } setGoals((gs) => gs.map((g) => (add[g.id] ? { ...g, saved: Math.min(g.target, g.saved + add[g.id]) } : g))); if (left > 0.005) setSurplus((x) => x + left); setGAdd((a) => ({ ...a, [id]: "" })); const moved = order.filter((g) => add[g.id] && g.id !== id).map((g) => g.name); flash(left > 0.005 ? "All goals are full. " + fm(left) + " added to Unallocated Surplus" : moved.length ? "Overflow moved to: " + moved.join(", ") : "Savings added"); };
const compressImg = (file) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.6)); }; im.onerror = () => res(""); im.src = fr.result; }; fr.onerror = () => res(""); fr.readAsDataURL(file); });
const pickRc = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; const d = await compressImg(f); if (d) setMRc(d); else flash("Couldn't read that image"); };
const enableNotif = () => { if (!("Notification" in window)) { flash("Notifications aren't supported in this browser."); return; } Notification.requestPermission().then((r) => { setNotifOn(r === "granted"); flash(r === "granted" ? "Notifications enabled" : "Notifications blocked. Allow them in site settings."); }); };
const PAL = ["#0084FF", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6"];
const expBy = Object.entries(fRows.filter((r) => !r.inc).reduce((m, r) => { m[r.name] = (m[r.name] || 0) + r.amt; return m; }, {})).sort((a, b) => b[1] - a[1]);
const catBy = Object.entries(tasks.filter((t) => (t.date || "").startsWith(monthKey)).reduce((m, t) => { m[t.cat] = (m[t.cat] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
const pie = (() => { let a = 0; return expBy.map(([n, v], i) => { const st = (a / totExp) * 100; a += v; return PAL[i % 7] + " " + st + "% " + (a / totExp) * 100 + "%"; }).join(","); })();
const fmtAmt = (t) => (t.cur || baseCur) + " " + t.amt.toLocaleString() + (t.cur !== baseCur ? " \u2248 " + baseCur + " " + Math.round(t.amt * (t.rate || 1)).toLocaleString() : "") + " \u00b7 " + (isPaid(t) ? "Paid" : "Pending");
const isTS = (t) => t.cat === "Health" || /med|pill|vitamin|breakfast|lunch|dinner|meal/i.test(t.title);
const dueNow = (t) => t.date === todayNow && !done[t.id] && nowMin >= t.t - 15 && nowMin <= t.t + 60;
const clash = {}; todayTasks.forEach((t) => { clash[t.t] = (clash[t.t] || 0) + 1; });
const dCounts = taskStatusCounts(todayTasks, done, skipped, { today: todayNow, nowMin });
const dDone = dCounts.done, dSkipped = dCounts.skipped, dOverdue = dCounts.overdue;
const dTot = dCounts.done + dCounts.skipped + dCounts.denominator;
const dPct = dCounts.done + dCounts.denominator ? Math.round((dCounts.done / (dCounts.done + dCounts.denominator)) * 100) : 0;
const statusOf = (t) => taskStatus(t, done, skipped, { today: todayNow, nowMin });
const BADGES = (t) => { const status = statusOf(t); return <>{isLocked(t.id) && <span className="text-[10px] ml-1.5" style={{ color: C.t3 }}>{"\ud83d\udd12"} Locked</span>}{status === "Overdue" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.red }}>Overdue</span>}{status === "Skipped" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.t3 }}>Skipped</span>}{clash[t.t] > 1 && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.am }}>{"\u26a0"} Time conflict</span>}{t.dur > 0 && t.t != null && <span className="text-[10px] ml-1.5" style={{ color: C.t2 }}>{"\u2192"} {fmt(t.t + t.dur)}</span>}{t.cat === "Home" && t.t != null && homeClashes(t.date, t.t, t.id).length > 0 && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.am }}>{"\u26a0"} Home clash</span>}{t.amt != null && <span className="text-[10px] ml-1.5 font-semibold" style={{ color: C.em }}>{fmtAmt(t)}</span>}{isTS(t) && <span className={"ml-1.5 inline-block align-middle" + (dueNow(t) ? " zs-ring" : "")}><Bell size={11} color={dueNow(t) ? C.red : C.am} /></span>}</>; };
const wd = (clock.getDay() + 6) % 7;
const alarm = [...tasks.filter((t) => t.t != null && t.date && !done[t.id] && !skipped[t.id] && !off[t.cat]).map((t) => ({ key: t.id + todayNow, title: t.title, notes: t.notes || "", at: t.t, mins: (new Date(t.date + "T00:00:00").getTime() + t.t * 60000 - clock.getTime()) / 60000, lead: remOf(t), kind: isTS(t) ? "Reminder" : "Task" })), ...notifs.map((n) => ({ key: n.id + n.date, title: n.title, notes: "", at: n.t, mins: (new Date(n.date + "T00:00:00").getTime() + n.t * 60000 - clock.getTime()) / 60000, lead: 0, kind: "Notification" })), ...(off.Health ? [] : doses.filter((m) => (freq[m.id] || m.days)[wd] && !taken[m.id + "|" + todayNow]).map((m) => ({ key: m.id + todayNow, title: m.name + " " + m.dose, notes: m.meal, at: m.at, mins: m.at - nowMin, lead: 30, kind: "Medication" })))].find((a) => a.mins <= a.lead && a.mins >= -60 && !(snz[a.key] > nowMin) && !dis[a.key]);
const buildReminderEvents = useMemo(() => (after, through) => {
  const events = [];
  const addEvent = (key, title, kind, body, date, minutes) => {
    const whenDate = new Date(date + "T00:00:00");
    whenDate.setMinutes(minutes);
    const when = whenDate.getTime();
    if (when > after && when <= through) {
      events.push({
        key, title, kind, body, when,
        date: isoOf(whenDate),
        minutes: whenDate.getHours() * 60 + whenDate.getMinutes(),
      });
    }
  };
  tasks.forEach((task) => {
    if (task.t == null || !task.date || done[task.id] || skipped[task.id] || off[task.cat]) return;
    const lead = task.rem != null ? task.rem : remDef[task.cat === "Fitness" ? "Health" : task.cat] || 30;
    addEvent(task.id + todayNow, task.title, task.cat === "Health" || /med|pill|vitamin|breakfast|lunch|dinner|meal/i.test(task.title) ? "Reminder" : "Task", task.notes, task.date, task.t - lead);
  });
  notifs.forEach((notification) =>
    addEvent(notification.id + notification.date, notification.title, "Notification", "", notification.date, notification.t));

  if (!off.Health) {
    const day = new Date(after);
    day.setHours(0, 0, 0, 0);
    const lastDay = new Date(through);
    lastDay.setHours(0, 0, 0, 0);
    for (; day <= lastDay; day.setDate(day.getDate() + 1)) {
      const date = isoOf(day);
      const weekday = (day.getDay() + 6) % 7;
      doses.forEach((medication) => {
        if (!(freq[medication.id] || medication.days)[weekday] || taken[medication.id + "|" + date]) return;
        addEvent(medication.id + date, medication.name + " " + medication.dose, "Medication", medication.meal, date, medication.at - 30);
      });
    }
  }
  return events;
}, [tasks, notifs, done, skipped, off, remDef, doses, freq, taken, todayNow]);
useEffect(() => {
  if (missedApplied.current) return;
  missedApplied.current = true;
  if (pageMissedReminders === null) {
    const through = Date.now();
    const after = readLastActive();
    const queued = readPendingMissed();
    const found = missedRemindersBetween(
      buildReminderEvents(after, through),
      after,
      through,
      new Set(notifLog.map((entry) => entry.key).filter(Boolean)),
    );
    pageMissedReminders = [...queued, ...found].filter((event, index, events) =>
      events.findIndex((candidate) => candidate.key === event.key) === index);
    if (pageMissedReminders.length) {
      const missedRows = pageMissedReminders.map((event) => ({
        id: "missed-" + event.key, key: event.key, d: event.date, title: event.title,
        kind: event.kind, at: fmt(event.minutes), missed: true,
      }));
      try {
        const saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
        const entries = Array.isArray(saved.notifLog) ? saved.notifLog : [];
        const known = new Set(entries.map((entry) => entry.key).filter(Boolean));
        localStorage.setItem(MISSED_PENDING_KEY, JSON.stringify(pageMissedReminders));
        localStorage.setItem(LS_KEY, JSON.stringify({
          ...saved,
          notifLog: [...entries, ...missedRows.filter((entry) => !known.has(entry.key))].slice(-100),
        }));
      } catch (error) {
        flash("Missed reminders could not be saved: " + (error.message || "storage unavailable"));
      }
    }
    saveLastActive(through);
  }
  if (!pageMissedReminders.length) return;
  setMissedList(pageMissedReminders);
  setMissedOpen(true);
  pageMissedReminders.forEach((event) => { logSeen.current[event.key] = 1; });
  setNotifLog((entries) => {
    const known = new Set(entries.map((entry) => entry.key).filter(Boolean));
    const newEntries = pageMissedReminders.filter((event) => !known.has(event.key)).map((event) => ({
      id: "missed-" + event.key, key: event.key, d: event.date, title: event.title,
      kind: event.kind, at: fmt(event.minutes), missed: true,
    }));
    return [...entries, ...newEntries].slice(-100);
  });
}, [buildReminderEvents, notifLog]);
useEffect(() => {
  const markActive = () => {
    if (document.hidden) return;
    saveLastActive(Date.now());
  };
  const onPageHide = () => saveLastActive(Date.now());
  const interval = setInterval(markActive, 60000);
  document.addEventListener("visibilitychange", markActive);
  window.addEventListener("pagehide", onPageHide);
  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", markActive);
    window.removeEventListener("pagehide", onPageHide);
  };
}, []);
useEffect(() => {
  let cancelled = false;
  const syncTriggers = async () => {
    if (!("serviceWorker" in navigator)) {
      setTriggerStatus("Service workers are unavailable in this browser.");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        if (!cancelled) setTriggerStatus("No active service worker; reminders will be checked when the app opens.");
        return;
      }
      const supported = typeof window.TimestampTrigger === "function" &&
        typeof registration.showNotification === "function" &&
        typeof registration.getNotifications === "function";
      if (!supported) {
        setTriggerStatus("This browser does not support Notification Triggers.");
        return;
      }
      if (!("Notification" in window)) {
        setTriggerStatus("Browser notifications are unavailable.");
        return;
      }
      if (!notifOn || Notification.permission !== "granted") {
        await syncNotificationTriggers(registration, [], window.TimestampTrigger);
        setTriggerStatus("Enable browser notifications to use scheduled triggers.");
        return;
      }
      const now = Date.now();
      const result = await syncNotificationTriggers(
        registration,
        buildReminderEvents(now, now + 30 * 24 * 60 * 60 * 1000),
        window.TimestampTrigger,
        now,
      );
      if (!cancelled) setTriggerStatus(`${result.scheduled} reminder triggers queued by this browser.`);
    } catch (error) {
      if (!cancelled) setTriggerStatus(`Trigger scheduling failed: ${error.message || "unknown error"}. In-app and next-open reminders remain available.`);
    }
  };
  syncTriggers();
  navigator.serviceWorker?.addEventListener("controllerchange", syncTriggers);
  return () => {
    cancelled = true;
    navigator.serviceWorker?.removeEventListener("controllerchange", syncTriggers);
  };
}, [buildReminderEvents, notifOn, perm]);
useEffect(() => { if (alarm && autoRead) speak(readText(alarm)); }, [alarm && alarm.key, autoRead]);
useEffect(() => { if (!notifOn || !alarm || notifSeen.current[alarm.key] || !document.hidden || !("Notification" in window) || Notification.permission !== "granted") return; notifSeen.current[alarm.key] = 1; const o = { body: readText(alarm), tag: "zs-trigger:" + alarm.key, icon: "icon-192.png", requireInteraction: true, data: { when: Date.now() + (alarm.mins - alarm.lead) * 60000 } }; navigator.serviceWorker && navigator.serviceWorker.getRegistration().then((r) => (r ? r.showNotification("ZenSchedule \u00b7 " + alarm.kind, o) : new Notification("ZenSchedule \u00b7 " + alarm.kind, o))).catch(() => {}); }, [alarm && alarm.key, clock.getMinutes()]);
useEffect(() => { if (!alarm || logSeen.current[alarm.key]) return; logSeen.current[alarm.key] = 1; setNotifLog((l) => [...l, { id: Date.now(), key: alarm.key, d: todayNow, title: alarm.title, kind: alarm.kind, at: fmt(alarm.at) }].slice(-100)); }, [alarm && alarm.key]);
const buildRows = () => ({
  sched: [["ID", "Category", "Title", "Notes", "Date", "Time", "Priority", "Status", "Completed on", "Amount (base)"], ...[...tasks, ...backlog].map((t) => {
    const status = taskStatus(t, done, skipped, { today: todayNow, nowMin });
    return [t.id, t.cat, t.title, t.notes || "", t.date || "", t.t != null ? fmt(t.t) : "", t.pri || "", status, done[t.id] || "", t.amt != null ? baseCur + " " + (t.amt * (t.rate || 1)).toFixed(2) + (t.cur !== baseCur ? " (" + t.cur + " " + t.amt + " @ " + t.rate + ")" : "") + " \u00b7 " + (isPaid(t) ? "Paid" : "Pending") : ""];
  })],
  fin: [["Type", "Name", "Amount (" + baseCur + ")", "Payment", "Month"], ...fRows.map((r) => [r.inc ? "Income" : "Expense", r.name, r.amt.toFixed(2), r.credit ? "Credit" : "", monthKey]), ["Total income", "", totInc.toFixed(2), "", monthKey], ["Total expenses", "", totExp.toFixed(2), "", monthKey], ["Net balance", "", net.toFixed(2), "", monthKey], ["Monthly budget", "", budget.toFixed(2), Math.round((totExp / (budget || 1)) * 100) + "% used", monthKey]],
  med: [["Medication", "Dose", "Meal", "Time", "Days", "Supply", "Fasting lab", "Doses taken (dates)", "Consult follow-up", "Consult note"], ...doses.map((m) => [m.name, m.dose, m.meal, fmt(m.at), DAYS.filter((d, i) => (freq[m.id] || m.days)[i]).join("/"), m.day + "/" + m.total + " days (" + Math.max(0, m.total - m.day) + " left)", m.fasting ? "Yes" : "No", Object.keys(taken).filter((k) => k.startsWith(m.id + "|")).map((k) => k.split("|")[1]).join(" "), consultState[m.id] ? (consultState[m.id].follow ? "Yes" : "No") : "", (consultState[m.id] && consultState[m.id].note) || ""])]
});
const exportCsv = () => { const { sched, med, fin } = buildRows(); const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"'; const txt = ["SCHEDULE", ...sched.map((r) => r.map(q).join(",")), "", "MEDICAL LOG", ...med.map((r) => r.map(q).join(",")), "", "MONTHLY FINANCIAL SUMMARY", ...fin.map((r) => r.map(q).join(","))].join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\uFEFF" + txt], { type: "text/csv" })); a.download = "zenschedule-" + todayNow + ".csv"; document.body.appendChild(a); a.click(); a.remove(); flash("CSV exported"); setExp(false); };
const exportPdf = () => { try {
const { sched, med, fin } = buildRows(); const W = 842, H = 595, M = 36, FS = 8, LH = 10, PD = 3;
const lat = (v) => String(v ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
const esc = (v) => lat(v).replace(/[\\()]/g, "\\$&");
const pages = []; let cur, y; const newPage = () => { cur = []; pages.push(cur); y = H - M; };
const wrap = (t, w) => { const mx = Math.max(1, Math.floor((w - 2 * PD) / (FS * 0.54))), out = []; let l = ""; for (const word of lat(t).split(/\s+/)) { let wd = word; while (wd.length > mx) { if (l) { out.push(l); l = ""; } out.push(wd.slice(0, mx)); wd = wd.slice(mx); } if (!wd) continue; if ((l ? l + " " + wd : wd).length > mx) { out.push(l); l = wd; } else l = l ? l + " " + wd : wd; } out.push(l); return out; };
const text = (t, x, yy, f, sz) => cur.push("BT /" + f + " " + sz + " Tf " + x + " " + yy + " Td (" + esc(t) + ") Tj ET");
const head = (t, sz) => { if (y - sz - 20 < M) newPage(); y -= sz + 4; text(t, M, y, "F2", sz); y -= 6; };
const draw = (r, ws, hd, hr) => { const cells = r.map((c, i) => wrap(c, ws[i])), h = Math.max(...cells.map((c) => c.length)) * LH + 2 * PD; if (y - h < M) { newPage(); if (!hd) draw(hr, ws, true, hr); } let x = M; if (hd) cur.push("0.9 g " + M + " " + (y - h) + " " + ws.reduce((a, b) => a + b, 0) + " " + h + " re f 0 g"); ws.forEach((w, i) => { cur.push("0.6 G " + x + " " + (y - h) + " " + w + " " + h + " re S 0 G"); cells[i].forEach((ln, k) => text(ln, x + PD, y - PD - FS - k * LH + 2, hd ? "F2" : "F1", FS)); x += w; }); y -= h; };
const table = (rows, ws) => rows.forEach((r, k) => draw(r, ws, k === 0, rows[0]));
newPage(); head("ZenSchedule", 18);
const nDone = sched.slice(1).filter((r) => r[7] === "Completed").length;
text("Exported " + todayNow + " " + fmt(nowMin) + "   |   " + (sched.length - 1) + " tasks, " + nDone + " completed, " + (sched.length - 1 - nDone) + " pending", M, y, "F1", 9); y -= 6;
head("Schedule and completion status", 12); table(sched, [40, 70, 150, 140, 62, 36, 48, 52, 62, 90]);
y -= 10; head("Medical log", 12); table(med, [80, 50, 60, 36, 90, 60, 50, 150, 60, 134]);
y -= 10; head("Monthly financial summary (" + monthKey + ")", 12); table(fin, [110, 200, 110, 100, 80]);
pages.forEach((c, i) => { cur = c; text("Page " + (i + 1) + " of " + pages.length, W - M - 50, 18, "F1", 8); });
let out = "%PDF-1.4\n"; const offs = [], add = (n, b) => { offs[n] = out.length; out += n + " 0 obj\n" + b + "\nendobj\n"; }, np = pages.length;
add(1, "<< /Type /Catalog /Pages 2 0 R >>"); add(2, "<< /Type /Pages /Kids [" + pages.map((_, i) => 5 + 2 * i + " 0 R").join(" ") + "] /Count " + np + " >>");
add(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); add(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
pages.forEach((c, i) => { const st = c.join("\n"); add(5 + 2 * i, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (6 + 2 * i) + " 0 R >>"); add(6 + 2 * i, "<< /Length " + st.length + " >>\nstream\n" + st + "\nendstream"); });
const xr = out.length, tot = 5 + 2 * np; out += "xref\n0 " + tot + "\n0000000000 65535 f \n" + offs.slice(1, tot).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + tot + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF";
const bytes = new Uint8Array(out.length); for (let k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 255;
const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })); a.download = "zenschedule-" + todayNow + ".pdf"; document.body.appendChild(a); a.click(); a.remove(); flash("PDF exported"); setExp(false);
} catch (e) { console.error(e); flash("PDF export failed. Try Export CSV."); } };
const QUICK = [["Take Vitamins", "HC"], ["Lunch", "PT"], ["Pay Bill", "FI"], ["Call Doctor", "HC"], ["Water Plants", "HM"], ["Workout", "FN"]];
const vctx = (id, orig) => { const n = new Date(); return { today: isoOf(n), nowMin: n.getHours() * 60 + n.getMinutes(), items: allItems, id, orig }; };
const cliBase = () => preview ? validate(preview.cat, { title: preview.title, date: preview.date || selDate, time: toMin(preview.time) }, vctx(null)) : cli.trim() ? validate("Personal", { title: cli.trim(), date: selDate }, vctx(null)) : {};
const cliCheck = () => { const e = cliBase(); if (preview && preview.time && toMin(preview.time) == null) e.time = "Time must be a valid HH:MM (00:00 to 23:59)";
if (preview && preview.dateBad) e.date = "Date must be DDMMMYY, e.g. 14oct26";
if (preview && preview.dur !== undefined && (preview.dur < 1 || preview.dur > 720)) e.dur = "Duration must be 1 to 720 minutes";
if (preview && preview.prBad) e.pr = "Priority must be High, Medium or Low";
if (preview && preview.notes && preview.notes.length > LIM.notes) e.notes = "Notes are too long (max " + LIM.notes + " characters)";
return e; };
const cliErrs = cliCheck();
const runCli = () => {
const first = Object.values(cliCheck())[0];
if (first) { flash(first); return false; }
if (preview) create({ code: preview.code, title: preview.title, notes: preview.notes || "", date: preview.date, time: toMin(preview.time), pri: preview.pr, extra: preview.dur > 0 ? { dur: preview.dur } : {} });
else if (cli.trim()) create({ code: "PT", title: cli.trim() });
else return false;
setCli(""); return true;
};
const mData = { title: mTitle, notes: mNotes, date: mDate, time: mSched ? +mHH * 60 + +mMM : null, qty: mNum };
const mAll = validate(CODES[mCode], mData, vctx(null));
const mErrs = mTried ? mAll : { date: mAll.date, time: mAll.time, ...(mTitle ? { title: mAll.title } : {}), ...(mNotes ? { notes: mAll.notes } : {}), ...(mNum ? { qty: mAll.qty } : {}) };
const mBlocked = mTried ? Object.keys(mAll).length > 0 : !!(mAll.date || mAll.time);
const edErrs = ed ? { ...validate(ed.cat, { title: ed.title, notes: ed.notes, date: ed.date, time: ed.sched ? +ed.hh * 60 + +ed.mm : null }, vctx(ed.item.id, { date: ed.item.date, t: ed.item.t })), ...(ed.sched && ed.dur !== "" && !(+ed.dur >= 1 && +ed.dur <= 720) ? { dur: "Duration must be 1 to 720 minutes" } : {}) } : {};
const confirmManual = () => {
setMTried(true);
if (Object.keys(validate(CODES[mCode], mData, vctx(null))).length) return;
if (dfErr || endErr || durErr) { flash(dfErr || endErr || durErr); return; }
if (mCode === "FI" && +mAmt > 0 && mCur !== baseCur && !(+mRate > 0)) { flash("Enter the exchange rate for " + mCur); return; }
const remV = mRem === "default" ? undefined : mRem === "custom" ? +mRemC || undefined : +mRem;
const repN = !mAlreadyDid && mCode === "HM" && mSched && choreRe.test(mTitle) ? (mRep === "daily" ? 7 : mRep === "weekly" ? 4 : 1) : 1;
if (burnout) setTimeout(() => flash("Consider adding a rest day to avoid over-exertion"), 1800);
if (mCode === "FI" && mRepM && mSched && !mAlreadyDid) { const ex = { ...(remV ? { rem: remV } : {}), ...(+mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCur ? 1 : +mRate, pay: "Pending", credit: mCredit } : {}) }; const seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < 6; k++) { const id = nextId("FI", [...e, ...created]); created.push({ id, cat: "Finance", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: addMon(mDate, k), pri: mPri, seriesId, ...ex }); } return [...e, ...created]; }); flash("6 monthly bills scheduled"); } else if (repN > 1) { const step = mRep === "daily" ? 1 : 7; const seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < repN; k++) { const id = nextId("HM", [...e, ...created]); created.push({ id, cat: "Home", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: addDays(mDate, k * step), pri: mPri, seriesId, ...(remV ? { rem: remV } : {}) }); } return [...e, ...created]; }); flash(repN + " " + mRep + " chores scheduled"); } else
create({ code: mCode, title: mTitle.trim(), notes: [mNotes.trim(), mNum && "Qty " + mNum].filter(Boolean).join(" \u00b7 "), date: mDate, time: mSched ? +mHH * 60 + +mMM : null, pri: mPri, completed: mAlreadyDid, extra: { ...(remV ? { rem: remV } : {}), ...(mCode === "FN" ? { dur: durEff, heavy: mHeavy } : mSched ? { dur: durEff } : {}), ...(mCode === "FI" && +mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCur ? 1 : +mRate, pay: mPay, credit: mCredit, ...(mRc ? { rcpt: mRc } : {}) } : {}) } });
setManual(false); setMRem("default"); setMRemC(""); setMPay("Pending"); setMCredit(false); setMRepM(false); setMRc(""); setMRep("once"); setMDur(""); setMEndS(""); setDurCustom(false); try { localStorage.removeItem("zs_draft"); } catch (e) {} setMHeavy(true); setMAmt(""); setMRate(""); setMTitle(""); setMNotes(""); setMNum(""); setMCode("PT"); setMPri("Medium"); setMSched(true); setMAlreadyDid(false); setMKeys(false); setMDate(todayNow); setMTried(false);
};
const openEd = (item, mode) => {
  if (isLocked(item.id) && !confirm("Unlock this past completed item and edit it?")) return;
  if (isLocked(item.id)) setDone((d) => { const n = { ...d }; delete n[item.id]; return n; });
  setEd({ item, mode, title: item.title, notes: item.notes || "", cat: item.cat, pri: item.pri || "Medium", date: item.date || todayNow, hh: item.t != null ? fmt(item.t).slice(0, 2) : "09", mm: item.t != null ? String(Math.floor(+fmt(item.t).slice(3) / 5) * 5).padStart(2, "0") : "00", sched: item.t != null || mode === "resched", dur: item.dur ? String(item.dur) : "" });
};
const saveEdit = () => {
const { item, title, notes, cat, pri, date, hh, mm, sched, dur } = ed;
const errs = Object.values(edErrs);
if (errs.length) { flash(errs[0]); return; }
const moved = sched && (+hh * 60 + +mm !== item.t || (date || todayNow) !== item.date);
if (moved && done[item.id]) setDone((d) => { const x = { ...d }; delete x[item.id]; return x; });
setTouched((x) => (x.includes(item.id) ? x : [...x, item.id]));
const n = { ...item, title: title.trim(), notes, cat, pri, date };
if (sched && +dur > 0) n.dur = +dur; else delete n.dur;
const isTask = item.t != null;
if (sched) {
n.t = +hh * 60 + +mm; n.flex = false; n.date = date || todayNow;
if (isTask) setExtras((e) => e.map((x) => (x.id === item.id ? n : x)));
else { setBacklog((b) => b.filter((x) => x.id !== item.id)); setExtras((e) => [...e, n]); }
} else {
delete n.t; delete n.flex;
if (isTask) { setExtras((e) => e.filter((x) => x.id !== item.id)); setBacklog((b) => [...b, n]); }
else setBacklog((b) => b.map((x) => (x.id === item.id ? n : x)));
}
setEd(null); flash(item.id + (sched ? " scheduled for " + n.date + " " + fmt(n.t) : " moved to backlog"));
};
const onFile = async (e) => {
const f = e.target.files[0]; e.target.value = "";
if (!f) return;
setScan({ stage: "busy", mode: scan.mode, progress: 0 });
try {
const big = await scale(f, 1600), small = await scale(f, 160);
const T = await loadTess();
const { data } = await T.recognize(big, "eng", { logger: (m) => { if (m.status === "recognizing text") setScan((s) => ({ ...s, progress: Math.round(m.progress * 100) })); } });
const text = data.text.trim();
setScan((s) => ({ ...s, stage: "done", img: small, text, res: analyze(text, s.mode) }));
} catch (err) { setScan((s) => ({ ...s, stage: "error", err: err.message || "Could not read this image." })); }
};
const saveScan = () => {
create({ code: scan.res.code, title: scan.res.title, notes: scan.res.summary, extra: { text: scan.text, img: scan.img } });
setScan(null); setTab("agenda"); setDrawer(true);
};
const press = (k) => setMNum((v) => (k === "C" ? "" : k === "\u232b" ? v.slice(0, -1) : (v + k).slice(0, 8)));

const ios = plat === "ios";
const frame = !REAL;
const glass = ios ? { background: "var(--glass)", backdropFilter: "blur(20px) saturate(180%)", WebkitBackdropFilter: "blur(20px) saturate(180%)" } : { background: C.card };
const topBar = { background: C.bg, zIndex: 25, borderBottom: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 2px 6px rgba(0,0,0,.55)" };
const navBar = { ...glass, zIndex: 25, height: "calc(var(--nh) + var(--sab))", borderTop: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 -2px 8px rgba(0,0,0,.5)" };
const vars = { "--sb": frame ? (ios ? "54px" : "30px") : "env(safe-area-inset-top, 0px)", "--hh": ios ? "48px" : "56px", "--nh": ios ? "50px" : "64px", "--sab": frame ? (ios ? "24px" : "14px") : "env(safe-area-inset-bottom, 0px)", "--top": "calc(var(--sb) + var(--hh))" };
const rootStyle = frame ? { ...vars, width: 390, height: 784, background: C.bg, borderRadius: ios ? 48 : 30, border: (ios ? 8 : 6) + "px solid var(--frame)" } : { ...vars, position: "fixed", inset: 0, background: C.bg };
const navs = [["agenda", "Agenda", CalendarClock], ["cli", "CLI Add", Terminal], ["health", "Health", HeartPulse], ["areas", "Areas", LayoutGrid]];
const hh = String(clock.getHours()).padStart(2, "0") + ":" + String(clock.getMinutes()).padStart(2, "0");

const stripDays = Array.from({ length: 91 }, (_, k) => addDays(stripBase, k - 45));
useEffect(() => { if (stripDays.indexOf(selDate) < 5 || stripDays.indexOf(selDate) > 85) setStripBase(selDate); }, [selDate]);
useEffect(() => { const el = stripRef.current, idx = stripDays.indexOf(selDate); if (!el || idx < 0) return; const pitch = el.scrollWidth / stripDays.length, left = (idx - 2) * pitch; if (pitch * idx < el.scrollLeft - 1 || pitch * (idx + 1) > el.scrollLeft + el.clientWidth + 1) el.scrollTo({ left, behavior: el.scrollWidth && el.dataset.ready ? "smooth" : "auto" }); el.dataset.ready = "1"; }, [selDate, stripBase]);
const pageStrip = (dir) => { const el = stripRef.current; if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" }); };
const dateBar = (
<div className="pt-1 pb-2 space-y-2">
<div className="flex items-center gap-1">
<button onClick={() => pageStrip(-1)} aria-label="Previous dates" className="w-8 h-16 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.card, color: C.t1 }}><ChevronLeft size={22} /></button>
<div ref={stripRef} className="flex-1 min-w-0 flex gap-2 overflow-x-auto" style={{ scrollSnapType: "x mandatory", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
{stripDays.map((d) => {
const on = d === selDate, has = tasks.some((t) => t.date === d && !off[t.cat]);
return (
<button key={d} onClick={() => setSelDate(d)} aria-label={d} aria-pressed={on} className="h-16 rounded-xl flex flex-col items-center justify-center shrink-0" style={{ width: "calc((100% - 32px) / 5)", scrollSnapAlign: "start", background: on ? C.blue : C.card, color: on ? "#fff" : C.t2 }}>
<span className="text-xs font-bold uppercase leading-none">{DAYS[(new Date(d + "T00:00:00").getDay() + 6) % 7]}</span>
<span className="text-xl font-bold tabular-nums leading-tight" style={{ color: on ? "#fff" : d === todayNow ? C.blue : C.t1 }}>{d.slice(8)}</span>
<span className="w-1.5 h-1.5 rounded-full" style={{ background: has ? (on ? "#fff" : C.em) : "transparent" }} />
</button>
);
})}
</div>
<button onClick={() => pageStrip(1)} aria-label="Next dates" className="w-8 h-16 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.card, color: C.t1 }}><ChevronRight size={22} /></button>
</div>
<div className="flex items-center gap-2">
<span className="flex-1 min-w-0 truncate text-sm font-semibold">{new Date(selDate + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
<button onClick={() => { setCal({ y: +selDate.slice(0, 4), m: +selDate.slice(5, 7) - 1, view: "month", pick: "sel", wk: selDate }); setCalDay(selDate); }} aria-label="Open calendar" title="Open calendar" className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.card, color: C.blue }}><CalendarDays size={22} /></button>
{tab === "agenda" && <button onClick={() => setSecs(true)} aria-label="Show or hide sections" title="Show or hide sections" className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center" style={{ background: C.card, color: C.blue }}><Eye size={22} /></button>}
</div>
</div>
);
const agendaChips = (
<div className="flex items-center gap-2 pb-2">
<div className="flex-1 min-w-0 flex gap-2 overflow-x-auto">
{agendaCats.length > 0 && <Chip on={!selCat} onClick={() => setACat(null)}>All {todayTasks.filter((t) => !done[t.id] && !skipped[t.id]).length || "\u2713"}</Chip>}
{agendaCats.map(([c, n]) => <Chip key={c} on={selCat === c} onClick={() => setACat(selCat === c ? null : c)}>{c} {n || "\u2713"}</Chip>)}
</div>
</div>
);
useEffect(() => { bioCheck().then(setBioAvail); }, []);
useEffect(() => { setPadVal(""); setPadErr(""); }, [tab, locked]);
useEffect(() => { if (lockUntil <= Date.now()) return; const i = setInterval(() => { setLockTick((x) => x + 1); if (Date.now() >= lockUntil) clearInterval(i); }, 1000); return () => clearInterval(i); }, [lockUntil]);
const lockRemain = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
const resetPad = () => { setPadVal(""); setPadErr(""); };
const failPad = (msg) => { setPadVal(""); setPadErr(msg || "Incorrect PIN. Try again."); setPadShake((k) => k + 1); if (!msg) setFails((f) => { const next = f + 1; let until = lockUntil; if (next >= 5) { until = Date.now() + 30000; setLockUntil(until); } try { localStorage.setItem("zs_lock", JSON.stringify({ fails: next >= 5 ? 0 : next, lockUntil: until })); } catch (e) {} return next >= 5 ? 0 : next; }); };
const verifyPin = async (code) => { if (sec && sec.hash) { try { return (await hashPin(code, sec.salt)) === sec.hash; } catch (e) { return false; } } return !!legacyPin && legacyPin === code; };
const setupPin = async (code, len) => { if (!(window.crypto && crypto.subtle)) { flash("Secure PIN storage needs an https connection."); return false; } const salt = b64(crypto.getRandomValues(new Uint8Array(16))), hash = await hashPin(code, salt), n = { ...(sec || {}), mode: sec && sec.mode ? sec.mode : "pin", len, salt, hash }; saveSec(n); setSec(n); return true; };
const loginDone = async (code) => { if (await verifyPin(code)) { if (!(sec && sec.hash)) await setupPin(code, code.length); setLocked(false); resetPad(); setFails(0); setLockUntil(0); try { localStorage.setItem("zs_lock", JSON.stringify({ fails: 0, lockUntil: 0 })); } catch (e) {} } else failPad(); };
const bioRun = async (onOk) => { try { await bioAuth(sec.cred); resetPad(); onOk(); } catch (e) { setPadErr(bioErrMsg(e) + " Use your PIN instead."); } };
useEffect(() => { if (locked && bioOn && !bioAuto.current) { bioAuto.current = true; bioRun(() => setLocked(false)); } }, [locked, bioOn]);
const padPress = (d, len, onDone) => { if (lockRemain > 0 || padBusy) return; const v = (padVal + d).slice(0, len); setPadVal(v); setPadErr(""); if (v.length === len) { setPadBusy(true); setTimeout(async () => { try { await onDone(v); } finally { setPadBusy(false); } }, 120); } };
const pinPad = (len, onDone, bioHandler) => (<div className="space-y-4 w-full max-w-xs mx-auto">
<div key={padShake} className="flex justify-center gap-3" style={padShake ? { animation: "zsShake .4s" } : {}} role="status" aria-label={padVal.length + " of " + len + " digits entered"}>{Array.from({ length: len }, (_, i) => <span key={i} className="w-4 h-4 rounded-full" style={{ background: i < padVal.length ? (padErr ? C.red : C.blue) : "transparent", border: "2px solid " + (padErr ? C.red : C.t3) }} />)}</div>
<p className="text-xs text-center min-h-[1rem]" style={{ color: C.red }} role="alert">{lockRemain > 0 ? "Too many attempts. Try again in " + lockRemain + "s" : padErr}</p>
<div className="grid grid-cols-3 gap-3">{["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} onClick={() => padPress(d, len, onDone)} aria-label={d} disabled={lockRemain > 0} className="h-16 rounded-2xl text-2xl font-semibold" style={{ background: C.card, color: C.t1 }}>{d}</button>)}{bioHandler ? <button onClick={() => bioRun(bioHandler)} aria-label="Use biometrics" className="h-16 rounded-2xl text-2xl" style={{ background: C.card, color: C.blue }}>{"\ud83e\uddec"}</button> : <span />}<button onClick={() => padPress("0", len, onDone)} aria-label="0" disabled={lockRemain > 0} className="h-16 rounded-2xl text-2xl font-semibold" style={{ background: C.card, color: C.t1 }}>0</button><button onClick={() => setPadVal((v) => v.slice(0, -1))} aria-label="Delete last digit" className="h-16 rounded-2xl text-2xl" style={{ background: C.card, color: C.t2 }}>{"\u232b"}</button></div></div>);
const LoginScreen = (<div className="absolute inset-0 z-[100] flex flex-col items-center justify-center gap-4 p-6" style={{ background: C.bg }}><p className="text-3xl" aria-hidden>{"\ud83d\udd12"}</p><p className="text-xl font-bold">ZenSchedule is locked</p><p className="text-xs text-center" style={{ color: C.t2 }}>{bioOn ? "Use biometrics, or enter your PIN" : "Enter your PIN"}</p>{pinPad(secLen, loginDone, bioOn ? () => setLocked(false) : null)}</div>);
const setupDone = async (code) => { if (setup.stage === "enter") { setSetup({ ...setup, stage: "confirm", first: code }); resetPad(); } else if (code !== setup.first) { failPad("PINs didn't match. Start again."); setSetup({ ...setup, stage: "enter", first: "" }); } else if (await setupPin(code, setup.len)) { setSetup(null); resetPad(); flash("PIN saved securely"); } };
const chooseMode = async (m) => { if (!pin) { flash("Set a PIN first. It is your backup sign-in."); return; } if (m === "pin") { const n = { ...sec, mode: "pin" }; saveSec(n); setSec(n); flash("PIN sign-in selected"); return; } if (!bioAvail) { flash("Biometrics aren't available on this device."); return; } try { const id = await bioEnroll(), n = { ...sec, mode: "bio", cred: id }; saveSec(n); setSec(n); flash("Biometric sign-in enabled. Your PIN stays as backup."); } catch (e) { flash(bioErrMsg(e)); } };
const removePin = () => { if (confirm("Remove your PIN and biometric sign-in?")) { saveSec(null); setSec(null); setLocked(false); flash("PIN removed"); } };
const SecurityPanel = (<div className="space-y-3"><p className="text-xs" style={{ color: C.t2 }}>Sign-in method</p>
<div className="grid grid-cols-2 gap-2"><button onClick={() => chooseMode("pin")} aria-pressed={!bioOn} className="rounded-xl py-3 text-sm font-semibold" style={{ background: !bioOn ? C.blue : C.card, color: !bioOn ? "#fff" : C.t1 }}>{"\ud83d\udd22"} PIN code</button><button onClick={() => chooseMode("bio")} aria-pressed={bioOn} className="rounded-xl py-3 text-sm font-semibold" style={{ background: bioOn ? C.blue : C.card, color: bioOn ? "#fff" : bioAvail ? C.t1 : C.t3 }}>{"\ud83e\uddec"} Biometrics</button></div>
<p className="text-xs" style={{ color: C.t2 }}>{bioAvail ? "Your PIN always works as a backup if fingerprint or face recognition fails." : "Biometrics aren't available on this device or browser, so the PIN is used."}</p>
{setup ? <div className="space-y-3"><p className="text-sm text-center font-semibold">{setup.stage === "enter" ? "Enter a new " + setup.len + "-digit PIN" : "Confirm your PIN"}</p>{pinPad(setup.len, setupDone, null)}<button onClick={() => { setSetup(null); resetPad(); }} className="w-full text-xs underline" style={{ color: C.t2 }}>Cancel</button></div> : <div className="space-y-2"><div className="grid grid-cols-2 gap-2"><button onClick={() => { setSetup({ stage: "enter", first: "", len: 4 }); resetPad(); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>{pin ? "Change PIN" : "Set PIN"}</button>{pin && <button onClick={removePin} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.red }}>Remove PIN</button>}</div></div>}</div>);
const unlockPanel = (which) => (<div className="space-y-4 text-center py-6"><p className="text-3xl" aria-hidden>{"\ud83d\udd12"}</p><p className="text-sm font-semibold">{which === "settings" ? "Settings are protected" : "Reports are protected"}</p><p className="text-xs" style={{ color: C.t2 }}>{bioOn ? "Use biometrics or enter your PIN." : "Enter your PIN to continue."}</p>{pinPad(secLen, async (code) => { if (await verifyPin(code)) { resetPad(); if (which === "settings") setSettingsUnlocked(true); else setReportsUnlocked(true); } else failPad(); }, bioOn ? () => (which === "settings" ? setSettingsUnlocked(true) : setReportsUnlocked(true)) : null)}</div>);
const monthTasks = tasks.filter((t) => (t.date || "").startsWith(monthKey));
const monthCounts = taskStatusCounts(monthTasks, done, skipped, { today: todayNow, nowMin });
const monthDone = monthCounts.done;
const monthSkipped = monthCounts.skipped;
const monthOverdue = monthCounts.overdue;
const doneRate = monthCounts.done + monthCounts.denominator ? Math.round((monthCounts.done / (monthCounts.done + monthCounts.denominator)) * 100) : 0;
const bestStreak = Math.max(0, ...habits.map((h) => streakOf(h.log, todayNow)));
const dashItems = tasks.filter((t) => t.date === todayNow && !done[t.id] && !skipped[t.id] && t.t != null).sort(byPriority).slice(0, 5);
const wst = whStats(tasks.filter((t) => t.date === todayNow && t.cat === "Official"), effWH);
const Dash = (<div className="space-y-4"><h2 className="text-lg font-bold">Dashboard</h2>
<div className="grid grid-cols-2 gap-3">{[["Today", dDone + "/" + dTot + " done", dSkipped + " skipped \u00b7 " + dOverdue + " overdue", C.blue], ["Net balance", baseCur + " " + (net < 0 ? "\u2212" : "") + fm(Math.abs(net)), "this month", net >= 0 ? C.em : C.red], ["Pending bills", baseCur + " " + fm(finAllPend), "all dates", C.am], ["Month tasks", monthDone + " done", monthSkipped + " skipped \u00b7 " + monthOverdue + " overdue", C.em]].map(([l, v, sub, col]) => <Card key={l}><p className="text-xs" style={{ color: C.t2 }}>{l}</p><p className="text-base font-bold tabular-nums" style={{ color: col }}>{v}</p><p className="text-xs" style={{ color: C.t3 }}>{sub}</p></Card>)}</div>
<Card className="space-y-1.5"><p className="text-xs" style={{ color: C.t2 }}>Working hours today {"\u00b7"} {fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)} {isOverridden ? "(custom)" : "(default)"}</p><Bar pct={Math.min(100, Math.round((wst.used / effSpan) * 100))} color={C.blue} /><p className="text-xs tabular-nums">Scheduled work {hm(wst.used)} {"\u00b7"} Free {hm(wst.free)}{wst.over > 0 && <span style={{ color: C.am }}> {"\u00b7"} Overtime {hm(wst.over)}</span>}</p></Card>
<div className="space-y-2"><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Up next today</p>{dashItems.length === 0 && <Empty>Nothing pending today.</Empty>}{dashItems.map((t) => <Card key={t.id} className="flex items-center gap-2"><span className="text-xs tabular-nums font-semibold" style={{ color: C.blue }}>{fmt(t.t)}</span><span className="flex-1 min-w-0 truncate text-sm">{t.title}</span>{priBadge(t)}</Card>)}</div>
<div className="grid grid-cols-2 gap-2"><button onClick={() => setHgO(true)} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udd25"} Habits & Goals</button><button onClick={() => setChkO(true)} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\uded2"} Checklist</button></div></div>);
const ChartsView = (<div className="space-y-4"><h2 className="text-lg font-bold">Charts & Analytics</h2>
<div className="grid grid-cols-3 gap-2">{[["Tasks done", doneRate + "%"], ["Budget used", (budget > 0 ? Math.round((totExp / budget) * 100) : 0) + "%"], ["Best streak", bestStreak + "d"]].map(([l, v]) => <Card key={l} className="text-center"><p className="text-base font-bold tabular-nums">{v}</p><p className="text-[10px]" style={{ color: C.t2 }}>{l}</p></Card>)}</div>
<p className="text-sm font-semibold">Expenses by item ({monthKey})</p>
{totExp > 0 ? <div className="flex items-center gap-4"><div role="img" aria-label="Expense pie chart" className="w-28 h-28 rounded-full shrink-0" style={{ background: "conic-gradient(" + pie + ")" }} /><ul className="flex-1 min-w-0 text-xs space-y-1">{expBy.map(([n, v], i) => <li key={n} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PAL[i % 7] }} /><span className="truncate">{n}</span><span className="ml-auto tabular-nums">{Math.round((v / totExp) * 100)}%</span></li>)}</ul></div> : <Empty>No expenses this month.</Empty>}
<p className="text-sm font-semibold">Tasks per category</p>
{catBy.length ? catBy.map(([c, n]) => <div key={c}><div className="flex justify-between text-xs mb-1"><span>{c}</span><span>{n}</span></div><Bar pct={Math.round((n / catBy[0][1]) * 100)} color={C.blue} /></div>) : <Empty>No tasks this month.</Empty>}
<p className="text-sm font-semibold">Habit streaks</p>{habits.map((h) => <div key={h.id}><div className="flex justify-between text-xs mb-1"><span>{h.name}</span><span>{"\ud83d\udd25"} {streakOf(h.log, todayNow)}d</span></div><Bar pct={Math.min(100, streakOf(h.log, todayNow) * 10)} color={C.am} /></div>)}
<p className="text-sm font-semibold">Savings goals</p>{goals.map((g) => { const pc = Math.min(100, Math.round((g.saved / g.target) * 100)); return <div key={g.id}><div className="flex justify-between text-xs mb-1"><span>{g.name}</span><span>{pc}%</span></div><Bar pct={pc} color={pc >= 100 ? C.em : C.blue} /></div>; })}</div>);
const repCats = ["All", ...new Set(tasks.map((t) => t.cat))], repRows = tasks.filter((t) => (repF.p === "all" || (t.date || "").startsWith(monthKey)) && (repF.c === "All" || t.cat === repF.c)).sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.t - b.t).slice(0, 60);
const ReportsView = !hasReportAccess ? unlockPanel("reports") : (<div className="space-y-4"><h2 className="text-lg font-bold">Reports</h2>
<div className="flex gap-2 items-center flex-wrap"><Chip on={repF.p === "month"} onClick={() => setRepF({ ...repF, p: "month" })}>This month</Chip><Chip on={repF.p === "all"} onClick={() => setRepF({ ...repF, p: "all" })}>All time</Chip><select aria-label="Category filter" value={repF.c} onChange={(e) => setRepF({ ...repF, c: e.target.value })} className="rounded-xl px-2 py-1.5 text-sm outline-none ml-auto" style={{ background: C.card, color: C.t1 }}>{repCats.map((c) => <option key={c}>{c}</option>)}</select></div>
<Card className="space-y-1 text-sm"><p className="text-xs" style={{ color: C.t2 }}>Financial summary {"\u00b7"} {monthKey} {"\u00b7"} {baseCur}</p><p className="flex justify-between"><span>Income</span><b style={{ color: C.em }}>{fm(totInc)}</b></p><p className="flex justify-between"><span>Expenses</span><b style={{ color: C.red }}>{fm(totExp)}</b></p><p className="flex justify-between"><span>Net balance</span><b style={{ color: net >= 0 ? C.em : C.red }}>{net < 0 ? "\u2212" : ""}{fm(Math.abs(net))}</b></p></Card>
<p className="text-sm font-semibold">Task log ({repRows.length})</p>
<Card className="grid grid-cols-3 gap-2 text-center"><div><p className="text-base font-bold" style={{ color: C.em }}>{monthCounts.done}</p><p className="text-[10px]" style={{ color: C.t2 }}>Done</p></div><div><p className="text-base font-bold" style={{ color: C.t3 }}>{monthCounts.skipped}</p><p className="text-[10px]" style={{ color: C.t2 }}>Skipped</p></div><div><p className="text-base font-bold" style={{ color: C.red }}>{monthCounts.overdue}</p><p className="text-[10px]" style={{ color: C.t2 }}>Overdue</p></div></Card>
<div className="overflow-x-auto rounded-xl" style={{ background: C.card }}><table className="w-full text-xs"><thead><tr style={{ color: C.t2 }}>{["Date", "Time", "Task", "Type", "Priority", "Status"].map((h) => <th key={h} className="text-left font-semibold px-2 py-2 whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{repRows.map((t) => { const status = taskStatus(t, done, skipped, { today: todayNow, nowMin }); return <tr key={t.id} className="border-t" style={{ borderColor: C.line }}><td className="px-2 py-2 whitespace-nowrap tabular-nums">{t.date ? isoToFmt(t.date, "DMY") : "\u2014"}</td><td className="px-2 py-2 tabular-nums">{t.t != null ? fmt(t.t) : "\u2014"}</td><td className="px-2 py-2">{t.title}</td><td className="px-2 py-2">{t.cat}</td><td className="px-2 py-2" style={{ color: PRI_COL[t.pri || "Medium"] }}>{t.pri || "Medium"}</td><td className="px-2 py-2" style={{ color: status === "Overdue" ? C.red : status === "Skipped" ? C.t3 : status === "Done" ? C.em : C.t2 }}>{status}</td></tr>; })}{repRows.length === 0 && <tr><td colSpan={6} className="px-2 py-4 text-center" style={{ color: C.t2 }}>No tasks match this filter.</td></tr>}</tbody></table></div>
<p className="text-sm font-semibold">Medication adherence (7 days)</p>{adh.map((a) => <div key={a.id}><div className="flex justify-between text-xs mb-1 gap-2"><span className="truncate">{a.name}{a.refill && <span style={{ color: C.am }}> {"\u00b7"} refill soon</span>}</span><span className="shrink-0">{a.taken}/{a.exp} {"\u00b7"} {a.pct}%</span></div><Bar pct={a.pct} color={a.pct >= 80 ? C.em : a.pct >= 50 ? C.am : C.red} /></div>)}
<div className="grid grid-cols-2 gap-2"><button onClick={() => setHistO(true)} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\uddc2"} History</button><button onClick={() => setVitO(true)} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83e\ude7a"} Vitals log</button></div>
<button onClick={shareToday} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udcac"} Share this day's schedule (WhatsApp)</button>
<div className="grid grid-cols-2 gap-2"><button onClick={exportCsv} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Export CSV</button><button onClick={exportPdf} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Export PDF</button></div></div>);
const SettingsView = !hasSettingsAccess ? unlockPanel("settings") : (<div className="space-y-4"><h2 className="text-lg font-bold">Settings</h2>
<div className="space-y-3"><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Profile</p>
<button onClick={() => setEmgO(true)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\ude91"} Emergency card</button>
</div>
<div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Preferences &amp; Customization</p>
<label className="flex items-center justify-between gap-3 text-sm">Base currency<select value={baseCur} onChange={(e) => { setBaseCur(e.target.value); setMCur(e.target.value); }} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{CURS.map((c) => <option key={c}>{c}</option>)}</select></label>
<label className="flex items-center justify-between gap-3 text-sm">Rest period (Home chores warn)<span className="flex items-center gap-1"><select value={restS} onChange={(e) => setRestS(+e.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{p2(i)}:00</option>)}</select>{"\u2013"}<select value={restE} onChange={(e) => setRestE(+e.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{p2(i)}:00</option>)}</select></span></label>
<p className="text-xs" style={{ color: C.t2 }}>Default reminder before a task, per tab (you can override it on each task)</p>
{Object.keys(REM_DEF).map((g) => <label key={g} className="flex items-center justify-between gap-3 text-sm">{g === "Official" ? "Work / Official" : g}<select value={remDef[g]} onChange={(e) => setRemDef((r) => ({ ...r, [g]: +e.target.value }))} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{REM_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>)}
<label className="flex items-center justify-between gap-3 text-sm">Smaller text (compact view)<input type="checkbox" checked={smallText} onChange={(e) => setSmallText(e.target.checked)} aria-label="Smaller text, compact view" className="w-5 h-5" /></label>
</div>
<div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Working hours</p>
<label className="flex items-center justify-between gap-3 text-sm">Override Default Working Hours<input type="checkbox" checked={isOverridden} onChange={(e) => setIsOverridden(e.target.checked)} aria-label="Override default working hours" className="w-5 h-5" /></label>
<p className="text-xs" style={{ color: C.t2 }}>{isOverridden ? "Using your custom working hours." : "Using the system default (" + fmt(DEFAULT_WH.start) + "\u2013" + fmt(DEFAULT_WH.end) + "). Tick the box to set your own."}</p>
<div className="grid grid-cols-2 gap-2">{[["start", "Start time"], ["end", "End time"]].map(([k, l]) => <label key={k} className="text-xs block" style={{ color: C.t2 }}>{l} (24h)<div className="flex items-center gap-1 mt-1"><select disabled={!isOverridden} aria-label={l + " hour"} value={p2(Math.floor(workHrs[k] / 60))} onChange={(e) => setWhPart(k, "h", e.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none disabled:opacity-50" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => p2(i)).map((v) => <option key={v}>{v}</option>)}</select><span>:</span><select disabled={!isOverridden} aria-label={l + " minute"} value={p2(workHrs[k] % 60)} onChange={(e) => setWhPart(k, "m", e.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none disabled:opacity-50" style={{ background: C.card, color: C.t1 }}>{["00", "15", "30", "45"].map((v) => <option key={v}>{v}</option>)}</select></div></label>)}</div>
<p className="text-sm tabular-nums">Active: {fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)} {"\u00b7"} {hm(effSpan)} per day{effWH.end <= effWH.start ? " (overnight)" : ""}</p>
{isOverridden && <button onClick={() => setWorkHrs({ ...DEFAULT_WH })} className="text-xs underline" style={{ color: C.t2 }}>Reset custom hours to default</button>}
</div>
<div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Notifications</p>
<button onClick={() => setNotifO(true)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udd14"} Notification tests & commands</button>
<p className="text-xs" style={{ color: C.t2 }}>A web app cannot reliably run while it is closed. This browser may schedule reminders through its service worker, but delivery depends on browser and device support. Unsupported or missed reminders are listed the next time ZenSchedule opens.</p>
<p className="text-xs" role="status" style={{ color: C.t3 }}>{triggerStatus}</p>
</div>
<div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Security &amp; Access</p>
{SecurityPanel}
<button onClick={enableNotif} className="w-full rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.card, color: notifOn ? C.em : C.t1 }}>{notifOn ? "\ud83d\udd14 Browser notifications on" : "Enable browser notifications"}</button>
<label className="flex items-center justify-between gap-3 text-sm">Read reminders aloud automatically<input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} className="w-5 h-5" /></label>
{pin && <><label className="flex items-center justify-between gap-3 text-sm">Require PIN to open Settings<input type="checkbox" checked={setLock} onChange={(e) => setSetLock(e.target.checked)} className="w-5 h-5" /></label><label className="flex items-center justify-between gap-3 text-sm">Require PIN to open Reports<input type="checkbox" checked={repLock} onChange={(e) => setRepLock(e.target.checked)} className="w-5 h-5" /></label></>}
</div>
<div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Data management</p>
<div className="grid grid-cols-3 gap-2"><button onClick={backupJson} className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\u2b07"} Backup</button><label className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\u2b06"} Restore<input type="file" accept=".json,application/json" hidden onChange={restoreJson} /></label><button onClick={clearAll} className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }} >{"\ud83d\uddd1"} Clear all</button></div>
</div>
</div>);
const Agenda = (
<div className="space-y-4">
{shown.length === 0 && extras.length === 0 && backlog.length === 0 && <Card className="space-y-2"><p className="text-sm font-semibold">Welcome to ZenSchedule</p><p className="text-xs" style={{ color: C.t2 }}>Tap + Add to create your first task, or open Health to add medications.</p></Card>}
<Card className="space-y-1.5"><div className="flex justify-between text-xs"><span className="font-semibold">{dDone}/{dTot} Completed {"\u2022"} {dPct}%</span><span className="flex items-center gap-3"><button onClick={() => setSortPri(!sortPri)} className="underline font-semibold" style={{ color: C.blue }} aria-label="Toggle sort order">Sort: {sortPri ? "Priority" : "Time"}</button><span style={{ color: C.t2 }}>{selDate === todayNow ? "Today" : isoToFmt(selDate, "DMY")}</span></span></div><Bar pct={dPct} color={dPct === 100 ? C.em : C.blue} /><p className="text-xs" style={{ color: C.t2 }}>{dSkipped} skipped {"\u00b7"} {dOverdue} overdue {"\u00b7"} skipped excluded</p>{(finTotal.n > 0 || finAllPend > 0) && <div className="text-xs space-y-0.5" style={{ color: C.t2 }}>{finTotal.n > 0 && <p>Bills this day: <b style={{ color: C.t1 }}>{baseCur} {fm(finTotal.sum)}</b> {"\u00b7"} Paid {fm(finTotal.paid)} {"\u00b7"} Pending {fm(finTotal.pend)}</p>}<p>All pending bills: <b style={{ color: C.am }}>{baseCur} {fm(finAllPend)}</b></p></div>}</Card>
{shown.length > 0 ? agendaDates.map((d) => (
<div key={d}>
<h3 className="text-sm font-semibold mb-2">{d === todayNow ? "Today" : d === addDays(todayNow, 1) ? "Tomorrow" : new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long" })} <span className="font-normal text-xs" style={{ color: C.t2 }}>{"\u00b7"} {d}</span></h3>
<div className="space-y-2">{shown.filter((t) => t.date === d).map((t) => <TaskRow key={t.id} t={t} done={done} C={C} fmt={fmt} BADGES={BADGES} priBadge={priBadge} openEd={openEd} toggleDone={toggleDone} Check={Check} />)}</div>
</div>
)) : <Empty>Nothing scheduled for {selDate === todayNow ? "today" : selDate}.</Empty>}
{vBacklog.length > 0 && (
<Card className="border" style={{ background: C.card, borderColor: C.line }}>
<button onClick={() => setDrawer(!drawer)} className="w-full flex justify-between items-center text-sm font-semibold">Unassigned backlog ({vBacklog.length}){drawer ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
{drawer && vBacklog.map((b) => (
<div key={b.id} className="flex items-center gap-2 pt-3">
{b.img && <img src={b.img} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />}<div className="flex-1 min-w-0" onClick={() => b.text && setOpenB(openB === b.id ? null : b.id)}><span className="text-[10px] font-semibold" style={{ color: C.am }}>{b.id}</span><p className="text-sm truncate">{b.title}</p>{b.notes && <p className="text-xs" style={{ color: C.t2, display: "-webkit-box", WebkitLineClamp: openB === b.id ? 99 : 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{b.notes}</p>}{openB === b.id && b.text && <pre className="text-[11px] whitespace-pre-wrap mt-1 p-2 rounded-lg" style={{ background: C.bg, color: C.t2 }}>{b.text}</pre>}{b.text && openB !== b.id && <span className="text-[10px]" style={{ color: C.blue }}>Tap to view full text</span>}</div>
<div className="flex items-center gap-1 shrink-0"><button onClick={() => schedule(b)} aria-label={"Schedule " + b.title} className="h-11 px-3 text-xs font-semibold rounded-lg" style={{ background: "#0084FF22", color: C.blue }}>+ Schedule</button><button onClick={() => openDeleteChoice(b)} aria-label={"Delete " + b.title} className="w-11 h-11 text-sm rounded-lg" style={{ background: C.line, color: C.red }}>{"\u2715"}</button></div>
</div>
))}
</Card>
)}
</div>
);

const Cli = (
<div className="space-y-4">
<textarea ref={cliRef} value={cli} onChange={(e) => setCli(e.target.value)} rows={4} placeholder="=PT<Title>,<Notes>,<DDMMMYY>,<24:00>,<Duration>,<High/Medium/Low>" aria-label="Command input" className="w-full rounded-xl p-3 text-sm font-mono outline-none border" style={{ background: C.deep, borderColor: C.line, color: C.em }} />
<div className="grid grid-cols-3 gap-2">
{Object.keys(CODES).map((k) => <button key={k} onClick={() => fillCli(k, cliRef)} className="rounded-xl py-2 text-left px-3" style={{ background: C.card }}><span className="text-sm font-mono font-semibold" style={{ color: C.blue }}>={k}</span><span className="block text-[10px]" style={{ color: C.t2 }}>{CODE_NAMES[k]}</span></button>)}
</div>
{preview ? (
<Card className="space-y-2">
<div className="flex justify-between text-xs"><span style={{ color: C.t2 }}>Auto ID</span><span className="font-mono font-semibold" style={{ color: C.blue }}>{preview.id}</span></div>
<div className="flex justify-between text-xs"><span style={{ color: C.t2 }}>Category</span><span>{preview.cat} {"\u00b7"} {CODE_NAMES[preview.code]}</span></div>
<div className="flex justify-between text-xs gap-4"><span style={{ color: C.t2 }}>Title</span><span className="text-right">{preview.title || "\u2014"}</span></div>
<div className="flex gap-2 flex-wrap">
{(preview.date || preview.time) && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#0084FF22", color: C.blue }}>{[preview.date, preview.time].filter(Boolean).join(" ")}</span>}
{preview.pr && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: preview.pr.toLowerCase() === "high" ? "#EF444422" : "#F59E0B22", color: preview.pr.toLowerCase() === "high" ? C.red : C.am }}>{preview.pr} priority</span>}
{preview.dur > 0 && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>{preview.dur} min</span>}{preview.notes && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: C.line, color: C.t2 }}>{"\ud83d\udcdd"} {preview.notes}</span>}
</div>
{Object.values(cliErrs).map((e) => <Err key={e} m={e} />)}
<button onClick={runCli} className="w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Add to backlog</button>
</Card>
) : <Empty>Start with a shortcode like =PT to see the parsed result.</Empty>}
</div>
);

const Health = (
<div className="space-y-4">
<div className="flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">Medications</p><p className="text-xs" style={{ color: C.t2 }}>{medications.length} saved</p></div><button onClick={() => openMedForm()} aria-label="Add medication" className="h-11 rounded-xl px-4 text-sm font-semibold flex items-center gap-2" style={{ background: C.blue, color: "#fff" }}><Plus size={16} />Add medication</button></div>
{todayDoses.length > 0 && !off.Health && (
<Card>
<div className="flex justify-between items-center">
<div><p className="text-sm font-semibold">Breakfast anchor</p><p className="text-xs" style={{ color: C.t2 }}>Every dose time follows this</p></div>
<div className="flex items-center gap-3">
<button onClick={() => setShift((s) => s - 15)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.line }}><Minus size={16} /></button>
<span className="text-xl font-semibold tabular-nums w-16 text-center">{fmt(anchors.Breakfast)}</span>
<button onClick={() => setShift((s) => s + 15)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.line }}><Plus size={16} /></button>
</div>
</div>
<div className="grid gap-2 mt-3 text-center" style={{ gridTemplateColumns: "repeat(" + mealCards.length + ", 1fr)" }}>{mealCards.map(({ n }) => <div key={n}><p className="text-[10px]" style={{ color: C.t3 }}>{n}</p><p className="text-xs tabular-nums">{fmt(anchors[n])}</p></div>)}</div>
</Card>
)}
{off.Health && <Card className="text-center space-y-2"><p className="text-sm" style={{ color: C.t2 }}>Health is hidden.</p><button onClick={() => setOff({ ...off, Health: false })} className="rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: C.blue }}>Show Health</button></Card>}
{!off.Health && doses.map((m) => (
<Card key={m.id} className="space-y-3">
<div className="flex justify-between items-start">
<div><p className="text-sm font-semibold">{m.name} <span style={{ color: C.t2 }}>{m.dose}</span></p><p className="text-xs inline-flex items-center gap-1" style={{ color: C.t2 }}><Bell size={11} color={C.am} />{m.meal} {"\u00b7"} alert {fmt(m.at - 30)}</p></div>
<span className="text-lg font-semibold tabular-nums" style={{ color: C.blue }}>{fmt(m.at)}</span>
</div>
<div className="flex gap-1">
{DAYS.map((d, i) => { const schedule = freq[m.id] || m.days; return <button key={d} onClick={() => setFreq((f) => { const next = [...(f[m.id] || m.days)]; next[i] = next[i] ? 0 : 1; return { ...f, [m.id]: next }; })} className="flex-1 h-11 rounded-lg text-[11px] font-medium" style={{ background: schedule[i] ? C.blue : C.line, color: schedule[i] ? "#fff" : C.t2 }}>{d}</button>; })}
</div>
<div><div className="flex justify-between text-[11px] mb-1" style={{ color: C.t2 }}><span>Day {m.day}/{m.total}</span><span>{Math.max(0, m.total - m.day)} left</span></div><Bar pct={m.total ? (m.day / m.total) * 100 : 0} color={medicationRefillNeeded(m) ? C.am : C.em} /></div>
<div className="flex flex-wrap gap-2 items-center">
{m.fasting && <span className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full" style={{ background: "#F59E0B22", color: C.am }}><Droplet size={11} />Fasting lab required</span>}
{medicationRefillNeeded(m) && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#EF444422", color: C.red }}>Low stock · refill soon</span>}
{consultState[m.id] && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>Consult saved{consultState[m.id].follow ? " \u00b7 follow-up" : ""}</span>}
</div>
<div className="grid grid-cols-2 gap-2"><button onClick={() => openMedForm(m)} aria-label={"Edit " + m.name} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.blue }}>Edit</button><button onClick={() => deleteMedication(m)} aria-label={"Delete " + m.name} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.red }}>Delete</button></div>
{selDate === todayNow && <button onClick={() => setTaken((x) => { const n = { ...x }, k = m.id + "|" + todayNow; if (n[k]) delete n[k]; else n[k] = 1; return n; })} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: taken[m.id + "|" + todayNow] ? C.em : C.line, color: taken[m.id + "|" + todayNow] ? "#fff" : C.t1 }}>{taken[m.id + "|" + todayNow] ? "Taken today \u2713 (tap to undo)" : "Mark as taken"}</button>}
{medicationRefillNeeded(m) && <button onClick={() => { setConsult(m); setCForm({ follow: null, note: "" }); }} className="w-full rounded-xl py-2.5 text-sm font-semibold border" style={{ borderColor: C.am, color: C.am }}>Simulate prescription refill</button>}
</Card>
))}
</div>
);

const areaRow = (t) => {
const isD = !!done[t.id];
const when = t.t != null ? (t.date !== todayNow ? t.date + " " : "") + fmt(t.t) : "Unscheduled";
const status = taskStatus(t, done, skipped, { today: todayNow, nowMin });
const overdueActions = status === "Overdue" ? <div className="grid grid-cols-4 gap-1 mt-2"><button onClick={() => completeTask(t)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.em, color: "#fff" }}>Complete</button><button onClick={() => openEd(t, "resched")} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.blue }}>Reschedule</button><button onClick={() => carryTaskToToday(t)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.am }}>Carry over</button><button onClick={() => skipTask(t)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.t3 }}>Skip</button></div> : null;
const tick = <button onClick={() => toggleDone(t)} aria-label="Toggle complete" className="w-6 h-6 shrink-0 rounded-full border flex items-center justify-center" style={{ borderColor: isD ? C.em : C.line, background: isD ? C.em : "transparent" }}>{isD && <Check size={14} color="#fff" />}</button>;
const acts = <div className="flex gap-1 shrink-0"><button onClick={() => openEd(t, "edit")} aria-label={"Edit " + t.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.t2 }}><Pencil size={16} /></button><button onClick={() => openEd(t, "resched")} aria-label={"Reschedule " + t.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.blue }}><CalendarClock size={16} /></button><button onClick={() => openDeleteChoice(t)} aria-label={"Delete " + t.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.red }}>{"\u2715"}</button></div>;
const tag = <span className="text-[10px] font-semibold" style={{ color: t.id.startsWith("BK") ? C.am : C.blue }}>{t.id}</span>;
const lk = isLocked(t.id) ? <span className="text-[10px] ml-1.5" style={{ color: C.t3 }}>{"\ud83d\udd12"} Locked</span> : null;
const pr = priBadge(t);
const tx = { color: isD ? C.t3 : C.t1, textDecoration: isD ? "line-through" : "none" };
return compact ? (
<div key={t.id} className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: C.card }}>{tick}<div className="flex-1 min-w-0 flex items-center gap-1.5">{tag}{lk}<span className="text-sm truncate" style={tx}>{t.title}</span></div><span className="text-[11px] tabular-nums shrink-0" style={{ color: C.t2 }}>{t.t != null ? fmt(t.t) : "\u2014"}</span>{acts}</div>
) : (
<Card key={t.id} className="space-y-1"><div className="flex gap-3 items-start"><span className="mt-0.5">{tick}</span><div className="flex-1 min-w-0">{tag}{lk}{pr}{status === "Overdue" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.red }}>Overdue</span>}{status === "Skipped" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.t3 }}>Skipped</span>}<p className="text-sm" style={tx}>{t.title}</p>{t.notes && <p className="text-xs" style={{ color: C.t3 }}>{t.notes}</p>}<p className="text-[11px] mt-0.5" style={{ color: C.t2 }}>{t.cat} {"\u00b7"} {when}</p></div>{acts}</div>{overdueActions}</Card>
);
};
const areaControls = (
<div className="space-y-2 pb-2">
<div className="relative">
<span className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.t3 }}><Search size={16} /></span>
<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or ID (e.g. PT001)" className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none border" style={{ background: C.card, borderColor: C.line, color: C.t1 }} />
</div>
{areaTiles.length > 0 && (
<div className="flex gap-2 overflow-x-auto">
<Chip on={!selArea} onClick={() => setArea(null)}>All {areaTiles.reduce((a, x) => a + x[1], 0)}</Chip>
{areaTiles.map(([c, n]) => <Chip key={c} on={selArea === c} onClick={() => setArea(selArea === c ? null : c)}>{c} {n}</Chip>)}
</div>
)}
<div className="flex gap-2 items-center">
<select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs outline-none" style={{ background: C.card, color: C.t1 }}>
<option value="time">Sort: Time / schedule</option>
<option value="priority">Sort: Priority (high to low)</option>
<option value="category">Sort: Category</option>
</select>
<div className="flex rounded-xl overflow-hidden" style={{ background: C.card }}>
{[[false, LayoutGrid], [true, List]].map(([v, I]) => <button key={String(v)} onClick={() => setCompact(v)} className="px-3 py-2" style={{ background: compact === v ? C.blue : "transparent", color: compact === v ? "#fff" : C.t2 }} aria-label={v ? "Compact view" : "Card view"}><I size={16} /></button>)}
</div>
<button onClick={() => setSecs(true)} className="rounded-xl px-3 py-2" style={{ background: C.card, color: C.blue }} aria-label="Show or hide sections"><Eye size={16} /></button>
</div>
</div>
);
const Areas = (
<div className="space-y-3">
<div className={compact ? "space-y-1" : "space-y-2"}>
<p className="text-xs" style={{ color: C.t2 }}>{selArea || "All areas"} {"\u00b7"} {areaList.length} item{areaList.length === 1 ? "" : "s"}</p>
{areaList.length ? areaList.map(areaRow) : <Empty>{q ? "No tasks match your search." : "Nothing here yet."}</Empty>}
</div>
{!off.Finance && (
<Card className="space-y-3">
<p className="text-sm font-semibold">Finance overview <span className="text-xs font-normal" style={{ color: C.t2 }}>{"\u00b7"} {baseCur} {"\u00b7"} this month</span></p>
<div className="rounded-xl p-3" style={{ background: C.bg }}><p className="text-xs" style={{ color: C.t2 }}>Net balance (income {"\u2212"} expenses)</p><p className="text-xl font-bold tabular-nums" style={{ color: net >= 0 ? C.em : C.red }}>{net < 0 ? "\u2212" : ""}{baseCur} {fm(Math.abs(net))}</p><p className="text-xs tabular-nums" style={{ color: C.t2 }}>Income {fm(totInc)} {"\u2212"} Expenses {fm(totExp)}</p></div>
<div><div className="flex justify-between items-center text-xs mb-1"><span style={{ color: C.t2 }}>Monthly budget (spent / budget)</span>{budEdit ? <input type="number" autoFocus value={budget} onChange={(e) => setBudget(+e.target.value || 0)} onBlur={() => setBudEdit(false)} className="w-28 text-right rounded-lg px-2 py-1 outline-none" style={{ background: C.bg, color: C.t1 }} /> : <button onClick={() => setBudEdit(true)} className="tabular-nums underline decoration-dotted" aria-label="Edit monthly budget">{fm(totExp)} / {fm(budget)}</button>}</div><Bar pct={bPct} color={bPct >= 100 ? C.red : bPct >= 85 ? C.am : C.blue} />{totExp > budget && <p className="text-xs mt-1" style={{ color: C.red }}>Over budget by {baseCur} {fm(totExp - budget)}</p>}</div>
<div><div className="flex justify-between text-xs mb-1"><span style={{ color: C.t2 }}>Credit balance (used / limit)</span><span className="tabular-nums">{fm(credUsed)} / {fm(CREDIT_LIMIT)}</span></div><Bar pct={cPct} color={cPct >= 85 ? C.red : C.am} /><div className="flex gap-2 mt-2"><input type="number" min="0" inputMode="decimal" value={cpAmt} onChange={(e) => setCpAmt(e.target.value)} placeholder="Pay off credit card" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} /><button onClick={payCredit} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Pay</button></div></div>
{fRows.map((r) => <div key={r.k} className="flex justify-between items-center text-sm border-t pt-2" style={{ borderColor: C.line }}><span className="min-w-0 truncate">{r.name}{r.credit && <span className="text-[10px] ml-1.5" style={{ color: C.am }}>{"\ud83d\udcb3"} Credit</span>}{r.rcpt && <button onClick={() => setRcView(r.rcpt)} className="ml-1.5" aria-label="View receipt">{"\ud83e\uddfe"}</button>}</span><span className="flex items-center gap-2 shrink-0"><span className="tabular-nums" style={{ color: r.inc ? C.em : C.red }}>{r.inc ? "+" : "\u2212"}{fm(r.amt)}</span>{r.led && <button onClick={() => setLedger((l) => l.filter((x) => x.id !== r.k))} aria-label={"Remove " + r.name} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button>}</span></div>)}
<div className="space-y-2 border-t pt-3" style={{ borderColor: C.line }}><p className="text-xs font-semibold" style={{ color: C.t2 }}>Add income or expense ({baseCur})</p><div className="flex gap-2"><input value={txf.name} maxLength={30} onChange={(e) => setTxf({ ...txf, name: e.target.value })} placeholder="Name (e.g. Groceries)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} /><input type="number" min="0" inputMode="decimal" value={txf.amt} onChange={(e) => setTxf({ ...txf, amt: e.target.value })} placeholder="Amount" className="w-24 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} /></div><div className="flex gap-2 flex-wrap items-center"><Chip on={!txf.inc} onClick={() => setTxf({ ...txf, inc: false })}>Expense</Chip><Chip on={txf.inc} onClick={() => setTxf({ ...txf, inc: true, credit: false })}>Income</Chip>{!txf.inc && <Chip on={txf.credit} onClick={() => setTxf({ ...txf, credit: !txf.credit })}>{"\ud83d\udcb3"} Credit</Chip>}<button onClick={addTx} className="ml-auto rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Add</button></div></div>
</Card>
)}
</div>
);

return (
<div className={plat + (REAL ? "" : " min-h-screen flex flex-col items-center justify-center gap-3 p-4")} style={{ background: C.deep, color: C.t1, fontFamily: FONTS[plat] }}>
<style>{PCSS}</style>
{!REAL && <div className="flex rounded-full p-1 text-xs font-semibold" style={{ background: C.card }}>{[["ios", "iOS"], ["android", "Android"]].map(([p, l]) => <button key={p} onClick={() => setPlat(p)} className="rounded-full px-4 py-1.5" style={{ background: plat === p ? C.blue : "transparent", color: plat === p ? "#fff" : C.t2 }}>{l}</button>)}</div>}
<div className="zs relative overflow-hidden flex flex-col" style={rootStyle}>
{updateAvailable && <button onClick={() => location.reload()} className="absolute top-2 left-1/2 -translate-x-1/2 z-[80] rounded-full px-4 py-2 text-xs font-semibold" style={{ background: C.blue, color: "#fff" }}>Update available, tap to reload</button>}
<div className="shrink-0" style={topBar}>
{frame ? <StatusBar plat={plat} time={hh} /> : <div style={{ height: "var(--sb)" }} />}
<header className="flex items-center justify-between gap-2 px-4" style={{ height: "var(--hh)" }}>
<div className="flex items-center gap-2 min-w-0"><button onClick={() => setNavO(true)} aria-label="Open navigation menu" className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-xl" style={{ background: C.card, color: C.t1 }}>{"\u2630"}</button><h1 style={{ fontSize: ios ? 22 : 20, fontWeight: ios ? 700 : 500, letterSpacing: ios ? "-0.02em" : 0 }}>ZenSchedule</h1></div>
</header>
<div className="px-4 pb-2 grid grid-cols-4 gap-2">{[[theme === "light" ? <Sun size={24} /> : <Moon size={24} />, theme === "dark" ? "Dark" : theme === "light" ? "Light" : "OLED", () => setTheme(theme === "dark" ? "light" : theme === "light" ? "oled" : "dark"), false, "Theme: " + theme + ". Tap to change (Dark, Light, OLED Black)"], [<Cloud size={24} />, "Drive", () => setDOpen(true), connected, "Google Drive backup"], [<Camera size={24} />, "Scan", () => setScan({ stage: "pick", mode: "auto" }), false, "Scan document"], [<Plus size={24} color="#fff" />, "Add", () => { const n = new Date(); setMDate(isoOf(n)); { let h = n.getHours(), mi = Math.ceil(n.getMinutes() / 15) * 15; if (mi >= 60) { mi = 0; h = (h + 1) % 24; if (h === 0) setMDate(addDays(isoOf(n), 1)); } setMHH(p2(h)); setMMM(p2(mi)); } setMSched(true); setMAlreadyDid(false); setMMode("form"); setMTried(false); setManual(true); }, false, "Quick add task", true]].map(([ic, lb, fn, dot, al, primary]) => <button key={lb} onClick={fn} aria-label={al} title={al} className="relative rounded-2xl flex flex-col items-center justify-center gap-0.5" style={{ background: primary ? C.blue : C.card, color: primary ? "#fff" : C.t1, height: 64, boxShadow: primary ? "0 4px 14px rgba(0,132,255,.45)" : "none" }}><span style={{ color: primary ? "#fff" : C.blue }}>{ic}</span><span className="text-xs font-bold">{lb}</span>{dot && <span className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full" style={{ background: C.em }} />}</button>)}</div>
{(tab === "agenda" || tab === "health") && <div className="px-4">{dateBar}</div>}
{tab === "agenda" && <div className="px-4">{agendaChips}</div>}
{tab === "areas" && <div className="px-4 pt-1">{areaControls}</div>}
</div>
<main className="flex-1 min-h-0 overflow-y-auto px-4 pt-3" style={{ paddingBottom: "calc(var(--nh) + var(--sab) + 16px)" }}>{tab === "dash" ? Dash : tab === "charts" ? ChartsView : tab === "reports" ? ReportsView : tab === "settings" ? SettingsView : tab === "agenda" ? Agenda : tab === "cli" ? Cli : tab === "health" ? Health : Areas}</main>
<nav className="absolute bottom-0 left-0 right-0 flex items-start px-2" style={navBar}>
{navs.map(([k, l, I]) => { const on = tab === k; return (
<button key={k} onClick={() => setTab(k)} className="flex-1 flex flex-col items-center gap-0.5 pt-2 font-medium" style={{ color: on ? C.blue : C.t3, fontSize: ios ? 10 : 12 }}>
<span className="flex items-center justify-center" style={ios ? {} : { width: 56, height: 28, borderRadius: 14, background: on ? "#0084FF33" : "transparent", color: on ? C.t1 : C.t3 }}><I size={ios ? 24 : 22} /></span>{l}
</button>
); })}
</nav>
{frame && <span className="absolute left-1/2 -translate-x-1/2 rounded-full" style={{ zIndex: 26, bottom: ios ? 8 : 6, width: ios ? 134 : 108, height: ios ? 5 : 4, background: "var(--t1)", opacity: 0.6 }} />}

{cal && (() => {
const byDate = {}; tasks.forEach((t) => { if (t.date && !off[t.cat]) (byDate[t.date] = byDate[t.date] || []).push(t); });
const isoD = (d) => cal.y + "-" + p2(cal.m + 1) + "-" + p2(d), lead = (new Date(cal.y, cal.m, 1).getDay() + 6) % 7, n = new Date(cal.y, cal.m + 1, 0).getDate(), sel = { background: C.card, color: C.t1 };
const goM = (k) => { const d = new Date(cal.y, cal.m + k, 1); setCal({ ...cal, y: d.getFullYear(), m: d.getMonth() }); };
const wkS = addDays(cal.wk, -((new Date(cal.wk + "T00:00:00").getDay() + 6) % 7)), wkDays = Array.from({ length: 7 }, (_, i) => addDays(wkS, i));
const goW = (k) => { const d = addDays(cal.wk, 7 * k); setCal({ ...cal, wk: d, y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 }); };
const pick = (k) => { if (cal.pick === "form") { setMDate(k); setCal(null); } else { setCalDay(k); } };
const dots = (k, on) => { const l = (byDate[k] || []).slice().sort(byPriority); return <span className="flex items-center gap-0.5 h-2">{l.slice(0, 3).map((t, i) => <span key={i} className="w-1.5 h-1.5 rounded-full" style={{ background: on ? "#fff" : PRI_COL[t.pri || "Medium"] }} />)}{l.length > 3 && <span className="text-[9px] leading-none font-bold" style={{ color: on ? "#fff" : C.t2 }}>+{l.length - 3}</span>}</span>; };
const dayTasks = (byDate[calDay] || []).slice().sort(byPriority), view = cal.view || "month";
const title = view === "month" ? new Date(cal.y, cal.m, 1).toLocaleString("en-GB", { month: "long", year: "numeric" }) : wkDays[0].slice(5).replace("-", "/") + " \u2013 " + wkDays[6].slice(5).replace("-", "/") + " " + wkDays[6].slice(0, 4);
return (<div className="absolute inset-0 z-[65] flex flex-col" style={{ background: C.bg }} role="dialog" aria-label="Calendar">
<div className="flex items-center gap-2 px-4 pb-2" style={{ paddingTop: "calc(var(--sb) + 12px)" }}><button onClick={() => setCal(null)} aria-label="Close calendar" className="w-11 h-11 rounded-xl text-lg" style={sel}>{"\u2715"}</button><p className="flex-1 text-lg font-bold">{cal.pick === "form" ? "Pick a date" : "Calendar"}</p><Chip on={view === "month"} onClick={() => setCal({ ...cal, view: "month" })}>Month</Chip><Chip on={view === "week"} onClick={() => setCal({ ...cal, view: "week", wk: calDay })}>Week</Chip></div>
<div className="flex items-center gap-2 px-4 pb-2"><button onClick={() => (view === "month" ? goM(-1) : goW(-1))} aria-label="Previous" className="w-11 h-11 rounded-xl flex items-center justify-center" style={sel}><ChevronLeft size={20} /></button><p className="flex-1 text-center text-base font-semibold">{title}</p><button onClick={() => (view === "month" ? goM(1) : goW(1))} aria-label="Next" className="w-11 h-11 rounded-xl flex items-center justify-center" style={sel}><ChevronRight size={20} /></button><button onClick={() => { setCal({ ...cal, y: +todayNow.slice(0, 4), m: +todayNow.slice(5, 7) - 1, wk: todayNow }); pick(todayNow); }} className="rounded-xl px-3 h-11 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>Today</button></div>
<div className="px-4">{view === "month" ? <div className="grid grid-cols-7 gap-1 text-center">{DAYS.map((d) => <span key={d} className="text-[11px] uppercase font-semibold" style={{ color: C.t3 }}>{d}</span>)}{Array.from({ length: lead }, (_, i) => <span key={"b" + i} />)}{Array.from({ length: n }, (_, i) => i + 1).map((d) => { const k = isoD(d), on = k === calDay; return <button key={d} onClick={() => pick(k)} aria-label={k + ((byDate[k] || []).length ? ", " + byDate[k].length + " tasks" : "")} aria-pressed={on} className="h-14 rounded-xl flex flex-col items-center justify-center gap-0.5 text-base tabular-nums font-semibold" style={{ background: on ? C.blue : C.card, color: on ? "#fff" : k === todayNow ? C.blue : C.t1, boxShadow: k === todayNow && !on ? "inset 0 0 0 1.5px " + C.blue : "none" }}>{d}{dots(k, on)}</button>; })}</div> : <div className="space-y-1.5">{wkDays.map((k) => { const on = k === calDay, l = (byDate[k] || []).slice().sort(byPriority); return <button key={k} onClick={() => pick(k)} aria-pressed={on} className="w-full rounded-xl px-3 py-2 flex items-center gap-3 text-left" style={{ background: on ? C.blue : C.card, color: on ? "#fff" : C.t1 }}><span className="w-12 shrink-0"><span className="block text-[11px] uppercase font-semibold" style={{ opacity: 0.8 }}>{DAYS[(new Date(k + "T00:00:00").getDay() + 6) % 7]}</span><span className="block text-xl font-bold tabular-nums leading-tight">{k.slice(8)}</span></span><span className="flex-1 min-w-0 text-xs truncate">{l.length ? l.slice(0, 2).map((t) => t.title).join(" \u00b7 ") + (l.length > 2 ? " +" + (l.length - 2) : "") : "No tasks"}</span>{dots(k, on)}</button>; })}</div>}</div>
{cal.pick !== "form" && <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 space-y-2" style={{ paddingBottom: "calc(var(--sab) + 16px)" }}><p className="text-sm font-semibold">{new Date(calDay + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} {"\u00b7"} {dayTasks.length} task{dayTasks.length === 1 ? "" : "s"}</p>{dayTasks.length === 0 && <Empty>Nothing scheduled.</Empty>}{dayTasks.map((t) => <Card key={t.id} className="flex items-center gap-2"><span className="text-xs tabular-nums font-semibold shrink-0" style={{ color: C.blue }}>{t.t != null ? fmt(t.t) : "--:--"}</span><span className={"flex-1 min-w-0 truncate text-sm" + (done[t.id] ? " line-through" : "")}>{t.title}</span>{priBadge(t)}</Card>)}<div className="grid grid-cols-2 gap-2 pt-1"><button onClick={() => { setSelDate(calDay); setTab("agenda"); setCal(null); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Open in Agenda</button><button onClick={() => { const nw = new Date(); setMDate(calDay); setMHH(p2(nw.getHours())); setMMM(p2(nw.getMinutes())); setMSched(true); setMAlreadyDid(false); setMMode("form"); setMTried(false); setManual(true); setCal(null); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>+ Add task here</button></div></div>}
</div>);
})()}
{secs && (
<Sheet title="Show / hide sections" onClose={() => setSecs(false)}>
<p className="text-xs" style={{ color: C.t2 }}>Untick a section to hide its tasks, cards and medication schedule everywhere. Tick it again to bring them back.</p>
{secCats.map(([c, n]) => (
<button key={c} onClick={() => setOff({ ...off, [c]: !off[c] })} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: C.card }}>
<span className="w-5 h-5 rounded-md border flex items-center justify-center" style={{ borderColor: off[c] ? C.t3 : C.blue, background: off[c] ? "transparent" : C.blue }}>{!off[c] && <Check size={14} color="#fff" />}</span>
<span className="flex-1 text-left text-sm" style={{ color: off[c] ? C.t3 : C.t1 }}>{c}</span>
<span className="text-xs" style={{ color: C.t2 }}>{n}</span>
</button>
))}
</Sheet>
)}
{ed && (
<Sheet title={(ed.mode === "edit" ? "Edit " : "Reschedule ") + ed.item.id} onClose={() => setEd(null)}>
{ed.mode === "edit" && <>
<input maxLength={LIM.title} value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} placeholder="Title" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
<Err m={edErrs.title} />
<input maxLength={LIM.notes} value={ed.notes} onChange={(e) => setEd({ ...ed, notes: e.target.value })} placeholder="Notes" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
<Err m={edErrs.notes} />
<div className="flex flex-wrap gap-1.5">{CATS.map((c) => <Chip key={c} on={ed.cat === c} onClick={() => setEd({ ...ed, cat: c })}>{c}</Chip>)}</div>
<div className="flex gap-2">{["Low", "Medium", "High"].map((p) => <button key={p} onClick={() => setEd({ ...ed, pri: p })} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: ed.pri === p ? (p === "High" ? C.red : p === "Medium" ? C.am : C.em) : C.card, color: ed.pri === p ? "#fff" : C.t2 }}>{p}</button>)}</div>
</>}
{ed.mode === "resched" && <p className="text-sm">{ed.title}</p>}
<div className="flex gap-2"><Chip on={ed.sched} onClick={() => setEd({ ...ed, sched: true })}>Scheduled</Chip><Chip on={!ed.sched} onClick={() => setEd({ ...ed, sched: false })}>Backlog</Chip></div>
{ed.sched && <div className="flex gap-2 items-center">
<input type="date" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value || todayNow })} className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1, colorScheme: theme === "light" ? "light" : "dark" }} />
<select value={ed.hh} onChange={(e) => setEd({ ...ed, hh: e.target.value })} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((v) => <option key={v}>{v}</option>)}</select>
<span style={{ color: C.t2 }}>:</span>
<select value={ed.mm} onChange={(e) => setEd({ ...ed, mm: e.target.value })} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0")).map((v) => <option key={v}>{v}</option>)}</select>
</div>}
{ed.sched && <div className="space-y-1"><div className="flex items-center gap-2 flex-wrap"><span className="text-xs" style={{ color: C.t2 }}>Duration</span>{[15, 30, 60].map((v) => <Chip key={v} on={+ed.dur === v} onClick={() => setEd({ ...ed, dur: String(v) })}>{v === 60 ? "1h" : v + "m"}</Chip>)}<input type="number" min="1" max="720" inputMode="numeric" value={ed.dur} onChange={(e) => setEd({ ...ed, dur: e.target.value })} placeholder="min" aria-label="Duration in minutes" className="w-20 rounded-xl px-2 py-1.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /></div><p className="text-xs tabular-nums" style={{ color: C.t2 }}>Ends at {fmt(+ed.hh * 60 + +ed.mm + (+ed.dur || 30))}{ed.dur === "" ? " (default 30 min)" : ""}</p></div>}
<Err m={edErrs.dur} /><Err m={edErrs.date} /><Err m={edErrs.time} />
<div className="grid grid-cols-2 gap-2"><button onClick={() => openDeleteChoice(ed.item)} aria-label={"Delete " + ed.item.title} className="w-full h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.red }}>Delete</button><button disabled={Object.keys(edErrs).length > 0} onClick={saveEdit} className="w-full h-11 rounded-xl text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Save changes</button></div>
</Sheet>
)}
{deleteChoice && (
<Sheet title="Delete repeating item" onClose={() => setDeleteChoice(null)}>
<p className="text-sm">{deleteChoice.title}</p>
<p className="text-xs" style={{ color: C.t2 }}>Choose how much of this series to delete.</p>
<div className="grid grid-cols-2 gap-2">
<button onClick={() => deleteTaskItems(deleteChoice, "one")} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>This one</button>
<button onClick={() => deleteTaskItems(deleteChoice, "future")} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.red, color: "#fff" }}>This and all future</button>
</div>
</Sheet>
)}
{scan && (
<Sheet title="Scan document" onClose={() => setScan(null)}>
{scan.stage === "pick" && <>
<p className="text-xs" style={{ color: C.t2 }}>Take a photo or upload a receipt, bill, prescription or doctor's note.</p>
<div className="flex gap-2">{[["auto", "Auto-detect"], ["receipt", "Receipt"], ["rx", "Prescription"]].map(([k, l]) => <Chip key={k} on={scan.mode === k} onClick={() => setScan({ ...scan, mode: k })}>{l}</Chip>)}</div>
<div className="grid grid-cols-2 gap-2">
<label className="rounded-xl py-3 text-sm font-semibold text-center cursor-pointer" style={{ background: C.blue }}><input type="file" accept="image/*" capture="environment" hidden onChange={onFile} />Take photo</label>
<label className="rounded-xl py-3 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card }}><input type="file" accept="image/*" hidden onChange={onFile} />Upload image</label>
</div>
</>}
{scan.stage === "busy" && <div className="space-y-2 py-4"><p className="text-sm text-center" style={{ color: C.t2 }}>Reading text{"\u2026"} {scan.progress}%</p><Bar pct={scan.progress} color={C.blue} /></div>}
{scan.stage === "error" && <>
<p className="text-sm" style={{ color: C.red }}>{scan.err}</p>
<button onClick={() => setScan({ stage: "pick", mode: scan.mode })} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card }}>Try again</button>
</>}
{scan.stage === "done" && <>
<div className="flex gap-3"><img src={scan.img} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" /><div className="min-w-0"><span className="text-[10px] font-semibold" style={{ color: C.am }}>{CODES[scan.res.code]} {"\u00b7"} {CODE_NAMES[scan.res.code]}</span><p className="text-sm font-semibold">{scan.res.title}</p><p className="text-xs" style={{ color: C.t2 }}>{scan.res.summary}</p></div></div>
{scan.text && <pre className="text-[11px] whitespace-pre-wrap max-h-32 overflow-y-auto p-2 rounded-lg" style={{ background: C.card, color: C.t2 }}>{scan.text}</pre>}
<div className="flex gap-2">
<button onClick={() => setScan({ stage: "pick", mode: scan.mode })} className="flex-1 rounded-xl py-3 text-sm font-semibold" style={{ background: C.card }}>Rescan</button>
<button onClick={saveScan} className="flex-1 rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue }}>Save to backlog</button>
</div>
</>}
</Sheet>
)}
{consult && (
<Sheet title={`${consult.name}: doctor consultation`} onClose={() => setConsult(null)}>
<p className="text-sm" style={{ color: C.t2 }}>Is a follow-up appointment needed?</p>
<div className="flex gap-2">{[["Yes", true], ["No", false]].map(([l, v]) => <button key={l} onClick={() => setCForm({ ...cForm, follow: v })} className="flex-1 rounded-xl py-2.5 text-sm font-semibold" style={{ background: cForm.follow === v ? C.blue : C.card }}>{l}</button>)}</div>
{consult.fasting && <textarea value={cForm.note} onChange={(e) => setCForm({ ...cForm, note: e.target.value })} rows={3} placeholder="Fasting lab note (optional)" className="w-full rounded-xl p-3 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}
<button disabled={cForm.follow === null} onClick={() => { setConsultState((s) => ({ ...s, [consult.id]: cForm })); setConsult(null); }} className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Save consultation</button>
</Sheet>
)}
{manual && (
<Sheet title="New task" onClose={() => setManual(false)}>
<div className="flex gap-2"><Chip on={mMode === "form"} onClick={() => setMMode("form")}>Form</Chip><Chip on={mMode === "cmd"} onClick={() => setMMode("cmd")}>Quick command</Chip></div>
{mMode === "cmd" && <>
<input ref={cliRef2} autoFocus value={cli} onChange={(e) => setCli(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && runCli()) setManual(false); }} placeholder="=PT Call bank, 2026-10-01 10:00, High Priority" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none font-mono" style={{ background: C.deep, color: C.em }} />
<div className="flex flex-wrap gap-1.5">{Object.keys(CODES).map((k) => <button key={k} onClick={() => fillCli(k, cliRef2)} className="rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold" style={{ background: C.card, color: C.blue }}>={k}</button>)}</div>
{preview ? (
<Card className="space-y-1 text-xs">
<div className="flex justify-between"><span style={{ color: C.t2 }}>ID</span><span className="font-mono font-semibold" style={{ color: C.blue }}>{preview.id}</span></div>
<div className="flex justify-between"><span style={{ color: C.t2 }}>Category</span><span>{preview.cat}</span></div>
<div className="flex justify-between gap-4"><span style={{ color: C.t2 }}>Title</span><span className="text-right">{preview.title || "\u2014"}</span></div>
{(preview.date || preview.time || preview.pr) && <div className="flex gap-2 flex-wrap pt-1">{(preview.date || preview.time) && <span className="px-2 py-0.5 rounded-full" style={{ background: "#0084FF22", color: C.blue }}>{[preview.date, preview.time].filter(Boolean).join(" ")}</span>}{preview.pr && <span className="px-2 py-0.5 rounded-full" style={{ background: "#F59E0B22", color: C.am }}>{preview.pr} priority</span>}
{preview.dur > 0 && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>{preview.dur} min</span>}{preview.notes && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: C.line, color: C.t2 }}>{"\ud83d\udcdd"} {preview.notes}</span>}</div>}
</Card>
) : <p className="text-xs" style={{ color: C.t3 }}>Start with a shortcode like =PT, or type plain text to save it to the backlog.</p>}
{preview && toMin(preview.time) != null && isPastSchedule(preview.date || selDate, toMin(preview.time)) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
{Object.values(cliErrs).map((e) => <Err key={e} m={e} />)}
<button disabled={!cli.trim()} onClick={() => { if (runCli()) setManual(false); }} className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Add</button>
</>}
{mMode === "form" && <>
<div className="grid grid-cols-5 gap-1.5">{Object.keys(CODES).map((k) => <button key={k} onClick={() => setMCode(k)} className="rounded-lg py-2 text-xs font-mono font-semibold" style={{ background: mCode === k ? C.blue : C.card }}>{k}</button>)}</div>
<p className="text-xs" style={{ color: C.t2 }}>{CODE_NAMES[mCode]} {"\u00b7"} {CODES[mCode]}</p>
<button onClick={startVoice} className="w-full rounded-2xl py-3 flex items-center justify-center gap-3 font-bold text-base" style={{ background: listen ? C.red : C.blue, color: "#fff", animation: listen ? "zsPulse 1s infinite" : "none" }} aria-label="Voice add"><span className={listen ? "zs-ring" : ""}><Mic size={28} color="#fff" /></span>{listen ? "Listening... speak now" : "\ud83c\udf99\ufe0f Voice Add: tap and speak"}</button>
<div className="flex gap-2 overflow-x-auto pb-1">{QUICK.map(([l, c]) => <Chip key={l} on={mTitle === l} onClick={() => { setMTitle(l); setMCode(c); }}>{l}</Chip>)}</div>
<input maxLength={LIM.title} value={mTitle} onChange={(e) => { const v = e.target.value, sc = expandShortcut(v); if (sc) applyTemplate(sc); else setMTitle(v); }} placeholder="Task title or shortcut (e.g. gym)" aria-label="Task title" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
{(() => { const q = mTitle.trim().toLowerCase(), sc = SHORTCUTS[q], sug = recentTitles.filter((t) => !q || (t.toLowerCase().includes(q) && t.toLowerCase() !== q)).slice(0, 4); return (sc || sug.length > 0) && <div className="flex gap-2 flex-wrap items-center">{sc && <Chip on={true} onClick={() => applyTemplate(sc)}>{"\u26a1"} {q} {"\u2192"} {sc.title}</Chip>}{sug.map((t) => <Chip key={t} on={false} onClick={() => pickRecent(t)}>{"\ud83d\udd58"} {t}</Chip>)}</div>; })()}
<p className="text-[11px]" style={{ color: C.t3 }}>Shortcuts: m1, m2, gym, run, meds, vit, bill, groc, clean, water, lunch, call {"\u2014"} type one, then press space.</p>
<div className="flex justify-between gap-2"><Err m={mErrs.title} /><span className="text-[11px] ml-auto shrink-0" style={{ color: mTitle.length >= LIM.title ? C.am : C.t3 }}>{mTitle.length}/{LIM.title}</span></div>
<input maxLength={LIM.notes} value={mNotes} onChange={(e) => setMNotes(e.target.value)} placeholder="Notes (optional, max 90)" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
<div className="flex justify-between gap-2"><Err m={mErrs.notes} /><span className="text-[11px] ml-auto shrink-0" style={{ color: mNotes.length >= LIM.notes ? C.am : C.t3 }}>{mNotes.length}/{LIM.notes}</span></div>
<div className="flex gap-2">
<Chip on={mSched} onClick={() => setMSched(true)}>Schedule</Chip>
<Chip on={!mSched} onClick={() => { setMSched(false); setMAlreadyDid(false); }}>Backlog</Chip>
<Chip on={mKeys} onClick={() => setMKeys(!mKeys)}>Quantity</Chip>
</div>
{mSched && <Chip on={mAlreadyDid} onClick={() => { const next = !mAlreadyDid; setMAlreadyDid(next); if (next) { setMRepM(false); setMRep("once"); } }}>Log something I already did</Chip>}
<div className="flex gap-2 items-center">
<input inputMode="numeric" maxLength={10} value={mDateS} placeholder="DD/MM/YYYY" aria-label="Date" onBlur={completeDate} onChange={(e) => { const v = maskDate(e.target.value, dfmt); setMDateS(v); const iso = parseDateS(v, dfmt); if (iso) setMDate(iso); }} className="w-[7.5rem] shrink-0 rounded-xl px-2.5 py-2.5 text-sm outline-none tabular-nums" style={{ background: C.card, color: C.t1, boxShadow: dfErr ? "inset 0 0 0 1.5px " + C.red : "none" }} />
{mSched && <>
<select value={mHH} onChange={(e) => setMHH(e.target.value)} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => p2(i)).map((v) => <option key={v}>{v}</option>)}</select>
<span style={{ color: C.t2 }}>:</span>
<select value={mMM} onChange={(e) => setMMM(e.target.value)} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{minOpts(mMM).map((v) => <option key={v}>{v}</option>)}</select>
</>}
<button onClick={() => { setCal({ y: +mDate.slice(0, 4), m: +mDate.slice(5, 7) - 1, view: "month", pick: "form", wk: mDate }); setCalDay(mDate); }} className="ml-auto shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-xl" style={{ background: C.card, color: C.blue }} aria-label="Pick date from calendar" title="Pick date from calendar">{"\ud83d\udcc5"}</button>
</div>
<Err m={mErrs.date} /><Err m={mErrs.time} /><Err m={dfErr} />
{mPastWarning && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
{mSched && badge && <p className="text-xs text-right font-semibold" style={{ color: C.em }}>{"\u2713"} Auto-saved</p>}
<label className="text-xs block" style={{ color: C.t2 }}>Remind me<select value={mRem} onChange={(e) => setMRem(e.target.value)} className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }}><option value="default">Default ({remLabel(remDef[grpOf(CODES[mCode])])} before)</option><option value="15">15m before</option><option value="60">1 hour before</option><option value="2880">2 days before</option><option value="custom">Custom...</option></select></label>
{mRem === "custom" && <input type="number" min="1" inputMode="numeric" value={mRemC} onChange={(e) => setMRemC(e.target.value)} placeholder="Minutes before (e.g. 90)" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}
{mCode === "FN" && <div className="space-y-2"><div className="flex gap-2 items-center"><input type="number" min="5" max="180" inputMode="numeric" value={mDur} onChange={(e) => setMDur(e.target.value)} placeholder="Duration (minutes)" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={() => setMHeavy(!mHeavy)} aria-pressed={mHeavy} className="rounded-xl px-3 py-2.5 text-sm font-semibold shrink-0" style={{ background: mHeavy ? C.am : C.card, color: mHeavy ? "#fff" : C.t1 }}>{mHeavy ? "Heavy \u2713" : "Light"}</button></div><Err m={durErr} />{burnout && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Consider adding a rest day to avoid over-exertion</p>}</div>}
{mCode === "OM" && mSched && !inWH(mTime, effWH) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Outside your working hours ({fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)}). This counts as overtime. You can still save it.</p>}
{hasEnd && <div className="space-y-2">
<div className="flex items-center gap-1.5 flex-nowrap"><span className="text-xs shrink-0" style={{ color: C.t2 }}>Duration</span><select aria-label="Duration" value={!durCustom && !mEndS && DURS.includes(durEff) ? String(durEff) : "custom"} onChange={(e) => { if (e.target.value === "custom") setDurCustom(true); else { setDurCustom(false); setMEndS(""); setMDur(e.target.value); } }} className="flex-1 min-w-0 rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{DURS.map((v) => <option key={v} value={v}>{v < 60 ? v + " min" : v === 60 ? "1 hour" : v / 60 + " hours"}</option>)}<option value="custom">Custom{"\u2026"}</option></select><span className="text-xs shrink-0" style={{ color: C.t2 }}>End</span><select aria-label="End hour" value={p2(Math.floor((((endEff % 1440) + 1440) % 1440) / 60))} onChange={(e) => setMEndS(e.target.value + ":" + p2(((endEff % 60) + 60) % 60))} className="shrink-0 rounded-xl px-1.5 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => p2(i)).map((v) => <option key={v}>{v}</option>)}</select><span style={{ color: C.t2 }}>:</span><select aria-label="End minute" value={p2(((endEff % 60) + 60) % 60)} onChange={(e) => setMEndS(p2(Math.floor((((endEff % 1440) + 1440) % 1440) / 60)) + ":" + e.target.value)} className="shrink-0 rounded-xl px-1.5 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{minOpts(p2(((endEff % 60) + 60) % 60)).map((v) => <option key={v}>{v}</option>)}</select></div>
<div className="flex gap-2 flex-wrap">{[[15, "15m"], [30, "30m"], [60, "1h"]].map(([v, l]) => <Chip key={v} on={!durCustom && !mEndS && durEff === v} onClick={() => { setDurCustom(false); setMEndS(""); setMDur(String(v)); }}>{l}</Chip>)}<Chip on={durCustom} onClick={() => setDurCustom(true)}>Custom</Chip></div>
{durCustom && <input type="number" min="5" max="600" inputMode="numeric" value={mDur} onChange={(e) => { setMEndS(""); setMDur(e.target.value); }} placeholder="Custom minutes (e.g. 50)" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}
<p className="text-xs tabular-nums" style={{ color: C.t2 }}>Start {fmt(mTime)} {"\u2192"} End {fmt(endEff)} {"\u00b7"} {durEff > 0 ? durEff : 0} min (End = Start + Duration)</p>
{endErr && <div className="text-xs rounded-lg px-3 py-2" style={{ background: "#EF444422", color: C.red }}>{"\u26a0"} {endErr}. <button onClick={() => { setMEndS(""); setDurCustom(false); setMDur(String(defDur)); }} className="underline font-semibold">Set to {defDur} min after start</button> or change the start time above.</div>}</div>}
{mCode === "HM" && <div className="space-y-2">{mHomeWarn.map((m) => <p key={m} className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} {m}</p>)}{!mAlreadyDid && choreRe.test(mTitle) && mSched && <div className="space-y-1"><p className="text-xs" style={{ color: C.t2 }}>Looks like a routine chore. Suggested: repeat {choreSug}</p><div className="flex gap-2 flex-wrap">{[["once", "Just once"], ["daily", "Daily \u00b7 7 days"], ["weekly", "Weekly \u00b7 4 weeks"]].map(([v, l]) => <Chip key={v} on={mRep === v} onClick={() => setMRep(v)}>{l}{v === choreSug ? " \u2605" : ""}</Chip>)}</div></div>}</div>}
{mCode === "FI" && <div className="space-y-2"><div className="flex gap-2"><input type="number" min="0" inputMode="decimal" value={mAmt} onChange={(e) => setMAmt(e.target.value)} placeholder="Amount" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><select value={mCur} onChange={(e) => setMCur(e.target.value)} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{CURS.map((c) => <option key={c}>{c}</option>)}</select></div>{mCur !== baseCur && <input type="number" min="0" inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} placeholder={"Exchange rate: 1 " + mCur + " = ? " + baseCur} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}{mCur !== baseCur && <button onClick={getRate} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>{"\ud83c\udf10"} Get live rate (1 {mCur} {"\u2192"} {baseCur})</button>}<Chip on={mRepM} onClick={() => setMRepM(!mRepM)}>{"\ud83d\udd01"} Repeat monthly (6 months)</Chip>
<div className="flex gap-2 items-center"><span className="text-xs" style={{ color: C.t2 }}>Payment</span>{["Pending", "Paid"].map((v) => <Chip key={v} on={mPay === v} onClick={() => setMPay(v)}>{v}</Chip>)}</div><Chip on={mCredit} onClick={() => setMCredit(!mCredit)}>{"\ud83d\udcb3"} Credit card</Chip><div className="grid grid-cols-2 gap-2"><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udcf7"} Take receipt photo<input type="file" accept="image/*" capture="environment" hidden onChange={pickRc} /></label><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83e\uddfe"} Choose image<input type="file" accept="image/*" hidden onChange={pickRc} /></label></div>{mRc && <div className="flex items-center gap-3"><img src={mRc} alt="Receipt preview" className="h-16 rounded-lg" /><button onClick={() => setMRc("")} className="text-xs" style={{ color: C.red }}>Remove receipt</button></div>}{+mAmt > 0 && +mRate > 0 && mCur !== baseCur && <p className="text-xs" style={{ color: C.t2 }}>{"\u2248"} {baseCur} {Math.round(+mAmt * +mRate).toLocaleString()}</p>}</div>}
<div className="flex gap-2">{["Low", "Medium", "High"].map((p) => <button key={p} onClick={() => setMPri(p)} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: mPri === p ? (p === "High" ? C.red : p === "Medium" ? C.am : C.em) : C.card, color: mPri === p ? "#fff" : C.t2 }}>{p}</button>)}</div>
{mKeys && <>
<div className="rounded-xl px-3 py-2 text-right text-xl font-semibold tabular-nums" style={{ background: C.card, color: mNum ? C.t1 : C.t3 }}>{mNum || "0"}</div>
<Err m={mErrs.qty} />
<div className="grid grid-cols-3 gap-2">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "\u232b"].map((k) => <button key={k} onClick={() => press(k)} className="rounded-xl py-3 text-base font-semibold flex items-center justify-center" style={{ background: C.card, color: k === "C" ? C.red : C.t1 }}>{k === "\u232b" ? <Delete size={18} /> : k}</button>)}</div>
</>}
<button disabled={mBlocked} onClick={confirmManual} className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>{mSched ? "Schedule at " + mHH + ":" + mMM : "Save to backlog"}</button>
</>}
</Sheet>
)}
{dOpen && <Sheet title="Google Drive Backup" onClose={() => setDOpen(false)}><div className="rounded-xl p-3" style={{ background: C.card }}><p className="text-sm" style={{ color: connected ? C.em : C.t1 }}>{connected ? "\u25cf " : "\u25cb "}{dStatus}</p></div>
<button disabled={dBusy} onClick={sync} className="w-full rounded-xl py-3 text-base font-bold disabled:opacity-50" style={{ background: C.blue, color: "#fff" }}>{dBusy ? "Syncing..." : connected ? "Sync Now" : "Connect Google Drive"}</button>
{dErr && <p className="text-xs" style={{ color: C.red }}>{dErr}</p>}
{dv.linked && <div className="grid grid-cols-2 gap-2"><button onClick={() => patchDv({ auto: dv.auto === false })} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Auto-sync: {dv.auto === false ? "Off" : "On"}</button><button onClick={driveOff} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.red }}>Disconnect</button></div>}
<p className="text-xs" style={{ color: C.t2 }}>Sign in with your Google account to keep a private backup of your schedule. It is stored in a hidden app folder in your Google Drive and is used only by ZenSchedule.</p></Sheet>}

{medSheet && <Sheet title={medEdit ? "Edit medication" : "Add medication"} onClose={() => { setMedSheet(false); setMedEdit(null); setMedForm(emptyMedForm()); }}>
<div className="space-y-3">
<label className="text-xs block" style={{ color: C.t2 }}>Name *<input value={medForm.name} maxLength={60} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} placeholder="e.g. Metformin" aria-label="Medication name" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
<label className="text-xs block" style={{ color: C.t2 }}>Dose<input value={medForm.dose} maxLength={30} onChange={(e) => setMedForm({ ...medForm, dose: e.target.value })} placeholder="e.g. 500 mg" aria-label="Medication dose" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
<div className="grid grid-cols-2 gap-2">
<label className="text-xs block" style={{ color: C.t2 }}>Meal anchor<select value={medForm.meal} onChange={(e) => setMedForm({ ...medForm, meal: e.target.value })} aria-label="Meal anchor" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }}>{MEALS.map(([meal]) => <option key={meal}>{meal}</option>)}</select></label>
<label className="text-xs block" style={{ color: C.t2 }}>Offset (minutes)<input type="number" value={medForm.off} onChange={(e) => setMedForm({ ...medForm, off: e.target.value })} aria-label="Offset in minutes" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
</div>
<div><p className="text-xs mb-2" style={{ color: C.t2 }}>Days of week</p><div className="grid grid-cols-7 gap-1">{DAYS.map((day, i) => <button key={day} onClick={() => setMedForm((form) => { const days = [...form.days]; days[i] = days[i] ? 0 : 1; return { ...form, days }; })} aria-pressed={!!medForm.days[i]} aria-label={day} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: medForm.days[i] ? C.blue : C.line, color: medForm.days[i] ? "#fff" : C.t2 }}>{day}</button>)}</div></div>
<div className="grid grid-cols-2 gap-2">
<label className="text-xs block" style={{ color: C.t2 }}>Supply total (days)<input type="number" min="0" value={medForm.total} onChange={(e) => setMedForm({ ...medForm, total: e.target.value })} aria-label="Supply total" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
<label className="text-xs block" style={{ color: C.t2 }}>Current day count<input type="number" min="0" value={medForm.day} onChange={(e) => setMedForm({ ...medForm, day: e.target.value })} aria-label="Current day count" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
</div>
<label className="h-11 flex items-center justify-between gap-3 text-sm"><span>Fasting flag</span><input type="checkbox" checked={medForm.fasting} onChange={(e) => setMedForm({ ...medForm, fasting: e.target.checked })} aria-label="Fasting flag" className="w-5 h-5" /></label>
<button onClick={saveMedication} className="w-full h-11 rounded-xl text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>{medEdit ? "Save changes" : "Add medication"}</button>
</div>
</Sheet>}
{locked && LoginScreen}
{emgO && <Sheet title="Emergency card" onClose={() => setEmgO(false)}>{[["name", "Full name"], ["blood", "Blood group"], ["allergies", "Allergies"], ["meds", "Key medications"]].map(([k, l]) => <label key={k} className="text-xs block" style={{ color: C.t2 }}>{l}<input value={emg[k] || ""} maxLength={80} onChange={(e) => setEmg({ ...emg, [k]: e.target.value })} className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>)}
<label className="text-xs block" style={{ color: C.t2 }}>Emergency contact phone<input type="tel" inputMode="tel" maxLength={20} value={emg.phone || ""} onChange={(e) => setEmg({ ...emg, phone: e.target.value })} placeholder="e.g. +94 77 123 4567" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>
{emg.phone2 !== undefined ? <label className="text-xs block" style={{ color: C.t2 }}>Second emergency contact phone<div className="flex gap-2 mt-1"><input type="tel" inputMode="tel" maxLength={20} value={emg.phone2} onChange={(e) => setEmg({ ...emg, phone2: e.target.value })} placeholder="e.g. +94 71 987 6543" aria-label="Second emergency contact phone" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={() => { const n = { ...emg }; delete n.phone2; setEmg(n); }} aria-label="Remove second number" className="px-3 rounded-xl" style={{ background: C.card, color: C.red }}>{"\u2715"}</button></div></label> : <button onClick={() => setEmg({ ...emg, phone2: "" })} className="w-full rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>+ Add another number</button>}
{[emg.phone, emg.phone2].filter((x) => x && x.trim()).map((ph, i) => <a key={i} href={"tel:" + ph.replace(/[^+\d]/g, "")} className="block rounded-xl py-3 text-sm font-semibold text-center" style={{ background: C.red, color: "#fff" }}>{"\ud83d\udcde"} Call {ph}</a>)}</Sheet>}
{vitO && <Sheet title="Vitals log" onClose={() => setVitO(false)}><div className="flex gap-2"><select value={vf.type} onChange={(e) => setVf({ ...vf, type: e.target.value })} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{["Blood pressure", "Blood sugar", "Weight", "Temperature"].map((x) => <option key={x}>{x}</option>)}</select><input value={vf.val} maxLength={14} onChange={(e) => setVf({ ...vf, val: e.target.value })} placeholder="e.g. 128/82" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={() => { if (!vf.val.trim()) { flash("Enter a value"); return; } setVitals((v) => [...v, { id: Date.now(), d: todayNow, type: vf.type, val: vf.val.trim() }]); setVf({ ...vf, val: "" }); }} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Add</button></div>{vitals.length === 0 && <Empty>No readings yet.</Empty>}{[...vitals].reverse().slice(0, 15).map((v) => <div key={v.id} className="flex justify-between items-center text-sm border-t pt-2" style={{ borderColor: C.line }}><span>{v.type}</span><span className="flex items-center gap-3"><b className="tabular-nums">{v.val}</b><span className="text-xs" style={{ color: C.t2 }}>{v.d}</span><button onClick={() => setVitals((x) => x.filter((y) => y.id !== v.id))} aria-label="Remove reading" className="text-xs" style={{ color: C.t3 }}>{"\u2715"}</button></span></div>)}</Sheet>}
{snack && <div key={snack.k} className="absolute left-4 right-4 z-[60] rounded-xl overflow-hidden" style={{ background: "#1F2937", color: "#fff", bottom: "calc(var(--nh) + var(--sab) + " + (undo ? 68 : 12) + "px)" }}><div className="flex items-center gap-3 px-3 py-2.5"><span className="flex-1 min-w-0 truncate text-sm">{snack.text}</span><span className="text-xs tabular-nums opacity-70" aria-hidden>{snackSec}s</span><button onClick={() => { snack.fn(); setSnack(null); }} className="text-sm font-bold px-2 py-1" style={{ color: "#7CC0FF" }}>UNDO</button></div><div className="h-1" style={{ background: "#7CC0FF", animation: "zsShrink 5s linear forwards" }} /></div>}
{histO && (() => { const yd = addDays(todayNow, -1), items = [...extras.filter((t) => t.date && t.date < todayNow).map((t) => ({ k: "t" + t.id, kind: "task", id: t.id, d: t.date, text: t.title, ok: !!done[t.id], sub: (done[t.id] ? "Completed " + isoToFmt(done[t.id], "DMY") : "Not completed") + (t.t != null ? " \u00b7 " + fmt(t.t) : "") })), ...notifLog.map((n) => ({ k: "n" + n.id, kind: "alert", id: n.id, d: n.d, text: n.title, sub: n.kind + " reminder \u00b7 " + n.at }))], shown = histF === "y" ? items.filter((i) => i.d === yd) : items.filter((i) => i.d < todayNow), ds = [...new Set(shown.map((i) => i.d))].sort().reverse(); return <Sheet title="History & Notifications" onClose={() => setHistO(false)}><div className="flex gap-2"><Chip on={histF === "y"} onClick={() => setHistF("y")}>Yesterday</Chip><Chip on={histF === "a"} onClick={() => setHistF("a")}>All earlier dates</Chip></div>{shown.length === 0 && <Empty>{histF === "y" ? "Nothing from yesterday." : "No earlier history."}</Empty>}{ds.map((d) => <div key={d} className="space-y-2"><p className="text-xs font-bold uppercase" style={{ color: C.blue }}>{d === yd ? "Yesterday \u00b7 " + isoToFmt(d, "DMY") : isoToFmt(d, "DMY")}</p>{shown.filter((i) => i.d === d).map((i) => <div key={i.k} className="flex items-center gap-2 border-t pt-2" style={{ borderColor: C.line }}><span aria-hidden>{i.kind === "task" ? (i.ok ? "\u2705" : "\u2b1c") : "\ud83d\udd14"}</span><div className="flex-1 min-w-0"><p className="text-sm truncate">{i.text}</p><p className="text-xs" style={{ color: C.t2 }}>{i.sub}</p></div><button onClick={() => delHist([i])} aria-label={"Delete " + i.text} className="text-sm px-2" style={{ color: C.red }}>{"\ud83d\uddd1"}</button></div>)}</div>)}{histF === "y" && shown.length > 0 && <button onClick={() => delHist(shown)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.red, color: "#fff" }}>Clear all yesterday's items ({shown.length})</button>}</Sheet>; })()}
{chkO && (() => { const mine = checks.filter((c) => c.list === chkList), act = mine.filter((c) => !c.done), dn = mine.filter((c) => c.done); return <Sheet title="Daily checklist" onClose={() => setChkO(false)}><div className="flex gap-2">{["Tasks", "Groceries"].map((l) => <Chip key={l} on={chkList === l} onClick={() => setChkList(l)}>{l === "Tasks" ? "\ud83d\udcdd Daily tasks" : "\ud83d\uded2 Groceries"}</Chip>)}</div><div className="flex gap-2"><input value={chkIn} maxLength={40} onChange={(e) => setChkIn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addCheck(); }} placeholder={chkList === "Tasks" ? "Add a task" : "Add a grocery item"} className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={addCheck} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Add</button></div>{act.length === 0 && <Empty>All done. Nothing left to do.</Empty>}{act.map((it) => <div key={it.id} className="flex items-center gap-3"><button onClick={() => toggleCheck(it)} aria-label={"Mark " + it.text + " completed"} className="w-7 h-7 rounded-full border-2 shrink-0" style={{ borderColor: C.blue }} /><span className="flex-1 min-w-0 truncate text-sm">{it.text}</span><button onClick={() => delCheck(it)} aria-label={"Delete " + it.text} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button></div>)}{dn.length > 0 && <div className="space-y-2 pt-2 border-t" style={{ borderColor: C.line }}><div className="flex justify-between items-center"><p className="text-xs font-bold uppercase" style={{ color: C.em }}>Completed ({dn.length})</p><button onClick={() => { const rm = dn; setChecks((c) => c.filter((x) => !rm.some((r) => r.id === x.id))); startSnack("Cleared " + rm.length + " completed", () => setChecks((c) => [...c, ...rm])); }} className="text-xs underline" style={{ color: C.t2 }}>Clear completed</button></div>{dn.map((it) => <div key={it.id} className="flex items-center gap-3"><button onClick={() => toggleCheck(it)} aria-label={"Mark " + it.text + " not completed"} className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-sm" style={{ background: C.em, color: "#fff" }}>{"\u2713"}</button><span className="flex-1 min-w-0 truncate text-sm line-through" style={{ color: C.t3 }}>{it.text}</span><button onClick={() => delCheck(it)} aria-label={"Delete " + it.text} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button></div>)}</div>}</Sheet>; })()}
{missedOpen && <Sheet title="Missed reminders" onClose={() => { setMissedOpen(false); try { localStorage.removeItem(MISSED_PENDING_KEY); } catch (error) { flash("Missed reminders could not be dismissed: " + (error.message || "storage unavailable")); } }}>
<p className="text-xs" style={{ color: C.t2 }}>These reminders were due while ZenSchedule was closed. A browser trigger may also have delivered one; the app cannot confirm delivery.</p>
{missedList.map((event) => <div key={event.key} className="border-t pt-2" style={{ borderColor: C.line }}>
<p className="text-sm font-semibold">{event.title}</p>
<p className="text-xs" style={{ color: C.t2 }}>{event.kind} {"\u00b7"} {isoToFmt(event.date, "DMY")} {fmt(event.minutes)}</p>
</div>)}
</Sheet>}
{notifO && <Sheet title="Notifications & Commands" onClose={() => setNotifO(false)}>
<div className="space-y-2"><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Permission &amp; test</p><div className="flex items-center justify-between gap-2"><span className="text-sm">Device permission</span><b className="text-sm" style={{ color: perm === "granted" ? C.em : perm === "denied" ? C.red : C.am }}>{perm === "granted" ? "Allowed \u2713" : perm === "denied" ? "Blocked \u2717" : perm === "unsupported" ? "Not supported" : "Not asked yet"}</b></div>{perm === "denied" && <p className="text-xs" style={{ color: C.t2 }}>Blocked. Tap the lock icon next to the web address, open Site settings, set Notifications to Allow, then reload.</p>}<div className="grid grid-cols-2 gap-2">{perm !== "granted" && perm !== "unsupported" && <button onClick={() => { enableNotif(); setTimeout(() => setPerm(Notification.permission), 1500); }} className="rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Allow notifications</button>}<button onClick={testNotif} className="rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>{"\ud83d\udd14"} Test notification</button></div>{testRes && <p className="text-xs rounded-lg px-3 py-2" style={{ background: testRes.ok ? "#10B98122" : "#EF444422", color: testRes.ok ? C.em : C.red }}>{testRes.msg}</p>}</div>
<div className="space-y-2 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Schedule a notification</p>
<label className="text-xs block" style={{ color: C.t2 }}>Title *<input value={nfTitle} maxLength={40} onChange={(e) => setNfTitle(e.target.value)} placeholder="e.g. Pay electricity bill" aria-label="Notification title" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: C.card, color: C.t1 }} /></label>{nfTried && !nfTitle.trim() && <Err m="Title is required" />}
<div className="grid grid-cols-2 gap-2"><label className="text-xs block" style={{ color: C.t2 }}>Date * (DD/MM/YYYY)<input inputMode="numeric" maxLength={10} value={nfDate} onChange={(e) => setNfDate(maskDate(e.target.value, "DMY"))} placeholder="25/10/2026" aria-label="Date" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none tabular-nums" style={{ background: C.card, color: C.t1 }} /></label><label className="text-xs block" style={{ color: C.t2 }}>Time * (HH:mm, 24h)<input inputMode="numeric" maxLength={5} value={nfTime} onChange={(e) => setNfTime(maskTime(e.target.value))} placeholder="14:30" aria-label="Time" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none tabular-nums" style={{ background: C.card, color: C.t1 }} /></label></div>
{nfTried && !parseDateS(nfDate, "DMY") && <Err m="Date must be in DD/MM/YYYY format" />}{nfTried && parseTimeS(nfTime) == null && <Err m="Time must be in 24-hour HH:mm format" />}
<button onClick={() => { setNfTried(true); const err = saveNotif(nfTitle, parseDateS(nfDate, "DMY"), parseTimeS(nfTime)); if (err) { flash(err); return; } setNfTitle(""); setNfDate(""); setNfTime(""); setNfTried(false); flash("Notification scheduled \u2713"); }} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Save notification</button></div>
<div className="space-y-2 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Scheduled ({sortedN.length})</p>{sortedN.length === 0 && <Empty>Nothing scheduled yet.</Empty>}{sortedN.map((n) => { const past = new Date(n.date + "T00:00:00").getTime() + n.t * 60000 <= Date.now(); return <div key={n.id} className="flex items-center gap-2 border-t pt-2" style={{ borderColor: C.line }}><div className="flex-1 min-w-0"><p className="text-sm truncate">{n.title}</p><p className="text-xs tabular-nums" style={{ color: C.t2 }}>{isoToFmt(n.date, "DMY")} {fmt(n.t)} {"\u00b7"} {past ? "Due" : "Scheduled"}</p></div><button onClick={() => setNotifs((x) => x.filter((y) => y.id !== n.id))} aria-label={"Delete " + n.title} className="text-sm px-2" style={{ color: C.red }}>{"\ud83d\uddd1"}</button></div>; })}</div>
<div className="space-y-2 pt-4 border-t" style={{ borderColor: C.line }}><p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Command line</p><div className="rounded-xl p-3 font-mono text-xs space-y-2 max-h-48 overflow-y-auto" style={{ background: "#0B0F14", color: "#9AE6B4" }} role="log" aria-live="polite">{cmdLog.length === 0 && <p style={{ color: "#6B7380" }}>Type help to see commands.</p>}{cmdLog.map((l, i) => <div key={i}><p style={{ color: "#E5E7EB" }}>{"> "}{l.c}</p><pre className="whitespace-pre-wrap" style={{ color: l.ok ? "#9AE6B4" : "#FCA5A5" }}>{l.o}</pre></div>)}</div><div className="flex gap-2 items-center rounded-xl px-3 py-2 font-mono text-sm" style={{ background: "#0B0F14", color: "#9AE6B4" }}><span>{">"}</span><input value={cmdIn} onChange={(e) => setCmdIn(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runCmd(cmdIn); }} placeholder='notify "Pay rent" 25/10/2026 09:00' aria-label="Command input" autoCapitalize="off" autoCorrect="off" spellCheck={false} className="flex-1 min-w-0 bg-transparent outline-none" style={{ color: "#E5E7EB" }} /><button onClick={() => runCmd(cmdIn)} aria-label="Run command" className="text-xs font-bold px-2 py-1 rounded-lg" style={{ background: "#1F2937", color: "#9AE6B4" }}>RUN</button></div></div></Sheet>}
{priSheet && (() => { const it = [...extras, ...backlog].find((x) => x.id === priSheet); if (!it) return null; const cur = it.pri || "Medium"; return <Sheet title="Set priority" onClose={() => setPriSheet(null)}><p className="text-sm truncate">{it.title}</p><div className="grid grid-cols-3 gap-2">{["High", "Medium", "Low"].map((p) => <button key={p} onClick={() => setPri(it.id, p)} aria-pressed={cur === p} className="rounded-xl py-3 text-sm font-bold" style={{ background: cur === p ? PRI_COL[p] : PRI_BG[p], color: cur === p ? (p === "Medium" && theme !== "light" ? "#1F1300" : "#fff") : PRI_COL[p] }}>{p}{cur === p ? " \u2713" : ""}</button>)}</div><p className="text-xs" style={{ color: C.t2 }}>Higher priority tasks appear first: High, then Medium, then Low.</p></Sheet>; })()}
{navO && <div className="absolute inset-0 z-[70] flex" role="dialog" aria-label="Navigation menu"><div className="w-72 max-w-[80%] h-full flex flex-col p-4 gap-0.5 overflow-y-auto" style={{ background: C.bg, boxShadow: "4px 0 24px rgba(0,0,0,.4)" }}><p className="text-lg font-bold mb-1">ZenSchedule</p>{[["Overview", [["dash", "Dashboard", "\ud83c\udfe0"]]], ["Plan", [["agenda", "Agenda", "\ud83d\udcc5"], ["health", "Health", "\ud83d\udc8a"], ["areas", "Areas", "\ud83d\uddc2"], ["cli", "Command", "\u2328\ufe0f"]]], ["Insights", [["charts", "Charts / Analytics", "\ud83d\udcca"], ["reports", "Reports", "\ud83d\udcc4"]]], ["System", [["settings", "Settings", "\u2699\ufe0f"]]]].map(([g, items]) => <div key={g}><p className="text-[10px] font-bold uppercase tracking-wide mt-3 mb-1" style={{ color: C.t3 }}>{g}</p>{items.map(([k, l, ic]) => <button key={k} onClick={() => { setTab(k); setNavO(false); }} aria-current={tab === k ? "page" : undefined} className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-left" style={{ background: tab === k ? "#0084FF22" : "transparent", color: tab === k ? C.blue : C.t1 }}><span aria-hidden>{ic}</span>{l}</button>)}</div>)}</div><button className="flex-1" aria-label="Close menu" onClick={() => setNavO(false)} style={{ background: "rgba(0,0,0,.5)" }} /></div>}
{rcView && <Sheet title="Receipt" onClose={() => setRcView("")}><img src={rcView} alt="Receipt" className="w-full rounded-xl" /></Sheet>}
{hgO && <Sheet title="Habits & Savings Goals" onClose={() => setHgO(false)}>
<p className="text-sm font-semibold">Habit streaks</p>
{habits.map((h) => { const dn = h.log.includes(todayNow); return <div key={h.id} className="flex items-center gap-2"><div className="flex-1 min-w-0"><p className="text-sm truncate">{h.name}</p><p className="text-xs" style={{ color: C.am }}>{"\ud83d\udd25"} {streakOf(h.log, todayNow)} day streak</p></div><button onClick={() => toggleHabit(h.id)} aria-pressed={dn} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: dn ? C.em : C.card, color: dn ? "#fff" : C.t1 }}>{dn ? "Done \u2713" : "Mark done"}</button><button onClick={() => setHabits((x) => x.filter((y) => y.id !== h.id))} aria-label={"Remove " + h.name} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button></div>; })}
<div className="flex gap-2"><input value={hName} maxLength={30} onChange={(e) => setHName(e.target.value)} placeholder="New habit (e.g. Read 20 min)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={addHabit} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Add</button></div>
<p className="text-sm font-semibold pt-2">Savings goals ({baseCur})</p><p className="text-xs" style={{ color: C.t2 }}>Savings above a goal's target move to your next active goal. Anything left over becomes Unallocated Surplus and fills new goals automatically.</p>
{goals.map((g) => { const pc = Math.min(100, Math.round((g.saved / g.target) * 100)); return <div key={g.id} className="space-y-1.5"><div className="flex justify-between text-sm gap-2"><span className="truncate">{g.name}</span><span className="tabular-nums text-xs shrink-0">{fm(g.saved)} / {fm(g.target)} {"\u00b7"} {pc}%</span></div><Bar pct={pc} color={pc >= 100 ? C.em : C.blue} /><div className="flex gap-2"><input type="number" min="0" inputMode="decimal" value={gAdd[g.id] || ""} onChange={(e) => setGAdd({ ...gAdd, [g.id]: e.target.value })} placeholder="Add savings" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={() => allocGoal(g.id)} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>+ Add</button><button onClick={() => { setSurplus((x) => x + g.saved); setGoals((x) => x.filter((y) => y.id !== g.id)); }} aria-label={"Remove " + g.name} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button></div></div>; })}
<p className="text-sm font-semibold tabular-nums" style={{ color: surplus > 0 ? C.em : C.t2 }}>Unallocated Surplus: {baseCur} {fm(surplus)}</p>
<div className="flex gap-2"><input value={gForm.name} maxLength={30} onChange={(e) => setGForm({ ...gForm, name: e.target.value })} placeholder="Goal (e.g. Buy Laptop)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><input type="number" min="0" inputMode="decimal" value={gForm.target} onChange={(e) => setGForm({ ...gForm, target: e.target.value })} placeholder="Target" className="w-24 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><button onClick={addGoal} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Add</button></div></Sheet>}
{micHelp && <Sheet title="Microphone is blocked" onClose={() => setMicHelp(false)}><p className="text-sm">ZenSchedule needs permission to use your microphone for Voice Add. To turn it on:</p><ol className="text-sm list-decimal pl-5 space-y-1" style={{ color: C.t2 }}><li>Tap the lock or settings icon next to the web address.</li><li>Open <b>Site settings</b>, then <b>Microphone</b>, and choose <b>Allow</b>.</li><li>Reload this page and tap Voice Add again.</li></ol><p className="text-xs" style={{ color: C.t2 }}>On iPhone: Settings {"\u2192"} Safari {"\u2192"} Microphone {"\u2192"} Allow, and make sure Dictation is on (Settings {"\u2192"} General {"\u2192"} Keyboard).</p><button onClick={() => { setMicHelp(false); startVoice(); }} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Try again</button></Sheet>}
{vp && <Sheet title="Confirm voice task" onClose={() => setVp(null)}><p className="text-xs" style={{ color: C.t2 }}>Heard: {"\u201c"}{vp.heard}{"\u201d"}</p><Card className="space-y-1.5 text-sm">{[["Title", vp.title], ["Description", vp.notes || "\u2014"], ["Category", CODE_NAMES[vp.code]], ["Date", vp.date || mDate], ["Time", vp.time != null ? fmt(vp.time) : "\u2014"], ...(vp.amt != null ? [["Amount", vp.cur + " " + vp.amt.toLocaleString()]] : [])].map(([k, v]) => <div key={k} className="flex justify-between gap-4"><span style={{ color: C.t2 }}>{k}</span><span className="text-right">{v}</span></div>)}</Card>{vp.amt != null && vp.cur !== baseCur && <input type="number" min="0" inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} placeholder={"Exchange rate: 1 " + vp.cur + " = ? " + baseCur} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}<div className="grid grid-cols-2 gap-2"><button onClick={() => setVp(null)} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Edit</button><button onClick={() => { setVp(null); confirmManual(); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Save task</button></div></Sheet>}
{alarm && <div className="absolute left-3 right-3 z-40 rounded-2xl p-3 border space-y-2" style={{ top: "calc(var(--top) + 8px)", background: C.card, borderColor: C.red, boxShadow: "0 6px 20px rgba(0,0,0,.35)" }}><div className="flex items-center gap-2"><span className="zs-ring"><Bell size={20} color={C.red} /></span><div className="flex-1 min-w-0"><p className="text-[10px] font-semibold" style={{ color: C.red }}>{alarm.kind.toUpperCase()} {"\u00b7"} {fmt(alarm.at)}</p><p className="text-sm truncate">{alarm.title}</p></div></div><div className="flex gap-2"><button onClick={() => { setSnz((x) => ({ ...x, [alarm.key]: nowMin + 15 })); flash("Snoozed until " + fmt(nowMin + 15)); }} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: C.blue, color: "#fff" }}>Snooze 15 min</button><button onClick={() => speak(readText(alarm))} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: C.line, color: C.t1 }} aria-label="Read reminder aloud">{"\ud83d\udd0a"} Read aloud</button><button onClick={() => setDis((x) => ({ ...x, [alarm.key]: 1 }))} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: C.line, color: C.t1 }}>Dismiss</button></div></div>}
{toast && <div className="absolute left-4 right-4 z-40 rounded-xl px-3 py-2 text-sm text-center" style={{ background: C.em, color: "#fff", bottom: "calc(var(--nh) + var(--sab) + " + (undo ? 68 : 12) + "px)" }}>{toast}</div>}
{undo && <div key={undo.k} className="absolute left-4 right-4 z-40 rounded-xl overflow-hidden" style={{ background: "#1F2937", color: "#fff", bottom: "calc(var(--nh) + var(--sab) + 12px)" }}><div className="flex items-center gap-3 px-3 py-2.5"><span className="flex-1 min-w-0 truncate text-sm">{"\u201c"}{undo.title}{"\u201d"} completed</span><button onClick={undoDone} className="text-sm font-bold px-2 py-1" style={{ color: "#7CC0FF" }}>UNDO</button></div><div className="h-1" style={{ background: "#7CC0FF", animation: "zsShrink 5s linear forwards" }} /></div>}
</div>
</div>
);
}


export default App;
