import { useState } from "react";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { CategoryChips } from "./CategoryChips";
import { Chip } from "./Chip";
import { Err } from "./Err";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Accordion } from "./Accordion";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";
import { fmt, maskDate, p2 } from "../lib/time";
import { parseDateS } from "../lib/dates";
import { inWH } from "../lib/workingHours";
import { History, Info, Zap } from "lucide-react";
import { Bell, CalendarDays, Delete, Mic } from "./icons";

export const TaskFormSheet = ({ data, actions }) => {
  const [mTitleFocused, setMTitleFocused] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const {
    manual, C, CODES, TASK_CATEGORIES, cli, mMode, mBlocked, mSched, mHH, mMM, preview, selDate,
    cliErrs, mCode, mTitle, LIM, QUICK, listen, SHORTCUTS, recentTitles, mErrs, mKeys,
    mAlreadyDid, mNotes, mRem, mRemC, remLabel, remDef, grpOf, mDateS, dfmt, dfErr, mDate,
    minOpts, badge, mPastWarning, hasDuration, durCustom, mEndS, mDur, durEff, defDur,
    selectedDuration, hasEnd, endSummary, endEff, endErr, mPri, PRI_COL, mHeavy, durErr,
    burnout, effWH, mTime, mHomeWarn, choreSug, mRep, mAmt, mCur, CURS, mRate, baseCur,
    mRepM, mPay, mCredit, mRc, mRcImage, mNum, toMin, isPastSchedule, choreRe,
  } = data;
  const {
    setManual, runCli, confirmManual, discardDraftReceipt, setMMode, setCli, cliRef2, fillCli,
    setMCode, setMTitle, expandShortcut, startVoice, applyTemplate, pickRecent, setMKeys,
    setMSched, setMAlreadyDid, setMRepM, setMRep, setMNotes, setMRem, setMRemC,
    completeDate, setMDateS, setMDate, setCal, setCalDay, setMHH, setMMM, setMEndS,
    setDurCustom, setMDur, setMPri, setMHeavy, setMAmt, setMCur, setMRate, getRate,
    setMPay, setMCredit, pickRc, press,
  } = actions;

  return manual ? (
    <Sheet
      title="New task"
      onClose={() => { discardDraftReceipt(); setManual(false); }}
      footer={
        <Button
          className="w-full"
          disabled={mMode === "cmd" ? !cli.trim() : mBlocked}
          onClick={() => {
            if (mMode === "cmd") {
              if (runCli()) { discardDraftReceipt(); setManual(false); }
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
        <input ref={cliRef2} autoFocus value={cli} onChange={(e) => setCli(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && runCli()) { discardDraftReceipt(); setManual(false); } }} placeholder="=PT Call bank, 2026-10-01 10:00, High Priority" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none font-mono" style={{ background: C.deep, color: C.em }} />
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
        <CategoryChips categories={TASK_CATEGORIES} value={mCode} onChange={setMCode} />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Task title</span>
          <IconButton
            icon={Info}
            label="Toggle shortcut help"
            aria-expanded={shortcutsHelpOpen}
            onClick={() => setShortcutsHelpOpen((open) => !open)}
            size={32}
          />
        </div>
        {shortcutsHelpOpen && (
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            Shortcuts: m1, m2, gym, run, meds, vit, bill, groc, clean, water, lunch, call {"\u2014"} type one, then press space.
          </p>
        )}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {QUICK.map(([label, code]) => (
            <Chip key={label} on={mTitle === label} onClick={() => { setMTitle(label); setMCode(code); }}>{label}</Chip>
          ))}
        </div>
        <div
          className="space-y-2"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMTitleFocused(false);
          }}
        >
          <div className="relative">
            <input
              maxLength={LIM.title}
              value={mTitle}
              onFocus={() => setMTitleFocused(true)}
              onChange={(event) => {
                const value = event.target.value, shortcut = expandShortcut(value);
                if (shortcut) applyTemplate(shortcut);
                else setMTitle(value);
              }}
              placeholder="Task title or shortcut (e.g. gym)"
              aria-label="Task title"
              className="w-full rounded-xl px-3 pr-14 pb-5 pt-2.5 text-sm outline-none"
              style={{ height: 72, background: C.card, color: C.t1 }}
            />
            <IconButton
              icon={Mic}
              label={listen ? "Stop voice input" : "Start voice input"}
              onClick={startVoice}
              className={`absolute right-1 top-1${listen ? " zs-ring" : ""}`}
              style={{ color: listen ? "var(--red)" : "var(--t1)" }}
              size={40}
            />
            <span
              className="absolute bottom-1 right-3"
              style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}
            >
              {mTitle.length}/{LIM.title}
            </span>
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
        <SegmentedControl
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
        <Accordion title="Notes & reminder">
          <div className="space-y-2">
            <div className="relative">
              <input
                maxLength={LIM.notes}
                value={mNotes}
                onChange={(event) => setMNotes(event.target.value)}
                placeholder="Notes (optional)"
                aria-label="Notes"
                className="w-full rounded-xl px-3 pb-5 pt-2.5 text-sm outline-none"
                style={{ height: 68, background: C.card, color: C.t1 }}
              />
              <span className="absolute bottom-1 right-3" style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
                {mNotes.length}/{LIM.notes}
              </span>
            </div>
            <ListRow
              icon={Bell}
              title="Remind me"
              right={
                <select
                  aria-label="Reminder timing"
                  value={mRem}
                  onChange={(event) => setMRem(event.target.value)}
                  className="max-w-[10rem] rounded-lg border px-2 text-xs outline-none"
                  style={{ height: 36, minHeight: 36, borderColor: "var(--line)", borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                >
                  <option value="default">Default ({remLabel(remDef[grpOf(CODES[mCode])])} before)</option>
                  <option value="15">15m before</option>
                  <option value="60">1 hour before</option>
                  <option value="2880">2 days before</option>
                  <option value="custom">Custom...</option>
                </select>
              }
            />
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
        </Accordion>
        <Err m={mErrs.notes} />
        <div className={"grid items-center gap-2 " + (mSched ? "grid-cols-2" : "grid-cols-1")}>
          <div className="relative flex h-11 min-w-0 items-center">
            <input
              inputMode="numeric"
              maxLength={10}
              value={mDateS}
              placeholder="DD/MM/YYYY"
              aria-label="Date"
              onBlur={completeDate}
              onChange={(event) => {
                const value = maskDate(event.target.value, dfmt);
                setMDateS(value);
                const iso = parseDateS(value, dfmt);
                if (iso) setMDate(iso);
              }}
              className="w-full rounded-xl px-2.5 pr-12 text-sm outline-none tabular-nums"
              style={{
                height: 36,
                minHeight: 36,
                border: "1px solid var(--line)",
                borderRadius: 10,
                background: "var(--card)",
                color: "var(--t1)",
                fontSize: "var(--fs-sm)",
                boxShadow: dfErr ? "inset 0 0 0 1.5px " + C.red : "none",
              }}
            />
            <IconButton
              icon={CalendarDays}
              label="Pick date from calendar"
              title="Pick date from calendar"
              className="absolute right-0 top-1/2 -translate-y-1/2"
              style={{ color: "var(--blue)" }}
              size={36}
              onClick={() => {
                setCal({ y: +mDate.slice(0, 4), m: +mDate.slice(5, 7) - 1, view: "month", pick: "form", wk: mDate });
                setCalDay(mDate);
              }}
            />
          </div>
          {mSched && (
            <div className="flex h-11 min-w-0 items-center">
              <div
                className="flex h-9 min-w-0 w-full items-center rounded-xl border"
                style={{ borderColor: "var(--line)", borderRadius: 10, background: "var(--card)" }}
              >
                <select
                  aria-label="Hour"
                  value={mHH}
                  onChange={(event) => setMHH(event.target.value)}
                  className="min-w-0 flex-1 rounded-lg px-1 text-center outline-none"
                  style={{ height: 36, minHeight: 36, borderRadius: 10, background: "transparent", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                >
                  {Array.from({ length: 24 }, (_, index) => p2(index)).map((value) => <option key={value}>{value}</option>)}
                </select>
                <span style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>:</span>
                <select
                  aria-label="Minute"
                  value={mMM}
                  onChange={(event) => setMMM(event.target.value)}
                  className="min-w-0 flex-1 rounded-lg px-1 text-center outline-none"
                  style={{ height: 36, minHeight: 36, borderRadius: 10, background: "transparent", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                >
                  {minOpts(mMM).map((value) => <option key={value}>{value}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
        <Err m={mErrs.date} /><Err m={mErrs.time} /><Err m={dfErr} />
        {mPastWarning && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
        {mSched && badge && <p className="text-xs text-right font-semibold" style={{ color: C.em }}>{"\u2713"} Auto-saved</p>}
        {hasDuration && (
          <div className="space-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="min-w-0 flex-1">
                <SegmentedControl
                  height={36}
                  options={[
                    { value: "15", label: "15m" },
                    { value: "30", label: "30m" },
                    { value: "60", label: "1h" },
                    { value: "custom", label: "Custom" },
                  ]}
                  value={selectedDuration}
                  onChange={(value) => {
                    if (value === "custom") {
                      const currentDuration = mEndS ? durEff : +mDur || defDur;
                      setMEndS("");
                      setDurCustom(true);
                      setMDur(String(currentDuration));
                    } else {
                      setDurCustom(false);
                      setMEndS("");
                      setMDur(value);
                    }
                  }}
                />
              </div>
              {hasEnd && (
                <Badge tone="neutral" title={endSummary} aria-label={endSummary}>
                  Ends {fmt(endEff)}
                </Badge>
              )}
            </div>
            {selectedDuration === "custom" && (
              <input
                type="number"
                min="5"
                max="600"
                inputMode="numeric"
                value={mEndS ? String(durEff) : mDur}
                onChange={(event) => {
                  setMEndS("");
                  setDurCustom(true);
                  setMDur(event.target.value);
                }}
                placeholder="Custom minutes"
                aria-label="Custom duration in minutes"
                className="w-full rounded-xl px-3 text-sm outline-none"
                style={{ height: 36, minHeight: 36, borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
              />
            )}
            {endErr && (
              <div className="text-xs rounded-lg px-3 py-2" style={{ background: "#EF444422", color: C.red }}>
                {"\u26a0"} {endErr}. <button onClick={() => { setMEndS(""); setDurCustom(false); setMDur(String(defDur)); }} className="underline font-semibold">Set to {defDur} min after start</button> or change the start time above.
              </div>
            )}
          </div>
        )}
        <SegmentedControl
          height={36}
          options={["Low", "Medium", "High"].map((priority) => ({
            value: priority,
            label: priority,
            color: PRI_COL[priority],
          }))}
          value={mPri}
          onChange={setMPri}
        />
        {mCode === "FN" && <div className="space-y-2"><div className="flex gap-2 items-center"><button onClick={() => setMHeavy(!mHeavy)} aria-pressed={mHeavy} className="rounded-xl px-3 py-2.5 text-sm font-semibold shrink-0" style={{ background: mHeavy ? C.am : C.card, color: mHeavy ? "#fff" : C.t1 }}>{mHeavy ? "Heavy \u2713" : "Light"}</button></div><Err m={durErr} />{burnout && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Consider adding a rest day to avoid over-exertion</p>}</div>}
        {mCode === "OM" && mSched && !inWH(mTime, effWH) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Outside your working hours ({fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)}). This counts as overtime. You can still save it.</p>}
        {mCode === "HM" && <div className="space-y-2">{mHomeWarn.map((m) => <p key={m} className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} {m}</p>)}{!mAlreadyDid && choreRe.test(mTitle) && mSched && <div className="space-y-1"><p className="text-xs" style={{ color: C.t2 }}>Looks like a routine chore. Suggested: repeat {choreSug}</p><div className="flex gap-2 flex-wrap">{[["once", "Just once"], ["daily", "Daily \u00b7 7 days"], ["weekly", "Weekly \u00b7 4 weeks"]].map(([v, l]) => <Chip key={v} on={mRep === v} onClick={() => setMRep(v)}>{l}{v === choreSug ? " \u2605" : ""}</Chip>)}</div></div>}</div>}
        {mCode === "FI" && <div className="space-y-2"><div className="flex gap-2"><input type="number" min="0" inputMode="decimal" value={mAmt} onChange={(e) => setMAmt(e.target.value)} placeholder="Amount" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><select value={mCur} onChange={(e) => setMCur(e.target.value)} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ height: 36, minHeight: 36, borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}>{CURS.map((c) => <option key={c}>{c}</option>)}</select></div>{mCur !== baseCur && <input type="number" min="0" inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} placeholder={"Exchange rate: 1 " + mCur + " = ? " + baseCur} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}{mCur !== baseCur && <button onClick={getRate} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>{"\ud83c\udf10"} Get live rate (1 {mCur} {"\u2192"} {baseCur})</button>}<Chip on={mRepM} onClick={() => setMRepM(!mRepM)}>{"\ud83d\udd01"} Repeat monthly (6 months)</Chip>
          <div className="flex gap-2 items-center"><span className="text-xs" style={{ color: C.t2 }}>Payment</span>{["Pending", "Paid"].map((v) => <Chip key={v} on={mPay === v} onClick={() => setMPay(v)}>{v}</Chip>)}</div><Chip on={mCredit} onClick={() => setMCredit(!mCredit)}>{"\ud83d\udcb3"} Credit card</Chip><div className="grid grid-cols-2 gap-2"><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udcf7"} Take receipt photo<input type="file" accept="image/*" capture="environment" hidden onChange={pickRc} /></label><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83e\uddfe"} Choose image<input type="file" accept="image/*" hidden onChange={pickRc} /></label></div>{mRc && <div className="flex items-center gap-3"><img src={mRcImage || mRc} alt="Receipt preview" className="h-16 rounded-lg" /><button onClick={discardDraftReceipt} className="text-xs" style={{ color: C.red }}>Remove receipt</button></div>}{+mAmt > 0 && +mRate > 0 && mCur !== baseCur && <p className="text-xs" style={{ color: C.t2 }}>{"\u2248"} {baseCur} {Math.round(+mAmt * +mRate).toLocaleString()}</p>}</div>}
        {mKeys && <>
          <div className="rounded-xl px-3 py-2 text-right text-xl font-semibold tabular-nums" style={{ background: C.card, color: mNum ? C.t1 : C.t3 }}>{mNum || "0"}</div>
          <Err m={mErrs.qty} />
          <div className="grid grid-cols-3 gap-2">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "\u232b"].map((k) => <button key={k} onClick={() => press(k)} className="rounded-xl py-3 text-base font-semibold flex items-center justify-center" style={{ background: C.card, color: k === "C" ? C.red : C.t1 }}>{k === "\u232b" ? <Delete size={18} /> : k}</button>)}</div>
        </>}
      </>}
    </Sheet>
  ) : null;
};
