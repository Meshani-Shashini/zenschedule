import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Countdown } from "../components/Countdown";
import { Empty } from "../components/Empty";
import { ListRow } from "../components/ListRow";
import { ChevronRight, Flame, ListChecks } from "lucide-react";

export const Dash = ({ data, actions }) => {
  const {
    C,
    baseCur,
    dDone,
    dOverdue,
    dSkipped,
    dTot,
    dashItems,
    effSpan,
    effWH,
    finAllPend,
    fmt,
    fm,
    hm,
    isOverridden,
    monthDone,
    monthOverdue,
    monthSkipped,
    net,
    priBadge,
    profile,
    wst,
  } = data;
  const { openChecklist, openHabits, openProfileSettings } = actions;
  const profileName = typeof profile?.name === "string" ? profile.name.trim() : "";
  const profileInitials = profileName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "SP";
  const nowMs = Date.now();
  const now = new Date(nowMs);
  const nextTask = dashItems
    .map((task) => ({
      task,
      targetMs: new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        Math.floor(task.t / 60),
        task.t % 60,
      ).getTime(),
    }))
    .filter(({ targetMs }) => targetMs > nowMs)
    .sort((a, b) => a.task.t - b.task.t)[0];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Dashboard</h2>
      <Card style={{ padding: 0 }}>
        <button
          type="button"
          aria-label="Open profile settings"
          onClick={openProfileSettings}
          className="flex w-full items-center gap-3 rounded-2xl p-3 text-left"
          style={{ color: "var(--t1)" }}
        >
          <span
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full font-semibold"
            style={{
              background: "var(--blue-tint)",
              border: "1px solid var(--line)",
              color: "var(--blue)",
              fontSize: "var(--fs-sm)",
            }}
          >
            {profileInitials}
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold" style={{ fontSize: "var(--fs-sm)" }}>
            {profileName || "Set up your profile"}
          </span>
          <ChevronRight aria-hidden="true" size={18} style={{ color: "var(--t3)" }} />
        </button>
      </Card>
      <div className="grid grid-cols-2 gap-2">
        {[
          ["Today", dDone + "/" + dTot + " done", dSkipped + " skip \u00b7 " + dOverdue + " late", C.blue],
          ["Net balance", baseCur + " " + (net < 0 ? "\u2212" : "") + fm(Math.abs(net)), "this month", net >= 0 ? C.em : C.red],
          ["Pending bills", baseCur + " " + fm(finAllPend), "all dates", C.am],
          ["Month tasks", monthDone + " done", monthSkipped + " skip \u00b7 " + monthOverdue + " late", C.em],
        ].map(([label, value, sub, color]) => (
          <Card key={label} className="min-w-0" style={{ padding: "var(--space-3)" }}>
            <p className="truncate whitespace-nowrap" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{label}</p>
            <p className="truncate whitespace-nowrap tabular-nums" style={{ color, fontSize: "var(--fs-lg)", fontWeight: 700 }}>{value}</p>
            <p className="truncate whitespace-nowrap" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{sub}</p>
          </Card>
        ))}
      </div>
      <Card className="space-y-2">
        <div className="flex min-w-0 items-center gap-2">
          <p className="min-w-0 flex-1 truncate whitespace-nowrap tabular-nums" style={{ fontSize: "var(--fs-sm)" }}>
            Working {fmt(effWH.start)}-{fmt(effWH.end)} {"\u00b7"} Free {hm(wst.free)}
          </p>
          <Badge tone="neutral">{isOverridden ? "custom" : "default"}</Badge>
          {wst.over > 0 && <Badge tone="warn">Over {hm(wst.over)}</Badge>}
        </div>
        <Bar pct={Math.min(100, Math.round((wst.used / effSpan) * 100))} color={C.blue} height={6} />
      </Card>
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Up next today</p>
        {dashItems.length === 0 && <Empty>Nothing pending today.</Empty>}
        {dashItems.map((task) => (
          <ListRow
            key={task.id}
            title={
              <span className="flex w-full min-w-0 items-center gap-2">
                <span className="shrink-0 font-mono tabular-nums" style={{ color: "var(--blue)" }}>{fmt(task.t)}</span>
                <span className="min-w-0 truncate">{task.title}</span>
              </span>
            }
            right={
              <>
                {nextTask && task.id === nextTask.task.id && <Countdown targetMs={nextTask.targetMs} />}
                {priBadge(task)}
              </>
            }
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" icon={Flame} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={openHabits}>Habits &amp; Goals</Button>
        <Button variant="secondary" size="sm" icon={ListChecks} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={openChecklist}>Checklist</Button>
      </div>
    </div>
  );
};
