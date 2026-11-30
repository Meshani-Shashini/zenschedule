import { Sheet } from "./Sheet";

export const MicrophoneHelpSheet = ({ onClose, onRetry }) => (
  <Sheet title="Microphone is blocked" onClose={onClose}>
    <p className="text-sm">ZenSchedule needs permission to use your microphone for Voice Add. To turn it on:</p>
    <ol className="text-sm list-decimal pl-5 space-y-1" style={{ color: "var(--t2)" }}>
      <li>Tap the lock or settings icon next to the web address.</li>
      <li>Open <b>Site settings</b>, then <b>Microphone</b>, and choose <b>Allow</b>.</li>
      <li>Reload this page and tap Voice Add again.</li>
    </ol>
    <p className="text-xs" style={{ color: "var(--t2)" }}>On iPhone: Settings {"\u2192"} Safari {"\u2192"} Microphone {"\u2192"} Allow, and make sure Dictation is on (Settings {"\u2192"} General {"\u2192"} Keyboard).</p>
    <button onClick={onRetry} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--blue)", color: "#fff" }}>Try again</button>
  </Sheet>
);
