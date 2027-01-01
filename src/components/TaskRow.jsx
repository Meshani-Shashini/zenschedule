import { Check } from "lucide-react";
import { Card } from "./Card";
import { OverflowMenu } from "./OverflowMenu";
import { CalendarClock, Delete, Pencil } from "./icons";

const CATEGORY_ACCENTS = {
  Personal: "#2563EB",
  Official: "#2563EB",
  Health: "#EF4444",
  Fitness: "#F97316",
  Shopping: "#10B981",
  Home: "#F59E0B",
  Finance: "#16A34A",
  Maintenance: "#0D9488",
  Entertainment: "#EC4899",
};

export const taskAccent = (task) => {
  const type = String(task.entry_type || task.type || "").toUpperCase();
  if (["APPOINTMENT", "WORK_CALL"].includes(type) || task.code === "OM" || task.type === "call" || task.type === "meeting") {
    return "#8B5CF6";
  }
  if (task.code) {
    return {
      PT: "#2563EB",
      OT: "#2563EB",
      TASK: "#2563EB",
      STUDY_PLAN: "#2563EB",
      HC: "#EF4444",
      FN: "#F97316",
      PS: "#10B981",
      HM: "#F59E0B",
      FI: "#16A34A",
      MT: "#0D9488",
      EN: "#EC4899",
    }[task.code] || CATEGORY_ACCENTS[task.cat] || "#2563EB";
  }
  return CATEGORY_ACCENTS[task.cat] || "#2563EB";
};

export const TaskRow = ({
  t,
  done,
  C,
  fmt,
  openEdit,
  openEd,
  toggleDone,
  openDeleteChoice,
  carryTaskToToday,
  skipTask,
}) => {
  const openFn = openEdit || openEd;
  const taskMenuItems = [
    { label: "Edit", icon: Pencil, onClick: () => openFn(t, "edit") },
    { label: "Reschedule", icon: CalendarClock, onClick: () => openFn(t, "resched") },
    ...(carryTaskToToday ? [{ label: "Carry over", onClick: () => carryTaskToToday(t) }] : []),
    ...(skipTask ? [{ label: "Skip", onClick: () => skipTask(t) }] : []),
    { label: "Delete", icon: Delete, danger: true, onClick: () => openDeleteChoice?.(t) },
  ];
  const accent = taskAccent(t);
  const subtitle = [t.notes?.trim(), t.date || "No date", t.t != null ? fmt(t.t) : "Unscheduled"]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card
      className="zs-task-row group flex min-h-[58px] w-full items-center gap-2 text-left"
      style={{ padding: "9px 8px 9px 12px", borderRadius: 12, borderLeft: `3.5px solid ${accent}` }}
    >
      <button
        type="button"
        aria-label={`${done[t.id] ? "Mark not completed" : "Mark completed"}: ${t.title}`}
        aria-pressed={!!done[t.id]}
        onClick={() => toggleDone(t)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
      >
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full border-2"
          style={{
            borderColor: accent,
            color: done[t.id] ? "#fff" : accent,
            background: done[t.id] ? accent : "transparent",
          }}
        >
          <Check size={14} strokeWidth={2.5} className={done[t.id] ? "" : "opacity-0 group-hover:opacity-100"} />
        </span>
      </button>
      <button
        type="button"
        onClick={() => openFn(t, "edit")}
        className="min-w-0 flex-1 text-left"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <p
            className="min-w-0 flex-1 truncate"
            style={{
              color: done[t.id] ? C.t3 : C.t1,
              textDecoration: done[t.id] ? "line-through" : "none",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {t.title}
          </p>
          <span className="shrink-0 rounded-full px-[7px] py-[2px] text-[11px]" style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: accent }}>
            {t.pri || "Task"}
          </span>
        </div>
        <p className="truncate text-xs" style={{ color: "var(--t3)" }}>{subtitle}</p>
      </button>
      <div onClick={(event) => event.stopPropagation()}>
        <OverflowMenu label={`Actions for ${t.title}`} items={taskMenuItems} />
      </div>
    </Card>
  );
};
