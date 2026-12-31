import { useId, useState } from "react";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Err } from "./Err";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";
import { OptionPicker, TimePicker } from "./PickerSheet";
import { fmt, p2 } from "../lib/time";
import { inWH } from "../lib/workingHours";
import { ChevronDown, Clock3, History, Info, Zap } from "lucide-react";
import { Bell, CalendarDays, Delete, Mic } from "./icons";
import { generateContextualChips, predictGhostMask } from "../lib/quickAddParser";

const CATEGORY_ACCENTS = {
  PT: "var(--task-cat-personal)",
  PS: "var(--task-cat-shopping)",
  OT: "var(--task-cat-official)",
  OM: "var(--task-cat-meeting)",
  HC: "var(--task-cat-health)",
  FN: "var(--task-cat-fitness)",
  HM: "var(--task-cat-home)",
  FI: "var(--task-cat-finance)",
  MT: "var(--task-cat-maintenance)",
  EN: "var(--task-cat-entertainment)",
};

export const TaskFormSheet = ({ data, actions }) => {
  const {
    manual, C, CODES, TASK_CATEGORIES, cli, mMode, mBlocked, mSched, mHH, mMM, preview, selDate,
    cliErrs, mCode, mTitle, LIM, QUICK, listen, SHORTCUTS, recentTitles, mErrs, mKeys,
    mAlreadyDid, mNotes, mRem, mRemC, remLabel, remDef, grpOf, mDateS, dfErr, mDate,
    badge, mPastWarning, mPri, PRI_COL, mHeavy,
    burnout, effWH, mTime, mHomeWarn, choreSug, mRep, mAmt, mCur, CURS, mRate, baseCur,
    mRepM, mPay, mCredit, mNum, toMin, isPastSchedule, choreRe,
  } = data;
  const [mTitleFocused, setMTitleFocused] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [titleCursor, setTitleCursor] = useState(mTitle.length);
  const {
    setManual, runCli, confirmManual, setMMode, setCli, cliRef2, fillCli,
    setMCode, setMTitle, expandShortcut, startVoice, applyTemplate, pickRecent, setMKeys,
    setMSched, setMAlreadyDid, setMRepM, setMRep, setMNotes, setMRem, setMRemC,
    setMDate, setMHH, setMMM,
    setMPri, setMHeavy, setMAmt, setMCur, setMRate, getRate,
    setMPay, setMCredit, press,
  } = actions;

  return manual ? (
    <Sheet
      title="Add entry"
      dragHandle
      onClose={() => setManual(false)}
      footer={
        <Button
          className="w-full"
          disabled={mMode === "cmd" ? !cli.trim() : mBlocked}
          onClick={() => {
            if (mMode === "cmd") {
              if (runCli()) setManual(false);
            } else {
              confirmManual();
            }
          }}
        >
          {mMode === "cmd" ? "Add" : mSched ? "Schedule at " + mHH + ":" + mMM : "Save to backlog"}
        </Button>
      }
    >
      <SegmentedControl
        options={[{ value: "form", label: "Form" }, { value: "cmd", label: "Quick command" }]}
        value={mMode}
        onChange={setMMode}
      />
      {mMode === "cmd" && <>
        <input ref={cliRef2} autoFocus value={cli} onChange={(e) => setCli(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && runCli()) setManual(false); }} placeholder="=PT Call bank, 2026-10-01 10:00, High Priority" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none font-mono" style={{ background: C.deep, color: C.em }} />
        <div className="flex flex-wrap gap-1.5">{Object.keys(CODES).map((k) => <button key={k} onClick={() => fillCli(k, cliRef2)} className="rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold" style={{ background: C.card, color: C.blue }}>={k}</button>)}</div>
        {preview ? (
          <Card className="space-y-1 text-xs">
            <div className="flex justify-between"><span style={{ color: C.t2 }}>ID</span><span className="font-mono font-semibold" style={{ color: C.blue }}>{preview.id}</span></div>
            <div className="flex justify-between"><span style={{ color: C.t2 }}>Category</span><span>{preview.cat}</span></div>
            <div className="flex justify-between gap-4"><span style={{ color: C.t2 }}>Title</span><span className="text-right">{preview.title || "\u2014"}</span></div>
            {(preview.date || preview.time || preview.pr) && <div className="flex gap-2 flex-wrap pt-1">{(preview.date || preview.time) && <span className="px-2 py-0.5 rounded-full" style={{ background: "#0084FF22", color: C.blue }}>{[preview.date, preview.time].filter(Boolean).join(" ")}</span>}{preview.pr && <span className="px-2 py-0.5 rounded-full" style={{ background: "#F59E0B22", color: C.am }}>{preview.pr} priority</span>}
              {preview.dur > 0 && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>{preview.dur} min</span>}{preview.notes && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: C.line, color: C.t2 }}>{"\ud83d\udcdd"} {preview.notes}</span>}</div>}
          </Card>
        ) : <p className="text-xs" style={{ color: C.t3 }}>Start with a shortcode like =PT, or type plain text to save it to the backlog.</p>}
        {preview && toMin(preview.time) != null && isPastSchedule(preview.date || selDate, toMin(preview.time)) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
        {Object.values(cliErrs).map((e) => <Err key={e} m={e} />)}
      </>}
      {mMode === "form" && <>
        <div className="flex items-center justify-between">
          <label htmlFor="task-form-title" className="text-sm font-semibold">Task title</label>
          <IconButton
            icon={Info}
            label="Toggle shortcut help"
            aria-expanded={shortcutsHelpOpen}
            onClick={() => setShortcutsHelpOpen((open) => !open)}
            size={44}
          />
        </div>
        <div
          className="space-y-2"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMTitleFocused(false);
          }}
        >
          <div className="relative">
            {predictGhostMask(mTitle, titleCursor) && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-2.5 z-10 overflow-hidden pr-14 text-sm"
                style={{ color: C.t1, whiteSpace: "pre" }}
              >
                {mTitle.slice(0, titleCursor)}
                <span style={{ color: "#94A3B8" }}>{predictGhostMask(mTitle, titleCursor)}</span>
                {mTitle.slice(titleCursor)}
              </span>
            )}
            <input
              id="task-form-title"
              maxLength={LIM.title}
              value={mTitle}
              onFocus={() => setMTitleFocused(true)}
              onSelect={(event) => setTitleCursor(event.target.selectionStart)}
              onChange={(event) => {
                const value = event.target.value, shortcut = expandShortcut(value);
                setTitleCursor(event.target.selectionStart);
                if (shortcut) applyTemplate(shortcut);
                else setMTitle(value);
              }}
              placeholder="Task title or shortcut (e.g. gym)"
              aria-label="Task title"
              className="w-full rounded-2xl border px-3 pr-14 pb-5 pt-2.5 text-sm outline-none transition-all duration-150"
              style={{
                height: 72,
                background: C.card,
                borderColor: "var(--line)",
                color: predictGhostMask(mTitle, titleCursor) ? "transparent" : C.t1,
                caretColor: C.t1,
              }}
            />
            <IconButton
              icon={Mic}
              label={listen ? "Stop voice input" : "Start voice input"}
              onClick={startVoice}
              className={`absolute right-1 top-1${listen ? " zs-ring" : ""}`}
              style={{ color: listen ? "var(--red)" : "var(--t1)" }}
              size={44}
            />
            <span
              className="absolute bottom-1 right-3"
              style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}
            >
              {mTitle.length}/{LIM.title}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5" aria-label="Quick Add suggestions">
            {generateContextualChips().map((chip) => (
              <Chip
                key={chip}
                on={false}
                onClick={() => {
                  const prefix = mTitle.trimEnd();
                  setMTitle(prefix ? `${prefix} ${chip}` : chip);
                  setTitleCursor((prefix ? prefix.length + 1 : 0) + chip.length);
                }}
              >
                {chip}
              </Chip>
            ))}
          </div>
          {mTitleFocused && (() => {
            const query = mTitle.trim().toLowerCase();
            const shortcut = SHORTCUTS[query];
            const suggestions = recentTitles
              .filter((title) => !query || (title.toLowerCase().includes(query) && title.toLowerCase() !== query))
              .slice(0, shortcut ? 2 : 3);
            return (shortcut || suggestions.length > 0) && (
              <div>
                {shortcut && (
                  <ListRow
                    icon={Zap}
                    title={`${query} \u2192 ${shortcut.title}`}
                    onClick={() => applyTemplate(shortcut)}
                  />
                )}
                {suggestions.map((title) => (
                  <ListRow
                    key={title}
                    icon={History}
                    title={title}
                    onClick={() => pickRecent(title)}
                  />
                ))}
              </div>
            );
          })()}
        </div>
        <Err m={mErrs.title} />
        {shortcutsHelpOpen && (
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            Shortcuts: m1, m2, gym, run, meds, vit, bill, groc, clean, water, lunch, call {"\u2014"} type one, then press space.
          </p>
        )}
        <div className="flex flex-wrap gap-2 pb-1">
          {QUICK.map(([label, code]) => (
            <Chip key={label} on={mTitle === label} onClick={() => { setMTitle(label); setMCode(code); }}>{label}</Chip>
          ))}
        </div>
        <FormSection title="TYPE">
          <div className="grid grid-cols-3 gap-2">
            {TASK_CATEGORIES.map(({ code, label, icon: CategoryIcon }) => {
              const selected = mCode === code;
              const accent = CATEGORY_ACCENTS[code] || "var(--blue)";
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setMCode(code)}
                  className="relative flex min-h-[76px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2 text-center transition-colors"
                  style={{
                    background: selected ? `color-mix(in srgb, ${accent} 12%, var(--card))` : "var(--card)",
                    borderColor: selected ? `color-mix(in srgb, ${accent} 42%, var(--line))` : "var(--line)",
                    color: selected ? accent : "var(--t1)",
                  }}
                >
                  <CategoryIcon aria-hidden="true" size={19} strokeWidth={1.8} />
                  <span className="w-full break-words text-xs font-semibold leading-tight">{label}</span>
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full border"
                    style={{
                      borderColor: selected ? accent : "var(--t3)",
                      background: selected ? accent : "transparent",
                    }}
                  >
                    {selected && <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--bg)" }} />}
                  </span>
                </button>
              );
            })}
          </div>
        </FormSection>
        <FormSection title="SCHEDULE">
        <SegmentedControl
          sliding
          options={[
            { value: "schedule", label: "Schedule" },
            { value: "backlog", label: "Backlog" },
            { value: "quantity", label: "Quantity" },
          ]}
          value={mKeys ? "quantity" : mSched ? "schedule" : "backlog"}
          onChange={(value) => {
            if (value === "quantity") {
              setMKeys(true);
              return;
            }
            setMKeys(false);
            if (value === "schedule") setMSched(true);
            else {
              setMSched(false);
              setMAlreadyDid(false);
            }
          }}
        />
        {mSched && (
          <Toggle
            checked={mAlreadyDid}
            label="Log something I already did"
            onChange={(next) => {
              setMAlreadyDid(next);
              if (next) {
                setMRepM(false);
                setMRep("once");
              }
            }}
          />
        )}
        <div className="space-y-2">
          <div
            className="relative flex min-h-[68px] min-w-0 items-center gap-3 rounded-2xl border px-3"
            style={{
              background: "var(--card)",
              borderColor: "var(--line)",
              boxShadow: dfErr ? `inset 0 0 0 1.5px ${C.red}` : "none",
            }}
          >
            <CalendarDays aria-hidden="true" size={20} className="shrink-0" style={{ color: "var(--blue)" }} />
            <span className="flex min-w-0 flex-col text-left">
              <span className="text-xs font-semibold" style={{ color: "var(--t2)" }}>Date</span>
              <span className="truncate text-sm tabular-nums" style={{ color: "var(--t1)" }}>{mDateS || "DD/MM/YYYY"}</span>
            </span>
            <input
              type="date"
              value={mDate}
              aria-label="Date"
              onClick={(event) => {
                try { event.currentTarget.showPicker?.(); } catch (_) {}
              }}
              onFocus={(event) => {
                try { event.currentTarget.showPicker?.(); } catch (_) {}
              }}
              onChange={(event) => setMDate(event.target.value)}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              style={{ minHeight: 44 }}
            />
          </div>
          {mSched && (
            <TimePicker
              label="Time"
              value={+mHH * 60 + +mMM}
              onChange={(minutes) => {
                setMHH(p2(Math.floor(minutes / 60)));
                setMMM(p2(minutes % 60));
              }}
              className="w-full"
              triggerStyle={{
                width: "100%",
                minHeight: 68,
                justifyContent: "space-between",
                borderRadius: 16,
                borderColor: "var(--line)",
                padding: "8px 12px",
                background: "var(--card)",
                boxShadow: "none",
              }}
              triggerContent={
                <span className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Clock3 aria-hidden="true" size={20} className="shrink-0" style={{ color: "var(--blue)" }} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-semibold" style={{ color: "var(--t2)" }}>Time</span>
                    <span className="text-sm tabular-nums" style={{ color: "var(--t1)" }}>{mHH}:{mMM}</span>
                  </span>
                  <ChevronDown aria-hidden="true" size={17} style={{ color: "var(--t2)" }} />
                </span>
              }
            />
          )}
        </div>
        <Err m={mErrs.date} /><Err m={mErrs.time} /><Err m={dfErr} />
        {mPastWarning && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
        {mSched && badge && <p className="text-xs text-right font-semibold" style={{ color: C.em }}>{"\u2713"} Auto-saved</p>}
        </FormSection>
        <FormSection title="DETAILS">
        <div className="space-y-2">
          <div className="relative">
            <input
              maxLength={LIM.notes}
              value={mNotes}
              onChange={(event) => setMNotes(event.target.value)}
              placeholder="Notes (optional)"
              aria-label="Notes"
              className="w-full rounded-2xl border px-3 pb-5 pt-2.5 text-sm outline-none transition-all duration-150"
              style={{ height: 68, background: C.card, borderColor: "var(--line)", color: C.t1 }}
            />
            <span className="absolute bottom-1 right-3" style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
              {mNotes.length}/{LIM.notes}
            </span>
          </div>
          <div className="rounded-2xl border p-3" style={{ background: C.card, borderColor: "var(--line)" }}>
            <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: C.t1 }}>
              <Bell aria-hidden="true" size={18} />
              <span>Remind me</span>
            </div>
            <OptionPicker
              label="Reminder timing"
              ariaLabel="Reminder timing"
              value={mRem}
              onChange={setMRem}
              className="mt-3 w-full justify-between"
              options={[
                { value: "default", label: `Default · ${remLabel(remDef[grpOf(CODES[mCode])])} before` },
                { value: "15", label: "15m before" },
                { value: "60", label: "1 hour before" },
                { value: "2880", label: "2 days before" },
                { value: "custom", label: "Custom..." },
              ]}
            />
          </div>
          {mRem === "custom" && (
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={mRemC}
              onChange={(event) => setMRemC(event.target.value)}
              placeholder="Minutes before (e.g. 90)"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: C.card, color: C.t1 }}
            />
          )}
        </div>
        <Err m={mErrs.notes} />
        <SegmentedControl
          height={44}
          options={["Low", "Medium", "High"].map((priority) => ({
            value: priority,
            label: priority,
            color: PRI_COL[priority],
          }))}
          value={mPri}
          onChange={setMPri}
        />
        {mCode === "FN" && <div className="space-y-2"><div className="flex gap-2 items-center"><button onClick={() => setMHeavy(!mHeavy)} aria-pressed={mHeavy} className="rounded-xl px-3 py-2.5 text-sm font-semibold shrink-0" style={{ background: mHeavy ? C.am : C.card, color: mHeavy ? "#fff" : C.t1 }}>{mHeavy ? "Heavy \u2713" : "Light"}</button></div>{burnout && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Consider adding a rest day to avoid over-exertion</p>}</div>}
        {mCode === "OM" && mSched && !inWH(mTime, effWH) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Outside your working hours ({fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)}). This counts as overtime. You can still save it.</p>}
        {mCode === "HM" && <div className="space-y-2">{mHomeWarn.map((m) => <p key={m} className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} {m}</p>)}{!mAlreadyDid && choreRe.test(mTitle) && mSched && <div className="space-y-1"><p className="text-xs" style={{ color: C.t2 }}>Looks like a routine chore. Suggested: repeat {choreSug}</p><div className="flex gap-2 flex-wrap">{[["once", "Just once"], ["daily", "Daily \u00b7 7 days"], ["weekly", "Weekly \u00b7 4 weeks"]].map(([v, l]) => <Chip key={v} on={mRep === v} onClick={() => setMRep(v)}>{l}{v === choreSug ? " \u2605" : ""}</Chip>)}</div></div>}</div>}
        {mCode === "FI" && <div className="space-y-2"><div className="flex gap-2"><input type="number" min="0" inputMode="decimal" value={mAmt} onChange={(e) => setMAmt(e.target.value)} placeholder="Amount" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><OptionPicker label="Currency" ariaLabel="Currency" value={mCur} onChange={setMCur} options={CURS.map((currency) => ({ value: currency, label: currency }))} /></div>{mCur !== baseCur && <input type="number" min="0" inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} placeholder={"Exchange rate: 1 " + mCur + " = ? " + baseCur} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}{mCur !== baseCur && <button onClick={getRate} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>{"\ud83c\udf10"} Get live rate (1 {mCur} {"\u2192"} {baseCur})</button>}<Chip on={mRepM} onClick={() => setMRepM(!mRepM)}>{"\ud83d\udd01"} Repeat monthly (6 months)</Chip>
          <div className="flex gap-2 items-center"><span className="text-xs" style={{ color: C.t2 }}>Payment</span>{["Pending", "Paid"].map((v) => <Chip key={v} on={mPay === v} onClick={() => setMPay(v)}>{v}</Chip>)}</div><Chip on={mCredit} onClick={() => setMCredit(!mCredit)}>{"\ud83d\udcb3"} Credit card</Chip>{+mAmt > 0 && +mRate > 0 && mCur !== baseCur && <p className="text-xs" style={{ color: C.t2 }}>{"\u2248"} {baseCur} {Math.round(+mAmt * +mRate).toLocaleString()}</p>}</div>}
        {mKeys && <>
          <div className="rounded-xl px-3 py-2 text-right text-xl font-semibold tabular-nums" style={{ background: C.card, color: mNum ? C.t1 : C.t3 }}>{mNum || "0"}</div>
          <Err m={mErrs.qty} />
          <div className="grid grid-cols-3 gap-2">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "\u232b"].map((k) => <button key={k} onClick={() => press(k)} className="rounded-xl py-3 text-base font-semibold flex items-center justify-center" style={{ background: C.card, color: k === "C" ? C.red : C.t1 }}>{k === "\u232b" ? <Delete size={18} /> : k}</button>)}</div>
        </>}
        </FormSection>
      </>}
    </Sheet>
  ) : null;
};

const FormSection = ({ title, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <section className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center gap-2 border-b text-left"
        style={{ borderColor: "var(--line)", color: "var(--t2)" }}
      >
        <span className="shrink-0 text-[11px] font-bold tracking-[0.12em]">{title}</span>
        <span className="h-px flex-1" style={{ background: "var(--line)" }} />
        <ChevronDown
          aria-hidden="true"
          size={17}
          style={{
            color: "var(--t3)",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 150ms ease",
          }}
        />
      </button>
      {open && <div id={id} className="space-y-3 pt-3">{children}</div>}
    </section>
  );
};
