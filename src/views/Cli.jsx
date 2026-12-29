import { Card } from "../components/Card";
import { Err } from "../components/Err";

export const Cli = ({ data, actions }) => {
  const { C, CODES, CODE_NAMES, cli, cliErrs, preview } = data;
  const { cliRef, fillCli, runCli, setCli } = actions;

  return (
    <div className="space-y-4" style={{ paddingBottom: "calc(56px + var(--space-4))" }}>
      <div className="space-y-2">
        <textarea
          ref={cliRef}
          value={cli}
          onChange={(event) => setCli(event.target.value)}
          rows={4}
          placeholder="e.g. =PT..."
          aria-label="Command input"
          className="w-full rounded-xl border p-3 font-mono outline-none placeholder:text-[var(--t2)]"
          style={{ minHeight: 96, fontSize: "var(--fs-md)", background: C.deep, borderColor: C.line, color: C.em }}
        />
        <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)", lineHeight: 1.4 }}>
          Format: <code className="font-mono" style={{ overflowWrap: "anywhere" }}>=PT&lt;Title&gt;,&lt;Notes&gt;,&lt;DDMMMYY&gt;,&lt;24:00&gt;,&lt;Duration&gt;,&lt;High/Medium/Low&gt;</code>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.keys(CODES).map((code) => (
          <button
            type="button"
            key={code}
            onClick={() => fillCli(code, cliRef)}
            title={CODE_NAMES[code]}
            className="flex min-h-11 w-full min-w-0 items-center gap-2 px-2.5 py-2 text-left"
            style={{ background: C.card, color: "var(--t1)", border: "1px solid var(--line)", borderRadius: "var(--radius-lg)" }}
          >
            <span className="shrink-0 font-mono font-semibold" style={{ color: "var(--blue)" }}>{"="}{code}</span>
            <span className="min-w-0 flex-1 whitespace-normal break-words leading-tight" style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>{CODE_NAMES[code]}</span>
          </button>
        ))}
      </div>
      {preview ? (
        <Card className="space-y-2">
          <div className="flex justify-between text-xs"><span style={{ color: C.t2 }}>Auto ID</span><span className="font-mono font-semibold" style={{ color: C.blue }}>{preview.id}</span></div>
          <div className="flex justify-between text-xs"><span style={{ color: C.t2 }}>Category</span><span>{preview.cat} {"\u00b7"} {CODE_NAMES[preview.code]}</span></div>
          <div className="flex justify-between text-xs gap-4"><span style={{ color: C.t2 }}>Title</span><span className="text-right">{preview.title || "\u2014"}</span></div>
          <div className="flex gap-2 flex-wrap">
            {(preview.date || preview.time) && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#0084FF22", color: C.blue }}>{[preview.date, preview.time].filter(Boolean).join(" ")}</span>}
            {preview.pr && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: preview.pr.toLowerCase() === "high" ? "#EF444422" : "#F59E0B22", color: preview.pr.toLowerCase() === "high" ? C.red : C.am }}>{preview.pr} priority</span>}
            {preview.dur > 0 && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>{preview.dur} min</span>}
            {preview.notes && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: C.line, color: C.t2 }}>{"\ud83d\udcdd"} {preview.notes}</span>}
          </div>
          {Object.values(cliErrs).map((error) => <Err key={error} m={error} />)}
          <button onClick={runCli} className="w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Add to backlog</button>
        </Card>
      ) : <p className="text-left" style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>Choose a category or type a command above.</p>}
    </div>
  );
};
