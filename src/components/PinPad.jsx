export const PinPad = ({ len, padVal, padErr, lockRemain, padShake, padBusy, onDigit, onDelete, onBiometric }) => (
  <div className="space-y-4 w-full max-w-xs mx-auto">
    <div key={padShake} className="flex justify-center gap-3" style={padShake ? { animation: "zsShake .4s" } : {}} role="status" aria-label={`${padVal.length} of ${len} digits entered`}>
      {Array.from({ length: len }, (_, i) => <span key={i} className="w-4 h-4 rounded-full" style={{ background: i < padVal.length ? (padErr ? "var(--red)" : "var(--blue)") : "transparent", border: `2px solid var(${padErr ? "--red" : "--t3"})` }} />)}
    </div>
  </div>
);
