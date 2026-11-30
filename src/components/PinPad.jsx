export const PinPad = ({ len, padVal, padErr, lockRemain, padShake, padBusy, onDigit, onDelete, onBiometric }) => (
  <div className="space-y-4 w-full max-w-xs mx-auto">
    <div key={padShake} className="flex justify-center gap-3" style={padShake ? { animation: "zsShake .4s" } : {}} role="status" aria-label={`${padVal.length} of ${len} digits entered`}>
      {Array.from({ length: len }, (_, i) => <span key={i} className="w-4 h-4 rounded-full" style={{ background: i < padVal.length ? (padErr ? "var(--red)" : "var(--blue)") : "transparent", border: `2px solid var(${padErr ? "--red" : "--t3"})` }} />)}
    </div>
    <p className="text-xs text-center min-h-[1rem]" style={{ color: "var(--red)" }} role="alert">
      {lockRemain > 0 ? `Too many attempts. Try again in ${lockRemain}s` : padErr}
    </p>
    <div className="grid grid-cols-3 gap-3">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
        <button key={digit} onClick={() => onDigit(digit)} aria-label={digit} disabled={lockRemain > 0 || padBusy} className="h-16 rounded-2xl text-2xl font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>{digit}</button>
      ))}
      {onBiometric ? <button onClick={onBiometric} aria-label="Use biometrics" disabled={padBusy} className="h-16 rounded-2xl text-2xl" style={{ background: "var(--card)", color: "var(--blue)" }}>{"\ud83e\uddec"}</button> : <span />}
      <button onClick={() => onDigit("0")} aria-label="0" disabled={lockRemain > 0 || padBusy} className="h-16 rounded-2xl text-2xl font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>0</button>
      <button onClick={onDelete} aria-label="Delete last digit" disabled={padBusy} className="h-16 rounded-2xl text-2xl" style={{ background: "var(--card)", color: "var(--t2)" }}>{"\u232b"}</button>
    </div>
  </div>
);
