import { addDays } from "./dates";

const LIMITS = { title: 30, notes: 90 };
const LABELS = { title: "Title", notes: "Notes", date: "Date", time: "Time", qty: "Quantity" };

export const CHECKS = {
  required: (value, options) => (String(value ?? "").trim() ? null : `${options.label} is required`),
  length: (value, options) => {
    const length = String(value ?? "").trim().length;
    return length && (length < options.min || length > options.max)
      ? `${options.label} must be ${options.min ? `${options.min}–` : "at most "}${options.max} characters`
      : null;
  },
  pattern: (value, options) =>
    (String(value ?? "").trim() && !options.re.test(value) ? `${options.label} ${options.msg}` : null),
  range: (value, options) =>
    (value === "" || value == null
      ? null
      : Number.isInteger(+value) && +value >= options.min && +value <= options.max
        ? null
        : `${options.label} must be a whole number from ${options.min} to ${options.max}`),
  dateValid: (value, options) =>
    (!value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value)
      ? null
      : `${options.label} is not a valid date`),
  dateNotPast: (value, options) =>
    (!value || (options.ctx.orig && options.ctx.orig.date === value) || value >= options.ctx.today
      ? null
      : `${options.label} cannot be in the past. Choose today or a later date.`),
  timeNotPast: (value, options) => {
    const date = options.data.date || options.ctx.today;
    return value == null || date !== options.ctx.today || value >= options.ctx.nowMin ||
      (options.ctx.orig && options.ctx.orig.t === value && options.ctx.orig.date === date)
      ? null
      : `${options.label} has already passed. Choose the current time or later.`;
  },
  unique: (value, options) => {
    const title = String(value ?? "").trim().toLowerCase();
    return title && options.ctx.items.some((item) =>
      item.id !== options.ctx.id &&
      item.cat === options.cat &&
      item.title.trim().toLowerCase() === title &&
      (item.date || "") === (options.data.date || ""))
      ? `${options.label} already exists for this date`
      : null;
  },
};

export const RULES = {
  Personal: {
    title: [["required"], ["length", { min: 3, max: LIMITS.title }], ["pattern", { re: /[A-Za-z\u00C0-\uFFFF]/, msg: "must contain letters" }], ["unique"]],
    notes: [["length", { min: 0, max: LIMITS.notes }]],
    date: [["dateValid"], ["dateNotPast"]],
    time: [["timeNotPast"]],
    qty: [["range", { min: 1, max: 99 }]],
  },
  default: {
    title: [["required"], ["length", { min: 1, max: LIMITS.title }]],
    notes: [["length", { min: 0, max: LIMITS.notes }]],
    date: [["dateValid"], ["dateNotPast"]],
    time: [["timeNotPast"]],
    qty: [["range", { min: 1, max: 99 }]],
  },
};

export const validate = (category, data, context) => {
  const rules = RULES[category] || RULES.default;
  const errors = {};
  for (const field of Object.keys(rules)) {
    for (const [name, params] of rules[field]) {
      const error = CHECKS[name](data[field], {
        ...params, label: LABELS[field], cat: category, data, ctx: context,
      });
      if (error) {
        errors[field] = error;
        break;
      }
    }
  }
  return errors;
};
