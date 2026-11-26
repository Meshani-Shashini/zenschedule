import { addDays } from "./dates";

export const parseVoice = (raw, { baseCur = "LKR", today, weekday } = {}) => {
  let text = ` ${raw} `;
  let time = null;
  let date = null;
  let notes = "";
  let amount = null;
  let currency = null;
  const currencyNames = {
    rupee: baseCur === "INR" ? "INR" : "LKR",
    rs: baseCur === "INR" ? "INR" : "LKR",
    dollar: "USD",
    euro: "EUR",
    pound: "GBP",
  };
  const amountMatch = text.match(/(\d[\d,]*(?:\.\d+)?)\s*(lkr|usd|inr|eur|gbp|aud|cad|sgd|aed|jpy|rupees?|rs\.?|dollars?|euros?|pounds?)(?![a-z])/i)
    || text.match(/\b(lkr|usd|inr|eur|gbp|aud|cad|sgd|aed|jpy)\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (amountMatch) {
    const amountFirst = /^\d/.test(amountMatch[1]);
    const number = amountFirst ? amountMatch[1] : amountMatch[2];
    const currencyName = (amountFirst ? amountMatch[2] : amountMatch[1]).toLowerCase().replace(/\./, "");
    amount = Number(number.replace(/,/g, ""));
    currency = currencyName.length === 3
      ? currencyName.toUpperCase()
      : currencyNames[currencyName] || currencyNames[currencyName.replace(/s$/, "")] || baseCur;
    text = text.replace(amountMatch[0], " ");
  }
  const timeMatch = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/i)
    || text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || 0);
    const meridiem = (timeMatch[3] || "").toLowerCase();
    if (meridiem.startsWith("p") && hour < 12) hour += 12;
    if (meridiem.startsWith("a") && hour === 12) hour = 0;
    time = hour * 60 + minute;
    text = text.replace(timeMatch[0], " ");
  }
  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  if (/\btomorrow\b/i.test(text)) {
    date = addDays(today, 1);
    text = text.replace(/\btomorrow\b/i, " ");
  } else if (/\btoday\b/i.test(text)) {
    date = today;
    text = text.replace(/\btoday\b/i, " ");
  } else {
    const weekdayIndex = weekdays.findIndex((day) => new RegExp(`\\b${day}\\b`, "i").test(text));
    if (weekdayIndex >= 0) {
      date = addDays(today, ((weekdayIndex - weekday + 7) % 7) || 7);
      text = text.replace(new RegExp(`\\b(on\\s+)?${weekdays[weekdayIndex]}\\b`, "i"), " ");
    }
  }
  const withMatch = text.match(/\bwith\s+(.+?)\s*$/i);
  if (withMatch) {
    notes = `With ${withMatch[1].trim()}`;
    text = text.replace(withMatch[0], " ");
  }
  text = text.replace(/\s+/g, " ").trim()
    .replace(/^(please\s+)?(create|add|schedule|set|make|remind me to|remind me)\s+(a|an|the|my)?\s*/i, "")
    .replace(/\s+(at|on|by|for)$/i, "").trim();
  const titleText = text || raw;
  const title = titleText.charAt(0).toUpperCase() + titleText.slice(1);
  const code = amount != null ? "FI"
    : /meeting|appointment|client|office/i.test(raw) ? "OM"
      : /doctor|medic|pill|vitamin|clinic|hospital/i.test(raw) ? "HC"
        : /bill|pay|rent|loan|insurance|tax/i.test(raw) ? "FI"
          : /repair|service|fix|maintenance/i.test(raw) ? "MT"
            : /gym|workout|run|exercise/i.test(raw) ? "FN"
              : /buy|shop|grocer/i.test(raw) ? "PS" : "PT";
  return { title, notes, date, time, code, amt: amount, cur: currency };
};
