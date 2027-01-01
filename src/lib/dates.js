import { p2 } from "./time";

export const isoOf = (date) => `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}`;

export const isoDateToEpoch = (value) => {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  const epoch = date.getTime();
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
    || !Number.isSafeInteger(epoch)
    || epoch <= 0
  ) return null;
  return Math.floor(epoch / 1000);
};

export const addDays = (iso, count) => {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + count);
  return isoOf(date);
};

export const addMon = (date, count) => {
  const value = new Date(`${date}T00:00:00`);
  const day = value.getDate();
  value.setDate(1);
  value.setMonth(value.getMonth() + count);
  value.setDate(Math.min(day, new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate()));
  return isoOf(value);
};

export const parseDateS = (value, format = "DMY") => {
  const match = format === "DMY"
    ? String(value || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    : String(value || "").match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!match) return null;
  const day = format === "DMY" ? Number(match[1]) : Number(match[3]);
  const month = Number(match[2]);
  const year = format === "DMY" ? Number(match[3]) : Number(match[1]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? isoOf(date)
    : null;
};

export const streakOf = (log, today) => {
  let count = 0;
  let date = log.includes(today) ? today : addDays(today, -1);
  while (log.includes(date)) {
    count++;
    date = addDays(date, -1);
  }
  return count;
};
