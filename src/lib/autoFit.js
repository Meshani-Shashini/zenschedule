const secondsOfDay = (value) => {
  if (Number.isFinite(value)) return Math.round(value * 60);
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) throw new TypeError("Work-hour values must be minutes or HH:mm strings.");
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes !== 0)) throw new RangeError("Invalid work-hour time.");
  return hours * 3600 + minutes * 60;
};

const dayEpoch = (date, seconds) => {
  const day = new Date(`${date}T00:00:00`);
  if (Number.isNaN(day.getTime())) throw new TypeError("targetDate must be a valid ISO date.");
  return Math.floor(day.getTime() / 1000) + seconds;
};

const normalizeIntervals = (fixedTasks, medEvents, dayStart, dayEnd) => {
  const intervals = [];
  for (const task of fixedTasks || []) {
    if (!task || task.is_completed || task.is_archived || task.is_fixed_time === 0 || task.is_fixed_time === false) continue;
    const start = Number(task.start_epoch);
    const end = Number(task.end_epoch);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    if (start < dayEnd && end > dayStart) intervals.push([Math.max(start, dayStart), Math.min(end, dayEnd)]);
  }
  for (const event of medEvents || []) {
    const epoch = Number(event?.epoch ?? event?.scheduled_epoch ?? event?.at);
    if (!Number.isFinite(epoch)) continue;
    const start = epoch - 900;
    const end = epoch + 900;
    if (start < dayEnd && end > dayStart) intervals.push([Math.max(start, dayStart), Math.min(end, dayEnd)]);
  }
  intervals.sort((left, right) => left[0] - right[0] || left[1] - right[1]);
  return intervals.reduce((merged, interval) => {
    const last = merged[merged.length - 1];
    if (last && interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
    else merged.push(interval);
    return merged;
  }, []);
};

export const getFreeSlots = (
  targetDate,
  { workHoursStart = "09:00", workHoursEnd = "18:00", fixedTasks = [], medEvents = [] } = {},
) => {
  const startSeconds = secondsOfDay(workHoursStart);
  const endSeconds = secondsOfDay(workHoursEnd);
  if (endSeconds <= startSeconds) throw new RangeError("workHoursEnd must be after workHoursStart.");
  const dayStart = dayEpoch(targetDate, startSeconds);
  const dayEnd = dayEpoch(targetDate, endSeconds);
  const busy = normalizeIntervals(fixedTasks, medEvents, dayStart, dayEnd);
  const slots = [];
  let cursor = dayStart;
  for (const [start, end] of busy) {
    if (start > cursor) slots.push({ start_epoch: cursor, end_epoch: start, duration_seconds: start - cursor });
    cursor = Math.max(cursor, end);
  }
  if (cursor < dayEnd) slots.push({ start_epoch: cursor, end_epoch: dayEnd, duration_seconds: dayEnd - cursor });
  return slots;
};

export const findFirstAvailableSlot = (
  taskDurationMinutes,
  targetDate,
  { workHoursStart = "09:00", workHoursEnd = "18:00", fixedTasks = [], medEvents = [] } = {},
) => {
  if (!Number.isFinite(taskDurationMinutes) || taskDurationMinutes <= 0) {
    throw new RangeError("taskDurationMinutes must be greater than zero.");
  }
  const required = taskDurationMinutes * 60;
  const slot = getFreeSlots(targetDate, { workHoursStart, workHoursEnd, fixedTasks, medEvents })
    .find((candidate) => candidate.duration_seconds >= required);
  return slot ? {
    start_epoch: slot.start_epoch,
    end_epoch: slot.start_epoch + required,
  } : null;
};
