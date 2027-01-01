import { addDays } from "./dates";
import { getDeviceId } from "./deviceIds";
import { tokenizeQuickAdd } from "./quickAddParser";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export const CATEGORY_CODES = { PT: "Personal", PS: "Personal", OT: "Official", OM: "Official", HC: "Health", FN: "Fitness", HM: "Home", FI: "Finance", MT: "Maintenance", EN: "Entertainment" };

export const nextId = (code, items = []) => {
  const prefix = code === "BK" ? "BK" : code;
  const pattern = new RegExp(`^${prefix}(\\d+)(?:-[a-z0-9]{4})?$`);
  const max = items.reduce((largest, item) => {
    const match = item && typeof item.id === "string" ? item.id.match(pattern) : null;
    return match ? Math.max(largest, Number(match[1])) : largest;
  }, 0);
  return prefix + String(max + 1).padStart(3, "0") + "-" + getDeviceId();
};

export const parseDMMMY = (value) => {
  const match = String(value || "").match(/^(\d{1,2})([a-z]{3})(\d{2}|\d{4})$/i);
  const month = match ? MONTHS.indexOf(match[2].toLowerCase()) : -1;
  if (!match || month < 0) return null;
  const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const day = Number(match[1]);
  const date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    : null;
};

export const parse = (text, existing = []) => {
  const source = String(text || "").trim();
  if (!source) return null;
  if (!source.startsWith("=")) {
    const parsed = tokenizeQuickAdd(source);
    const categoryCode = parsed.tokens.medication || parsed.tokens.meal ? "HC" : "PT";
    const id = nextId(categoryCode, existing);
    return {
      code: categoryCode,
      cat: CATEGORY_CODES[categoryCode],
      title: parsed.title || source,
      notes: "",
      date: parsed.tokens.dateTime?.date,
      time: parsed.tokens.dateTime
        ? `${String(Math.floor(parsed.tokens.dateTime.minutes / 60)).padStart(2, "0")}:${String(parsed.tokens.dateTime.minutes % 60).padStart(2, "0")}`
        : undefined,
      dur: parsed.tokens.duration?.minutes,
      medication: parsed.tokens.medication,
      meal: parsed.tokens.meal,
      scheduled: parsed.scheduled,
      fallbackWindow: parsed.fallbackWindow,
      id,
    };
  }
  const match = source.match(/^=([A-Za-z]{2})\s*(.*)$/s);
  if (!match) return null;
  const code = match[1].toUpperCase();
  if (!CATEGORY_CODES[code]) return null;
  const raw = match[2].split(",").map((part) => part.trim());
  const id = nextId(code, existing);
  if (raw.length >= 3 && /^\d{1,2}[a-z]{3}\d{2,4}$/i.test(raw[2])) {
    const date = parseDMMMY(raw[2]);
    const priority = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    return {
      code, cat: CATEGORY_CODES[code], title: raw[0], notes: raw[1] || "",
      date: date || undefined, dateBad: !date, time: raw[3] || undefined,
      dur: raw[4] ? (/^\d+$/.test(raw[4]) ? +raw[4] : -1) : undefined,
      pr: /^(high|medium|low)$/i.test(raw[5] || "") ? priority(raw[5]) : undefined,
      prBad: !!raw[5] && !/^(high|medium|low)$/i.test(raw[5]), id,
    };
  }
  const parts = raw.filter(Boolean);
  const rest = parts.slice(1).join(" ");
  const date = rest.match(/\d{4}-\d{2}-\d{2}/)?.[0];
  const time = rest.match(/\b\d{1,2}:\d{2}\b/)?.[0];
  const priority = rest.match(/(high|medium|low)\s*priority/i)?.[1];
  return { code, cat: CATEGORY_CODES[code], title: parts[0] || "", date, time, pr: priority, id };
};

export const parseShortcode = (text, existing = []) => {
  const source = String(text || "").trim();
  const match = source.match(/^=([A-Za-z]{2})\s*(.*)$/s);
  if (!match || !CATEGORY_CODES[match[1].toUpperCase()]) return null;
  const fields = match[2].split(",").map((part) => part.trim());
  if (fields.length !== 6) return null;
  const parsed = parse(source, existing);
  const timeValid = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(fields[3]);
  const duration = Number(fields[4]);
  if (
    !parsed ||
    !parsed.title ||
    !parsed.date ||
    parsed.dateBad ||
    !timeValid ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    !/^(high|medium|low)$/i.test(fields[5])
  ) return null;
  return parsed;
};

export const parseNotifArgs = (body, today) => {
  let value = ` ${body} `;
  const dateMatch = value.match(/\b\d{2}\/\d{2}\/\d{4}\b/);
  const timeMatch = value.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/);
  const relativeMatch = value.match(/\b(today|tomorrow)\b/i);
  let date = null;
  if (dateMatch) {
    const [day, month, year] = dateMatch[0].split("/");
    const candidate = new Date(+year, +month - 1, +day);
    date = candidate.getFullYear() === +year && candidate.getMonth() === +month - 1 && candidate.getDate() === +day
      ? `${year}-${month}-${day}`
      : null;
    value = value.replace(dateMatch[0], " ");
  } else if (relativeMatch) {
    date = addDays(today, /tomorrow/i.test(relativeMatch[1]) ? 1 : 0);
    value = value.replace(relativeMatch[0], " ");
  }
  const minutes = timeMatch ? Number(timeMatch[0].slice(0, 2)) * 60 + Number(timeMatch[0].slice(3)) : null;
  if (timeMatch) value = value.replace(timeMatch[0], " ");
  return { title: value.replace(/["“”']/g, "").replace(/\s+/g, " ").trim(), date, minutes };
};
