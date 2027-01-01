import { addDays, isoOf } from "./dates";

const TOKEN_PATTERNS = {
  medication: /\b([a-z\s]+?)\s+(\d+(?:\.\d+)?(?:mg|ml|g|mcg|drops|tablets?|pills?|units?))\b/i,
  meal: /\b(before|after|with|at)\s+(breakfast|lunch|dinner|bedtime)\b/i,
  dateTime: /(?:\bdue\s+)?\b(today|tomorrow|next\s+\w+|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\s+(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/i,
  duration: /\bfor\s+(\d+)\s*(m|min|mins|h|hr|hours?)\b/i,
};

const DOSE_WITH_UNIT = /\b(\d+(?:\.\d+)?)\s*(mg|ml|g|mcg|iu|drops?|tablets?|tabs?|pills?|capsules?|caps?|units?)\b/i;
const KNOWN_NUMBERED_COMPOUND = /\b(?:omega\s*[36]|vitamin\s+b\s*(?:6|12))$/i;

const WEEKDAYS = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0 };
const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const normalizeDay = (value, now) => {
  const day = value.toLowerCase();
  if (day === "today") return isoOf(now);
  if (day === "tomorrow") return addDays(isoOf(now), 1);
  const name = day.replace(/^next\s+/, "").slice(0, 3);
  const target = WEEKDAYS[name];
  if (target === undefined) return null;
  const delta = (target - now.getDay() + 7) % 7 || 7;
  return addDays(isoOf(now), delta);
};

export const parseClockTime = (input) => {
  const match = String(input).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const meridiem = match[3]?.toLowerCase() || null;
  if (minute > 59 || hour > (meridiem ? 12 : 23) || (meridiem && hour === 0)) return null;
  if (meridiem) hour = (hour % 12) + (meridiem === "pm" ? 12 : 0);
  return { hour, minute, meridiem, minutes: hour * 60 + minute };
};

const nextWorkingWindow = (now, workHoursStart, workHoursEnd) => {
  const parseMinutes = (value) => {
    if (Number.isFinite(value)) return value;
    const [hour, minute] = String(value || "09:00").split(":").map(Number);
    return hour * 60 + (minute || 0);
  };
  const start = parseMinutes(workHoursStart);
  const end = parseMinutes(workHoursEnd);
  const date = new Date(now);
  const currentMinutes = date.getHours() * 60 + date.getMinutes();
  if (currentMinutes >= end) date.setDate(date.getDate() + 1);
  else if (currentMinutes >= start) return { date: isoOf(date), minutes: currentMinutes };
  return { date: isoOf(date), minutes: start };
};

const parseMedicationToken = (source) => {
  const core = source
    .replace(TOKEN_PATTERNS.meal, " ")
    .replace(TOKEN_PATTERNS.dateTime, " ")
    .replace(TOKEN_PATTERNS.duration, " ")
    .replace(/\b(?:twice\s+(?:a\s+)?day|once\s+daily|every\s+day|daily|weekly|weekdays?)\b/gi, " ")
    .replace(/\b(?:af|aft|be|bef|wi)\s*$/i, " ")
    .replace(/^\s*(?:take|start|use)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!core) return null;

  const explicitDose = core.match(DOSE_WITH_UNIT);
  if (explicitDose) {
    const medicineName = core.slice(0, explicitDose.index).trim();
    if (!medicineName) return null;
    const unit = explicitDose[2].toLowerCase();
    const separator = ["mg", "ml", "g", "mcg", "iu"].includes(unit) ? "" : " ";
    return {
      medicine_name: medicineName,
      dose_amount: `${explicitDose[1]}${separator}${unit}`,
    };
  }

  const trailingNumber = core.match(/^(.+?)\s+(\d+(?:\.\d+)?)$/);
  if (trailingNumber && !KNOWN_NUMBERED_COMPOUND.test(core)) {
    const value = Number(trailingNumber[2]);
    if (value > 0 && value <= 10) {
      return {
        medicine_name: trailingNumber[1].trim(),
        dose_amount: `${value} ${value === 1 ? "tablet" : "tablets"}`,
      };
    }
    if (value >= 25) {
      return { medicine_name: trailingNumber[1].trim(), dose_amount: `${value}mg` };
    }
  }

  return null;
};

export const tokenizeQuickAdd = (
  text,
  { now = new Date(), workHoursStart = "09:00", workHoursEnd = "18:00" } = {},
) => {
  const source = String(text || "");
  const medication = parseMedicationToken(source);
  const meal = source.match(TOKEN_PATTERNS.meal);
  const dateTime = source.match(TOKEN_PATTERNS.dateTime);
  const duration = source.match(TOKEN_PATTERNS.duration);
  const clock = dateTime ? parseClockTime(dateTime[2]) : null;
  const day = dateTime ? normalizeDay(dateTime[1], now) : null;
  const durationMagnitude = duration ? Number(duration[1]) : null;
  const durationMinutes = duration
    ? durationMagnitude * (/^(h|hr|hours?)$/i.test(duration[2]) ? 60 : 1)
    : null;
  const scheduled = !!meal || !!(day && clock);
  const fallback = !scheduled
    ? nextWorkingWindow(now, workHoursStart, workHoursEnd)
    : null;

  return {
    text: source,
    title: source.replace(TOKEN_PATTERNS.medication, "").replace(TOKEN_PATTERNS.meal, "")
      .replace(TOKEN_PATTERNS.dateTime, "").replace(TOKEN_PATTERNS.duration, "")
      .replace(/\s+/g, " ").trim(),
    tokens: {
      medication,
      meal: meal ? {
        meal_relation: meal[1].toLowerCase() === "at" ? "WITH_MEAL" : `${meal[1].toUpperCase()}_MEAL`,
        meal_slot: meal[2].toUpperCase(),
      } : null,
      dateTime: dateTime && clock ? {
        day: day && dateTime[1],
        date: day,
        time: dateTime[2].trim(),
        minutes: clock.minutes,
        meridiem: clock.meridiem,
      } : null,
      duration: duration ? { magnitude: durationMagnitude, unit: duration[2], minutes: durationMinutes } : null,
    },
    scheduled,
    fallbackWindow: fallback,
  };
};

const GHOST_COMPLETIONS = [
  ["after breakfast daily", /\baf(?:ter)?(?:\s+breakfast)?(?:\s+daily)?$/i],
  ["before breakfast", /\bbe(?:fore)?(?:\s+breakfast)?$/i],
  ["with breakfast", /\bwi(?:th)?(?:\s+breakfast)?$/i],
  ["after lunch", /\bafter(?:\s+lunch)?$/i],
  ["after dinner", /\bafter(?:\s+dinner)?$/i],
];

export const predictGhostMask = (text, cursor = String(text || "").length) => {
  const prefix = String(text || "").slice(0, Math.max(0, cursor));
  for (const [completion, pattern] of GHOST_COMPLETIONS) {
    const match = prefix.match(pattern);
    if (match) return completion.slice(match[0].trimStart().length);
  }
  return "";
};

export const generateContextualChips = () => [
  "before breakfast",
  "after breakfast",
  "after lunch",
  "after dinner",
  "with breakfast",
  "due Friday 5pm",
];

export const QUICK_ADD_PATTERNS = TOKEN_PATTERNS;
