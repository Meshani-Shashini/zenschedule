export const p2 = (value) => String(value).padStart(2, "0");

export const fmt = (minutes) => {
  minutes = ((minutes % 1440) + 1440) % 1440;
  return p2(Math.floor(minutes / 60)) + ":" + p2(minutes % 60);
};

export const toMin = (value) => {
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
};

export const maskTime = (value) => {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

export const say12 = (minutes) => {
  minutes = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(minutes / 60);
  const mi = minutes % 60;
  return `${h % 12 || 12}${mi ? ":" + p2(mi) : ""} ${h < 12 ? "AM" : "PM"}`;
};

export const maskDate = (value, format = "DMY") => {
  const digits = String(value).replace(/\D/g, "").slice(0, 8);
  if (format === "DMY") {
    return digits.length > 4
      ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
      : digits.length > 2
        ? `${digits.slice(0, 2)}/${digits.slice(2)}`
        : digits;
  }
  return digits.length > 6
    ? `${digits.slice(0, 4)}/${digits.slice(4, 6)}/${digits.slice(6)}`
    : digits.length > 4
      ? `${digits.slice(0, 4)}/${digits.slice(4)}`
      : digits;
};

export const parseTimeS = (value) => {
  const match = String(value).match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
