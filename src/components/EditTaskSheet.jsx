import { useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { CategoryChips } from "./CategoryChips";
import { Err } from "./Err";
import { IconButton } from "./IconButton";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { CalendarDays, Trash2 } from "./icons";

export const EditTaskSheet = ({ data, actions }) => {
  return data.ed
    ? <EditTaskSheetContent key={data.ed.item.id} data={data} actions={actions} />
    : null;
};

const EditTaskSheetContent = ({ data, actions }) => {
  const { C, TASK_CATEGORIES, CODES, ed, edErrs, fmt, LIM, theme, todayNow } = data;
  const { openDeleteChoice, saveEdit, setEd } = actions;
  const presetDurations = [15, 30, 60];
  const [customDuration, setCustomDuration] = useState(
    () => ed.dur !== "" && !presetDurations.includes(+ed.dur),
  );
  const selectedCode = Object.entries(CODES).find(([, category]) => category === ed.cat)?.[0] || "PT";
  const duration = +ed.dur || 30;

  return (
    <Sheet title="Edit task" onClose={() => setEd(null)} footer={
      <div className="flex items-center gap-2">
        <IconButton
          icon={Trash2}
          label="Delete"
          className="zs-edit-task-delete"
          onClick={() => openDeleteChoice(ed.item)}
        />
        <Button
          variant="primary"
          disabled={Object.keys(edErrs).length > 0}
          onClick={saveEdit}
          className="min-w-0 flex-1 disabled:opacity-40 [&>.zs-button__surface]:w-full"
        >
          Save changes
        </Button>
      </div>
    }>
      {ed.mode === "edit" && <>
        <div className="relative">
          <input
            maxLength={LIM.title}
            value={ed.title}
            onChange={(event) => setEd({ ...ed, title: event.target.value })}
            placeholder="Title"
            className="w-full rounded-xl px-3 pb-6 pt-2.5 text-sm outline-none"
            style={{ background: C.card, color: C.t1 }}
          />
          <span className="absolute bottom-2 right-3 tabular-nums" style={{ color: C.t3, fontSize: "var(--fs-xs)" }}>
            {ed.title.length}/{LIM.title}
          </span>
        </div>
        <Err m={edErrs.title} />

        <div className="relative">
          <textarea
            maxLength={LIM.notes}
            value={ed.notes}
            onChange={(event) => setEd({ ...ed, notes: event.target.value })}
            placeholder="Notes"
            className="w-full resize-none rounded-xl px-3 pb-6 pt-2.5 text-sm outline-none"
            style={{ background: C.card, color: C.t1, height: 70, minHeight: 70, maxHeight: 70 }}
          />
          <span className="absolute bottom-2 right-3 tabular-nums" style={{ color: C.t3, fontSize: "var(--fs-xs)" }}>
            {ed.notes.length}/{LIM.notes}
          </span>
        </div>
        <Err m={edErrs.notes} />

        <CategoryChips
          categories={TASK_CATEGORIES}
          value={selectedCode}
          onChange={(code) => setEd({ ...ed, cat: CODES[code] })}
        />

        <div className="zs-edit-task-segmented">
          <SegmentedControl
            height={36}
            value={ed.pri}
            onChange={(pri) => setEd({ ...ed, pri })}
            options={[
              { value: "Low", label: "Low", color: C.em },
              { value: "Medium", label: "Medium", color: C.am },
              { value: "High", label: "High", color: C.red },
            ]}
          />
        </div>
      </>}

      {ed.mode === "resched" && <p className="text-sm">{ed.title}</p>}

      <div className="zs-edit-task-segmented">
        <SegmentedControl
          height={36}
          value={ed.sched ? "scheduled" : "backlog"}
          onChange={(mode) => setEd({ ...ed, sched: mode === "scheduled" })}
          options={[
            { value: "scheduled", label: "Scheduled" },
            { value: "backlog", label: "Backlog" },
          ]}
        />
      </div>

      {ed.sched && <>
        <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="relative min-w-0">
            <CalendarDays
              aria-hidden="true"
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: C.t2 }}
            />
            <input
              type="date"
              value={ed.date}
              onChange={(event) => setEd({ ...ed, date: event.target.value || todayNow })}
              className="h-9 w-full min-w-0 rounded-xl py-1.5 pl-9 pr-2 outline-none"
              style={{ minHeight: 36, background: C.card, color: C.t1, colorScheme: theme === "light" ? "light" : "dark", fontSize: "var(--fs-sm)" }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <select
              value={ed.hh}
              onChange={(event) => setEd({ ...ed, hh: event.target.value })}
              aria-label="Hour"
              className="h-9 w-14 min-w-0 rounded-xl px-1.5 outline-none"
              style={{ minHeight: 36, background: C.card, color: C.t1, fontSize: "var(--fs-sm)" }}
            >
              {Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0")).map((value) => <option key={value}>{value}</option>)}
            </select>
            <span style={{ color: C.t2 }}>:</span>
            <select
              value={ed.mm}
              onChange={(event) => setEd({ ...ed, mm: event.target.value })}
              aria-label="Minute"
              className="h-9 w-14 min-w-0 rounded-xl px-1.5 outline-none"
              style={{ minHeight: 36, background: C.card, color: C.t1, fontSize: "var(--fs-sm)" }}
            >
              {Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0")).map((value) => <option key={value}>{value}</option>)}
            </select>
          </div>
        </div>

        <div className="flex min-w-0 w-full items-center gap-2">
          <div className="zs-edit-task-segmented min-w-0 flex-1">
            <SegmentedControl
              height={36}
              value={customDuration ? "custom" : String(duration)}
              onChange={(value) => {
                if (value === "custom") {
                  setCustomDuration(true);
                  if (!customDuration) setEd({ ...ed, dur: "45" });
                } else {
                  setCustomDuration(false);
                  setEd({ ...ed, dur: value });
                }
              }}
              options={[
                { value: "15", label: "15m" },
                { value: "30", label: "30m" },
                { value: "60", label: "1h" },
                { value: "custom", label: "Custom" },
              ]}
            />
          </div>
          <Badge className="shrink-0 whitespace-nowrap tabular-nums">
            Ends {fmt(+ed.hh * 60 + +ed.mm + duration)}
          </Badge>
        </div>
        {customDuration && (
          <input
            type="number"
            min="1"
            max="720"
            inputMode="numeric"
            value={ed.dur}
            onChange={(event) => setEd({ ...ed, dur: event.target.value })}
            placeholder="Minutes"
            aria-label="Duration in minutes"
            className="h-9 w-full rounded-xl px-3 outline-none"
            style={{ minHeight: 36, background: C.card, color: C.t1, fontSize: "var(--fs-sm)" }}
          />
        )}
      </>}

      <Err m={edErrs.dur} />
      <Err m={edErrs.date} />
      <Err m={edErrs.time} />
    </Sheet>
  );
};
