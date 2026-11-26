export const whSpan = ({ start, end }) => (end - start + 1440) % 1440 || 1440;

export const inWH = (minute, hours) =>
  (((minute % 1440) - hours.start + 1440) % 1440) < whSpan(hours);

export const whStats = (list, hours) => {
  let used = 0;
  let over = 0;
  list.forEach((task) => {
    if (task.t == null) return;
    const duration = task.dur || 30;
    for (let minute = task.t; minute < task.t + duration; minute += 5) {
      if (inWH(minute, hours)) used += 5;
      else over += 5;
    }
  });
  return { used, over, free: Math.max(0, whSpan(hours) - used) };
};
