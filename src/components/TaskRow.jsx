import React from "react";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { OverflowMenu } from "./OverflowMenu";
import { CalendarClock, Delete, Pencil } from "./icons";

export const TaskRow = ({
  t,
  done,
  C,
  fmt,
  badges,
  BADGES,
  priorityBadge,
  priBadge,
  openEdit,
  openEd,
  toggleDone,
  Check,
  openDeleteChoice,
  carryTaskToToday,
  skipTask,
}) => {
  const badgesFn = badges || BADGES || (() => null);
  const priorityFn = priorityBadge || priBadge || (() => null);
  const openFn = openEdit || openEd;
  const taskMenuItems = [
    { label: "Edit", icon: Pencil, onClick: () => openFn(t, "edit") },
    { label: "Reschedule", icon: CalendarClock, onClick: () => openFn(t, "resched") },
    ...(carryTaskToToday ? [{ label: "Carry over", onClick: () => carryTaskToToday(t) }] : []),
    ...(skipTask ? [{ label: "Skip", onClick: () => skipTask(t) }] : []),
    { label: "Delete", icon: Delete, danger: true, onClick: () => openDeleteChoice?.(t) },
  ];

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Edit ${t.title}`}
      onClick={() => openFn(t, "edit")}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && event.key === "Enter") openFn(t, "edit");
      }}
      className="zs-task-row w-full flex flex-col gap-2 text-left cursor-pointer"
      style={{ padding: "var(--space-3)", borderRadius: "var(--radius-lg)" }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <IconButton
          icon={done[t.id] ? Check : null}
          label={`${done[t.id] ? "Mark not completed" : "Mark completed"}: ${t.title}`}
          aria-pressed={!!done[t.id]}
          size={28}
          className="zs-task-checkbox shrink-0"
          onClick={(event) => {
            event.stopPropagation();
            toggleDone(t);
          }}
        />
        <p
          className="flex-1 min-w-0"
          style={{
            color: done[t.id] ? C.t3 : C.t1,
            textDecoration: done[t.id] ? "line-through" : "none",
            fontSize: "var(--fs-md)",
            fontWeight: 600,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {t.title}
        </p>
        <div onClick={(event) => event.stopPropagation()}>
          <OverflowMenu label={`Actions for ${t.title}`} items={taskMenuItems} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 min-w-0" style={{ fontSize: "var(--fs-xs)" }}>
        <span className="font-mono shrink-0" style={{ color: "var(--blue)" }}>{t.id}</span>
        {priorityFn(t)}
        <span className="tabular-nums" style={{ color: C.t2 }}>
          {t.date || "No date"} {"\u00b7"} {t.t != null ? fmt(t.t) : "Unscheduled"}
        </span>
        {badgesFn(t)}
      </div>
      {t.notes && (
        <p className="truncate" style={{ color: C.t2, fontSize: "var(--fs-xs)" }}>{t.notes}</p>
      )}
      {!done[t.id] && (
        <div className="flex items-center gap-1.5">
          <Button
            variant="primary"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              toggleDone(t);
            }}
          >
            Complete
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              openFn(t, "resched");
            }}
          >
            Reschedule
          </Button>
        </div>
      )}
    </Card>
  );
};
