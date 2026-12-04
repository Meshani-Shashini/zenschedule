import { Bar } from "./Bar";
import { Chip } from "./Chip";
import { Sheet } from "./Sheet";
import { useStoredImage } from "../hooks/useStoredImage";

export const ScanSheet = ({ scan, colors, codes, codeNames, onFile, onRetry, onSave, onClose }) => {
  const image = useStoredImage(scan?.receiptId, scan?.img);
  if (!scan) return null;

  return (
    <Sheet title="Scan document" onClose={onClose}>
      {scan.stage === "pick" && <>
        <p className="text-xs" style={{ color: colors.t2 }}>Take a photo or upload a receipt, bill, prescription or doctor's note.</p>
        <div className="flex gap-2">{[["auto", "Auto-detect"], ["receipt", "Receipt"], ["rx", "Prescription"]].map(([key, label]) => <Chip key={key} on={scan.mode === key} onClick={() => onRetry({ ...scan, mode: key })}>{label}</Chip>)}</div>
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-xl py-3 text-sm font-semibold text-center cursor-pointer" style={{ background: colors.blue }}><input type="file" accept="image/*" capture="environment" hidden onChange={onFile} />Take photo</label>
          <label className="rounded-xl py-3 text-sm font-semibold text-center cursor-pointer" style={{ background: colors.card }}><input type="file" accept="image/*" hidden onChange={onFile} />Upload image</label>
        </div>
      </>}
      {scan.stage === "busy" && <div className="space-y-2 py-4"><p className="text-sm text-center" style={{ color: colors.t2 }}>Reading text{"\u2026"} {scan.progress}%</p><Bar pct={scan.progress} color={colors.blue} /></div>}
      {scan.stage === "error" && <>
        <p className="text-sm" style={{ color: colors.red }}>{scan.err}</p>
        <button onClick={() => onRetry({ stage: "pick", mode: scan.mode })} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: colors.card }}>Try again</button>
      </>}
      {scan.stage === "done" && <>
        <div className="flex gap-3">{image && <img src={image} alt="" className="w-16 h-16 rounded-xl object-cover shrink-0" />}<div className="min-w-0"><span className="text-[10px] font-semibold" style={{ color: colors.am }}>{codes[scan.res.code]} {"\u00b7"} {codeNames[scan.res.code]}</span><p className="text-sm font-semibold">{scan.res.title}</p><p className="text-xs" style={{ color: colors.t2 }}>{scan.res.summary}</p></div></div>
        {scan.text && <pre className="text-[11px] whitespace-pre-wrap max-h-32 overflow-y-auto p-2 rounded-lg" style={{ background: colors.card, color: colors.t2 }}>{scan.text}</pre>}
        <div className="flex gap-2">
          <button onClick={() => onRetry({ stage: "pick", mode: scan.mode })} className="flex-1 rounded-xl py-3 text-sm font-semibold" style={{ background: colors.card }}>Rescan</button>
          <button onClick={onSave} className="flex-1 rounded-xl py-3 text-sm font-semibold" style={{ background: colors.blue }}>Save to backlog</button>
        </div>
      </>}
    </Sheet>
  );
};
