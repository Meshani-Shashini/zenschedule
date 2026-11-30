export const taskStatus = (task, done = {}, skipped = {}, now = {}) => {
  if (done[task.id]) return "Done";
  if (skipped[task.id]) return "Skipped";
  if (!task.date || task.t == null) return "Pending";
  const duration = Number.isFinite(+task.dur) && +task.dur > 0 ? +task.dur : 30;
  const end = new Date(task.date + "T00:00:00").getTime() + (task.t + duration) * 60000;
  if (now.timestamp != null) return end < now.timestamp ? "Overdue" : "Pending";
  if (now.today && now.nowMin != null) {
    if (task.date < now.today) return "Overdue";
    if (task.date === now.today && task.t + duration <= now.nowMin) return "Overdue";
  }
  return "Pending";
};

export const taskStatusCounts = (tasks, done = {}, skipped = {}, now = {}) => {
  const counts = { done: 0, skipped: 0, overdue: 0, pending: 0, denominator: 0 };
  tasks.forEach((task) => {
    const status = taskStatus(task, done, skipped, now);
    if (status === "Done") counts.done++;
    else if (status === "Skipped") counts.skipped++;
    else {
      counts.denominator++;
      if (status === "Overdue") counts.overdue++;
      else counts.pending++;
    }
  });
  return counts;
};
