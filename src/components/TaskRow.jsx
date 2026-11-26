import React from "react";
import { Card } from "./Card";

export const TaskRow = ({ t, done, C, fmt, badges, BADGES, priorityBadge, priBadge, openEdit, openEd, toggleDone, Check }) => {
  const badgesFn = badges || BADGES || (() => null);
  const priorityFn = priorityBadge || priBadge || (() => null);
  const openFn = openEdit || openEd;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Edit ${t.title}`}
      onClick={() => openFn(t, "edit")}
      onKeyDown={(event) => {
        if (event.key === "Enter") openFn(t, "edit");
      }}
      className="w-full flex gap-3 text-left cursor-pointer"
    >
      <span className="w-11 text-xs pt-3 tabular-nums" style={{ color: C.t2 }}>{fmt(t.t)}</span>
      <span className="self-stretch" style={{ borderLeft: `3px ${t.flex ? "dashed" : "solid"} ${done[t.id] ? C.em : C.blue}` }} />
      <Card className="flex-1 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-[10px] font-semibold" style={{ color: C.blue }}>{t.id}</span>
          {badgesFn(t)}
          {priorityFn(t)}
          <p className="text-sm" style={{ color: done[t.id] ? C.t3 : C.t1, textDecoration: done[t.id] ? "line-through" : "none" }}>{t.title}</p>
          {t.notes && <p className="text-xs" style={{ color: C.t3 }}>{t.notes}</p>}
        </div>
        <button
          onClick={(event) => {
            event.stopPropagation();
            toggleDone(t);
          }}
          aria-label={`${done[t.id] ? "Mark not completed" : "Mark completed"}: ${t.title}`}
          className="w-11 h-11 -m-2 flex items-center justify-center shrink-0"
        >
          <span className="w-6 h-6 rounded-full border flex items-center justify-center" style={{ borderColor: done[t.id] ? C.em : C.line, background: done[t.id] ? C.em : "transparent" }}>
            {done[t.id] && <Check size={14} color="#fff" />}
          </span>
        </button>
      </Card>
    </div>
  );
};
